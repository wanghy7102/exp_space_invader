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
    return session.run;
  }
  const slow = replay(60, 2 * tickMs);
  expect(slow.tick).toBe(120);
  expect(slow.enemies).toHaveLength(39);
  expect(slow.playerX).toBe(160);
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
    session.run.lives = 1;
    session.run.projectiles.push({
      owner: "enemy",
      x: session.run.playerX,
      y: 584,
    });
    session.advance(tickMs, idle);
    expect(session.run.tick).toBe(1);
  }
  expect(modes).toEqual(["playing", "lost", "playing", "lost"]);
});
