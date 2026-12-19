import { requireElement } from "../ui/GameHud";
import Phaser from "phaser";
import { seededRandom } from "../utils/random";
import { advance, makeStars } from "../rendering/stars";

const glyphs: Record<string, number[]> = {
  S: [31, 16, 16, 31, 1, 1, 31],
  P: [30, 17, 17, 30, 16, 16, 16],
  A: [14, 17, 17, 31, 17, 17, 17],
  C: [15, 16, 16, 16, 16, 16, 15],
  E: [31, 16, 16, 30, 16, 16, 31],
  I: [31, 4, 4, 4, 4, 4, 31],
  N: [17, 25, 25, 21, 19, 19, 17],
  V: [17, 17, 17, 17, 17, 10, 4],
  D: [30, 17, 17, 17, 17, 17, 30],
  R: [30, 17, 17, 30, 20, 18, 17],
};
export class Calibration extends Phaser.Scene {
  /** Render the deterministic calibration frame and signal when it is ready. */
  create() {
    const g = this.add.graphics();
    const stars = makeStars(seededRandom(42));
    advance(stars, 60);
    for (const { x, y, speed } of stars) {
      g.fillStyle(speed === 3 ? 0x889ddd : 0x344374).fillRect(
        x,
        y,
        speed,
        speed,
      );
    }
    title(g, "SPACE", 94, 14, 0xf2faff);
    title(g, "INVADER", 218, 10, 0x59efef);
    drawHorizon(g);
    drawCraft(g);
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      requireElement("footer").textContent = "M0 · SYSTEMS ONLINE";
    });
  }
}
/** Draw a centered title word from five-bit glyph rows, with a drop shadow. */
function title(
  g: Phaser.GameObjects.Graphics,
  word: string,
  y: number,
  size: number,
  color: number,
) {
  const start = 240 - ((word.length * 6 - 1) * size) / 2;
  for (const offset of [6, 0]) {
    Array.from(word).forEach((letter, i) =>
      glyphs[letter]?.forEach((row, j) => {
        for (let bit = 0; bit < 5; bit++)
          if (row & (16 >> bit))
            g.fillStyle(offset ? 0x502090 : color).fillRect(
              start + (6 * i + bit) * size,
              y + j * size + offset,
              size,
              size,
            );
      }),
    );
  }
}
/** Draw the striped horizon behind the calibration ship. */
function drawHorizon(g: Phaser.GameObjects.Graphics) {
  for (let i = 0; i < 40; i++) {
    const half = 4 * Math.round(Math.sqrt(400 - (i - 20) ** 2));
    g.fillStyle(i < 12 ? 0xffb358 : i < 24 ? 0xff637c : 0xe73298).fillRect(
      240 - half,
      356 + i * 4,
      half * 2,
      i < 18 ? 4 : 2,
    );
  }
}
/** Draw the calibration ship by mapping its pixel mask to palette colors. */
function drawCraft(g: Phaser.GameObjects.Graphics) {
  const palette: Record<string, number> = {
    w: 0xdeffff,
    g: 0x54ffbd,
    b: 0x275297,
    d: 0x101630,
    f: 0xffbd52,
  };
  const craft = [
    ".......w.......",
    "......wgw......",
    "......wgw......",
    ".....wgdgw.....",
    "..w..wdbdw..w..",
    "..gwwgdbdgwwg..",
    ".wggggdddggggw.",
    "wggbbgggggbbggw",
    "gbbddbbgbbddbbg",
    "b..gf..b..fg..b",
    "...ff.....ff...",
    "...f.......f...",
  ];
  craft.forEach((row, y) =>
    Array.from(row).forEach((pixel, x) => {
      const color = palette[pixel];
      if (color) g.fillStyle(color).fillRect(180 + x * 8, 414 + y * 8, 8, 8);
    }),
  );
}
