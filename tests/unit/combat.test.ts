import { expect, it } from "vitest";
import { createRun, simulateTick } from "../../src/systems/combat";
import { player } from "../../src/config/gameplay";
import { createBunkers } from "../../src/systems/bunkers";
import { createFormation, waveDifficulty } from "../../src/systems/formation";

const idle = { direction: 0, fire: false };
it("moves while firing and limits player shots and travel", () => {
  const run = createRun();
  run.nextEnemyFireTick = Infinity;
  for (const direction of [1, -1]) {
    for (let i = 0; i < 120; i++) {
      simulateTick(run, { direction, fire: true }, () => 0.5);
      if (i === 0 && direction === 1)
        expect(run.projectiles[0]).toMatchObject({ owner: "player", x: 244 });
      expect(run.projectiles.length).toBeLessThanOrEqual(1);
    }
    expect(run.playerX).toBe(direction === 1 ? 460 : 20);
  }
});
it("descends once on reversal and accelerates as enemies fall", () => {
  const run = createRun();
  const edge = run.enemies[7];
  if (!edge) throw new Error("Missing top right enemy");
  edge.x = 464;
  simulateTick(run, idle, () => 0);
  expect(edge.y).toBe(122);
  expect(run.enemies[0]?.y).toBe(122);
  simulateTick(run, idle, () => 0);
  const speed = 464 - edge.x;
  expect(speed).toBeGreaterThan(0);
  expect(edge.y).toBe(122);
  run.enemies = [edge];
  const x = edge.x;
  simulateTick(run, idle, () => 0);
  expect(x - edge.x).toBeGreaterThan(speed);
});
it("fires from the lowest survivor in a chosen column", () => {
  const run = createRun();
  run.enemies.pop();
  for (let i = 0; i < 72; i++) simulateTick(run, idle, () => 0.99);
  const shooter = run.enemies[31];
  if (!shooter) throw new Error("Missing lowest surviving shooter");
  expect(run.projectiles).toEqual([
    { x: shooter.x, y: shooter.y + 12, owner: "enemy" },
  ]);
});
function enemyHit(run: ReturnType<typeof createRun>) {
  run.projectiles.push({ owner: "enemy", x: run.playerX, y: player.centerY });
}

it("protects the respawn until exactly two seconds of active ticks have elapsed", () => {
  const run = createRun();
  run.nextEnemyFireTick = Infinity;
  enemyHit(run);
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.lives).toBe(2);
  expect(run.protectedUntilTick - run.tick).toBe(120);
  run.tick = run.protectedUntilTick - 2;
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.lives).toBe(2);
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.lives).toBe(1);
});

it("ends on the last hit, freezes, and resets cleanly", () => {
  const run = createRun();
  run.lives = 1;
  enemyHit(run);
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
  expect(run.lives).toBe(0);
  const snapshot = structuredClone(run);
  simulateTick(run, { direction: 1, fire: true }, () => 0);
  expect(run).toEqual(snapshot);
  expect(createRun()).toMatchObject({
    lives: 3,
    wave: 1,
    score: 0,
    projectiles: [],
  });
});
it("ends on a defense line breach", () => {
  const run = createRun();
  run.enemies = [{ x: 464, y: 550, type: "fighter" }];
  run.protectedUntilTick = 100;
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
});
it("retains lives and points, clears shots and rebuilds shields on the next wave", () => {
  const run = createRun();
  run.bunkers[0]?.cells.pop();
  run.lives = 2;
  run.score = 40;
  run.enemies = [{ x: 240, y: 520, type: "scout" }];
  run.projectiles.push({ owner: "enemy", x: 200, y: 100 });
  simulateTick(run, { ...idle, fire: true }, () => 0);
  for (let i = 0; i < 8 && run.wave === 1; i++)
    simulateTick(run, idle, () => 0);
  expect(run).toMatchObject({
    status: "playing",
    wave: 2,
    score: 50,
    lives: 2,
    projectiles: [],
  });
  expect(run.enemies).toEqual(createFormation(2));
  expect(run.bunkers).toEqual(createBunkers());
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
  run.enemies = createFormation(run.wave);
  run.nextEnemyFireTick = 1;
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("playing");
  expect(run.nextEnemyFireTick).toBeGreaterThan(run.tick);
});

it("resolves simultaneous final kill and player death as a loss", () => {
  const run = createRun();
  run.lives = 1;
  run.enemies = [{ type: "commander", x: 240, y: 104 }];
  run.projectiles = [
    { owner: "enemy", x: 240, y: 566 },
    { owner: "player", x: 240, y: 114 },
  ];
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
  expect(run.enemies).toEqual([]);
  expect(run.projectiles).toEqual([]);
});
it.each([
  [0, 36],
  [0.999, 72],
])("uses random sample %s for a %i tick cooldown", (sample, ticks) => {
  const run = createRun();
  run.nextEnemyFireTick = 1;
  simulateTick(run, idle, () => sample);
  expect(run.nextEnemyFireTick).toBe(run.tick + ticks);
});

it.each([
  ["player", 508],
  ["enemy", 496],
] as const)("blocks a %s shot until its bunker cell is gone", (owner, y) => {
  const run = createRun();
  run.bunkers = [{ cells: [{ x: 220, y: 500 }] }];
  const approach = { owner, x: 222, y };
  run.projectiles.push({ ...approach });
  simulateTick(run, idle, () => 0);
  expect(run.bunkers[0]?.cells).toEqual([]);
  expect(run.projectiles).toEqual([]);

  run.projectiles.push({ ...approach });
  simulateTick(run, idle, () => 0);
  expect(run.projectiles).toHaveLength(1);
});

it("awards the threshold life before an incoming hit on the same tick", () => {
  const run = createRun();
  run.lives = 1;
  run.score = 1490;
  run.enemies = [{ x: 240, y: 104, type: "scout" }];
  enemyHit(run);
  run.projectiles.push({ owner: "player", x: 240, y: 114 });
  simulateTick(run, idle, () => 0);
  expect(run).toMatchObject({
    status: "playing",
    lives: 1,
    score: 1500,
    wave: 2,
  });
});
