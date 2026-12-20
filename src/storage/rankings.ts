const legacyKey = "space-invader.rankings";
const entryPrefix = `${legacyKey}.entry.`;
const rankingLimit = 10;

export type RankingEntry = {
  readonly initials: string;
  readonly score: number;
};

type StoredEntry = RankingEntry & {
  readonly key: string;
  readonly arrival: number;
};
type RankingStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;

/** Normalize a three-character ASCII initials entry, or reject it. */
export function normalizeInitials(raw: string): string | null {
  const initials = raw.trim();
  return /^[a-zA-Z0-9]{3}$/.test(initials) ? initials.toUpperCase() : null;
}

/** Accept positive integer scores that can be represented exactly. */
function validScore(score: unknown): score is number {
  return typeof score === "number" && Number.isSafeInteger(score) && score > 0;
}

/** Read a storage value, treating malformed JSON as an empty value. */
function decode(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Validate a saved score, using its array position for older records. */
function readEntry(
  value: unknown,
  key: string,
  legacyArrival?: number,
): StoredEntry | null {
  if (!value || typeof value !== "object") return null;
  const { initials, score, arrival } = value as Partial<StoredEntry>;
  const name =
    typeof initials === "string" ? normalizeInitials(initials) : null;
  const order = legacyArrival ?? arrival;
  if (
    !name ||
    !validScore(score) ||
    typeof order !== "number" ||
    !Number.isSafeInteger(order) ||
    order < 0
  )
    return null;
  return { key, initials: name, score, arrival: order };
}

/** Read the original leaderboard alongside immutable entries written by current tabs. */
function readEntries(storage: RankingStorage): StoredEntry[] {
  const stored = decode(storage.getItem(legacyKey));
  const legacy = Array.isArray(stored)
    ? stored.map((row, index) => readEntry(row, `${legacyKey}.${index}`, index))
    : [];
  const keys = new Set<string>();
  // A peer can remove keys during enumeration. Deduplicate indices that shift.
  for (let index = 0, length = storage.length; index < length; index++) {
    const key = storage.key(index);
    if (key?.startsWith(entryPrefix)) keys.add(key);
  }
  const current = [...keys].map((key) =>
    readEntry(decode(storage.getItem(key)), key),
  );
  return [...legacy, ...current].filter((entry) => entry !== null);
}

/** Rank by score and arrival, breaking overlapping saves' equal arrivals by key. */
function compareEntries(first: StoredEntry, second: StoredEntry): number {
  return (
    second.score - first.score ||
    first.arrival - second.arrival ||
    (first.key === second.key ? 0 : first.key < second.key ? -1 : 1)
  );
}

/** Remove entries that already have ten stronger immutable records ahead of them. */
function pruneEntries(storage: RankingStorage): void {
  const current = readEntries(storage).filter(({ key }) =>
    key.startsWith(entryPrefix),
  );
  // A pruned record can only be replaced by a stronger one, so a peer's pruning
  // cannot make an entry already outside this top ten eligible again.
  for (const { key } of current.sort(compareEntries).slice(rankingLimit)) {
    storage.removeItem(key);
  }
}

/** Assign a unique key and an arrival position after all currently visible records. */
function createEntry(
  initials: string,
  score: number,
  entries: readonly StoredEntry[],
): StoredEntry {
  const latest = entries.reduce(
    (max, entry) => Math.max(max, entry.arrival),
    -1,
  );
  // A malformed saved counter must not make future scores unreadable.
  const arrival = Math.min(latest + 1, Number.MAX_SAFE_INTEGER);
  const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
  return { key: entryPrefix + id, initials, score, arrival };
}

/** Persist one score independently, with best-effort pruning after a successful save. */
function persistEntry(
  openStorage: () => RankingStorage,
  { key, initials, score, arrival }: StoredEntry,
): boolean {
  try {
    const storage = openStorage();
    storage.setItem(key, JSON.stringify({ initials, score, arrival }));
    try {
      pruneEntries(storage);
    } catch {
      // This score was saved. A later write can clean up extra records.
    }
    return true;
  } catch {
    return false;
  }
}

/** Check whether ten scores already outrank the incoming entry, including ties. */
function hasRoom(score: number, entries: readonly StoredEntry[]): boolean {
  return entries.filter((entry) => entry.score >= score).length < rankingLimit;
}

/** Create a local leaderboard shared across tabs with an in-memory fallback. */
export function createRankingsStore(openStorage: () => RankingStorage) {
  let lastRead: StoredEntry[] = [];
  let unsaved: StoredEntry[] = [];

  /** Refresh before each action and keep the last snapshot when storage is blocked. */
  function refresh(): StoredEntry[] {
    try {
      lastRead = readEntries(openStorage());
    } catch {
      // Keep the last readable records along with any local-only scores.
    }
    return [...lastRead, ...unsaved].sort(compareEntries);
  }

  /** Return the current top ten without exposing storage metadata. */
  function list(): readonly RankingEntry[] {
    return refresh()
      .slice(0, rankingLimit)
      .map(({ initials, score }) => ({ initials, score }));
  }

  /** Check whether the score can enter the top ten after earlier ties. */
  function qualifies(score: number): boolean {
    return validScore(score) && hasRoom(score, refresh());
  }

  /** Save a qualifying score under its own key so a concurrent writer cannot replace it. */
  function record(rawInitials: string, score: number): boolean {
    const initials = normalizeInitials(rawInitials);
    if (!initials || !validScore(score)) return false;
    const entries = refresh();
    if (!hasRoom(score, entries)) return false;

    const entry = createEntry(initials, score, entries);
    if (persistEntry(openStorage, entry)) lastRead.push(entry);
    else
      unsaved = [...unsaved, entry].sort(compareEntries).slice(0, rankingLimit);
    return true;
  }

  return { list, qualifies, record };
}
