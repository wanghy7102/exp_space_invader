import { simulation } from "../config/gameplay";
import { EventLoop, type Unsubscribe } from "../events/EventLoop";
import type {
  GameEventLoop,
  GameEventMap,
  Mode,
  PlayerInput,
} from "../events/types";
import type { RandomSource } from "../utils/random";

const startingWave = 1;
const startingTick = 0;

/** Own session mode transitions, fixed time steps, and randomness injection. */
export class GameSession {
  readonly loop: GameEventLoop;
  readonly #createRandom: () => RandomSource;
  readonly #unsubscribe: Unsubscribe;
  #mode: Mode = "ready";
  #elapsedMs = 0;
  #random: RandomSource = Math.random;

  /** Connect the session to an event loop and listen for run termination. */
  constructor(
    createRandom: () => RandomSource,
    loop: GameEventLoop = new EventLoop<GameEventMap>(),
  ) {
    this.#createRandom = createRandom;
    this.loop = loop;
    this.#unsubscribe = loop.on("game-over", () => {
      if (this.#mode !== "playing") return;
      this.#mode = "lost";
      this.#elapsedMs = 0;
      this.loop.emit({ type: "mode-changed", mode: "lost" });
    });
  }

  /** Read the active session mode. */
  get mode(): Mode {
    return this.#mode;
  }

  /** Initialize adapters and entities once all listeners have connected. */
  boot(): void {
    this.loop.emit({ type: "session-boot" });
    this.loop.emit({
      type: "run-started",
      wave: startingWave,
      tick: startingTick,
    });
    this.loop.emit({ type: "mode-changed", mode: "ready" });
  }

  /** Abandon the current run and restore the title screen's initial world. */
  returnToTitle(): void {
    if (this.#mode !== "paused" && this.#mode !== "lost") return;
    this.#mode = "ready";
    this.#elapsedMs = 0;
    this.loop.emit({
      type: "run-started",
      wave: startingWave,
      tick: startingTick,
    });
    this.loop.emit({ type: "mode-changed", mode: "ready" });
  }

  /** Resume a paused run or start a fresh run with a reset random sequence. */
  startOrResume(): void {
    if (this.#mode === "playing") return;
    if (this.#mode !== "paused") {
      this.#random = this.#createRandom();
      this.loop.emit({
        type: "run-started",
        wave: startingWave,
        tick: startingTick,
      });
    }
    this.#mode = "playing";
    this.loop.emit({ type: "mode-changed", mode: "playing" });
  }

  /** Freeze active play and discard any leftover partial tick time. */
  pause(): void {
    if (this.#mode !== "playing") return;
    this.#mode = "paused";
    this.#elapsedMs = 0;
    this.loop.emit({ type: "mode-changed", mode: "paused" });
  }

  /** Convert elapsed frame time into fixed-step advance events. */
  advance(deltaMs: number, readInput: () => PlayerInput): void {
    if (this.#mode !== "playing") return;
    // Bound catch-up after a stall. Only consume a fire press when a tick runs.
    this.#elapsedMs += Math.min(deltaMs, simulation.maxFrameMs);
    // Keep leftover time so display frames of different lengths produce the same fixed steps.
    while (
      this.#elapsedMs >= simulation.tickDurationMs &&
      this.#mode === "playing"
    ) {
      this.#elapsedMs -= simulation.tickDurationMs;
      this.loop.emit({
        type: "advance",
        input: readInput(),
        random: this.#random,
      });
    }
  }

  /** Remove session listeners from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }
}
