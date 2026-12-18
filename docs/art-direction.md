# M3 pixel art and display

The playfield uses 480 × 640 logical pixels. The original sprite atlas lives in [sprites.ts](../src/rendering/sprites.ts). Each frame is a local pixel mask with a top-left origin at (0, 0). The atlas compiles adjacent cells of the same color into one draw command. A mask cell covers 2 × 2 logical pixels. Every frame is centered on the entity's position.

| Plate       | Frame size in logical pixels | Pivot in logical pixels | Ticks per frame | Silhouette                                   |
| ----------- | ---------------------------: | ----------------------: | --------------: | -------------------------------------------- |
| Commander   |                      32 × 24 |                (16, 12) |              24 | Broad diamond with a downward split tail     |
| Fighter     |                      32 × 24 |                (16, 12) |              24 | Swept wings around a pointed lower hull      |
| Scout       |                      32 × 24 |                (16, 12) |              24 | Upright pincers around a compact hull        |
| Player      |                      40 × 28 |                (20, 14) |               6 | Narrow nose, wide swept fins                 |
| Bonus craft |                      40 × 20 |                (20, 10) |               8 | Wide rounded hull with shifting signal lamps |

Bunkers draw directly from the live collision cells, so a visual opening matches the cover available in combat. Pixel bursts follow impact events and use fixed directions and simulation ticks. Visual effects use their own state so they cannot alter enemy firing or hit detection.

The original Flight Deck font has five columns and seven rows per glyph. The HUD ships with the generated TTF and loads it locally. To regenerate it, run `python src/assets/build_flight_deck.py` in an environment with FontTools installed.

The CRT toggle applies CSS scanlines, corner rounding, and edge glow to the display. With the system reduced-motion preference active, the display starts with CRT disabled and the renderer uses still frames and suppresses impact particles.
