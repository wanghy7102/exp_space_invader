import type { EventSink } from "../entities/events";
import { field } from "../config/display";
import {
  enemy as enemySize,
  formation,
  defenseLineY,
  fireTiming,
  difficultyCaps,
} from "../config/gameplay";
import type { Enemy, Run } from "../entities/combat";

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

/** Lay out a fresh formation at the specified wave’s starting depth. */
export function createFormation(wave: number): Enemy[] {
  const startY = formation.startY + waveDifficulty(wave).depth;
  return formation.rows.flatMap((type, row) =>
    Array.from({ length: formation.columns }, (_, column) => ({
      type,
      x: formation.startX + column * formation.columnSpacing,
      y: startY + row * formation.rowSpacing,
    })),
  );
}

/** Move the formation as a group and end the run if it reaches the defense line. */
export function advanceFormation(run: Run, emit?: EventSink) {
  // The wave bonus sets the starting pace. Defeated enemies speed up the formation within the wave.
  const kills = initialCount - run.enemies.length;
  const speed =
    formation.initialSpeedPerTick +
    waveDifficulty(run.wave).speed +
    kills * formation.speedGainPerKill;
  const displacement = run.heading * speed;
  // Compare the next center against bounds inset by half the hitbox width.
  // This turns the formation before any surviving enemy would move offscreen.
  const atEdge = run.enemies.some(
    ({ x }) =>
      x + displacement < halfWidth ||
      x + displacement > field.width - halfWidth,
  );
  // A turn consumes one tick of vertical motion before horizontal travel resumes.
  if (atEdge) run.heading *= -1;
  for (const enemy of run.enemies) {
    if (atEdge) enemy.y += formation.descentDistance;
    else enemy.x += displacement;
    if (enemy.y + halfHeight >= defenseLineY) run.status = "lost";
  }
  if (run.status === "playing") advanceFormationBeat(run, speed, emit);
}

/** Advance the soundtrack phase by the formation’s pace in pixels per tick. */
function advanceFormationBeat(
  run: Run,
  speedPerTick: number,
  emit?: EventSink,
) {
  // Count nominal travel at turns too so the beat keeps its tempo on descent.
  run.formationBeatProgress += speedPerTick;
  if (run.formationBeatProgress < formation.pixelsPerBeat) return;
  run.formationBeatProgress -= formation.pixelsPerBeat;
  emit?.({ type: "formation-step", tick: run.tick });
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

/** Choose an occupied column, fire from its lowest enemy, and schedule the next shot. */
export function fireEnemyProjectile(run: Run, random: () => number) {
  const candidates = lowestSurvivors(run.enemies);
  const shooter = candidates[Math.floor(random() * candidates.length)];
  if (!shooter)
    throw new Error("Expected a surviving shooter and random sample in [0, 1)");
  run.projectiles.push({
    x: shooter.x,
    y: shooter.y + halfHeight,
    owner: "enemy",
  });
  const { minIntervalTicks, maxIntervalTicks } = fireTiming;
  // Include both ends of the interval. The wave reduction shifts the whole range
  // earlier while keeping the same amount of variation between shots.
  const intervalCount = maxIntervalTicks - minIntervalTicks + 1;
  run.nextEnemyFireTick =
    run.tick +
    minIntervalTicks -
    waveDifficulty(run.wave).fireReduction +
    Math.floor(random() * intervalCount);
}
