import { expect, it } from "vitest";
import { EnemyFormation } from "../../src/entities/EnemyFormation";
import { Score } from "../../src/entities/Score";

it.each([
  ["commander", 30],
  ["fighter", 20],
  ["scout", 10],
] as const)(
  "records a %s defeat only after handling its event",
  (type, points) => {
    const score = new Score();
    const formation = new EnemyFormation(1, 0, [{ type, x: 100, y: 100 }]);
    expect(formation.defeatFirstHit(() => false)).toBeUndefined();
    const event = formation.defeatFirstHit(() => true);
    expect(event).toEqual({
      type: "enemy-defeated",
      enemyType: type,
      x: 100,
      y: 100,
    });
    expect(formation.defeatFirstHit(() => true)).toBeUndefined();
    expect(score.total).toBe(0);
    if (!event) throw new Error("Expected a defeat event");
    expect(score.handleEnemyDefeated(event)).toBe(false);
    expect(score.total).toBe(points);
  },
);

it.each([10, 300])(
  "reports the threshold crossing once for %i points",
  (points) => {
    const score = new Score();
    expect(score.add(1490)).toBe(false);
    expect(score.add(points)).toBe(true);
    expect(score.total).toBe(1490 + points);
    expect(
      score.handleEnemyDefeated({
        type: "enemy-defeated",
        enemyType: "commander",
        x: 0,
        y: 0,
      }),
    ).toBe(false);
  },
);
