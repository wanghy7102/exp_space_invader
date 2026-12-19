type CueName =
  | "player-fired"
  | "enemy-destroyed"
  | "bunker-hit"
  | "bonus-destroyed"
  | "ship-hit"
  | "extra-life"
  | "game-over";

export interface Note {
  wave: OscillatorType;
  frequencyHz: number;
  finalFrequencyHz: number;
  durationSeconds: number;
  volume: number;
  delaySeconds: number;
}

type NoteRecipe = Omit<Note, "finalFrequencyHz" | "delaySeconds"> &
  Partial<Pick<Note, "finalFrequencyHz" | "delaySeconds">>;

export const formationNotesHz = [55, 65.41, 73.42, 65.41];

/** Hold pitch and start immediately unless the recipe specifies a slide or delay. */
function note(recipe: NoteRecipe): Note {
  return {
    ...recipe,
    finalFrequencyHz: recipe.finalFrequencyHz ?? recipe.frequencyHz,
    delaySeconds: recipe.delaySeconds ?? 0,
  };
}

export const cues = {
  "player-fired": [
    note({
      wave: "square",
      frequencyHz: 780,
      finalFrequencyHz: 290,
      durationSeconds: 0.075,
      volume: 0.1,
    }),
  ],
  "enemy-destroyed": [
    note({
      wave: "sawtooth",
      frequencyHz: 210,
      finalFrequencyHz: 60,
      durationSeconds: 0.13,
      volume: 0.1,
    }),
  ],
  "bunker-hit": [
    note({
      wave: "triangle",
      frequencyHz: 320,
      finalFrequencyHz: 130,
      durationSeconds: 0.07,
      volume: 0.07,
    }),
  ],
  "bonus-destroyed": [
    note({
      wave: "sawtooth",
      frequencyHz: 400,
      finalFrequencyHz: 105,
      durationSeconds: 0.2,
      volume: 0.11,
    }),
  ],
  "ship-hit": [
    note({
      wave: "sawtooth",
      frequencyHz: 180,
      finalFrequencyHz: 45,
      durationSeconds: 0.25,
      volume: 0.12,
    }),
  ],
  "extra-life": [
    note({
      wave: "square",
      frequencyHz: 523.25,
      durationSeconds: 0.085,
      volume: 0.1,
    }),
    note({
      wave: "square",
      frequencyHz: 659.25,
      durationSeconds: 0.085,
      volume: 0.1,
      delaySeconds: 0.09,
    }),
    note({
      wave: "triangle",
      frequencyHz: 880,
      durationSeconds: 0.22,
      volume: 0.16,
      delaySeconds: 0.18,
    }),
  ],
  "game-over": [
    note({
      wave: "triangle",
      frequencyHz: 329.63,
      durationSeconds: 0.17,
      volume: 0.17,
      delaySeconds: 0.26,
    }),
    note({
      wave: "triangle",
      frequencyHz: 261.63,
      durationSeconds: 0.17,
      volume: 0.17,
      delaySeconds: 0.43,
    }),
    note({
      wave: "triangle",
      frequencyHz: 196,
      durationSeconds: 0.35,
      volume: 0.17,
      delaySeconds: 0.6,
    }),
  ],
} as const satisfies Record<CueName, readonly Note[]>;

/** Build a short bass note for one step of the marching formation. */
export function formationNote(frequencyHz: number): Note {
  return note({
    wave: "triangle",
    frequencyHz,
    durationSeconds: 0.11,
    volume: 0.2,
  });
}
