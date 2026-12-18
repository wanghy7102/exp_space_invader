import { enemyPoints, extraLifeScore } from "../config/scoring";
import type { EnemyType, Run } from "../entities/combat";

type ScoreState = Pick<Run, "score" | "player">;

/** Add points and report whether crossing the threshold awarded an extra life. */
export function awardPoints(run: ScoreState, points: number) {
  const previousScore = run.score;
  run.score += points;
  const earnedLife =
    previousScore < extraLifeScore && run.score >= extraLifeScore;
  if (earnedLife) run.player.grantLife();
  return earnedLife;
}

/** Award points for the defeated enemy’s type and report whether they earned a life. */
export function awardEnemyKill(run: ScoreState, type: EnemyType) {
  return awardPoints(run, enemyPoints[type]);
}
