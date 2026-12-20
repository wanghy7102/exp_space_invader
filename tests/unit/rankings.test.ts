import { expect, it } from "vitest";
import {
  createRankingsStore,
  normalizeInitials,
} from "../../src/storage/rankings";

/** Provide persistent in-memory storage across separate store instances. */
function createStorage(stored: string | null = null) {
  return {
    getItem: () => stored,
    setItem: (_key: string, value: string) => {
      stored = value;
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
