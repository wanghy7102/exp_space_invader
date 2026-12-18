import { expect, it } from "vitest";
import { createRun, simulateTick } from "../../src/systems/combat";
import { seededRandom } from "../../src/utils/random";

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
it("ends on a hit, freezes, and resets cleanly", () => {
  const run = createRun();
  const random = seededRandom(500);
  for (let i = 0; i < 160; i++) simulateTick(run, idle, random);
  expect(run.status).toBe("lost");
  expect(run.tick).toBe(142);
  const snapshot = structuredClone(run);
  simulateTick(run, { direction: 1, fire: true }, random);
  expect(run).toEqual(snapshot);
  expect(createRun().enemies).toHaveLength(40);
  expect(createRun().projectiles).toHaveLength(0);
});
it("ends on a defense line breach", () => {
  const run = createRun();
  run.enemies = [{ x: 464, y: 550, type: "fighter" }];
  simulateTick(run, idle, () => 0);
  expect(run.status).toBe("lost");
});
it("consumes the player shot on contact with the last target", () => {
  const run = createRun();
  run.enemies = [{ x: 240, y: 520, type: "scout" }];
  simulateTick(run, { ...idle, fire: true }, () => 0);
  for (let i = 0; i < 8; i++) simulateTick(run, idle, () => 0);
  expect(run.status).toBe("won");
  expect(run.enemies).toHaveLength(0);
  expect(run.projectiles).toHaveLength(0);
});

it("resolves simultaneous final kill and player death as a loss", () => {
  const run = createRun();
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
