import type { GameEvent } from "../entities/events";
import type { Mode } from "../game/GameSession";
import { cues, formationNote, formationNotesHz } from "./cues";
import { Synthesizer } from "./Synthesizer";

const defaultVolume = 0.6;
const bassFallbackHz = 55;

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

  /** Resume the audio context during a user gesture and tolerate browser restrictions. */
  async unlock() {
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

  /** Play the tick’s cues and synchronize the hum with the bonus craft. */
  handleGameEvents(events: readonly GameEvent[], bonusActive: boolean) {
    this.bonusActive = bonusActive;
    this.syncHum();
    for (const event of events) {
      if (event.type === "game-over") {
        this.finishRun();
      } else if (this.mode === "playing" && this.canPlay()) {
        if (event.type === "formation-step") this.playBeat();
        else this.playCue(event.type);
      }
    }
  }

  /** Apply a session transition while keeping the defeat melody audible. */
  handleModeChange(mode: Mode) {
    const previousMode = this.mode;
    if (mode === previousMode) return;
    this.mode = mode;

    if (mode === "playing" && previousMode !== "paused") this.resetRun();
    if (mode === "ready" || mode === "paused") this.synth?.stopAll();
    if (mode === "lost") this.bonusActive = false;
    this.syncHum();
  }

  /** Schedule the final melody once, then stop the hum and ongoing gameplay cues. */
  private finishRun() {
    if (this.mode === "lost") return;
    if (this.canPlay()) this.playCue("game-over");
    this.handleModeChange("lost");
  }

  /** Schedule each note in the named cue against the browser audio clock. */
  private playCue(cue: keyof typeof cues) {
    for (const note of cues[cue]) this.synth?.play(note);
  }

  /** Cycle through the bass pitches as the simulation emits formation steps. */
  private playBeat() {
    const frequencyHz = formationNotesHz[this.beatIndex] ?? bassFallbackHz;
    this.synth?.play(formationNote(frequencyHz));
    this.beatIndex = (this.beatIndex + 1) % formationNotesHz.length;
  }

  /** Silence current voices when muted while retaining the chosen volume. */
  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.synth?.stopAll();
    this.syncHum();
  }

  /** Apply a normalized volume level and ignore non-finite values. */
  setVolume(volume: number) {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
    this.synth?.setVolume(this.volume);
  }

  /** Clear sounds and formation phase before a new run. */
  private resetRun() {
    this.bonusActive = false;
    this.beatIndex = 0;
    this.synth?.stopAll();
  }

  /** Close the audio context on scene teardown. */
  destroy() {
    this.destroyed = true;
    this.synth?.destroy();
    this.synth = undefined;
    const context = this.context;
    this.context = undefined;
    if (context && context.state !== "closed") {
      void context.close().catch(() => undefined);
    }
  }

  /** Check whether an unlocked audio destination can play. */
  private canPlay() {
    return !this.muted && this.context?.state === "running";
  }

  /** Play the hum only when sound is on and a live run has an active craft. */
  private syncHum() {
    this.synth?.setBonusHum(
      this.canPlay() && this.mode === "playing" && this.bonusActive,
    );
  }
}
