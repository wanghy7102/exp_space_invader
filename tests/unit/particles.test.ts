import { expect, it } from "vitest";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";
import { PixelBursts } from "../../src/rendering/PixelBursts";

it("redraws to clear the last hit after its particles expire", () => {
  const loop = new EventLoop<GameEventMap>();
  const bursts = new PixelBursts();
  bursts.connect(loop);
  let drawn = 0;
  let redraws = 0;
  loop.on("draw-particles", ({ sparks }) => {
    drawn = sparks.length;
  });
  loop.on("render-requested", () => {
    redraws++;
  });

  loop.emit({ type: "ship-hit", x: 240, y: 584 });
  loop.emit({ type: "render:entities", tick: 1, reducedMotion: false });
  expect(drawn).toBe(16);

  loop.emit({ type: "effects-age", ticks: 120, reducedMotion: false });
  expect(redraws).toBe(1);
  loop.emit({ type: "effects-age", ticks: 1, reducedMotion: false });
  expect(redraws).toBe(1);
});
