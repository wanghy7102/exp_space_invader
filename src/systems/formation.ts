import { field } from "../config/display";
import {
  enemy as enemySize,
  formation,
  defenseLineY,
  fireTiming,
} from "../config/gameplay";
import type { Enemy, Run } from "../entities/combat";

const initialCount = formation.rows.length * formation.columns;
const halfWidth = enemySize.width / 2;
const halfHeight = enemySize.height / 2;

export function createFormation(): Enemy[] {
  return formation.rows.flatMap((type, row) =>
    Array.from({ length: formation.columns }, (_, column) => ({
      type,
      x: formation.startX + column * formation.columnSpacing,
      y: formation.startY + row * formation.rowSpacing,
    })),
  );
}

export function advanceFormation(run: Run) {
  const kills = initialCount - run.enemies.length;
  const speed =
    formation.initialSpeedPerTick + kills * formation.speedGainPerKill;
  const displacement = run.heading * speed;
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
}

function lowestSurvivors(enemies: Enemy[]) {
  // Every survivor in a column receives the same horizontal displacement.
  const byColumn = new Map<number, Enemy>();
  for (const enemy of enemies) {
    const current = byColumn.get(enemy.x);
    if (!current || enemy.y > current.y) byColumn.set(enemy.x, enemy);
  }
  return Array.from(byColumn.values());
}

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
  const intervalCount = maxIntervalTicks - minIntervalTicks + 1;
  run.nextEnemyFireTick =
    run.tick + minIntervalTicks + Math.floor(random() * intervalCount);
}
