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

/** Sample uniformly from the inclusive integer range. */
export function randomInteger(min: number, max: number, random: RandomSource) {
  // A sample in [0, 1) selects one of max - min + 1 integer slots.
  return min + Math.floor(random() * (max - min + 1));
}
