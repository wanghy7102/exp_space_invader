import { putPlayerOnLastLife, readRunState } from "../fixtures/player";
import { it, expect } from "vitest";
import { GameSession } from "../../src/game/GameSession";
import { seededRandom } from "../../src/utils/random";

import { simulation } from "../../src/config/gameplay";

const newSession = () => new GameSession(() => seededRandom(500));
const idle = () => ({ direction: 0, fire: false });
const tickMs = simulation.tickDurationMs;

it("replays the same input at 30 and 120 frames per second", () => {
  function replay(frames: number, deltaMs: number) {
    const session = newSession();
    session.startOrResume();
    const sample = () => ({
      direction: session.run.tick < 20 ? -1 : 0,
      fire: session.run.tick === 0,
    });
    for (let frame = 0; frame < frames; frame++)
      session.advance(deltaMs, sample);
    return readRunState(session.run);
  }
  const slow = replay(60, 2 * tickMs);
  expect(slow.tick).toBe(120);
  expect(slow.enemies).toHaveLength(39);
  expect(slow.player.x).toBe(160);
  expect(replay(240, tickMs / 2)).toEqual(slow);
});
it("freezes paused state and clears partial tick time on resume", () => {
  const session = newSession();
  session.startOrResume();
  session.advance(tickMs / 2, idle);
  session.pause();
  session.advance(500, idle);
  session.startOrResume();
  session.advance(tickMs / 2, idle);
  expect(session.run.tick).toBe(0);
  session.advance(tickMs / 2, idle);
  expect(session.run.tick).toBe(1);
});
it("restarts seeded play without extra transitions or stale shots", () => {
  const session = newSession();
  const modes: string[] = [];
  session.onModeChange = (mode) => modes.push(mode);
  for (let retry = 0; retry < 2; retry++) {
    session.startOrResume();
    expect(session.run.projectiles).toHaveLength(0);
    expect(session.run.player.lives).toBe(3);
    expect(session.run.score.total).toBe(0);
    session.run.score.add(40);
    putPlayerOnLastLife(session.run);
    const defeatTick = session.run.tick + 1;
    session.run.projectiles.push({
      owner: "enemy",
      x: session.run.player.x,
      y: session.run.player.y,
    });
    session.advance(tickMs, idle);
    expect(session.run.tick).toBe(defeatTick);
  }
  expect(modes).toEqual(["playing", "lost", "playing", "lost"]);
});
