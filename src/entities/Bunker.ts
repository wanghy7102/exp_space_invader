import { bunkerCellSize, bunkerCount } from "../config/bunkers";
import { field } from "../config/display";
import { enemy as enemySize } from "../config/gameplay";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { EnemySnapshot, GameEventLoop, Point } from "../events/types";

const bunkerTopY = 470;

// Each occupied cell is a square of cover. Open cells form the arch.
const bunkerShape = [
  "...######...",
  "..########..",
  ".##########.",
  "############",
  "############",
  "####....####",
  "###......###",
] as const;

/** Build the default intact cell mask for one lane index in [0, bunkerCount). */
export function createBunkerLaneCells(laneIndex: number): Point[] {
  // Divide the field into equal lanes and center one bunker in each lane.
  // The mask's row and column indices become cell coordinates in logical pixels.
  const spacing = field.width / bunkerCount;
  const centerX = laneIndex * spacing + spacing / 2;
  return bunkerShape.flatMap((row, rowIndex) => {
    const left = centerX - (row.length * bunkerCellSize) / 2;
    return Array.from(row, (pixel, column) => ({
      pixel,
      x: left + column * bunkerCellSize,
      y: bunkerTopY + rowIndex * bunkerCellSize,
    }))
      .filter(({ pixel }) => pixel === "#")
      .map(({ x, y }) => ({ x, y }));
  });
}

/** Check whether a shot's vertical path intersects one occupied cell. */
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

/** Check whether a cell occupies any area inside an enemy's hitbox. */
function overlapsEnemy(cell: Point, enemy: EnemySnapshot) {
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

/** Own the solid cells of one independent destructible bunker on the event loop. */
export class Bunker {
  readonly #loop: GameEventLoop;
  readonly #id: number;
  readonly #initialCells?: readonly Readonly<Point>[];
  readonly #unsubscribe: Unsubscribe;
  #cells: Point[];

  /** Register one bunker instance with its lane id and optional starting cell mask. */
  constructor(
    loop: GameEventLoop,
    id: number,
    initialCells?: readonly Readonly<Point>[],
  ) {
    this.#loop = loop;
    this.#id = id;
    this.#initialCells = initialCells?.map((cell) => ({ ...cell }));
    this.#cells = this.buildInitialCells();
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => this.reset()),
      loop.on("wave-started", () => this.reset()),
      loop.on("formation-moved", ({ enemies }) => this.erode(enemies)),
      loop.on("shot-swept", (event) => this.checkShot(event)),
      loop.on("bunker-cell-struck", (event) => {
        if (event.bunkerId === this.#id) this.damage(event.cell);
      }),
      loop.on("render:entities", () => {
        this.#loop.emit({ type: "draw-bunker-cells", cells: this.#cells });
      }),
    ]);
  }

  /** Remove all handlers for this bunker from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Build a fresh copy of this bunker's starting cell mask. */
  private buildInitialCells(): Point[] {
    return this.#initialCells
      ? this.#initialCells.map((cell) => ({ ...cell }))
      : createBunkerLaneCells(this.#id);
  }

  /** Restore all solid cells at the beginning of a run or wave. */
  private reset(): void {
    this.#cells = this.buildInitialCells();
  }

  /** Report the earliest solid cell along a swept shot without mutating it. */
  private checkShot(event: {
    shotId: number;
    x: number;
    fromY: number;
    toY: number;
  }): void {
    const goingDown = event.toY >= event.fromY;
    let first: Point | undefined;
    for (const cell of this.#cells) {
      if (!crossesCell(event.x, event.fromY, event.toY, cell)) continue;
      if (!first || (goingDown ? cell.y < first.y : cell.y > first.y)) {
        first = cell;
      }
    }
    if (!first) return;
    this.#loop.emit({
      type: "impact-candidate",
      shotId: event.shotId,
      kind: "bunker",
      bunkerId: this.#id,
      cell: first,
      impactY: first.y,
      goingDown,
    });
  }

  /** Remove the confirmed live cell and emit a hit event at its center. */
  private damage(cell: Readonly<Point>): void {
    const index = this.#cells.indexOf(cell);
    if (index === -1) return;
    this.#cells.splice(index, 1);
    const halfCell = bunkerCellSize / 2;
    this.#loop.emit({
      type: "bunker-hit",
      x: cell.x + halfCell,
      y: cell.y + halfCell,
    });
  }

  /** Remove cells overlapping any enemy hitbox after the formation moves. */
  private erode(enemies: readonly EnemySnapshot[]): void {
    this.#cells = this.#cells.filter(
      (cell) => !enemies.some((enemy) => overlapsEnemy(cell, enemy)),
    );
  }
}
