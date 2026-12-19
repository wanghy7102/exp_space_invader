import { Score } from "../entities/Score";
import type { EventSink } from "../entities/events";
import { Player } from "../entities/Player";
import { EnemyFormation } from "../entities/EnemyFormation";
import type { PlayerInput, Run } from "../entities/combat";
import type { RandomSource } from "../utils/random";
import { BonusFlight } from "../entities/BonusFlight";
import { createBunkers } from "./bunkers";
import { advanceProjectiles, firePlayerProjectile } from "./projectiles";

export type { Run } from "../entities/combat";

const startingWave = 1;

/** Initialize a new run with a full formation, intact cover, and a fresh score. */
export function createRun(): Run {
  const score = new Score();
  return {
    player: new Player(),
    formation: new EnemyFormation(startingWave, 0, score),
    projectiles: [],
    tick: 0,
    status: "playing",
    wave: startingWave,
    score,
    bunkers: createBunkers(),
    bonusFlight: new BonusFlight(),
  };
}

/** Reset the formation, cover, and shots while carrying the player’s run forward. */
function beginNextWave(run: Run) {
  run.wave++;
  run.formation = new EnemyFormation(run.wave, run.tick, run.score);
  run.projectiles = [];
  run.bunkers = createBunkers();
  run.bonusFlight = new BonusFlight();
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
  run.player.move(input.direction);
  if (run.formation.advance(run.tick, emit)) run.status = "lost";
  if (hasEnded(run, emit)) return;

  for (const bunker of run.bunkers) bunker.erode(run.formation.enemies);
  if (input.fire) firePlayerProjectile(run, emit);
  run.bonusFlight.advance(run.tick, random);
  advanceProjectiles(run, random, emit);

  // Losing the last life takes precedence over clearing the formation.
  if (hasEnded(run, emit)) return;
  if (!run.formation.enemies.length) beginNextWave(run);
  else {
    const shot = run.formation.fireIfDue(run.tick, random);
    if (shot) run.projectiles.push(shot);
  }
}

/** Report an ending caused by the current tick. */
function hasEnded(run: Run, emit?: EventSink) {
  if (run.status === "playing") return false;
  emit?.({ type: "game-over", tick: run.tick });
  return true;
}
