import { expect, it } from "vitest";
import { createBunkerLaneCells } from "../../src/entities/Bunker";
import { waveDifficulty } from "../../src/entities/EnemyFormation";
import { respawnProtectionTicks } from "../../src/entities/Player";
import { createTestWorld } from "../fixtures/combat";
import { putPlayerOnLastLife } from "../fixtures/player";

const idle = { direction: 0, fire: false };

/** Spawn an enemy shot aligned to strike the player ship on the next tick. */
function queueEnemyHit(world: ReturnType<typeof createTestWorld>) {
  const player = world.snapshot().player;
  if (!player) throw new Error("Expected a visible player ship");
  world.loop.emit({
    type: "projectile-spawned",
    owner: "enemy",
    x: player.x,
    y: player.y,
  });
}

it("moves while firing and limits player shots and travel", () => {
  const world = createTestWorld();
  for (const direction of [1, -1]) {
    for (let i = 0; i < 120; i++) {
      world.step({ direction, fire: true }, () => 0.5);
      const snap = world.snapshot();
      const playerShots = snap.projectiles.filter(
        (shot) => shot.owner === "player",
      );
      if (i === 0 && direction === 1) {
        expect(playerShots[0]).toMatchObject({ owner: "player", x: 244 });
      }
      expect(playerShots.length).toBeLessThanOrEqual(1);
    }
    expect(world.snapshot().player?.x).toBe(direction === 1 ? 460 : 20);
  }
});

it("descends once on reversal and accelerates as enemies fall", () => {
  const world = createTestWorld();
  const startingEnemies = world.snapshot().enemies;
  const corner = startingEnemies[7];
  if (!corner) throw new Error("Missing top right enemy");
  corner.x = 464;
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: world.tick,
    enemies: startingEnemies,
  });
  world.step(idle, () => 0);
  let snap = world.snapshot();
  expect(snap.enemies[7]?.y).toBe(122);
  expect(snap.enemies[0]?.y).toBe(122);
  world.step(idle, () => 0);
  snap = world.snapshot();
  const edge = snap.enemies[7];
  if (!edge) throw new Error("Missing edge enemy");
  const speed = 464 - edge.x;
  expect(speed).toBeGreaterThan(0);
  expect(edge.y).toBe(122);
  // Capture surviving enemy ids via a swept shot probe and strike all except the edge enemy.
  const otherIds: number[] = [];
  const stop = world.loop.on("impact-candidate", (candidate) => {
    if (candidate.kind === "enemy") otherIds.push(candidate.enemyId);
  });
  for (const [index, enemy] of snap.enemies.entries()) {
    if (index === 7) continue;
    world.loop.emit({
      type: "shot-swept",
      shotId: index + 1000,
      owner: "player",
      x: enemy.x,
      fromY: enemy.y,
      toY: enemy.y,
      tick: world.tick,
    });
  }
  stop();
  for (const enemyId of otherIds) {
    world.loop.emit({ type: "enemy-struck", enemyId, tick: world.tick });
  }
  const x = edge.x;
  world.step(idle, () => 0);
  expect(x - (world.snapshot().enemies[0]?.x ?? 0)).toBeGreaterThan(speed);
});

it("fires from the lowest survivor in a chosen column", () => {
  const world = createTestWorld();
  const enemies = world.snapshot().enemies;
  const withoutLast = enemies.slice(0, -1);
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: 0,
    enemies: withoutLast,
  });
  for (let i = 0; i < 108; i++) world.step(idle, () => 0.99);
  const snap = world.snapshot();
  const shooter = snap.enemies[31];
  if (!shooter) throw new Error("Missing lowest surviving shooter");
  expect(snap.projectiles).toEqual([
    { x: shooter.x, y: shooter.y + 12, owner: "enemy" },
  ]);
});

it("protects the respawn until exactly two seconds of active ticks have elapsed", () => {
  const world = createTestWorld();
  world.loop.emit({ type: "wave-started", wave: 1, tick: 10000 });
  queueEnemyHit(world);
  queueEnemyHit(world);
  world.step(idle, () => 0);
  expect(world.lives).toBe(2);
  const hitTick = world.tick;
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: hitTick + respawnProtectionTicks - 2,
  });
  queueEnemyHit(world);
  world.step(idle, () => 0);
  expect(world.lives).toBe(2);
  queueEnemyHit(world);
  world.step(idle, () => 0);
  expect(world.lives).toBe(1);
});

it("ends on the last hit, freezes, and resets cleanly", () => {
  const world = createTestWorld();
  putPlayerOnLastLife(world);
  queueEnemyHit(world);
  world.step(idle, () => 0);
  expect(world.status).toBe("lost");
  expect(world.lives).toBe(0);
  const snapshot = world.snapshot();
  world.step({ direction: 1, fire: true }, () => 0);
  expect(world.snapshot()).toEqual(snapshot);
  world.loop.emit({ type: "run-started", wave: 1, tick: 0 });
  expect(world.lives).toBe(3);
  expect(world.wave).toBe(1);
  expect(world.score).toBe(0);
  expect(world.snapshot().projectiles).toEqual([]);
});

it("ends on a defense line breach and aborts remaining tick phases", () => {
  const world = createTestWorld();
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: 0,
    enemies: [{ x: 464, y: 550, type: "fighter" }],
  });
  world.loop.emit({ type: "player-struck", tick: 0 });
  const events = world.step({ direction: 1, fire: true }, () => 0);
  expect(world.status).toBe("lost");
  expect(events.some((event) => event.type === "defense-breached")).toBe(true);
  expect(events.some((event) => event.type === "game-over")).toBe(true);
  expect(events.some((event) => event.type === "formation-moved")).toBe(false);
  expect(events.some((event) => event.type === "formation-step")).toBe(false);
  expect(events.some((event) => event.type === "phase:player-fire")).toBe(
    false,
  );
});

it("retains lives and points, clears shots and rebuilds shields on the next wave", () => {
  const world = createTestWorld();
  world.loop.emit({
    type: "projectile-spawned",
    owner: "enemy",
    x: 60,
    y: 468,
  });
  world.step(idle, () => 0);
  world.loop.emit({ type: "player-struck", tick: world.tick });
  world.loop.emit({ type: "points-awarded", points: 40, tick: world.tick });
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: world.tick,
    enemies: [{ x: 240, y: 520, type: "scout" }],
  });
  world.loop.emit({
    type: "projectile-spawned",
    owner: "enemy",
    x: 200,
    y: 100,
  });
  world.step({ ...idle, fire: true }, () => 0);
  for (let i = 0; i < 8 && world.wave === 1; i++) world.step(idle, () => 0);
  const snap = world.snapshot();
  expect(snap).toMatchObject({
    status: "playing",
    wave: 2,
    score: 50,
    lives: 2,
    projectiles: [],
  });
  expect(snap.bunkers).toEqual([0, 1, 2, 3].map(createBunkerLaneCells));
  const commander = snap.enemies.find((enemy) => enemy.type === "commander");
  if (!commander) throw new Error("Missing wave two commander");
  world.loop.emit({
    type: "projectile-spawned",
    owner: "player",
    x: commander.x,
    y: commander.y + 10,
  });
  world.step(idle, () => 0);
  expect(world.score).toBe(80);
});

it("increases wave difficulty up to a playable cap", () => {
  const first = waveDifficulty(1);
  const next = waveDifficulty(2);
  expect(next.speed).toBeGreaterThan(first.speed);
  expect(next.depth).toBeGreaterThan(first.depth);
  expect(next.fireReduction).toBeGreaterThan(first.fireReduction);
  expect(waveDifficulty(500)).toEqual(waveDifficulty(501));
  const world = createTestWorld();
  // Wave 500 caps fire reduction at 18 ticks, so initial fire tick is 72 - 18 = 54.
  world.loop.emit({ type: "wave-started", wave: 500, tick: 0 });
  let firedAt = -1;
  for (let i = 0; i < 60 && firedAt === -1; i++) {
    const events = world.step(idle, () => 0);
    if (events.some((event) => event.type === "enemy-shot-fired")) {
      firedAt = world.tick;
    }
  }
  expect(world.status).toBe("playing");
  expect(firedAt).toBe(54);
});

it("resolves simultaneous final kill and player death as a loss", () => {
  const world = createTestWorld();
  putPlayerOnLastLife(world);
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: world.tick,
    enemies: [{ type: "commander", x: 240, y: 104 }],
  });
  world.loop.emit({
    type: "projectile-spawned",
    owner: "enemy",
    x: 240,
    y: 566,
  });
  world.loop.emit({
    type: "projectile-spawned",
    owner: "player",
    x: 240,
    y: 114,
  });
  world.step(idle, () => 0);
  expect(world.snapshot()).toMatchObject({
    status: "lost",
    enemies: [],
    projectiles: [],
  });
});

it.each([
  [0, 36],
  [0.999, 72],
])("uses random sample %s for a %i tick cooldown", (sample, ticks) => {
  const world = createTestWorld();
  const openingShotTick = 108; // 1.8 seconds at 60 ticks per second.
  let firstShotTick = -1;
  let secondShotTick = -1;
  for (let i = 0; i < openingShotTick + ticks && secondShotTick === -1; i++) {
    const events = world.step(idle, () => sample);
    if (events.some((event) => event.type === "enemy-shot-fired")) {
      if (firstShotTick === -1) firstShotTick = world.tick;
      else secondShotTick = world.tick;
    }
  }
  expect(firstShotTick).toBe(openingShotTick);
  expect(secondShotTick - firstShotTick).toBe(ticks);
});

it.each([
  ["player", 496],
  ["enemy", 468],
] as const)("blocks a %s shot until its bunker cell is gone", (owner, y) => {
  const world = createTestWorld();
  const initialCells = world.snapshot().bunkers[0]?.length ?? 0;
  // Lane 0 center (x=60) has an open arch below row 4 (y=486) and open sky above row 0 (y=470).
  const approach = { owner, x: 60, y };
  world.loop.emit({ type: "projectile-spawned", ...approach });
  const events = world.step(idle, () => 0);
  expect(events.some((event) => event.type === "bunker-hit")).toBe(true);
  expect(world.snapshot().bunkers[0]?.length).toBe(initialCells - 1);
  expect(world.snapshot().projectiles).toEqual([]);

  world.loop.emit({ type: "projectile-spawned", ...approach });
  const second = world.step(idle, () => 0);
  expect(second.some((event) => event.type === "bunker-hit")).toBe(false);
  expect(world.snapshot().projectiles).toHaveLength(1);
});

it("awards the threshold life before an incoming hit on the same tick", () => {
  const world = createTestWorld();
  putPlayerOnLastLife(world);
  world.loop.emit({ type: "points-awarded", points: 1490, tick: world.tick });
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: world.tick,
    enemies: [{ x: 240, y: 104, type: "scout" }],
  });
  queueEnemyHit(world);
  world.loop.emit({
    type: "projectile-spawned",
    owner: "player",
    x: 240,
    y: 114,
  });
  const events = world.step(idle, () => 0);
  const effectTypes = events
    .filter(
      (event) =>
        event.type === "enemy-destroyed" ||
        event.type === "extra-life" ||
        event.type === "ship-hit",
    )
    .map((event) => event.type);
  expect(effectTypes).toEqual(["enemy-destroyed", "extra-life", "ship-hit"]);
  expect(world).toMatchObject({
    status: "playing",
    lives: 1,
    score: 1500,
    wave: 2,
  });
});
