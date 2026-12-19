import { expect, it } from "vitest";
import { EnemyFormation } from "../../src/entities/EnemyFormation";
import { Score } from "../../src/entities/Score";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";

it.each([
  ["commander", 30],
  ["fighter", 20],
  ["scout", 10],
] as const)(
  "records a %s defeat only after handling enemy-struck",
  (type, points) => {
    const loop = new EventLoop<GameEventMap>();
    new EnemyFormation(loop);
    new Score(loop);
    let score = 0;
    const defeated: { enemyType: string; x: number; y: number }[] = [];
    loop.on("score-changed", ({ total }) => {
      score = total;
    });
    loop.on("enemy-destroyed", ({ enemyType, x, y }) => {
      defeated.push({ enemyType, x, y });
    });
    loop.emit({
      type: "wave-started",
      wave: 1,
      tick: 0,
      enemies: [{ type, x: 100, y: 100 }],
    });
    let enemyId = -1;
    loop.on("impact-candidate", (candidate) => {
      if (candidate.kind === "enemy") enemyId = candidate.enemyId;
    });
    loop.emit({ type: "enemy-struck", enemyId: 999999, tick: 1 });
    expect(defeated).toEqual([]);
    expect(score).toBe(0);

    loop.emit({
      type: "shot-swept",
      shotId: 1,
      owner: "player",
      x: 100,
      fromY: 110,
      toY: 100,
      tick: 1,
    });
    loop.emit({ type: "enemy-struck", enemyId, tick: 1 });
    loop.emit({ type: "enemy-struck", enemyId, tick: 1 });
    expect(defeated).toEqual([{ enemyType: type, x: 100, y: 100 }]);
    expect(score).toBe(points);
  },
);

it.each([10, 300])(
  "reports the threshold crossing once for %i points",
  (points) => {
    const loop = new EventLoop<GameEventMap>();
    new Score(loop);
    let extraLives = 0;
    let score = 0;
    loop.on("score-changed", ({ total }) => {
      score = total;
    });
    loop.on("extra-life", () => {
      extraLives++;
    });
    loop.emit({ type: "points-awarded", points: 1490, tick: 1 });
    expect(extraLives).toBe(0);
    loop.emit({ type: "points-awarded", points, tick: 2 });
    expect(extraLives).toBe(1);
    expect(score).toBe(1490 + points);
    loop.emit({
      type: "enemy-destroyed",
      enemyType: "commander",
      x: 0,
      y: 0,
      remaining: 1,
      tick: 3,
    });
    expect(extraLives).toBe(1);
  },
);
