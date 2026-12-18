import type { GameEvent } from "../entities/events";

export interface Note {
  wave: OscillatorType;
  frequencyHz: number;
  finalFrequencyHz: number;
  durationSeconds: number;
  volume: number;
  delaySeconds: number;
}

export const formationNotesHz = [55, 65.41, 73.42, 65.41];

/** Describe a note whose pitch can slide over its lifetime. */
function note(
  wave: OscillatorType,
  frequencyHz: number,
  finalFrequencyHz: number,
  durationSeconds: number,
  volume: number,
  delaySeconds = 0,
): Note {
  return {
    wave,
    frequencyHz,
    finalFrequencyHz,
    durationSeconds,
    volume,
    delaySeconds,
  };
}

export const cues = {
  "player-fired": [note("square", 780, 290, 0.075, 0.1)],
  "enemy-destroyed": [note("sawtooth", 210, 60, 0.13, 0.1)],
  "bunker-hit": [note("triangle", 320, 130, 0.07, 0.07)],
  "bonus-destroyed": [note("sawtooth", 400, 105, 0.2, 0.11)],
  "ship-hit": [note("sawtooth", 180, 45, 0.25, 0.12)],
  "extra-life": [
    note("square", 523.25, 523.25, 0.085, 0.1),
    note("square", 659.25, 659.25, 0.085, 0.1, 0.09),
    note("triangle", 880, 880, 0.22, 0.16, 0.18),
  ],
  "game-over": [
    note("triangle", 329.63, 329.63, 0.17, 0.17, 0.26),
    note("triangle", 261.63, 261.63, 0.17, 0.17, 0.43),
    note("triangle", 196, 196, 0.35, 0.17, 0.6),
  ],
} as const satisfies Record<
  Exclude<GameEvent["type"], "formation-step">,
  readonly Note[]
>;

/** Build a short bass note for one step of the marching formation. */
export function formationNote(frequencyHz: number): Note {
  return note("triangle", frequencyHz, frequencyHz, 0.11, 0.2);
}
