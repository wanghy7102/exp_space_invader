import type { EventSink } from "../entities/events";
import {
  bunkerCellSize,
  bunkerCount,
  bunkerShape,
  bunkerTopY,
} from "../config/bunkers";
import { field } from "../config/display";
import { Bunker } from "../entities/Bunker";
import type { Point } from "../entities/combat";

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
    return new Bunker(cells);
  });
}

/** Resolve the earliest bunker impact before combat checks other targets. */
export function hitBunker(
  bunkers: readonly Bunker[],
  x: number,
  fromY: number,
  toY: number,
  emit?: EventSink,
): boolean {
  let impact: { bunker: Bunker; cell: Readonly<Point> } | undefined;
  const goingDown = toY >= fromY;
  for (const bunker of bunkers) {
    const cell = bunker.findImpact(x, fromY, toY);
    if (
      cell &&
      (!impact || (goingDown ? cell.y < impact.cell.y : cell.y > impact.cell.y))
    )
      impact = { bunker, cell };
  }
  const center = impact?.bunker.damage(impact.cell);
  if (!center) return false;
  emit?.({ type: "bunker-hit", ...center });
  return true;
}
