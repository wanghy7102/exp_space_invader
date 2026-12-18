import { expect, it } from "vitest";
import { PixelBursts } from "../../src/rendering/PixelBursts";

it("redraws to clear the last hit after its particles expire", () => {
  const bursts = new PixelBursts();
  bursts.update([{ type: "ship-hit", x: 240, y: 584 }]);
  expect(bursts.ageBy(120)).toBe(true);
  expect(bursts.ageBy(1)).toBe(false);
});
