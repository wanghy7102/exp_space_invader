import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, Mode } from "../events/types";
import { cues, formationNote, formationNotesHz } from "./cues";
import { Synthesizer } from "./Synthesizer";

const defaultVolume = 0.6;
const bassFallbackHz = 55;
const cueEvents = [
  "player-fired",
  "enemy-destroyed",
  "bunker-hit",
  "ship-hit",
  "extra-life",
] as const;

/** Open browser audio only after a gesture invokes the adapter. */
function openBrowserAudio() {
  return new AudioContext();
}

export class GameAudio {
  private context?: AudioContext;
  private synth?: Synthesizer;
  private muted = false;
  private mode: Mode = "ready";
  private bonusActive = false;
  private volume = defaultVolume;
  private beatIndex = 0;
  private destroyed = false;

  /** Accept a context factory so audio lifecycle behavior can be tested without hardware. */
  constructor(private readonly openContext = openBrowserAudio) {}

  /** Register audio cue and bonus-hum handlers onto the shared event loop. */
  connect(loop: GameEventLoop): Unsubscribe {
    const playCueIfPlaying = (cue: keyof typeof cues) => {
      if (this.mode === "playing" && this.canPlay()) this.playCue(cue);
    };
    const clearBonusHum = () => {
      this.bonusActive = false;
      this.syncHum();
    };
    return combineUnsubscribes([
      loop.on("mode-changed", ({ mode }) => this.handleModeChange(mode)),
      loop.on("run-started", clearBonusHum),
      loop.on("wave-started", clearBonusHum),
      loop.on("bonus-spawned", () => {
        this.bonusActive = true;
        this.syncHum();
      }),
      loop.on("bonus-exited", clearBonusHum),
      loop.on("bonus-destroyed", () => {
        clearBonusHum();
        playCueIfPlaying("bonus-destroyed");
      }),
      loop.on("formation-step", () => {
        if (this.mode === "playing" && this.canPlay()) this.playBeat();
      }),
      loop.on("game-over", () => this.finishRun()),
      ...cueEvents.map((type) => loop.on(type, () => playCueIfPlaying(type))),
    ]);
  }

  /** Resume the audio context during a user gesture and tolerate browser restrictions. */
  async unlock(): Promise<void> {
    if (this.destroyed) return;
    try {
      const context = this.context ?? (this.context = this.openContext());
      this.synth ??= new Synthesizer(context, this.volume);
      if (context.state !== "running") await context.resume();
      this.syncHum();
    } catch {
      // Audio may be unavailable in this browser or blocked until another gesture.
    }
  }

  /** Apply a session transition while keeping the defeat melody audible. */
  handleModeChange(mode: Mode): void {
    const previousMode = this.mode;
    if (mode === previousMode) return;
    this.mode = mode;

    if (mode === "playing" && previousMode !== "paused") this.resetRun();
    if (mode === "ready" || mode === "paused") this.synth?.stopAll();
    if (mode === "lost") this.bonusActive = false;
    this.syncHum();
  }

  /** Silence current voices when muted while retaining the chosen volume. */
  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.synth?.stopAll();
    this.syncHum();
  }

  /** Apply a normalized volume level and ignore non-finite values. */
  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
    this.synth?.setVolume(this.volume);
  }

  /** Close the audio context on scene teardown. */
  destroy(): void {
    this.destroyed = true;
    this.synth?.destroy();
    this.synth = undefined;
    const context = this.context;
    this.context = undefined;
    if (context && context.state !== "closed") {
      void context.close().catch(() => undefined);
    }
  }

  /** Schedule the final melody once, then stop the hum and ongoing gameplay cues. */
  private finishRun(): void {
    if (this.mode === "lost") return;
    if (this.canPlay()) this.playCue("game-over");
    this.handleModeChange("lost");
  }

  /** Schedule each note in the named cue against the browser audio clock. */
  private playCue(cue: keyof typeof cues): void {
    for (const note of cues[cue]) this.synth?.play(note);
  }

  /** Cycle through the bass pitches as the simulation emits formation steps. */
  private playBeat(): void {
    const frequencyHz = formationNotesHz[this.beatIndex] ?? bassFallbackHz;
    this.synth?.play(formationNote(frequencyHz));
    this.beatIndex = (this.beatIndex + 1) % formationNotesHz.length;
  }

  /** Clear sounds and formation phase before a new run. */
  private resetRun(): void {
    this.bonusActive = false;
    this.beatIndex = 0;
    this.synth?.stopAll();
  }

  /** Check whether an unlocked audio destination can play. */
  private canPlay(): boolean {
    return !this.muted && this.context?.state === "running";
  }

  /** Play the hum only when sound is on and a live run has an active craft. */
  private syncHum(): void {
    this.synth?.setBonusHum(
      this.canPlay() && this.mode === "playing" && this.bonusActive,
    );
  }
}
