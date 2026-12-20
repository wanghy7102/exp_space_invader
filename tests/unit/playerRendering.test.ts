import type Phaser from "phaser";
import { expect, it, vi } from "vitest";
import { playerGeometry } from "../../src/config/gameplay";
import { Player, respawnProtectionTicks } from "../../src/entities/Player";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";
import { GameRenderer } from "../../src/rendering/GameRenderer";
import { drawSprite } from "../../src/rendering/sprites";

vi.mock("../../src/rendering/sprites", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/rendering/sprites")>()),
  drawSprite: vi.fn(),
}));

it("reports protected ships at every blink phase and lets the renderer decide visibility", () => {
  const loop = new EventLoop<GameEventMap>();
  const ship = new Player(loop);
  const graphics = {
    clear: vi.fn(),
    fillStyle: vi.fn().mockReturnThis(),
    fillRect: vi.fn(),
  } as unknown as Phaser.GameObjects.Graphics;
  const disconnect = new GameRenderer(graphics).connect(loop);
  const report = vi.fn();
  loop.on("player-render-state", report);

  /** Render a single frame at the supplied simulation tick and motion preference. */
  function render(tick: number, reducedMotion: boolean): void {
    vi.mocked(drawSprite).mockClear();
    loop.emitPhases(
      { type: "render:begin", tick, reducedMotion },
      { type: "render:entities", tick, reducedMotion },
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
