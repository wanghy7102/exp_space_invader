import { expect, it } from "vitest";
import { createBestScoreStore } from "../../src/storage/bestScore";

it("persists the best score across store creation and ignores lower scores", () => {
  let stored: string | null = "invalid";
  const openStorage = () => ({
    getItem: () => stored,
    setItem: (_key: string, value: string) => {
      stored = value;
    },
  });
  const first = createBestScoreStore(openStorage);
  expect(first.get()).toBe(0);
  expect(first.record(400)).toBe(400);
  expect(first.record(300)).toBe(400);
  expect(createBestScoreStore(openStorage).get()).toBe(400);
});

it("preserves a session score if storage cannot be accessed", () => {
  const store = createBestScoreStore(() => {
    throw new Error("blocked");
  });
  expect(store.record(300)).toBe(300);
  expect(store.get()).toBe(300);
});

it("uses an in-memory best if writes fail", () => {
  const store = createBestScoreStore(() => ({
    getItem: () => "120",
    setItem: () => {
      throw new Error("quota exceeded");
    },
  }));
  expect(store.get()).toBe(120);
  expect(store.record(200)).toBe(200);
  expect(store.get()).toBe(200);
});
