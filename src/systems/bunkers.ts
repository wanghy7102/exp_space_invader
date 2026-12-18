import type { EventSink } from "../entities/events";
import {
  bunkerCellSize,
  bunkerCount,
  bunkerShape,
  bunkerTopY,
} from "../config/bunkers";
import { field } from "../config/display";
import { enemy as enemySize } from "../config/gameplay";
import type { Bunker, Enemy, Point } from "../entities/combat";

/** Build four intact bunker masks for the start of a wave. */
export function createBunkers(): Bunker[] {
  // Divide the field into equal lanes and center one bunker in each lane.
  // The mask's row and column indices become cell coordinates in logical pixels.
  const spacing = field.width / bunkerCount;
  return Array.from({ length: bunkerCount }, (_, index) => {
    const centerX = index * spacing + spacing / 2;
    const cells = bunkerShape.flatMap((row, rowIndex) => {
      const left = centerX - (row.length * bunkerCellSize) / 2;
      return Array.from(row, (pixel, column) => ({
        pixel,
        x: left + column * bunkerCellSize,
        y: bunkerTopY + rowIndex * bunkerCellSize,
      }))
        .filter(({ pixel }) => pixel === "#")
        .map(({ x, y }) => ({ x, y }));
    });
    return { cells };
  });
}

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

/** Remove the first occupied cell in the shot’s path and report whether it was absorbed. */
export function hitBunker(
  bunkers: readonly Bunker[],
  x: number,
  fromY: number,
  toY: number,
  emit?: EventSink,
): boolean {
  let impact: { bunker: Bunker; index: number; y: number } | undefined;
  const goingDown = toY >= fromY;
  for (const bunker of bunkers) {
    bunker.cells.forEach((cell, index) => {
      if (!crossesCell(x, fromY, toY, cell)) return;
      // Prefer the first cell the shot crosses in its direction of travel.
      if (!impact || (goingDown ? cell.y < impact.y : cell.y > impact.y))
        impact = { bunker, index, y: cell.y };
    });
  }
  if (!impact) return false;
  const [cell] = impact.bunker.cells.splice(impact.index, 1);
  if (cell) {
    const halfCell = bunkerCellSize / 2;
    emit?.({ type: "bunker-hit", x: cell.x + halfCell, y: cell.y + halfCell });
  }
  return true;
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

/** Clear every bunker cell that overlaps a surviving enemy. */
export function erodeBunkers(
  bunkers: readonly Bunker[],
  enemies: readonly Enemy[],
) {
  for (const bunker of bunkers) {
    bunker.cells = bunker.cells.filter(
      (cell) => !enemies.some((enemy) => overlapsEnemy(cell, enemy)),
    );
  }
}
