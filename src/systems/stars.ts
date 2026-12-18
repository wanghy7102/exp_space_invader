import { field } from "../config/display";
export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
export function makeStars(random: () => number) {
  return Array.from({ length: 120 }, () => ({
    x: Math.floor(random() * field.width),
    y: Math.floor(random() * field.height),
    speed: 1 + Math.floor(random() * 3),
  }));
}
export function advance(stars: ReturnType<typeof makeStars>, ticks: number) {
  for (const star of stars)
    star.y = (star.y + ticks * star.speed) % field.height;
}
