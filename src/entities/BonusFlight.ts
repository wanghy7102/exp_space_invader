import { field } from "../config/display";
import { bonusCraft } from "../config/scoring";
import type { BonusCraft, Point } from "./combat";
import { randomInteger, type RandomSource } from "../utils/random";

const rightwardFlightChance = 0.5;
const halfWidth = bonusCraft.width / 2;
const halfHeight = bonusCraft.height / 2;
// The craft is fully offscreen once its center is half a sprite width beyond the field.
const leftEdge = -halfWidth;
const rightEdge = field.width + halfWidth;

/** Start the craft just outside a randomly chosen side of the field. */
function launchBonus(random: RandomSource): BonusCraft {
  const direction = random() < rightwardFlightChance ? 1 : -1;
  return {
    x: direction === 1 ? leftEdge : rightEdge,
    y: bonusCraft.centerY,
    direction,
  };
}

/** Own the active bonus craft and the timing of its next launch. */
export class BonusFlight {
  #craft: BonusCraft | null = null;
  #nextSpawnTick = 0;

  /** Read the active craft for presentation. */
  get craft(): Readonly<BonusCraft> | null {
    return this.#craft;
  }

  /** Read the scheduled launch tick, or zero before scheduling. */
  get nextSpawnTick() {
    return this.#nextSpawnTick;
  }

  /** Spawn or move the craft and reschedule a flight that exits the field. */
  advance(tick: number, random: RandomSource) {
    if (!this.#craft) {
      if (this.#nextSpawnTick <= 0) this.schedule(tick, random);
      if (tick >= this.#nextSpawnTick) this.#craft = launchBonus(random);
      return;
    }
    this.#craft.x += this.#craft.direction * bonusCraft.speedPerTick;
    if (this.#craft.x <= leftEdge || this.#craft.x >= rightEdge) {
      this.destroy(tick, random);
    }
  }

  /** Return the craft if the projectile center touches its hitbox. */
  targetAt(point: Point): Readonly<BonusCraft> | null {
    const craft = this.#craft;
    if (!craft) return null;
    if (
      Math.abs(point.x - craft.x) > halfWidth ||
      Math.abs(point.y - craft.y) > halfHeight
    )
      return null;
    return craft;
  }

  /** Clear the active craft and schedule the next flight. */
  destroy(tick: number, random: RandomSource) {
    this.#craft = null;
    this.schedule(tick, random);
  }

  /** Choose a launch delay in simulation ticks, including both bounds. */
  private schedule(tick: number, random: RandomSource) {
    this.#nextSpawnTick =
      tick +
      randomInteger(bonusCraft.minDelayTicks, bonusCraft.maxDelayTicks, random);
  }
}
