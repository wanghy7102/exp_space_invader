import type { Note } from "./cues";

const fadeInSeconds = 0.008;
const bonusFrequencyHz = 144;
const bonusSweepHz = 27;
const bonusVibratoHz = 7;
const bonusVolume = 0.075;

type Voice = {
  disconnect: () => void;
  stop: () => void;
};

export class Synthesizer {
  private readonly output: GainNode;
  private readonly voices = new Set<Voice>();
  private bonusVoice?: Voice;

  /** Connect one master gain node so all voices share the same level control. */
  constructor(
    private readonly context: AudioContext,
    volume: number,
  ) {
    this.output = context.createGain();
    this.output.gain.value = volume;
    this.output.connect(context.destination);
  }

  /** Change volume with a short ramp to avoid clicks. */
  setVolume(volume: number) {
    this.output.gain.setTargetAtTime(
      volume,
      this.context.currentTime,
      fadeInSeconds,
    );
  }

  /** Schedule a finite oscillator voice and release its nodes when it ends. */
  play(note: Note) {
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    const onset = this.context.currentTime + note.delaySeconds;
    const end = onset + note.durationSeconds;

    oscillator.type = note.wave;
    oscillator.frequency.setValueAtTime(note.frequencyHz, onset);
    oscillator.frequency.exponentialRampToValueAtTime(
      note.finalFrequencyHz,
      end,
    );
    envelope.gain.setValueAtTime(0, onset);
    envelope.gain.linearRampToValueAtTime(note.volume, onset + fadeInSeconds);
    envelope.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(envelope);
    envelope.connect(this.output);

    /** Release the oscillator and gain node once this voice finishes. */
    const disconnect = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    const voice = { stop: () => oscillator.stop(), disconnect };
    this.voices.add(voice);
    oscillator.onended = () => {
      if (this.voices.delete(voice)) disconnect();
    };
    oscillator.start(onset);
    oscillator.stop(end);
  }

  /** Start a single modulated hum or remove it when the craft leaves. */
  setBonusHum(active: boolean) {
    if (!active) {
      if (this.bonusVoice) this.release(this.bonusVoice);
      this.bonusVoice = undefined;
    } else if (!this.bonusVoice) {
      this.bonusVoice = this.startBonusHum();
    }
  }

  /** Wire a low-frequency oscillator to vary the hum’s pitch continuously. */
  private startBonusHum(): Voice {
    const carrier = this.context.createOscillator();
    const vibrato = this.context.createOscillator();
    const depth = this.context.createGain();
    const level = this.context.createGain();
    carrier.type = "triangle";
    carrier.frequency.value = bonusFrequencyHz;
    vibrato.frequency.value = bonusVibratoHz;
    depth.gain.value = bonusSweepHz;
    level.gain.value = bonusVolume;

    vibrato.connect(depth);
    depth.connect(carrier.frequency);
    carrier.connect(level);
    level.connect(this.output);
    carrier.start();
    vibrato.start();

    return {
      /** Stop both oscillators that make up the continuous hum. */
      stop: () => {
        carrier.stop();
        vibrato.stop();
      },
      /** Release every node connected for the hum. */
      disconnect: () => {
        carrier.disconnect();
        vibrato.disconnect();
        depth.disconnect();
        level.disconnect();
      },
    };
  }

  /** Silence active and scheduled voices immediately. */
  stopAll() {
    this.setBonusHum(false);
    for (const voice of this.voices) this.release(voice);
    this.voices.clear();
  }

  /** Release an oscillator chain even if the browser has already stopped it. */
  private release(voice: Voice) {
    try {
      voice.stop();
    } finally {
      voice.disconnect();
    }
  }

  /** Release all voices and remove the master gain from the output. */
  destroy() {
    this.stopAll();
    this.output.disconnect();
  }
}
