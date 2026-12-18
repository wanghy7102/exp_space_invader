import { enemyPoints, extraLifeScore } from "../config/scoring";
import type { EnemyType, Run } from "../entities/combat";

type ScoreState = Pick<Run, "score" | "lives">;

export function awardPoints(run: ScoreState, points: number) {
  const previousScore = run.score;
  run.score += points;
  if (previousScore < extraLifeScore && run.score >= extraLifeScore) {
    run.lives++;
  }
}

export function awardEnemyKill(run: ScoreState, type: EnemyType) {
  awardPoints(run, enemyPoints[type]);
}
