import { simulation } from "../config/gameplay";
import { createRun, simulateTick, type Run } from "../systems/combat";

import type { GameEvent } from "../entities/events";
import type { PlayerInput } from "../entities/combat";
import type { RandomSource } from "../utils/random";

export type Mode = "ready" | "paused" | Run["status"];

export class GameSession {
  onTick?: (events: readonly GameEvent[]) => void;
  onModeChange?: (mode: Mode) => void;
  run = createRun();
  private overlay: "ready" | "paused" | null = "ready";
  private elapsedMs = 0;
  private random = Math.random;
  /** Receive a factory that supplies randomness for each fresh run. */
  constructor(private readonly createRandom: () => RandomSource) {}
  /** Expose the active overlay or the underlying run status. */
  get mode(): Mode {
    return this.overlay ?? this.run.status;
  }

  /** Resume a paused run or initialize a fresh run and random sequence. */
  startOrResume() {
    if (this.mode === "playing") return;
    if (this.mode !== "paused") {
      this.run = createRun();
      this.random = this.createRandom();
    }
    this.overlay = null;
    this.onModeChange?.(this.mode);
  }

  /** Freeze the simulation and discard the partial tick left over from the last frame. */
  pause() {
    if (this.mode !== "playing") return;
    this.overlay = "paused";
    this.elapsedMs = 0;
    this.onModeChange?.(this.mode);
  }

  /** Use elapsed frame time to advance the session by whole simulation ticks. */
  advance(deltaMs: number, readInput: () => PlayerInput) {
    if (this.mode !== "playing") return;
    // Bound catch-up after a stall. Only consume a fire press when a tick runs.
    this.elapsedMs += Math.min(deltaMs, simulation.maxFrameMs);
    // Keep leftover time so display frames of different lengths produce the same fixed steps.
    while (this.elapsedMs >= simulation.tickDurationMs) {
      this.elapsedMs -= simulation.tickDurationMs;
      const events: GameEvent[] = [];
      simulateTick(this.run, readInput(), this.random, (event) =>
        events.push(event),
      );
      this.onTick?.(events);
      if (this.run.status !== "playing") {
        this.elapsedMs = 0;
        this.onModeChange?.(this.mode);
        break;
      }
    }
  }
}
