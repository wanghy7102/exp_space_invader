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
  loop.emit({ type: "render:entities", tick: 1 });
  expect(drawn).toBe(16);

  loop.emit({ type: "effects-age", ticks: 120, reducedMotion: false });
  expect(redraws).toBe(1);
  loop.emit({ type: "effects-age", ticks: 1, reducedMotion: false });
  expect(redraws).toBe(1);
});

it("clears active bursts on reduced motion and resumes effects on a later hit", () => {
  const loop = new EventLoop<GameEventMap>();
  const disconnect = new PixelBursts().connect(loop);
  const counts: number[] = [];
  loop.on("draw-particles", ({ sparks }) => counts.push(sparks.length));
  const hit = { type: "ship-hit", x: 240, y: 584 } as const;
  const frame = { type: "render:entities", tick: 1 } as const;

  loop.emit(hit);
  loop.emit(frame);
  loop.emit({ type: "motion-preference-changed", reducedMotion: true });
  loop.emit(hit);
  loop.emit(frame);
  loop.emit({ type: "motion-preference-changed", reducedMotion: false });
  loop.emit(frame);
  expect(counts).toEqual([16]);

  loop.emit(hit);
  loop.emit(frame);
  expect(counts).toEqual([16, 16]);
  disconnect();
});
