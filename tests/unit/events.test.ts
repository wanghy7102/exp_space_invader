import { EnemyFormation } from "../../src/entities/EnemyFormation";
import { putPlayerOnLastLife } from "../fixtures/player";
import { expect, it } from "vitest";
import type { GameEvent } from "../../src/entities/events";
import { createRun, simulateTick } from "../../src/systems/combat";

/** Capture one tick of effects without depending on Phaser or audio. */
function tick(run: ReturnType<typeof createRun>, fire = false) {
  const events: GameEvent[] = [];
  simulateTick(
    run,
    { direction: 0, fire },
    () => 0.5,
    (event) => events.push(event),
  );
  return events;
}

it("emits fire only when the game accepts the shot", () => {
  const run = createRun();
  expect(tick(run, true)).toContainEqual({
    type: "player-fired",
    x: run.player.x,
    y: 570,
  });
  expect(tick(run, true)).toEqual([]);
});

it("reports the impact and game over once on the final life", () => {
  const run = createRun();
  putPlayerOnLastLife(run);
  const defeatTick = run.tick + 1;
  run.projectiles.push({ owner: "enemy", x: run.player.x, y: run.player.y });
  expect(tick(run)).toEqual([
    { type: "ship-hit", x: run.player.x, y: run.player.y },
    { type: "game-over", tick: defeatTick },
  ]);
  expect(tick(run)).toEqual([]);
});

it("reports the scoring impact and extra life across a wave boundary", () => {
  const run = createRun();
  run.formation = new EnemyFormation(run.wave, run.tick, run.score, [
    { type: "scout", x: 240, y: 104 },
  ]);
  run.score.add(1490);
  run.projectiles.push({ owner: "player", x: 240, y: 114 });
  expect(tick(run)).toMatchObject([
    { type: "enemy-destroyed", y: 104 },
    { type: "extra-life", tick: 1 },
  ]);
  expect(run.wave).toBe(2);
});

it("emits formation notes sooner when fewer enemies remain", () => {
  /** Return the number of ticks to reach the first beat at a given strength. */
  function firstBeat(survivors: number) {
    const run = createRun();
    run.formation = new EnemyFormation(
      run.wave,
      run.tick,
      run.score,
      run.formation.enemies.slice(0, survivors),
    );
    while (run.tick < 60) {
      if (tick(run).some(({ type }) => type === "formation-step"))
        return run.tick;
    }
    throw new Error("Formation never reached its first beat");
  }

  expect(firstBeat(40)).toBe(48);
  expect(firstBeat(4)).toBeLessThan(firstBeat(40));
});
