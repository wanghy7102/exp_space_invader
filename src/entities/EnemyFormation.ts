import type { Score } from "./Score";
import type { EventSink } from "./events";
import { field } from "../config/display";
import {
  enemy as enemySize,
  formation,
  defenseLineY,
  fireTiming,
  difficultyCaps,
} from "../config/gameplay";
import type { Enemy, Projectile } from "./combat";
import type { RandomSource } from "../utils/random";

const initialCount = formation.rows.length * formation.columns;
const halfWidth = enemySize.width / 2;
const halfHeight = enemySize.height / 2;

/** Calculate the depth, speed, and firing-delay adjustments for a wave. */
export function waveDifficulty(wave: number) {
  // Wave one uses the base settings. Each completed wave adds difficulty up to each cap.
  const cleared = wave - 1;
  const { depth, speed, fire } = difficultyCaps;
  return {
    depth: Math.min(depth.maximumIncrease, cleared * depth.increasePerWave),
    speed: Math.min(speed.maximumIncrease, cleared * speed.increasePerWave),
    fireReduction: Math.min(
      fire.maximumReduction,
      cleared * fire.reductionPerWave,
    ),
  };
}

/** Lay out a fresh formation using the wave’s vertical offset in logical pixels. */
function layoutEnemies(depth: number): Enemy[] {
  const startY = formation.startY + depth;
  return formation.rows.flatMap((type, row) =>
    Array.from({ length: formation.columns }, (_, column) => ({
      type,
      x: formation.startX + column * formation.columnSpacing,
      y: startY + row * formation.rowSpacing,
    })),
  );
}

/** Find the lowest surviving enemy in each occupied column. */
function lowestSurvivors(enemies: Enemy[]) {
  // Column members share the same x coordinate because they move together.
  // Larger y is lower on screen. Keep one shooter per occupied column.
  const byColumn = new Map<number, Enemy>();
  for (const enemy of enemies) {
    const current = byColumn.get(enemy.x);
    if (!current || enemy.y > current.y) byColumn.set(enemy.x, enemy);
  }
  return Array.from(byColumn.values());
}

/** Own surviving enemies and the timing of their movement, rhythm, and shots. */
export class EnemyFormation {
  readonly #enemies: Enemy[];
  readonly #difficulty: ReturnType<typeof waveDifficulty>;
  #heading = 1;
  #beatProgress = 0;
  #nextFireTick: number;

  /** Create a formation that records kills in the injected run score. */
  constructor(
    wave: number,
    startTick: number,
    private readonly score: Score,
    enemies?: readonly Readonly<Enemy>[],
  ) {
    this.#difficulty = waveDifficulty(wave);
    this.#enemies = enemies
      ? enemies.map((enemy) => ({ ...enemy }))
      : layoutEnemies(this.#difficulty.depth);
    this.#nextFireTick =
      startTick + fireTiming.initialDelayTicks - this.#difficulty.fireReduction;
  }

  /** Expose the surviving enemies in collision order to read-only consumers. */
  get enemies(): readonly Readonly<Enemy>[] {
    return this.#enemies;
  }

  /** Read the simulation tick on which the next shot is due. */
  get nextFireTick() {
    return this.#nextFireTick;
  }

  /** Defeat and score the first matching enemy, reporting any extra life earned. */
  defeatFirstHit(
    matches: (enemy: Readonly<Enemy>) => boolean,
  ): { enemy: Enemy; earnedLife: boolean } | undefined {
    const index = this.#enemies.findIndex(matches);
    if (index < 0) return;
    const [enemy] = this.#enemies.splice(index, 1);
    if (!enemy) return;
    return { enemy, earnedLife: this.score.recordKill(enemy.type) };
  }

  /** Move the formation and report whether it reached the defense line. */
  advance(tick: number, emit?: EventSink) {
    // The wave bonus sets the starting pace. Defeated enemies speed up the formation within the wave.
    const kills = initialCount - this.#enemies.length;
    const speed =
      formation.initialSpeedPerTick +
      this.#difficulty.speed +
      kills * formation.speedGainPerKill;
    const displacement = this.#heading * speed;
    // Compare the next center against bounds inset by half the hitbox width.
    // This turns the formation before any surviving enemy would move offscreen.
    const atEdge = this.#enemies.some(
      ({ x }) =>
        x + displacement < halfWidth ||
        x + displacement > field.width - halfWidth,
    );
    // A turn consumes one tick of vertical motion before horizontal travel resumes.
    if (atEdge) this.#heading *= -1;
    for (const enemy of this.#enemies) {
      if (atEdge) enemy.y += formation.descentDistance;
      else enemy.x += displacement;
    }
    const breached = this.#enemies.some(
      ({ y }) => y + halfHeight >= defenseLineY,
    );
    if (!breached) this.advanceBeat(tick, speed, emit);
    return breached;
  }

  /** Advance the soundtrack phase by the formation’s pace in pixels per tick. */
  private advanceBeat(tick: number, speedPerTick: number, emit?: EventSink) {
    // Count nominal travel at turns too so the beat keeps its tempo on descent.
    this.#beatProgress += speedPerTick;
    if (this.#beatProgress < formation.pixelsPerBeat) return;
    this.#beatProgress -= formation.pixelsPerBeat;
    emit?.({ type: "formation-step", tick });
  }

  /** Return a shot from the lowest enemy of a random column when due. */
  fireIfDue(tick: number, random: RandomSource): Projectile | undefined {
    if (tick !== this.#nextFireTick || !this.#enemies.length) return;
    const candidates = lowestSurvivors(this.#enemies);
    const shooter = candidates[Math.floor(random() * candidates.length)];
    if (!shooter)
      throw new Error(
        "Expected a surviving shooter and random sample in [0, 1)",
      );
    const { minIntervalTicks, maxIntervalTicks } = fireTiming;
    // Include both ends of the interval. The wave reduction shifts the whole range
    // earlier while keeping the same amount of variation between shots.
    const intervalCount = maxIntervalTicks - minIntervalTicks + 1;
    this.#nextFireTick =
      tick +
      minIntervalTicks -
      this.#difficulty.fireReduction +
      Math.floor(random() * intervalCount);
    return { x: shooter.x, y: shooter.y + halfHeight, owner: "enemy" };
  }
}
