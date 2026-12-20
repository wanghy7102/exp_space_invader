import { expect, it } from "vitest";
import { Player, respawnProtectionTicks } from "../../src/entities/Player";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";
import { createTestWorld } from "../fixtures/combat";
import { putPlayerOnLastLife } from "../fixtures/player";

it("emits player-fired only when the game accepts the shot", () => {
  const world = createTestWorld();
  const first = world.step({ direction: 0, fire: true }, () => 0.5);
  expect(first).toContainEqual({
    type: "player-fired",
    x: 240,
    y: 570,
  });
  const second = world.step({ direction: 0, fire: true }, () => 0.5);
  expect(second.some((event) => event.type === "player-fired")).toBe(false);
});

it("fires one buffered press from the ship's current position when the projectile clears", () => {
  const world = createTestWorld();
  world.loop.emit({
    type: "projectile-spawned",
    owner: "player",
    x: 240,
    y: 10,
  });
  const fire = { direction: 0, fire: true };
  const idle = { direction: 0, fire: false };
  expect(
    world.step(fire, () => 0.5).some(({ type }) => type === "player-fired"),
  ).toBe(false);
  expect(
    world.step(fire, () => 0.5).some(({ type }) => type === "player-fired"),
  ).toBe(false);

  expect(world.step({ direction: 1, fire: false }, () => 0.5)).toContainEqual({
    type: "player-fired",
    x: 244,
    y: 570,
  });
  const later = Array.from({ length: 60 }, () =>
    world.step(idle, () => 0.5),
  ).flat();
  expect(later.some(({ type }) => type === "player-fired")).toBe(false);
});

it("drops a buffered shot when play is paused", () => {
  const world = createTestWorld();
  world.loop.emit({
    type: "projectile-spawned",
    owner: "player",
    x: 240,
    y: 0,
  });
  world.step({ direction: 0, fire: true }, () => 0.5);
  world.loop.emit({ type: "mode-changed", mode: "paused" });
  world.loop.emit({ type: "mode-changed", mode: "playing" });
  expect(
    world
      .step({ direction: 0, fire: false }, () => 0.5)
      .some(({ type }) => type === "player-fired"),
  ).toBe(false);
});

it("reports the impact and game over once on the final life", () => {
  const world = createTestWorld();
  putPlayerOnLastLife(world);
  const defeatTick = world.tick + 1;
  const player = world.snapshot().player;
  if (!player) throw new Error("Expected player ship");
  world.loop.emit({
    type: "projectile-spawned",
    owner: "enemy",
    x: player.x,
    y: player.y,
  });
  const events = world
    .step({ direction: 0, fire: false }, () => 0.5)
    .filter((event) => event.type === "ship-hit" || event.type === "game-over");
  expect(events).toEqual([
    { type: "ship-hit", x: player.x, y: player.y },
    { type: "game-over", tick: defeatTick },
  ]);
  expect(
    world
      .step({ direction: 0, fire: false }, () => 0.5)
      .filter((event) => event.type !== "advance"),
  ).toEqual([]);
});

it("reports the scoring impact and extra life across a wave boundary", () => {
  const world = createTestWorld();
  world.loop.emit({
    type: "wave-started",
    wave: 1,
    tick: 0,
    enemies: [{ type: "scout", x: 240, y: 104 }],
  });
  world.loop.emit({ type: "points-awarded", points: 1490, tick: 0 });
  world.loop.emit({
    type: "projectile-spawned",
    owner: "player",
    x: 240,
    y: 114,
  });
  const events = world
    .step({ direction: 0, fire: false }, () => 0.5)
    .filter(
      (event) =>
        event.type === "enemy-destroyed" || event.type === "extra-life",
    );
  expect(events).toMatchObject([
    { type: "enemy-destroyed", y: 104 },
    { type: "extra-life", tick: 1 },
  ]);
  expect(world.wave).toBe(2);
});

it("emits formation notes sooner when fewer enemies remain", () => {
  function firstBeat(survivors: number) {
    const world = createTestWorld();
    const subset = world.snapshot().enemies.slice(0, survivors);
    world.loop.emit({
      type: "wave-started",
      wave: 1,
      tick: 0,
      enemies: subset,
    });
    while (world.tick < 60) {
      const events = world.step({ direction: 0, fire: false }, () => 0.5);
      if (events.some(({ type }) => type === "formation-step")) {
        return world.tick;
      }
    }
    throw new Error("Formation never reached its first beat");
  }

  expect(firstBeat(40)).toBe(48);
  expect(firstBeat(4)).toBeLessThan(firstBeat(40));
});

it("emits ship-hit only for hits that take a life", () => {
  const loop = new EventLoop<GameEventMap>();
  new Player(loop);
  const hits: { type: "ship-hit"; x: number; y: number }[] = [];
  let lives = 3;
  loop.on("ship-hit", (event) => hits.push(event));
  loop.on("lives-changed", (event) => {
    lives = event.lives;
  });
  loop.emit({
    type: "phase:move",
    tick: 0,
    input: { direction: 1, fire: false },
  });
  const expected = { type: "ship-hit", x: 244, y: 584 };
  const protection = respawnProtectionTicks;

  loop.emit({ type: "player-struck", tick: 0 });
  loop.emit({ type: "player-struck", tick: 0 });
  loop.emit({ type: "player-struck", tick: protection - 1 });
  expect(lives).toBe(2);
  loop.emit({ type: "player-struck", tick: protection });
  loop.emit({ type: "player-struck", tick: 2 * protection });
  expect(lives).toBe(0);
  loop.emit({ type: "player-struck", tick: 3 * protection });
  expect(hits).toEqual([expected, expected, expected]);
});
