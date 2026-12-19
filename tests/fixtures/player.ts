import { player as rules } from "../../src/config/gameplay";
import type { Run } from "../../src/entities/combat";

/** Set up a vulnerable last ship by applying two hits at legal tick boundaries. */
export function putPlayerOnLastLife(run: Run) {
  run.player.takeHit(run.tick);
  run.tick += rules.respawnProtectionTicks;
  run.player.takeHit(run.tick);
  // The next simulation tick will be the first tick outside protection.
  run.tick += rules.respawnProtectionTicks - 1;
}

/** Expose comparable run state while leaving nested collections shared with the run. */
export function readRunState(run: Run) {
  const { player, formation, bunkers, bonusFlight, score, ...state } = run;
  return {
    ...state,
    score: score.total,
    bonus: bonusFlight.craft,
    nextBonusTick: bonusFlight.nextSpawnTick,
    bunkers: bunkers.map((bunker) => bunker.cells),
    enemies: formation.enemies,
    nextFireTick: formation.nextFireTick,
    player: {
      x: player.x,
      y: player.y,
      lives: player.lives,
      protected: player.isProtected(run.tick),
    },
  };
}
