import { field } from "../config/display";
import {
  defenseLineY,
  enemy as enemySize,
  ticksPerSecond,
} from "../config/gameplay";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type {
  EnemySnapshot,
  EnemyType,
  GameEventLoop,
  Point,
} from "../events/types";
import type { RandomSource } from "../utils/random";

type FormationEnemy = EnemySnapshot & { readonly id: number };

const formation = {
  columns: 8,
  rows: [
    "commander",
    "fighter",
    "fighter",
    "scout",
    "scout",
  ] as const satisfies readonly EnemyType[],
  startX: 65,
  startY: 104,
  columnSpacing: 50,
  rowSpacing: 44,
  initialSpeedPerTick: 0.375,
  speedGainPerKill: 1 / 32,
  descentDistance: 18,
  pixelsPerBeat: 18,
} as const;

const fireTiming = {
  waveOneOpeningDelayTicks: Math.round(1.8 * ticksPerSecond),
  initialDelayTicks: 72,
  minIntervalTicks: 36,
  maxIntervalTicks: 72,
} as const;

// Wave 1 uses base values. Caps settle at Wave 7 (depth, fire) and Wave 9 (speed)
// so capped waves remain fast and bunker-threatening while still clearable under realistic play.
const difficultyCaps = {
  depth: { increasePerWave: 10, maximumIncrease: 60 },
  speed: { increasePerWave: 0.06, maximumIncrease: 0.48 },
  fire: { reductionPerWave: 3, maximumReduction: 18 },
} as const;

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

/** Lay out a fresh formation using the wave's vertical offset in logical pixels. */
function layoutEnemies(depth: number): EnemySnapshot[] {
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
function lowestSurvivors(enemies: FormationEnemy[]) {
  // Column members share the same x coordinate because they move together.
  // Larger y is lower on screen. Keep one shooter per occupied column.
  const byColumn = new Map<number, FormationEnemy>();
  for (const enemy of enemies) {
    const current = byColumn.get(enemy.x);
    if (!current || enemy.y > current.y) byColumn.set(enemy.x, enemy);
  }
  return Array.from(byColumn.values());
}

/** Check a projectile center against an enemy's centered hitbox, including edges. */
function touchesEnemy(point: Point, enemy: FormationEnemy) {
  return (
    Math.abs(enemy.x - point.x) <= halfWidth &&
    Math.abs(enemy.y - point.y) <= halfHeight
  );
}

/** Own surviving enemies and the timing of their movement, rhythm, and shots. */
export class EnemyFormation {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #enemies: FormationEnemy[] = [];
  #difficulty = waveDifficulty(1);
  #heading = 1;
  #beatProgress = 0;
  #nextFireTick: number = fireTiming.waveOneOpeningDelayTicks;
  #nextId = 1;

  /** Register formation handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", ({ wave, tick }) => this.reset(wave, tick)),
      loop.on("wave-started", ({ wave, tick, enemies }) =>
        this.reset(wave, tick, enemies),
      ),
      loop.on("phase:move", ({ tick }) => this.move(tick)),
      loop.on("shot-swept", (event) => this.checkShot(event)),
      loop.on("enemy-struck", ({ enemyId, tick }) =>
        this.destroyEnemy(enemyId, tick),
      ),
      loop.on("enemy-fire-phase", ({ tick, random }) =>
        this.fireIfDue(tick, random),
      ),
      loop.on("render:entities", () => this.emitDraw()),
    ]);
  }

  /** Remove all formation handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Rebuild the formation for a wave, optionally using a supplied layout. */
  private reset(
    wave: number,
    startTick: number,
    customEnemies?: readonly EnemySnapshot[],
  ): void {
    this.#difficulty = waveDifficulty(wave);
    const source = customEnemies ?? layoutEnemies(this.#difficulty.depth);
    this.#enemies = source.map((enemy) => ({ ...enemy, id: this.#nextId++ }));
    this.#heading = 1;
    this.#beatProgress = 0;
    const openingDelay =
      wave === 1
        ? fireTiming.waveOneOpeningDelayTicks
        : fireTiming.initialDelayTicks - this.#difficulty.fireReduction;
    this.#nextFireTick = startTick + openingDelay;
    this.#loop.emit({
      type: "enemy-count-changed",
      count: this.#enemies.length,
    });
  }

  /** Move the formation, emit erosion snapshots, or signal a defense line breach. */
  private move(tick: number): void {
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
    if (this.#enemies.some(({ y }) => y + halfHeight >= defenseLineY)) {
      this.#loop.emit({ type: "defense-breached", tick });
      return;
    }
    this.#loop.emit({
      type: "formation-moved",
      enemies: this.#enemies.map(({ type, x, y }) => ({ type, x, y })),
    });
    this.advanceBeat(tick, speed);
  }

  /** Advance the soundtrack phase by the formation's pace in pixels per tick. */
  private advanceBeat(tick: number, speedPerTick: number): void {
    // Count nominal travel at turns too so the beat keeps its tempo on descent.
    this.#beatProgress += speedPerTick;
    if (this.#beatProgress < formation.pixelsPerBeat) return;
    this.#beatProgress -= formation.pixelsPerBeat;
    this.#loop.emit({ type: "formation-step", tick });
  }

  /** Report the first surviving enemy touched by a player shot. */
  private checkShot(event: {
    shotId: number;
    owner: "player" | "enemy";
    x: number;
    toY: number;
  }): void {
    if (event.owner !== "player") return;
    const target = this.#enemies.find((enemy) =>
      touchesEnemy({ x: event.x, y: event.toY }, enemy),
    );
    if (!target) return;
    this.#loop.emit({
      type: "impact-candidate",
      shotId: event.shotId,
      kind: "enemy",
      enemyId: target.id,
    });
  }

  /** Remove a confirmed target and report both defeat and updated survivor count. */
  private destroyEnemy(enemyId: number, tick: number): void {
    const index = this.#enemies.findIndex((enemy) => enemy.id === enemyId);
    if (index < 0) return;
    const [enemy] = this.#enemies.splice(index, 1);
    if (!enemy) return;
    this.#loop.emit({
      type: "enemy-destroyed",
      enemyType: enemy.type,
      x: enemy.x,
      y: enemy.y,
      remaining: this.#enemies.length,
      tick,
    });
    this.#loop.emit({
      type: "enemy-count-changed",
      count: this.#enemies.length,
    });
  }

  /** Fire from the lowest enemy of a random occupied column when scheduled. */
  private fireIfDue(tick: number, random: RandomSource): void {
    if (tick !== this.#nextFireTick || !this.#enemies.length) return;
    const candidates = lowestSurvivors(this.#enemies);
    const shooter = candidates[Math.floor(random() * candidates.length)];
    if (!shooter) {
      throw new Error(
        "Expected a surviving shooter and random sample in [0, 1)",
      );
    }
    const { minIntervalTicks, maxIntervalTicks } = fireTiming;
    // Include both ends of the interval. The wave reduction shifts the whole range
    // earlier while keeping the same amount of variation between shots.
    const intervalCount = maxIntervalTicks - minIntervalTicks + 1;
    this.#nextFireTick =
      tick +
      minIntervalTicks -
      this.#difficulty.fireReduction +
      Math.floor(random() * intervalCount);
    this.#loop.emit({
      type: "enemy-shot-fired",
      x: shooter.x,
      y: shooter.y + halfHeight,
    });
  }

  /** Emit a draw event for every surviving enemy in formation order. */
  private emitDraw(): void {
    for (const enemy of this.#enemies) {
      this.#loop.emit({
        type: "draw-sprite",
        layer: "enemy",
        name: enemy.type,
        x: enemy.x,
        y: enemy.y,
      });
    }
  }
}
