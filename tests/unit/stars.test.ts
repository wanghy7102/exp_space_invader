import { expect, it } from "vitest";
import { seededRandom } from "../../src/utils/random";
import { advance, makeStars } from "../../src/rendering/stars";
it("replays the same seed independently of render batching", () => {
  const a = makeStars(seededRandom(42)),
    b = makeStars(seededRandom(42));
  for (let frame = 0; frame < 30; frame++) advance(a, 2);
  for (let frame = 0; frame < 60; frame++) advance(b, 1);
  expect(a).toEqual(b);
});
it("wraps stars at the bottom edge", () => {
  const stars = [{ x: 10, y: 639, speed: 3 }];
  advance(stars, 1);
  expect(stars[0]).toEqual({ x: 10, y: 2, speed: 3 });
});
