import type Phaser from "phaser";
import { bunkerCellSize } from "../config/bunkers";
import type { Point, SpriteName } from "../events/types";
type Sprite = {
  palette: readonly number[];
  frames: readonly (readonly string[])[];
};
const pixelSize = 2;
const bunkerPalette = { body: 0x278d6e, rim: 0x5bd7a5 };
const bunkerRimHeight = 1;
const animationTicks: Record<SpriteName, number> = {
  commander: 24,
  fighter: 24,
  scout: 24,
  player: 6,
  bonus: 8,
};

// Each digit indexes its sprite's palette. A dot is transparent. Frames share a center pivot.
const sprites: Record<SpriteName, Sprite> = {
  commander: {
    palette: [0x621c54, 0xb03879, 0xff74c5, 0xffd6f1],
    frames: [
      [
        "......2222......",
        ".....233332.....",
        "....22222222....",
        "..112211112211..",
        ".12221000012221.",
        "1222210330122221",
        "1222210330122221",
        ".12221111112221.",
        "..112222222211..",
        "....11222211....",
        ".....1.11.1.....",
        ".....2....2.....",
      ],
      [
        "......2222......",
        ".....233332.....",
        "....22222222....",
        "..112211112211..",
        ".12221000012221.",
        "1222210220122221",
        "1222210330122221",
        ".12221111112221.",
        "..112222222211..",
        "....11222211....",
        ".....1.11.1.....",
        "......2..2......",
      ],
    ],
  },
  fighter: {
    palette: [0x654230, 0xc48737, 0xffd86a, 0xfff0ae],
    frames: [
      [
        "2...2......2...2",
        "12..21....12..21",
        "122.221..122.221",
        ".12222322322221.",
        "..112222222211..",
        "...1122112211...",
        "....12200221....",
        ".....222222.....",
        "......2222......",
        ".......22.......",
        "................",
        "................",
      ],
      [
        ".2..2......2..2.",
        ".12.21....12.21.",
        "1122221..1222211",
        "1222223223222221",
        "..112222222211..",
        "...1122112211...",
        "....12200221....",
        ".....222222.....",
        "......2222......",
        ".......22.......",
        "................",
        "................",
      ],
    ],
  },
  scout: {
    palette: [0x244664, 0x2c889f, 0x6beafb, 0xc6faff],
    frames: [
      [
        "................",
        "..2..........2..",
        "..22........22..",
        "..221......122..",
        "..221.3333.122..",
        "..222122221222..",
        "...1222222221...",
        "....12233221....",
        ".....122221.....",
        ".......22.......",
        "......2..2......",
        "................",
      ],
      [
        "................",
        "................",
        "...2........2...",
        "...22......22...",
        "...2213333122...",
        "...2222222222...",
        "....12222221....",
        ".....123321.....",
        "......1221......",
        ".......22.......",
        ".......2........",
        "................",
      ],
    ],
  },
  player: {
    palette: [0x164e57, 0x2bb793, 0x7fffc0, 0xe4fff1, 0xf9dc81],
    frames: [
      [
        ".........33.........",
        ".........22.........",
        "........3223........",
        "........2112........",
        ".......221122.......",
        ".......213312.......",
        "......22133122......",
        "..2...22111122...2..",
        "..22.2223113222.22..",
        ".122222230032222221.",
        "12222222222222222221",
        "11122011222211022111",
        "...11...1111...11...",
        "....4....44....4....",
      ],
      [
        ".........33.........",
        ".........22.........",
        "........3223........",
        "........2112........",
        ".......221122.......",
        ".......213312.......",
        "......22133122......",
        "..2...22111122...2..",
        "..22.2223113222.22..",
        ".122222230032222221.",
        "12222222222222222221",
        "11122011222211022111",
        "...114..1111..411...",
        ".........33.........",
      ],
    ],
  },
  bonus: {
    palette: [0x641f40, 0xb83153, 0xff526f, 0xffdfb3],
    frames: [
      [
        ".......222222.......",
        ".....2222332222.....",
        "....221133331122....",
        "...22111333311122...",
        ".112222222222222211.",
        "12222222222222222221",
        "12232223223222322321",
        ".112222222222222211.",
        "...1111122211111...",
        "........33..........",
      ],
      [
        ".......222222.......",
        ".....2222332222.....",
        "....221133331122....",
        "...22111333311122...",
        ".112222222222222211.",
        "12222222222222222221",
        "12222322233223222221",
        ".112222222222222211.",
        "...1111122211111...",
        ".........33.........",
      ],
    ],
  },
};

type Frame = { width: number; height: number; pixels: readonly PixelRun[] };
type PixelRun = { x: number; y: number; length: number; color: number };

/** Precompute contiguous same-color runs so a frame needs fewer draw commands. */
function compileFrame(
  rows: readonly string[],
  palette: readonly number[],
): Frame {
  const width = Math.max(...rows.map((row) => row.length));
  const pixels: PixelRun[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const cell = row[x];
      let end = x + 1;
      while (row[end] === cell) end++;
      const color = palette[Number(cell)];
      if (color !== undefined) pixels.push({ x, y, length: end - x, color });
      x = end;
    }
  });
  return { width, height: rows.length, pixels };
}

/** Compile all drawing frames for one sprite while keeping its palette local. */
function compileSprite(sprite: Sprite) {
  return sprite.frames.map((rows) => compileFrame(rows, sprite.palette));
}

const atlas: Record<SpriteName, readonly Frame[]> = {
  commander: compileSprite(sprites.commander),
  fighter: compileSprite(sprites.fighter),
  scout: compileSprite(sprites.scout),
  player: compileSprite(sprites.player),
  bonus: compileSprite(sprites.bonus),
};

/** Paint one centered frame and keep its pivot fixed across animation frames. */
export function drawSprite(
  graphics: Phaser.GameObjects.Graphics,
  name: SpriteName,
  centerX: number,
  centerY: number,
  tick: number,
) {
  const frames = atlas[name];
  const frame = frames[Math.floor(tick / animationTicks[name]) % frames.length];
  if (!frame) return;
  const left = Math.round(centerX) - (frame.width * pixelSize) / 2;
  const top = Math.round(centerY) - (frame.height * pixelSize) / 2;
  for (const pixel of frame.pixels) {
    graphics
      .fillStyle(pixel.color)
      .fillRect(
        left + pixel.x * pixelSize,
        top + pixel.y * pixelSize,
        pixel.length * pixelSize,
        pixelSize,
      );
  }
}

/** Paint each intact bunker cell from its top-left corner, leaving damage gaps visible. */
export function drawBunker(
  graphics: Phaser.GameObjects.Graphics,
  cells: readonly Readonly<Point>[],
): void {
  for (const { x, y } of cells) {
    graphics
      .fillStyle(bunkerPalette.body)
      .fillRect(x, y, bunkerCellSize, bunkerCellSize);
    graphics
      .fillStyle(bunkerPalette.rim)
      .fillRect(x, y, bunkerCellSize, bunkerRimHeight);
  }
}
