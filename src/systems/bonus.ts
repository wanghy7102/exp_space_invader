import type { EventSink } from "../entities/events";
import { bonusCraft } from "../config/scoring";
import type { Projectile, Run } from "../entities/combat";
import { randomInteger, type RandomSource } from "../utils/random";
import { awardPoints } from "./scoring";

type BonusScore = Pick<Run, "tick" | "bonusFlight" | "score" | "player">;

/** Award a bonus craft hit and publish its impact and extra-life events. */
export function hitBonus(
  run: BonusScore,
  projectile: Projectile,
  random: RandomSource,
  emit?: EventSink,
): boolean {
  if (projectile.owner !== "player") return false;
  const craft = run.bonusFlight.targetAt(projectile);
  if (!craft) return false;

  // Draw the payout before the next launch delay to preserve seeded outcomes.
  const points = randomInteger(
    bonusCraft.minPoints,
    bonusCraft.maxPoints,
    random,
  );
  const earnedLife = awardPoints(run, points);
  run.bonusFlight.destroy(run.tick, random);
  emit?.({ type: "bonus-destroyed", x: craft.x, y: craft.y });
  if (earnedLife) emit?.({ type: "extra-life", tick: run.tick });
  return true;
}
