import { enemyPoints, extraLifeScore } from "../config/scoring";
import type { EnemyType, Run } from "../entities/combat";

type ScoreState = Pick<Run, "score" | "lives">;

/** Add points and award one extra life when the total first reaches the threshold. */
export function awardPoints(run: ScoreState, points: number) {
  const previousScore = run.score;
  run.score += points;
  if (previousScore < extraLifeScore && run.score >= extraLifeScore) {
    run.lives++;
  }
}

/** Award points for the defeated enemy’s type. */
export function awardEnemyKill(run: ScoreState, type: EnemyType) {
  awardPoints(run, enemyPoints[type]);
}
