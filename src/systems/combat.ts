import type { EventSink } from "../entities/events";
import { field } from "../config/display";
import { player, fireTiming } from "../config/gameplay";
import type { PlayerInput, Run } from "../entities/combat";
import type { RandomSource } from "../utils/random";
import { advanceBonus } from "./bonus";
import { createBunkers, erodeBunkers } from "./bunkers";
import {
  advanceFormation,
  createFormation,
  fireEnemyProjectile,
  waveDifficulty,
} from "./formation";
import { advanceProjectiles, firePlayerProjectile } from "./projectiles";

export type { Run } from "../entities/combat";

const startingWave = 1;

/** Initialize a new run with a full formation, intact cover, and a fresh score. */
export function createRun(): Run {
  return {
    playerX: field.width / 2,
    enemies: createFormation(startingWave),
    projectiles: [],
    tick: 0,
    status: "playing",
    heading: 1,
    formationBeatProgress: 0,
    nextEnemyFireTick: fireTiming.initialDelayTicks,
    wave: startingWave,
    score: 0,
    lives: player.startingLives,
    protectedUntilTick: 0,
    bunkers: createBunkers(),
    bonus: null,
    nextBonusTick: 0,
  };
}

/** Reset the formation, cover, and shots while carrying the player’s run forward. */
function beginNextWave(run: Run) {
  run.wave++;
  run.enemies = createFormation(run.wave);
  run.heading = 1;
  run.formationBeatProgress = 0;
  run.projectiles = [];
  run.bunkers = createBunkers();
  run.bonus = null;
  run.nextBonusTick = 0;
  run.nextEnemyFireTick =
    run.tick +
    fireTiming.initialDelayTicks -
    waveDifficulty(run.wave).fireReduction;
}

/** Apply one tick of movement and keep the entire ship inside the field. */
function movePlayer(run: Run, direction: number) {
  const halfWidth = player.width / 2;
  const targetX = run.playerX + direction * player.speedPerTick;
  run.playerX = Math.max(halfWidth, Math.min(field.width - halfWidth, targetX));
}

/** Apply one tick of input, movement, firing, and outcome checks in game order. */
export function simulateTick(
  run: Run,
  input: PlayerInput,
  random: RandomSource,
  emit?: EventSink,
) {
  if (run.status !== "playing") return;
  run.tick++;
  movePlayer(run, input.direction);
  advanceFormation(run, emit);
  if (hasEnded(run, emit)) return;

  erodeBunkers(run.bunkers, run.enemies);
  if (input.fire) firePlayerProjectile(run, emit);
  advanceBonus(run, random);
  advanceProjectiles(run, random, emit);

  // Losing the last life takes precedence over clearing the formation.
  if (hasEnded(run, emit)) return;
  if (!run.enemies.length) beginNextWave(run);
  else if (run.tick === run.nextEnemyFireTick) fireEnemyProjectile(run, random);
}

/** Report an ending caused by the current tick. */
function hasEnded(run: Run, emit?: EventSink) {
  if (run.status === "playing") return false;
  emit?.({ type: "game-over", tick: run.tick });
  return true;
}
