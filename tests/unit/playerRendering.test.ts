import type Phaser from "phaser";
import { expect, it, vi } from "vitest";
import { playerGeometry } from "../../src/config/gameplay";
import { bonusCraft } from "../../src/entities/BonusFlight";
import { Player, respawnProtectionTicks } from "../../src/entities/Player";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";
import { GameRenderer } from "../../src/rendering/GameRenderer";
import { drawSprite } from "../../src/rendering/sprites";
import { createTestWorld } from "../fixtures/combat";

vi.mock("../../src/rendering/sprites", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/rendering/sprites")>()),
  drawSprite: vi.fn(),
}));

/** Provide the graphics operations used by the renderer without launching Phaser. */
function makeGraphics(): Phaser.GameObjects.Graphics {
  return {
    clear: vi.fn(),
    fillStyle: vi.fn().mockReturnThis(),
    fillRect: vi.fn(),
  } as unknown as Phaser.GameObjects.Graphics;
}

it("reports protected ships at every blink phase and lets the renderer decide visibility", () => {
  const loop = new EventLoop<GameEventMap>();
  const ship = new Player(loop);
  const graphics = makeGraphics();
  const disconnect = new GameRenderer(graphics).connect(loop);
  const report = vi.fn();
  loop.on("player-render-state", report);

  /** Render a single frame at the supplied simulation tick and motion preference. */
  function render(tick: number, reducedMotion: boolean): void {
    vi.mocked(drawSprite).mockClear();
    loop.emitPhases(
      { type: "render:begin", tick, reducedMotion },
      { type: "render:entities", tick },
      { type: "render:end" },
    );
  }

  loop.emit({ type: "player-struck", tick: 0 });
  render(5, false);
  const protectedShip = report.mock.lastCall?.[0];
  expect(protectedShip).toMatchObject({ defeated: false, protected: true });
  expect(drawSprite).toHaveBeenCalledWith(
    graphics,
    "player",
    240,
    playerGeometry.centerY,
    5,
  );

  render(6, false);
  expect(report).toHaveBeenLastCalledWith(protectedShip);
  expect(drawSprite).not.toHaveBeenCalled();

  render(6, true);
  expect(report).toHaveBeenLastCalledWith(protectedShip);
  expect(drawSprite).toHaveBeenCalledWith(
    graphics,
    "player",
    240,
    playerGeometry.centerY,
    0,
  );

  render(respawnProtectionTicks, false);
  expect(report).toHaveBeenLastCalledWith(
    expect.objectContaining({ protected: false }),
  );
  expect(drawSprite).toHaveBeenCalledTimes(1);

  loop.emit({ type: "game-over", tick: respawnProtectionTicks });
  render(respawnProtectionTicks, true);
  expect(report).toHaveBeenLastCalledWith(
    expect.objectContaining({ defeated: true }),
  );
  expect(drawSprite).not.toHaveBeenCalled();

  disconnect();
  ship.dispose();
});

it("uses one frame tick for enemies and the bonus craft in either motion mode", () => {
  const world = createTestWorld();
  const { loop } = world;
  const graphics = makeGraphics();
  const disconnect = new GameRenderer(graphics).connect(loop);
  const launchTick = 1 + bonusCraft.minDelayTicks;
  loop.emit({ type: "wave-started", wave: 1, tick: launchTick });
  loop.emit({ type: "phase:bonus-advance", tick: 1, random: () => 0 });
  loop.emit({ type: "phase:bonus-advance", tick: launchTick, random: () => 0 });

  vi.mocked(drawSprite).mockClear();
  loop.emit({ type: "render-requested", reducedMotion: false });
  const animated = vi.mocked(drawSprite).mock.calls.slice();
  const names = animated.map(([, name]) => name);
  expect(names).toContain("commander");
  expect(names).toContain("bonus");
  expect(animated.every(([, , , , tick]) => tick === launchTick)).toBe(true);

  vi.mocked(drawSprite).mockClear();
  loop.emit({ type: "render-requested", reducedMotion: true });
  expect(drawSprite).toHaveBeenCalledTimes(animated.length);
  expect(vi.mocked(drawSprite).mock.calls).toEqual(
    animated.map(([target, name, x, y]) => [target, name, x, y, 0]),
  );

  disconnect();
  world.dispose();
});
