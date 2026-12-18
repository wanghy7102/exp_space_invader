import { field } from "../config/display";
const starCount = 120;
const speedLevels = 3;
export function makeStars(random: () => number) {
  return Array.from({ length: starCount }, () => ({
    x: Math.floor(random() * field.width),
    y: Math.floor(random() * field.height),
    speed: 1 + Math.floor(random() * speedLevels),
  }));
}
export function advance(stars: ReturnType<typeof makeStars>, ticks: number) {
  for (const star of stars)
    star.y = (star.y + ticks * star.speed) % field.height;
}
