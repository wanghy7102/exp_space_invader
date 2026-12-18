import { expect, it } from "vitest";
import { awardEnemyKill, awardPoints } from "../../src/systems/scoring";

it.each([
  ["commander", 30],
  ["fighter", 20],
  ["scout", 10],
] as const)("awards %s kills %i points", (type, points) => {
  const run = { score: 0, lives: 3 };
  awardEnemyKill(run, type);
  expect(run.score).toBe(points);
});

it.each([10, 300])("awards the threshold life once for %i points", (points) => {
  const run = { score: 1490, lives: 2 };
  awardPoints(run, points);
  expect(run).toEqual({ score: 1490 + points, lives: 3 });
  awardEnemyKill(run, "commander");
  expect(run.lives).toBe(3);
});
