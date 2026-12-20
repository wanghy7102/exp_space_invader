import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { EnemyType, GameEventLoop } from "../events/types";

const enemyPoints = {
  commander: 30,
  fighter: 20,
  scout: 10,
} as const satisfies Record<EnemyType, number>;

const extraLifeScore = 1500;

/** Own the run's score total and the one-time extra-life threshold. */
export class Score {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #total = 0;

  /** Register score handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => {
        this.#total = 0;
        this.#loop.emit({ type: "score-changed", total: 0 });
      }),
      loop.on("enemy-destroyed", ({ enemyType, tick }) =>
        this.award(enemyPoints[enemyType], tick),
      ),
      loop.on("bonus-destroyed", ({ points, tick }) =>
        this.award(points, tick),
      ),
      loop.on("points-awarded", ({ points, tick }) => this.award(points, tick)),
    ]);
  }

  /** Remove all score handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Add points, publish the updated total, and grant the one-time extra life. */
  private award(points: number, tick: number): void {
    const previous = this.#total;
    this.#total += points;
    this.#loop.emit({ type: "score-changed", total: this.#total });
    if (previous < extraLifeScore && this.#total >= extraLifeScore) {
      this.#loop.emit({ type: "extra-life", tick });
    }
  }
}
