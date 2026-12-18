export const bunkerCellSize = 4;
export const bunkerCount = 4;
export const bunkerTopY = 470;

// Each occupied cell is a square of cover. Open cells form the arch.
export const bunkerShape = [
  "...######...",
  "..########..",
  ".##########.",
  "############",
  "############",
  "####....####",
  "###......###",
] as const;
