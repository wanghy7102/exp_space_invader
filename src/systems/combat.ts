import { field } from "../config/display";
import { player, fireTiming } from "../config/gameplay";
import type { PlayerInput, Run } from "../entities/combat";
import {
  advanceFormation,
  createFormation,
  fireEnemyProjectile,
} from "./formation";
import { advanceProjectiles, firePlayerProjectile } from "./projectiles";

export type { Run } from "../entities/combat";

export function createRun(): Run {
  return {
    playerX: field.width / 2,
    enemies: createFormation(),
    projectiles: [],
    tick: 0,
    status: "playing",
    heading: 1,
    nextEnemyFireTick: fireTiming.initialDelayTicks,
  };
}

function movePlayer(run: Run, direction: number) {
  const halfWidth = player.width / 2;
  const targetX = run.playerX + direction * player.speedPerTick;
  run.playerX = Math.max(halfWidth, Math.min(field.width - halfWidth, targetX));
}

// Fire is a press event. Player shots move immediately, enemy shots on the next tick.
export function simulateTick(
  run: Run,
  input: PlayerInput,
  random: () => number,
) {
  if (run.status !== "playing") return;
  run.tick++;
  movePlayer(run, input.direction);
  advanceFormation(run);
  if (run.status !== "playing") return;
  if (input.fire) firePlayerProjectile(run);
  advanceProjectiles(run);
  // A lethal hit takes precedence over a simultaneous final kill.
  if (run.status !== "playing") return;
  if (!run.enemies.length) run.status = "won";
  else if (run.tick === run.nextEnemyFireTick) fireEnemyProjectile(run, random);
}
