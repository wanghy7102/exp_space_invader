const storageKey = "space-invader.best-score";

type ScoreStorage = Pick<Storage, "getItem" | "setItem">;

/** Accept nonnegative scores that JavaScript can represent exactly as integers. */
function validScore(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

/** Create a best-score store that can fall back to memory when browser storage fails. */
export function createBestScoreStore(openStorage: () => ScoreStorage) {
  let best = 0;

  /** Keep the higher of the stored score and the in-memory best. */
  function readBest() {
    try {
      const stored = Number(openStorage().getItem(storageKey));
      if (validScore(stored)) best = Math.max(stored, best);
    } catch {
      // Some browsers block storage access. Keep the best for this session.
    }
    return best;
  }

  /** Persist a new personal best and return the best known score. */
  function record(score: number) {
    if (!validScore(score) || score <= readBest()) return best;
    best = score;
    try {
      openStorage().setItem(storageKey, String(best));
    } catch {
      // A quota error or blocked write still leaves a usable in-memory record.
    }
    return best;
  }

  return { get: readBest, record };
}
