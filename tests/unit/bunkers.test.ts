import { Bunker } from "../../src/entities/Bunker";
import { expect, it } from "vitest";
import { createBunkers, hitBunker } from "../../src/systems/bunkers";

it("creates four independent, fresh bunker masks", () => {
  const bunkers = createBunkers();
  expect(bunkers).toHaveLength(4);
  expect(hitBunker(bunkers, 60, 468, 476)).toMatchObject({
    type: "bunker-hit",
  });
  expect(bunkers[0]?.cells).toHaveLength((bunkers[1]?.cells.length ?? 0) - 1);
  expect(createBunkers()[0]?.cells).toHaveLength(bunkers[1]?.cells.length ?? 0);
});

it("removes only the nearest occupied cell in each direction", () => {
  const top = { x: 20, y: 20 };
  const middle = { x: 20, y: 24 };
  const bottom = { x: 20, y: 28 };
  const bunkers: Bunker[] = [new Bunker([middle, bottom, top])];

  expect(hitBunker(bunkers, 22, 17, 33)).toEqual({
    type: "bunker-hit",
    x: 22,
    y: 22,
  });
  expect(bunkers[0]?.cells).toEqual([middle, bottom]);
  expect(hitBunker(bunkers, 22, 33, 17)).toEqual({
    type: "bunker-hit",
    x: 22,
    y: 30,
  });
  expect(bunkers[0]?.cells).toEqual([middle]);
});

it("lets a projectile through a hole without damaging an adjacent cell", () => {
  const neighbors = [
    { x: 24, y: 20 },
    { x: 20, y: 24 },
  ];
  const bunkers: Bunker[] = [new Bunker([{ x: 20, y: 20 }, ...neighbors])];

  expect(hitBunker(bunkers, 22, 17, 23)).toEqual({
    type: "bunker-hit",
    x: 22,
    y: 22,
  });
  expect(hitBunker(bunkers, 22, 17, 23)).toBeUndefined();
  expect(bunkers[0]?.cells).toEqual(neighbors);
});

it("erases only cells that overlap the formation hitbox", () => {
  const sideNeighbor = { x: 36, y: 20 };
  const lowerNeighbor = { x: 24, y: 32 };
  const bunker = new Bunker([{ x: 34, y: 30 }, sideNeighbor, lowerNeighbor]);

  bunker.erode([{ x: 20, y: 20, type: "scout" }]);
  expect(bunker.cells).toEqual([sideNeighbor, lowerNeighbor]);
});

it("damages the first bunker along the path even when it appears later in the array", () => {
  const farther = new Bunker([{ x: 20, y: 28 }]);
  const nearer = new Bunker([{ x: 20, y: 20 }]);
  expect(hitBunker([farther, nearer], 22, 17, 33)).toEqual({
    type: "bunker-hit",
    x: 22,
    y: 22,
  });
  expect(farther.cells).toEqual([{ x: 20, y: 28 }]);
  expect(nearer.cells).toEqual([]);
});

it("returns no second event for an already removed cell", () => {
  const bunker = new Bunker([{ x: 20, y: 20 }]);
  const cell = bunker.findImpact(22, 17, 23);
  if (!cell) throw new Error("Expected a live cell");
  expect(bunker.damage(cell)).toEqual({ type: "bunker-hit", x: 22, y: 22 });
  expect(bunker.damage(cell)).toBeUndefined();
});
