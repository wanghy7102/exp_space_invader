import { bunkerCellSize } from "../config/bunkers";
import { enemy as enemySize } from "../config/gameplay";
import type { Enemy, Point } from "./combat";
import type { BunkerHit } from "./events";

/** Check whether a shot’s vertical path intersects one occupied cell. */
function crossesCell(x: number, fromY: number, toY: number, cell: Point) {
  // Test the full vertical path. A shot can cross a four-pixel cell in one tick.
  // Each cell excludes its right and bottom edges so adjacent cells share no pixels.
  return (
    x >= cell.x &&
    x < cell.x + bunkerCellSize &&
    Math.max(fromY, toY) >= cell.y &&
    Math.min(fromY, toY) < cell.y + bunkerCellSize
  );
}

/** Check whether a cell occupies any area inside an enemy’s hitbox. */
function overlapsEnemy(cell: Point, enemy: Enemy) {
  // Enemy positions are centers and bunker cells use their top-left corners.
  // Strict inequalities require overlap on both axes. Touching an edge leaves the cell intact.
  const halfWidth = enemySize.width / 2;
  const halfHeight = enemySize.height / 2;
  return (
    cell.x < enemy.x + halfWidth &&
    cell.x + bunkerCellSize > enemy.x - halfWidth &&
    cell.y < enemy.y + halfHeight &&
    cell.y + bunkerCellSize > enemy.y - halfHeight
  );
}

/** Own the solid cells of one destructible bunker. */
export class Bunker {
  #cells: Point[];

  /** Copy the starting mask so each bunker owns its cells. */
  constructor(cells: readonly Readonly<Point>[]) {
    this.#cells = cells.map((cell) => ({ ...cell }));
  }

  /** Expose solid cell coordinates for read-only rendering. */
  get cells(): readonly Readonly<Point>[] {
    return this.#cells;
  }

  /** Find the first solid cell along a vertical shot without damaging it. */
  findImpact(
    x: number,
    fromY: number,
    toY: number,
  ): Readonly<Point> | undefined {
    let first: Point | undefined;
    for (const cell of this.#cells) {
      if (!crossesCell(x, fromY, toY, cell)) continue;
      if (!first || (toY >= fromY ? cell.y < first.y : cell.y > first.y))
        first = cell;
    }
    return first;
  }

  /** Remove the live cell returned by findImpact and report its destruction. */
  damage(cell: Readonly<Point>): BunkerHit | undefined {
    const index = this.#cells.indexOf(cell);
    if (index === -1) return;
    this.#cells.splice(index, 1);
    const halfCell = bunkerCellSize / 2;
    return { type: "bunker-hit", x: cell.x + halfCell, y: cell.y + halfCell };
  }

  /** Remove cells overlapping any enemy hitbox. */
  erode(enemies: readonly Readonly<Enemy>[]) {
    this.#cells = this.#cells.filter(
      (cell) => !enemies.some((enemy) => overlapsEnemy(cell, enemy)),
    );
  }
}
