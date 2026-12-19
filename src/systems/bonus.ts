import type { EventSink } from "../entities/events";
import { field } from "../config/display";
import { bonusCraft } from "../config/scoring";
import type { BonusCraft, Projectile, Run } from "../entities/combat";
import type { RandomSource } from "../utils/random";
import { awardPoints } from "./scoring";

type BonusFlight = Pick<Run, "tick" | "bonus" | "nextBonusTick">;
type BonusScore = BonusFlight & Pick<Run, "score" | "player">;

const rightwardFlightChance = 0.5;
const halfWidth = bonusCraft.width / 2;
const halfHeight = bonusCraft.height / 2;
// The craft is fully offscreen once its center is half a sprite width beyond the field.
const leftEdge = -halfWidth;
const rightEdge = field.width + halfWidth;

/** Sample uniformly from the inclusive integer range. */
function randomInteger(min: number, max: number, random: RandomSource) {
  // A sample in [0, 1) selects one of max - min + 1 integer slots.
  return min + Math.floor(random() * (max - min + 1));
}

/** Set the earliest tick for the next bonus flight. */
export function scheduleBonus(run: BonusFlight, random: RandomSource) {
  run.nextBonusTick =
    run.tick +
    randomInteger(bonusCraft.minDelayTicks, bonusCraft.maxDelayTicks, random);
}

/** Start the craft just outside a randomly chosen side of the field. */
function launchBonus(random: RandomSource): BonusCraft {
  const direction = random() < rightwardFlightChance ? 1 : -1;
  return {
    x: direction === 1 ? leftEdge : rightEdge,
    y: bonusCraft.centerY,
    direction,
  };
}

/** Spawn or move the craft and reschedule it once it exits the field. */
export function advanceBonus(run: BonusFlight, random: RandomSource) {
  if (!run.bonus) {
    if (run.nextBonusTick <= 0) scheduleBonus(run, random);
    if (run.tick >= run.nextBonusTick) run.bonus = launchBonus(random);
    return;
  }

  run.bonus.x += run.bonus.direction * bonusCraft.speedPerTick;
  if (run.bonus.x <= leftEdge || run.bonus.x >= rightEdge) {
    run.bonus = null;
    scheduleBonus(run, random);
  }
}

/** Consume a player shot that hits the craft, award points, and schedule another flight. */
export function hitBonus(
  run: BonusScore,
  projectile: Projectile,
  random: RandomSource,
  emit?: EventSink,
): boolean {
  const craft = run.bonus;
  if (!craft || projectile.owner !== "player") return false;
  if (
    Math.abs(projectile.x - craft.x) > halfWidth ||
    Math.abs(projectile.y - craft.y) > halfHeight
  ) {
    return false;
  }
  run.bonus = null;
  const earnedLife = awardPoints(
    run,
    randomInteger(bonusCraft.minPoints, bonusCraft.maxPoints, random),
  );
  scheduleBonus(run, random);
  emit?.({ type: "bonus-destroyed", x: craft.x, y: craft.y });
  if (earnedLife) emit?.({ type: "extra-life", tick: run.tick });
  return true;
}
