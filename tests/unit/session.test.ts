import { expect, it } from "vitest";
import { simulation } from "../../src/config/gameplay";
import { GameSession } from "../../src/game/GameSession";
import { seededRandom } from "../../src/utils/random";
import { createTestWorld } from "../fixtures/combat";
import { putPlayerOnLastLife } from "../fixtures/player";

const idle = () => ({ direction: 0, fire: false });
const tickMs = simulation.tickDurationMs;

it("replays the same input at 30 and 120 frames per second", () => {
  function replay(frames: number, deltaMs: number) {
    const world = createTestWorld();
    const session = new GameSession(() => seededRandom(500), world.loop);
    session.startOrResume();
    const sample = () => ({
      direction: world.tick < 20 ? -1 : 0,
      fire: world.tick === 0,
    });
    for (let frame = 0; frame < frames; frame++) {
      session.advance(deltaMs, sample);
    }
    return world.snapshot();
  }
  const slow = replay(60, 2 * tickMs);
  expect(slow.tick).toBe(120);
  expect(slow.enemies).toHaveLength(39);
  expect(slow.player?.x).toBe(160);
  expect(replay(240, tickMs / 2)).toEqual(slow);
});

it("freezes paused state and clears partial tick time on resume", () => {
  const world = createTestWorld();
  const session = new GameSession(() => seededRandom(500), world.loop);
  session.startOrResume();
  session.advance(tickMs / 2, idle);
  session.pause();
  session.advance(500, idle);
  session.startOrResume();
  session.advance(tickMs / 2, idle);
  expect(world.tick).toBe(0);
  session.advance(tickMs / 2, idle);
  expect(world.tick).toBe(1);
});

it("restarts seeded play without extra transitions or stale shots", () => {
  const world = createTestWorld();
  const session = new GameSession(() => seededRandom(500), world.loop);
  const modes: string[] = [];
  world.loop.on("mode-changed", ({ mode }) => modes.push(mode));
  for (let retry = 0; retry < 2; retry++) {
    session.startOrResume();
    expect(world.snapshot().projectiles).toHaveLength(0);
    expect(world.lives).toBe(3);
    expect(world.score).toBe(0);
    world.loop.emit({ type: "points-awarded", points: 40, tick: world.tick });
    putPlayerOnLastLife(world);
    const defeatTick = world.tick + 1;
    const player = world.snapshot().player;
    if (!player) throw new Error("Expected player");
    world.loop.emit({
      type: "projectile-spawned",
      owner: "enemy",
      x: player.x,
      y: player.y,
    });
    session.advance(tickMs, idle);
    expect(world.tick).toBe(defeatTick);
  }
  expect(modes).toEqual(["playing", "lost", "playing", "lost"]);
});
