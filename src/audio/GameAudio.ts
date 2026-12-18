import type { GameEvent } from "../entities/events";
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
  private playing = false;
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

  /** Route simulation events to one-shot cues and formation bass notes. */
  play(events: readonly GameEvent[]) {
    for (const event of events) {
      if (this.canPlay()) this.dispatch(event);
      if (event.type === "game-over") {
        this.playing = false;
        this.setBonusActive(false);
      }
    }
  }

  /** Schedule one cue. The game-over melody may finish after active play ends. */
  private dispatch(event: GameEvent) {
    if (!this.playing && event.type !== "game-over") return;
    if (event.type === "formation-step") {
      this.playBeat();
      return;
    }
    for (const note of cues[event.type]) this.synth?.play(note);
  }

  /** Cycle through the bass pitches as the simulation emits formation steps. */
  private playBeat() {
    const frequencyHz = formationNotesHz[this.beatIndex] ?? bassFallbackHz;
    this.synth?.play(formationNote(frequencyHz));
    this.beatIndex = (this.beatIndex + 1) % formationNotesHz.length;
  }

  /** Track whether a bonus craft is present and reconcile the hum. */
  setBonusActive(active: boolean) {
    this.bonusActive = active;
    this.syncHum();
  }

  /** Pause game audio and cancel queued tones until play resumes. */
  setPlaying(playing: boolean) {
    this.playing = playing;
    if (!playing) this.synth?.stopAll();
    this.syncHum();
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
  reset() {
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
    this.synth?.setBonusHum(this.canPlay() && this.playing && this.bonusActive);
  }
}
