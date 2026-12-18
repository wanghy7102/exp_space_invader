import type Phaser from "phaser";
import type { EnemyType } from "../entities/combat";

type Sprite = { color: number; rows: string[] };
type SpriteName = EnemyType | "player" | "bonus";
const pixelSize = 4;
const highlight = 0xffffff;
const canopy = 0x4862bb;

// Transparent cells use '.', '#' uses the ship color, 'w' and 'b' are accents.
const sprites: Record<SpriteName, Sprite> = {
  commander: {
    color: 0xff70c9,
    rows: [
      "...##...",
      "..####..",
      "##.ww.##",
      ".######.",
      "..#..#..",
      ".#....#.",
    ],
  },
  fighter: {
    color: 0xffd859,
    rows: [
      "#......#",
      "##.##.##",
      ".######.",
      "..w##w..",
      "..####..",
      "...##...",
    ],
  },
  scout: {
    color: 0x53defe,
    rows: [
      "..####..",
      ".######.",
      "##.ww.##",
      "#.####.#",
      "..#..#..",
      "..#..#..",
    ],
  },
  bonus: {
    color: 0xff536e,
    rows: [
      "...####...",
      "..######..",
      ".##wwww##.",
      "##########",
      ".w.#..#.w.",
    ],
  },
  player: {
    color: 0x53ffc1,
    rows: [
      "....ww....",
      "....##....",
      "...#bb#...",
      ".#.#bb#.#.",
      "##########",
      "##bb##bb##",
      "#...ww...#",
    ],
  },
};

/** Paint the named pixel mask centered at the given playfield position. */
export function drawSprite(
  graphics: Phaser.GameObjects.Graphics,
  name: SpriteName,
  centerX: number,
  centerY: number,
) {
  const { rows, color } = sprites[name];
  const top = Math.round(centerY) - (rows.length * pixelSize) / 2;
  rows.forEach((row, rowIndex) => {
    const left = Math.round(centerX) - (row.length * pixelSize) / 2;
    for (let column = 0; column < row.length; column++) {
      const cell = row[column];
      if (cell === ".") continue;
      const fill = cell === "w" ? highlight : cell === "b" ? canopy : color;
      graphics
        .fillStyle(fill)
        .fillRect(
          left + column * pixelSize,
          top + rowIndex * pixelSize,
          pixelSize,
          pixelSize,
        );
    }
  });
}
