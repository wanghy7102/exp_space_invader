const storageKey = "space-invader.best-score";

type ScoreStorage = Pick<Storage, "getItem" | "setItem">;

function validScore(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function createBestScoreStore(openStorage: () => ScoreStorage) {
  let best = 0;

  function readBest() {
    try {
      const stored = Number(openStorage().getItem(storageKey));
      if (validScore(stored)) best = Math.max(stored, best);
    } catch {
      // Some browsers block storage access. Keep the best for this session.
    }
    return best;
  }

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
