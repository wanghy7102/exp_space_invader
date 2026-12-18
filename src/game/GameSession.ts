import { simulation } from "../config/gameplay";
import { createRun, simulateTick, type Run } from "../systems/combat";

import type { PlayerInput } from "../entities/combat";
import type { RandomSource } from "../utils/random";

export type Mode = "ready" | "paused" | Run["status"];

export class GameSession {
  onModeChange?: (mode: Mode) => void;
  run = createRun();
  private overlay: "ready" | "paused" | null = "ready";
  private elapsedMs = 0;
  private random = Math.random;
  constructor(private readonly createRandom: () => RandomSource) {}
  get mode(): Mode {
    return this.overlay ?? this.run.status;
  }

  startOrResume() {
    if (this.mode === "playing") return;
    if (this.mode !== "paused") {
      this.run = createRun();
      this.random = this.createRandom();
    }
    this.overlay = null;
    this.onModeChange?.(this.mode);
  }

  pause() {
    if (this.mode !== "playing") return;
    this.overlay = "paused";
    this.elapsedMs = 0;
    this.onModeChange?.(this.mode);
  }

  advance(deltaMs: number, readInput: () => PlayerInput) {
    if (this.mode !== "playing") return;
    // Bound catch-up after a stall. Only consume a fire press when a tick runs.
    this.elapsedMs += Math.min(deltaMs, simulation.maxFrameMs);
    // Keep leftover time so display frames of different lengths produce the same fixed steps.
    while (this.elapsedMs >= simulation.tickDurationMs) {
      this.elapsedMs -= simulation.tickDurationMs;
      simulateTick(this.run, readInput(), this.random);
      if (this.run.status !== "playing") {
        this.elapsedMs = 0;
        this.onModeChange?.(this.mode);
        break;
      }
    }
  }
}
