import { expect, it } from "vitest";
import { createRun, step } from "../../src/systems/combat";
import { seededRandom } from "../../src/systems/stars";

const idle = { direction: 0, fire: false };
it("moves while firing and limits player shots and travel", () => {
  const run = createRun();
  run.nextFire = Infinity;
  for (const direction of [1, -1]) {
    for (let i = 0; i < 120; i++) {
      step(run, { direction, fire: true }, () => 0.5);
      if (i === 0 && direction === 1)
        expect(run.shots[0]).toMatchObject({ friendly: true, x: 244 });
      expect(run.shots.length).toBeLessThanOrEqual(1);
    }
    expect(run.playerX).toBe(direction === 1 ? 460 : 20);
  }
});
it("descends once on reversal and accelerates as enemies fall", () => {
  const run = createRun();
  const edge = run.enemies[7]!;
  edge.x = 464;
  step(run, idle, () => 0);
  expect(edge.y).toBe(122);
  expect(run.enemies[0]?.y).toBe(122);
  step(run, idle, () => 0);
  const speed = 464 - edge.x;
  expect(speed).toBeGreaterThan(0);
  expect(edge.y).toBe(122);
  run.enemies = [edge];
  const x = edge.x;
  step(run, idle, () => 0);
  expect(x - edge.x).toBeGreaterThan(speed);
});
it("fires from the lowest survivor in a chosen column", () => {
  const run = createRun();
  run.enemies.pop();
  for (let i = 0; i < 72; i++) step(run, idle, () => 0.99);
  const shooter = run.enemies[31]!;
  expect(run.shots).toEqual([
    { x: shooter.x, y: shooter.y + 12, friendly: false },
  ]);
});
it("ends on a hit, freezes, and resets cleanly", () => {
  const run = createRun();
  const random = seededRandom(500);
  for (let i = 0; i < 160; i++) step(run, idle, random);
  expect(run.status).toBe("lost");
  const snapshot = structuredClone(run);
  step(run, { direction: 1, fire: true }, random);
  expect(run).toEqual(snapshot);
  expect(createRun().enemies).toHaveLength(40);
  expect(createRun().shots).toHaveLength(0);
});
it("ends on a defense line breach", () => {
  const run = createRun();
  run.enemies = [{ x: 464, y: 550, kind: 1 }];
  step(run, idle, () => 0);
  expect(run.status).toBe("lost");
});
it("consumes the player shot on contact with the last target", () => {
  const run = createRun();
  run.enemies = [{ x: 240, y: 520, kind: 2 }];
  step(run, { ...idle, fire: true }, () => 0);
  for (let i = 0; i < 8; i++) step(run, idle, () => 0);
  expect(run.status).toBe("won");
  expect(run.enemies).toHaveLength(0);
  expect(run.shots).toHaveLength(0);
});
