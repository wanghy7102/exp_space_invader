import { enemyPoints, extraLifeScore } from "../config/scoring";
import type { EnemyType } from "./combat";

/** Own points and the one-time extra-life threshold for a run. */
export class Score {
  #total = 0;

  /** Read the accumulated points. */
  get total() {
    return this.#total;
  }

  /** Add points and report whether the total crossed the extra-life threshold. */
  add(points: number): boolean {
    const previous = this.#total;
    this.#total += points;
    return previous < extraLifeScore && this.#total >= extraLifeScore;
  }

  /** Record an enemy defeat and report whether its points earned an extra life. */
  recordKill(type: EnemyType): boolean {
    return this.add(enemyPoints[type]);
  }
}
