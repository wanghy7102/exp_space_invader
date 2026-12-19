import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, PlayerInput } from "../events/types";
import type { RandomSource } from "../utils/random";

const startingWave = 1;

/** Schedule each tick's ordered phases and decide run loss versus wave progression. */
export class TickScheduler {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #tick = 0;
  #wave = startingWave;
  #status: "playing" | "lost" = "playing";
  #formationCleared = false;
  #gameOverEmitted = false;

  /** Register scheduler handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", ({ wave, tick }) => this.reset(wave, tick)),
      loop.on("wave-started", ({ wave, tick }) => {
        this.#wave = wave;
        this.#tick = tick;
        this.#formationCleared = false;
      }),
      loop.on("advance", ({ input, random }) => this.queueTick(input, random)),
      loop.on("defense-breached", ({ tick }) => this.abortOnBreach(tick)),
      loop.on("enemy-destroyed", ({ remaining }) => {
        if (remaining === 0) this.#formationCleared = true;
      }),
      loop.on("player-out-of-lives", () => {
        this.#status = "lost";
      }),
      loop.on("phase:finalize", ({ tick, random }) =>
        this.finalize(tick, random),
      ),
      loop.on("render-requested", ({ reducedMotion }) =>
        this.#loop.emitPhases(
          { type: "render:begin", tick: this.#tick, reducedMotion },
          { type: "render:entities", tick: this.#tick, reducedMotion },
          { type: "render:end" },
        ),
      ),
    ]);
  }

  /** Remove all scheduler handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Reset tick counter, wave number, and outcome flags for a fresh run. */
  private reset(wave: number, tick: number): void {
    this.#wave = wave;
    this.#tick = tick;
    this.#status = "playing";
    this.#formationCleared = false;
    this.#gameOverEmitted = false;
  }

  /** Enqueue the ordered tick phases so registration order never defines game rules. */
  private queueTick(input: PlayerInput, random: RandomSource): void {
    if (this.#status !== "playing") return;
    const tick = ++this.#tick;
    this.#loop.emitPhases(
      { type: "phase:move", tick, input },
      { type: "phase:player-fire", tick, input },
      { type: "phase:bonus-advance", tick, random },
      // Player shots resolve completely before enemy shots move so an earned extra life applies this tick.
      { type: "phase:player-shots", tick, random },
      { type: "phase:resolve-player-shots", tick, random },
      { type: "phase:enemy-shots", tick },
      { type: "phase:resolve-enemy-shots", tick },
      { type: "phase:cleanup-shots", tick },
      { type: "phase:finalize", tick, random },
    );
  }

  /** Stop the remaining phases of the current tick and end the run on a defense breach. */
  private abortOnBreach(tick: number): void {
    if (this.#status === "lost") return;
    this.#status = "lost";
    this.#gameOverEmitted = true;
    this.#loop.clearPhases();
    this.#loop.emit({ type: "game-over", tick });
  }

  /** Give a lethal hit priority over a cleared wave, then schedule enemy return fire. */
  private finalize(tick: number, random: RandomSource): void {
    if (this.#status === "lost") {
      if (!this.#gameOverEmitted) {
        this.#gameOverEmitted = true;
        this.#loop.emit({ type: "game-over", tick });
      }
      return;
    }
    if (this.#formationCleared) {
      this.#wave++;
      this.#formationCleared = false;
      this.#loop.emit({ type: "wave-started", wave: this.#wave, tick });
      return;
    }
    this.#loop.emit({ type: "enemy-fire-phase", tick, random });
  }
}
