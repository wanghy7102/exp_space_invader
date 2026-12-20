const storageKey = "space-invader.rankings";
const rankingLimit = 10;

export type RankingEntry = {
  readonly initials: string;
  readonly score: number;
};
type RankingStorage = Pick<Storage, "getItem" | "setItem">;

/** Normalize a three-character ASCII initials entry, or reject it. */
export function normalizeInitials(raw: string): string | null {
  const initials = raw.trim();
  return /^[a-zA-Z0-9]{3}$/.test(initials) ? initials.toUpperCase() : null;
}

/** Accept positive integer scores that can be represented exactly. */
function validScore(score: unknown): score is number {
  return typeof score === "number" && Number.isSafeInteger(score) && score > 0;
}

/** Decode valid stored rows and rank ties by their existing arrival order. */
function readEntries(openStorage: () => RankingStorage): RankingEntry[] {
  try {
    const stored: unknown = JSON.parse(
      openStorage().getItem(storageKey) ?? "null",
    );
    if (!Array.isArray(stored)) return [];
    const entries: RankingEntry[] = [];
    for (const row of stored) {
      if (!row || typeof row !== "object") continue;
      const { initials, score } = row as Partial<RankingEntry>;
      const normalized =
        typeof initials === "string" ? normalizeInitials(initials) : null;
      if (normalized && validScore(score))
        entries.push({ initials: normalized, score });
    }
    return entries.sort((a, b) => b.score - a.score).slice(0, rankingLimit);
  } catch {
    return [];
  }
}

/** Create a local ranking whose latest entries remain available if a write fails. */
export function createRankingsStore(openStorage: () => RankingStorage) {
  let entries = readEntries(openStorage);

  /** Return a snapshot of the ranking in display order. */
  function list(): readonly RankingEntry[] {
    return entries.map((entry) => ({ ...entry }));
  }

  /** Check whether the score can enter the top ten after earlier ties. */
  function qualifies(score: number): boolean {
    return (
      validScore(score) &&
      entries.filter((entry) => entry.score >= score).length < rankingLimit
    );
  }

  /** Add a qualifying score and retain it in memory if persistence is unavailable. */
  function record(rawInitials: string, score: number): boolean {
    const initials = normalizeInitials(rawInitials);
    if (!initials || !qualifies(score)) return false;
    entries = [...entries, { initials, score }]
      .sort((a, b) => b.score - a.score)
      .slice(0, rankingLimit);
    try {
      openStorage().setItem(storageKey, JSON.stringify(entries));
    } catch {
      // Keep the in-memory entries available for the current session.
    }
    return true;
  }

  return { list, qualifies, record };
}
