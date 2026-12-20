import { expect, it } from "vitest";
import {
  createRankingsStore,
  normalizeInitials,
} from "../../src/storage/rankings";

/** Provide persistent in-memory storage across separate store instances. */
function createStorage(stored: string | null = null) {
  const data = new Map<string, string>();
  if (stored !== null) data.set("space-invader.rankings", stored);
  return {
    get length() {
      return data.size;
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

it("ranks the highest ten scores, preserving arrival order on ties across reload", () => {
  const storage = createStorage();
  const store = createRankingsStore(() => storage);
  for (let index = 0; index < 10; index++) {
    expect(store.record(`a0${index}`, 100)).toBe(true);
  }
  expect(store.qualifies(100)).toBe(false);
  expect(store.record("END", 100)).toBe(false);
  expect(store.record("TOP", 200)).toBe(true);
  expect(storage.length).toBe(10);
  expect(createRankingsStore(() => storage).list()).toEqual([
    { initials: "TOP", score: 200 },
    ...Array.from({ length: 9 }, (_, index) => ({
      initials: `A0${index}`,
      score: 100,
    })),
  ]);
});

it("salvages valid stored rows and rejects corrupt data and invalid scores", () => {
  const malformed = createStorage("{");
  expect(createRankingsStore(() => malformed).list()).toEqual([]);
  const mixed = createStorage(
    '[null,{"initials":"xy!","score":50},{"initials":"abc","score":"20"},{"initials":"abc","score":30}]',
  );
  const store = createRankingsStore(() => mixed);
  expect(store.list()).toEqual([{ initials: "ABC", score: 30 }]);
  expect(store.record("ZZZ", 0)).toBe(false);
  expect(store.record("ZZZ", Infinity)).toBe(false);
  expect(store.record("ZZZ", 2.5)).toBe(false);
  expect(normalizeInitials("ßa")).toBeNull();
  expect(normalizeInitials(" az3 ")).toBe("AZ3");
});

it("keeps rankings in memory when browser storage is unavailable", () => {
  const store = createRankingsStore(() => {
    throw new Error("Storage unavailable");
  });
  expect(store.record("ACE", 25)).toBe(true);
  expect(store.list()).toEqual([{ initials: "ACE", score: 25 }]);
});

it("still saves a new score when a malformed entry saturates the arrival counter", () => {
  const storage = createStorage();
  storage.setItem(
    "space-invader.rankings.entry.malformed",
    JSON.stringify({
      initials: "OLD",
      score: 20,
      arrival: Number.MAX_SAFE_INTEGER,
    }),
  );
  expect(createRankingsStore(() => storage).record("NEW", 30)).toBe(true);
  expect(createRankingsStore(() => storage).list()[0]).toEqual({
    initials: "NEW",
    score: 30,
  });
});

it("preserves both scores when two tabs interleave their saves", () => {
  const storage = createStorage();
  const setItem = storage.setItem;
  let beforeWrite: (() => void) | undefined;
  storage.setItem = (key, value) => {
    const pending = beforeWrite;
    beforeWrite = undefined;
    pending?.();
    setItem(key, value);
  };
  const firstTab = createRankingsStore(() => storage);
  const secondTab = createRankingsStore(() => storage);

  beforeWrite = () => {
    expect(secondTab.record("TWO", 20)).toBe(true);
  };
  expect(firstTab.record("ONE", 10)).toBe(true);

  const expected = [
    { initials: "TWO", score: 20 },
    { initials: "ONE", score: 10 },
  ];
  expect(createRankingsStore(() => storage).list()).toEqual(expected);
  expect(secondTab.list()).toEqual(expected);
  expect(firstTab.list()).toEqual(expected);
});
