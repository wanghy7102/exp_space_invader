import type { EventSink } from "../entities/events";
import { field } from "../config/display";
import {
  player,
  enemy as enemySize,
  projectile,
  defenseLineY,
} from "../config/gameplay";
import type { Point, Run, Projectile } from "../entities/combat";
import type { RandomSource } from "../utils/random";
import { hitBonus } from "./bonus";
import { hitBunker } from "./bunkers";
import { awardEnemyKill } from "./scoring";

/** Fire upward from the ship if the previous player shot is gone. */
export function firePlayerProjectile(run: Run, emit?: EventSink) {
  if (run.projectiles.some((shot) => shot.owner === "player")) return;
  run.projectiles.push({ x: run.playerX, y: defenseLineY, owner: "player" });
  emit?.({ type: "player-fired", x: run.playerX, y: defenseLineY });
}

/** Check whether a projectile’s center is inside the target hitbox, including its edges. */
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

/** Remove and score the first enemy hit by the player shot. */
function hitFormation(run: Run, shot: Projectile, emit?: EventSink) {
  const index = run.enemies.findIndex((enemy) => hits(shot, enemy, enemySize));
  if (index === -1) return false;
  const [defeated] = run.enemies.splice(index, 1);
  if (!defeated) return false;
  const earnedLife = awardEnemyKill(run, defeated.type);
  emit?.({ type: "enemy-destroyed", x: defeated.x, y: defeated.y });
  if (earnedLife) emit?.({ type: "extra-life", tick: run.tick });
  return true;
}

/** Absorb a shot that hits the player and deduct a life if the ship is vulnerable. */
function hitPlayer(run: Run, shot: Projectile, emit?: EventSink) {
  if (!hits(shot, { x: run.playerX, y: player.centerY }, player)) return false;
  // The deadline is exclusive. Protection also absorbs subsequent hits within the same tick.
  if (run.tick < run.protectedUntilTick || run.status === "lost") return true;
  run.lives--;
  emit?.({ type: "ship-hit", x: run.playerX, y: player.centerY });
  if (run.lives === 0) run.status = "lost";
  else run.protectedUntilTick = run.tick + player.respawnProtectionTicks;
  return true;
}

/** Advance shots by one tick, resolve their impacts, and retain shots still in play. */
export function advanceProjectiles(
  run: Run,
  random: RandomSource,
  emit?: EventSink,
) {
  const survivors: Projectile[] = [];
  // Resolve player shots first so scoring in this tick can award a life before damage.
  const playerShots = run.projectiles.filter((shot) => shot.owner === "player");
  const enemyShots = run.projectiles.filter((shot) => shot.owner === "enemy");
  for (const shot of [...playerShots, ...enemyShots]) {
    const fromY = shot.y;
    shot.y +=
      shot.owner === "player"
        ? -projectile.playerSpeedPerTick
        : projectile.enemySpeedPerTick;
    if (hitBunker(run.bunkers, shot.x, fromY, shot.y, emit)) continue;
    const hit =
      shot.owner === "player"
        ? hitFormation(run, shot, emit) || hitBonus(run, shot, random, emit)
        : hitPlayer(run, shot, emit);
    if (!hit && shot.y >= 0 && shot.y < field.height) survivors.push(shot);
  }
  run.projectiles = survivors;
}
