import type { GameEvent } from "../../src/entities/events";
import { putPlayerOnLastLife, readRunState } from "../fixtures/player";
import { expect, it } from "vitest";
import { createRun, simulateTick } from "../../src/systems/combat";
import { Bunker } from "../../src/entities/Bunker";
import { createBunkers, hitBunker } from "../../src/systems/bunkers";
import {
  EnemyFormation,
  waveDifficulty,
} from "../../src/entities/EnemyFormation";

const idle = { direction: 0, fire: false };
it("moves while firing and limits player shots and travel", () => {
  const run = createRun();
  run.formation = new EnemyFormation(run.wave, 10000);
  for (const direction of [1, -1]) {
    for (let i = 0; i < 120; i++) {
      simulateTick(run, { direction, fire: true }, () => 0.5);
      if (i === 0 && direction === 1)
        expect(run.projectiles[0]).toMatchObject({ owner: "player", x: 244 });
      expect(run.projectiles.length).toBeLessThanOrEqual(1);
    }
    expect(run.player.x).toBe(direction === 1 ? 460 : 20);
  }
});
it("descends once on reversal and accelerates as enemies fall", () => {
  const run = createRun();
  const startingEnemies = run.formation.enemies.map((enemy) => ({ ...enemy }));
  const corner = startingEnemies[7];
  if (!corner) throw new Error("Missing top right enemy");
  corner.x = 464;
  run.formation = new EnemyFormation(run.wave, run.tick, startingEnemies);
  const edge = run.formation.enemies[7];
  if (!edge) throw new Error("Missing top right enemy");
  simulateTick(run, idle, () => 0);
  expect(edge.y).toBe(122);
  expect(run.formation.enemies[0]?.y).toBe(122);
  simulateTick(run, idle, () => 0);
  const speed = 464 - edge.x;
  expect(speed).toBeGreaterThan(0);
  expect(edge.y).toBe(122);
  while (run.formation.defeatFirstHit((enemy) => enemy !== edge)) {
    // Leave only the edge enemy so the next tick uses a faster pace.
  }
  const x = edge.x;
  simulateTick(run, idle, () => 0);
  expect(x - edge.x).toBeGreaterThan(speed);
});
it("fires from the lowest survivor in a chosen column", () => {
  const run = createRun();
  run.formation.defeatFirstHit(
    (enemy) => enemy === run.formation.enemies.at(-1),
  );
  for (let i = 0; i < 72; i++) simulateTick(run, idle, () => 0.99);
  const shooter = run.formation.enemies[31];
  if (!shooter) throw new Error("Missing lowest surviving shooter");
  expect(run.projectiles).toEqual([
    { x: shooter.x, y: shooter.y + 12, owner: "enemy" },
  ]);
});
/** Place an enemy shot where the next tick will register contact with the ship. */
function enemyHit(run: ReturnType<typeof createRun>) {
  run.projectiles.push({ owner: "enemy", x: run.player.x, y: run.player.y });
}

it("protects the respawn until exactly two seconds of active ticks have elapsed", () => {
  const run = createRun();
  run.formation = new EnemyFormation(run.wave, 10000);
  enemyHit(run);
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.player.lives).toBe(2);
  const hitTick = run.tick;
  expect(run.player.isProtected(hitTick + 119)).toBe(true);
  expect(run.player.isProtected(hitTick + 120)).toBe(false);
  run.tick = hitTick + 118;
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.player.lives).toBe(2);
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.player.lives).toBe(1);
});

it("ends on the last hit, freezes, and resets cleanly", () => {
  const run = createRun();
  putPlayerOnLastLife(run);
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
  expect(run.player.lives).toBe(0);
  const snapshot = structuredClone(readRunState(run));
  simulateTick(run, { direction: 1, fire: true }, () => 0);
  expect(readRunState(run)).toEqual(snapshot);
  expect(createRun()).toMatchObject({
    player: { lives: 3 },
    wave: 1,
    score: { total: 0 },
    projectiles: [],
  });
});
it("ends on a defense line breach", () => {
  const run = createRun();
  run.formation = new EnemyFormation(run.wave, run.tick, [
    { x: 464, y: 550, type: "fighter" },
  ]);
  run.player.takeHit(run.tick);
  expect(run.player.isProtected(run.tick + 1)).toBe(true);
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
});
it("retains lives and points, clears shots and rebuilds shields on the next wave", () => {
  const run = createRun();
  expect(hitBunker(run.bunkers, 60, 468, 476)).toMatchObject({
    type: "bunker-hit",
  });
  run.player.takeHit(run.tick);
  const ship = run.player;
  run.score.add(40);
  run.formation = new EnemyFormation(run.wave, run.tick, [
    { x: 240, y: 520, type: "scout" },
  ]);
  run.projectiles.push({ owner: "enemy", x: 200, y: 100 });
  simulateTick(run, { ...idle, fire: true }, () => 0);
  for (let i = 0; i < 8 && run.wave === 1; i++)
    simulateTick(run, idle, () => 0);
  expect(run).toMatchObject({
    status: "playing",
    wave: 2,
    score: { total: 50 },
    player: { lives: 2 },
    projectiles: [],
  });
  expect(run.player).toBe(ship);
  expect(run.player.isProtected(run.tick)).toBe(true);
  expect(run.formation.enemies).toEqual(
    new EnemyFormation(2, run.tick).enemies,
  );
  expect(run.bunkers.map((bunker) => bunker.cells)).toEqual(
    createBunkers().map((bunker) => bunker.cells),
  );
  const commander = run.formation.enemies.find(
    (enemy) => enemy.type === "commander",
  );
  if (!commander) throw new Error("Missing wave two commander");
  // Put the shot one movement step below the target so combat scores the hit.
  run.projectiles.push({
    x: commander.x,
    y: commander.y + 10,
    owner: "player",
  });
  simulateTick(run, idle, () => 0);
  expect(run.score.total).toBe(80);
});

it("increases wave difficulty up to a playable cap", () => {
  const first = waveDifficulty(1);
  const next = waveDifficulty(2);
  expect(next.speed).toBeGreaterThan(first.speed);
  expect(next.depth).toBeGreaterThan(first.depth);
  expect(next.fireReduction).toBeGreaterThan(first.fireReduction);
  expect(waveDifficulty(500)).toEqual(waveDifficulty(501));
  const run = createRun();
  run.wave = 500;
  run.formation = new EnemyFormation(run.wave, run.tick);
  run.tick = run.formation.nextFireTick - 1;
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("playing");
  expect(run.formation.nextFireTick).toBeGreaterThan(run.tick);
});

it("resolves simultaneous final kill and player death as a loss", () => {
  const run = createRun();
  putPlayerOnLastLife(run);
  run.formation = new EnemyFormation(run.wave, run.tick, [
    { type: "commander", x: 240, y: 104 },
  ]);
  run.projectiles = [
    { owner: "enemy", x: 240, y: 566 },
    { owner: "player", x: 240, y: 114 },
  ];
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
  expect(run.formation.enemies).toEqual([]);
  expect(run.projectiles).toEqual([]);
});
it.each([
  [0, 36],
  [0.999, 72],
])("uses random sample %s for a %i tick cooldown", (sample, ticks) => {
  const run = createRun();
  run.tick = run.formation.nextFireTick - 1;
  simulateTick(run, idle, () => sample);
  expect(run.formation.nextFireTick).toBe(run.tick + ticks);
});

it.each([
  ["player", 508],
  ["enemy", 496],
] as const)("blocks a %s shot until its bunker cell is gone", (owner, y) => {
  const run = createRun();
  run.bunkers = [new Bunker([{ x: 220, y: 500 }])];
  const approach = { owner, x: 222, y };
  run.projectiles.push({ ...approach });
  const events: GameEvent[] = [];
  simulateTick(
    run,
    idle,
    () => 0,
    (event) => events.push(event),
  );
  expect(events).toEqual([{ type: "bunker-hit", x: 222, y: 502 }]);
  expect(run.bunkers[0]?.cells).toEqual([]);
  expect(run.projectiles).toEqual([]);

  run.projectiles.push({ ...approach });
  simulateTick(run, idle, () => 0);
  expect(run.projectiles).toHaveLength(1);
});

it("awards the threshold life before an incoming hit on the same tick", () => {
  const run = createRun();
  putPlayerOnLastLife(run);
  run.score.add(1490);
  run.formation = new EnemyFormation(run.wave, run.tick, [
    { x: 240, y: 104, type: "scout" },
  ]);
  enemyHit(run);
  run.projectiles.push({ owner: "player", x: 240, y: 114 });
  simulateTick(run, idle, () => 0);
  expect(run).toMatchObject({
    status: "playing",
    player: { lives: 1 },
    score: { total: 1500 },
    wave: 2,
  });
});
