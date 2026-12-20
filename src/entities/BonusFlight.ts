import { field } from "../config/display";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, Point } from "../events/types";
import { randomInteger, type RandomSource } from "../utils/random";

export const bonusCraft = {
  centerY: 76,
  width: 40,
  height: 20,
  speedPerTick: 2,
  minDelayTicks: 720,
  maxDelayTicks: 1200,
  minPoints: 50,
  maxPoints: 300,
} as const;

type Craft = Point & { direction: -1 | 1 };

const rightwardFlightChance = 0.5;
const halfWidth = bonusCraft.width / 2;
const halfHeight = bonusCraft.height / 2;
// The craft is fully offscreen once its center is half a sprite width beyond the field.
const leftEdge = -halfWidth;
const rightEdge = field.width + halfWidth;

/** Start the craft just outside a randomly chosen side of the field. */
function launchBonus(random: RandomSource): Craft {
  const direction = random() < rightwardFlightChance ? 1 : -1;
  return {
    x: direction === 1 ? leftEdge : rightEdge,
    y: bonusCraft.centerY,
    direction,
  };
}

/** Check a projectile center against the bonus craft's centered hitbox. */
function touchesCraft(point: Point, craft: Craft) {
  return (
    Math.abs(point.x - craft.x) <= halfWidth &&
    Math.abs(point.y - craft.y) <= halfHeight
  );
}

/** Own the active bonus craft and the timing of its next launch via events only. */
export class BonusFlight {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #craft: Craft | null = null;
  #nextSpawnTick = 0;

  /** Register bonus-flight handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => this.reset()),
      loop.on("wave-started", () => this.reset()),
      loop.on("phase:bonus-advance", ({ tick, random }) =>
        this.advance(tick, random),
      ),
      loop.on("shot-swept", (event) => {
        if (
          event.owner === "player" &&
          this.#craft &&
          touchesCraft({ x: event.x, y: event.toY }, this.#craft)
        ) {
          this.#loop.emit({
            type: "impact-candidate",
            shotId: event.shotId,
            kind: "bonus",
          });
        }
      }),
      loop.on("bonus-struck", ({ tick, random }) => this.destroy(tick, random)),
      loop.on("render:entities", ({ tick, reducedMotion }) => {
        if (!this.#craft) return;
        this.#loop.emit({
          type: "draw-sprite",
          layer: "bonus",
          name: "bonus",
          x: this.#craft.x,
          y: this.#craft.y,
          tick: reducedMotion ? 0 : tick,
        });
      }),
    ]);
  }

  /** Remove all bonus-flight handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Clear any active craft and reset the launch schedule for a new run or wave. */
  private reset(): void {
    if (this.#craft !== null) {
      this.#craft = null;
      this.#loop.emit({ type: "bonus-exited" });
    }
    this.#nextSpawnTick = 0;
  }

  /** Spawn or move the craft and reschedule a flight that exits the field. */
  private advance(tick: number, random: RandomSource): void {
    if (!this.#craft) {
      if (this.#nextSpawnTick <= 0) this.scheduleNext(tick, random);
      if (tick >= this.#nextSpawnTick) {
        const craft = launchBonus(random);
        this.#craft = craft;
        this.#loop.emit({
          type: "bonus-spawned",
          x: craft.x,
          y: craft.y,
          direction: craft.direction,
        });
      }
      return;
    }
    this.#craft.x += this.#craft.direction * bonusCraft.speedPerTick;
    if (this.#craft.x <= leftEdge || this.#craft.x >= rightEdge) {
      this.#craft = null;
      this.scheduleNext(tick, random);
      this.#loop.emit({ type: "bonus-exited" });
    }
  }

  /** Draw payout before the next launch delay to preserve seeded replay order. */
  private destroy(tick: number, random: RandomSource): void {
    const craft = this.#craft;
    if (!craft) return;
    this.#craft = null;
    // Seeded runs draw the payout before the next launch delay.
    const points = randomInteger(
      bonusCraft.minPoints,
      bonusCraft.maxPoints,
      random,
    );
    this.scheduleNext(tick, random);
    this.#loop.emit({
      type: "bonus-destroyed",
      x: craft.x,
      y: craft.y,
      points,
      tick,
    });
  }

  /** Schedule a launch after an inclusive random delay in simulation ticks. */
  private scheduleNext(tick: number, random: RandomSource): void {
    this.#nextSpawnTick =
      tick +
      randomInteger(bonusCraft.minDelayTicks, bonusCraft.maxDelayTicks, random);
  }
}
