import { expect, it } from "vitest";
import { EnemyFormation } from "../../src/entities/EnemyFormation";
import { Score } from "../../src/entities/Score";

it.each([
  ["commander", 30],
  ["fighter", 20],
  ["scout", 10],
] as const)("records a %s defeat in the injected score", (type, points) => {
  const score = new Score();
  const formation = new EnemyFormation(1, 0, score, [{ type, x: 100, y: 100 }]);
  expect(formation.defeatFirstHit(() => false)).toBeUndefined();
  expect(score.total).toBe(0);
  expect(formation.defeatFirstHit(() => true)).toMatchObject({
    enemy: { type },
    earnedLife: false,
  });
  expect(formation.defeatFirstHit(() => true)).toBeUndefined();
  expect(score.total).toBe(points);
});

it.each([10, 300])(
  "reports the threshold crossing once for %i points",
  (points) => {
    const score = new Score();
    expect(score.add(1490)).toBe(false);
    expect(score.add(points)).toBe(true);
    expect(score.total).toBe(1490 + points);
    expect(score.recordKill("commander")).toBe(false);
  },
);
