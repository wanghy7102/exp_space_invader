import { Player } from "../../src/entities/Player";
import { expect, it } from "vitest";
import { awardEnemyKill, awardPoints } from "../../src/systems/scoring";

it.each([
  ["commander", 30],
  ["fighter", 20],
  ["scout", 10],
] as const)("awards %s kills %i points", (type, points) => {
  const run = { score: 0, player: new Player() };
  awardEnemyKill(run, type);
  expect(run.score).toBe(points);
});

it.each([10, 300])("awards the threshold life once for %i points", (points) => {
  const run = { score: 1490, player: new Player() };
  run.player.takeHit(0);
  awardPoints(run, points);
  expect(run.score).toBe(1490 + points);
  expect(run.player.lives).toBe(3);
  awardEnemyKill(run, "commander");
  expect(run.player.lives).toBe(3);
});
