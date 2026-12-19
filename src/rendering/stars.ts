import { field } from "../config/display";
const starCount = 120;
const speedLevels = 3;
/** Generate star positions and speeds from the supplied random source. */
export function makeStars(random: () => number) {
  return Array.from({ length: starCount }, () => ({
    x: Math.floor(random() * field.width),
    y: Math.floor(random() * field.height),
    speed: 1 + Math.floor(random() * speedLevels),
  }));
}
/** Advance the starfield by a given number of ticks and wrap stars at the bottom. */
export function advance(stars: ReturnType<typeof makeStars>, ticks: number) {
  for (const star of stars)
    star.y = (star.y + ticks * star.speed) % field.height;
}
