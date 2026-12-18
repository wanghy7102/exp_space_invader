import { field } from "../config/display";
import {
  player,
  enemy as enemySize,
  projectile,
  defenseLineY,
} from "../config/gameplay";
import type { Point, Run, Projectile } from "../entities/combat";

export function firePlayerProjectile(run: Run) {
  if (run.projectiles.some((shot) => shot.owner === "player")) return;
  run.projectiles.push({ x: run.playerX, y: defenseLineY, owner: "player" });
}

// Projectile centers count as hits on any edge of the target hitbox.
function hits(
  shot: Projectile,
  target: Point,
  size: { width: number; height: number },
) {
  return (
    Math.abs(target.x - shot.x) <= size.width / 2 &&
    Math.abs(target.y - shot.y) <= size.height / 2
  );
}

function resolveHit(run: Run, shot: Projectile): boolean {
  if (shot.owner === "player") {
    const index = run.enemies.findIndex((enemy) =>
      hits(shot, enemy, enemySize),
    );
    if (index === -1) return false;
    run.enemies.splice(index, 1);
    return true;
  }
  if (!hits(shot, { x: run.playerX, y: player.centerY }, player)) return false;
  run.status = "lost";
  return true;
}

export function advanceProjectiles(run: Run) {
  const survivors: Projectile[] = [];
  for (const shot of run.projectiles) {
    shot.y +=
      shot.owner === "player"
        ? -projectile.playerSpeedPerTick
        : projectile.enemySpeedPerTick;
    if (resolveHit(run, shot)) continue;
    if (shot.y >= 0 && shot.y < field.height) survivors.push(shot);
  }
  run.projectiles = survivors;
}
