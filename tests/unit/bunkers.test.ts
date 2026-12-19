import { expect, it } from "vitest";
import { Bunker, createBunkerLaneCells } from "../../src/entities/Bunker";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap, Point } from "../../src/events/types";
import { ImpactResolver } from "../../src/game/ImpactResolver";

/** Run swept shots through registered bunkers and the impact resolver. */
function sweepCover(bunkers: readonly (readonly Readonly<Point>[])[]) {
  const loop = new EventLoop<GameEventMap>();
  const resolver = new ImpactResolver(loop);
  const instances = bunkers.map((cells, id) => new Bunker(loop, id, cells));
  const hits: { type: "bunker-hit"; x: number; y: number }[] = [];
  loop.on("bunker-hit", (event) => hits.push(event));
  const readCells = () => {
    const out: (readonly Readonly<Point>[])[] = [];
    const stop = loop.on("draw-bunker-cells", ({ cells }) =>
      out.push(cells.map((cell) => ({ ...cell }))),
    );
    loop.emit({ type: "render:entities", tick: 0, reducedMotion: true });
    stop();
    return out;
  };
  const fire = (sx: number, sFromY: number, sToY: number) => {
    hits.length = 0;
    const owner = sToY >= sFromY ? "enemy" : "player";
    loop.emitPhases(
      {
        type: "shot-swept",
        shotId: 1,
        owner,
        x: sx,
        fromY: sFromY,
        toY: sToY,
        tick: 1,
      },
      owner === "enemy"
        ? { type: "phase:resolve-enemy-shots", tick: 1 }
        : { type: "phase:resolve-player-shots", tick: 1, random: () => 0 },
    );
    return hits[0];
  };
  return { loop, resolver, instances, fire, readCells };
}

it("creates four independent, fresh bunker masks", () => {
  const field = [0, 1, 2, 3].map(createBunkerLaneCells);
  expect(field).toHaveLength(4);
  const setup = sweepCover(field);
  expect(setup.fire(60, 468, 476)).toMatchObject({ type: "bunker-hit" });
  const cells = setup.readCells();
  expect(cells[0]).toHaveLength((cells[1]?.length ?? 0) - 1);
  expect(createBunkerLaneCells(0)).toHaveLength(cells[1]?.length ?? 0);
});

it("removes only the nearest occupied cell in each direction", () => {
  const top = { x: 20, y: 20 };
  const middle = { x: 20, y: 24 };
  const bottom = { x: 20, y: 28 };
  const setup = sweepCover([[middle, bottom, top]]);

  expect(setup.fire(22, 17, 33)).toEqual({ type: "bunker-hit", x: 22, y: 22 });
  expect(setup.readCells()[0]).toEqual([middle, bottom]);
  expect(setup.fire(22, 33, 17)).toEqual({ type: "bunker-hit", x: 22, y: 30 });
  expect(setup.readCells()[0]).toEqual([middle]);
});

it("lets a projectile through a hole without damaging an adjacent cell", () => {
  const neighbors = [
    { x: 24, y: 20 },
    { x: 20, y: 24 },
  ];
  const setup = sweepCover([[{ x: 20, y: 20 }, ...neighbors]]);

  expect(setup.fire(22, 17, 23)).toEqual({ type: "bunker-hit", x: 22, y: 22 });
  expect(setup.fire(22, 17, 23)).toBeUndefined();
  expect(setup.readCells()[0]).toEqual(neighbors);
});

it("erases only cells that overlap the formation hitbox", () => {
  const sideNeighbor = { x: 36, y: 20 };
  const lowerNeighbor = { x: 24, y: 32 };
  const setup = sweepCover([[{ x: 34, y: 30 }, sideNeighbor, lowerNeighbor]]);
  setup.loop.emit({
    type: "formation-moved",
    enemies: [{ x: 20, y: 20, type: "scout" }],
  });
  expect(setup.readCells()[0]).toEqual([sideNeighbor, lowerNeighbor]);
});

it("damages the first bunker along the path even when registered later on the loop", () => {
  const setup = sweepCover([[{ x: 20, y: 28 }], [{ x: 20, y: 20 }]]);
  expect(setup.fire(22, 17, 33)).toEqual({ type: "bunker-hit", x: 22, y: 22 });
  expect(setup.readCells()).toEqual([[{ x: 20, y: 28 }], []]);
});

it("emits no second event for an already removed cell", () => {
  const loop = new EventLoop<GameEventMap>();
  const cell = { x: 20, y: 20 };
  new Bunker(loop, 0, [cell]);
  const hits: { type: "bunker-hit"; x: number; y: number }[] = [];
  let reportedCell: Readonly<Point> | undefined;
  loop.on("bunker-hit", (event) => hits.push(event));
  loop.on("impact-candidate", (candidate) => {
    if (candidate.kind === "bunker") reportedCell = candidate.cell;
  });
  loop.emit({
    type: "shot-swept",
    shotId: 1,
    owner: "enemy",
    x: 22,
    fromY: 17,
    toY: 23,
    tick: 1,
  });
  if (!reportedCell) throw new Error("Expected a live cell");
  loop.emit({ type: "bunker-cell-struck", bunkerId: 0, cell: reportedCell });
  loop.emit({ type: "bunker-cell-struck", bunkerId: 0, cell: reportedCell });
  expect(hits).toEqual([{ type: "bunker-hit", x: 22, y: 22 }]);
});
