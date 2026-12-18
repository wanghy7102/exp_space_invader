// Keep these linear congruential generator parameters stable for seeded replays.
const multiplier = 1664525;
const increment = 1013904223;
const uint32Range = 2 ** 32;
export type RandomSource = () => number;

/** Create a repeatable stream of samples in [0, 1) for the given seed. */
export function seededRandom(seed: number): RandomSource {
  return () => {
    seed = (Math.imul(seed, multiplier) + increment) >>> 0;
    return seed / uint32Range;
  };
}
