import type Phaser from "phaser";
import { field } from "../config/display";
import { bunkerCellSize } from "../config/bunkers";
import { defenseLineY, player, simulation } from "../config/gameplay";
import type { GameEvent } from "../entities/events";
import { PixelBursts } from "./PixelBursts";
import type { Run } from "../systems/combat";
import { seededRandom } from "../utils/random";
import { makeStars } from "../systems/stars";
import { drawSprite } from "./sprites";

const starfield = {
  seed: 42,
  ticksPerStep: 8,
  brightSize: 3,
  bright: 0x707dbd,
  dim: 0x333966,
};
const dash = { inset: 4, spacing: 12, width: 6, height: 2, color: 0x314169 };
const bunkerColor = 0x278d6e;
const bunkerRim = 0x5bd7a5;
const bunkerRimHeight = 1;
const protectionBlinkTicks = 6;
const projectileColors = { player: 0x60ffcf, enemy: 0xff4459 };
const projectileLayers = [
  { name: "glow", width: 8, height: 20, alpha: 0.28 },
  { name: "body", width: 4, height: 14, alpha: 1 },
  { name: "core", width: 2, height: 8, alpha: 1 },
] as const;

export class GameRenderer {
  private readonly stars = makeStars(seededRandom(starfield.seed));
  private readonly bursts = new PixelBursts();

  /** Use the scene’s graphics layer to draw the playfield. */
  constructor(
    private readonly graphics: Phaser.GameObjects.Graphics,
    private readonly reducedMotion = false,
  ) {}

  /** Process the visual events of one simulation tick. */
  updateEffects(events: readonly GameEvent[]) {
    if (!this.reducedMotion) this.bursts.update(events);
  }

  /** Let the final burst finish after the simulation has stopped. */
  finishEffects(deltaMs: number) {
    // Convert render time to the same tick units used by active-play particles.
    return this.bursts.ageBy(deltaMs / simulation.tickDurationMs);
  }

  /** Clear transient visual effects before a new run. */
  resetEffects() {
    this.bursts.reset();
  }

  /** Redraw the playfield from the current simulation state. */
  render(run: Run) {
    this.graphics.clear();
    const animationTick = this.reducedMotion ? 0 : run.tick;
    this.drawBackground(animationTick);
    for (const enemy of run.enemies)
      drawSprite(this.graphics, enemy.type, enemy.x, enemy.y, animationTick);
    this.drawBunkers(run.bunkers);
    if (run.bonus)
      drawSprite(
        this.graphics,
        "bonus",
        run.bonus.x,
        run.bonus.y,
        animationTick,
      );
    if (shipVisible(run, this.reducedMotion))
      drawSprite(
        this.graphics,
        "player",
        run.playerX,
        player.centerY,
        animationTick,
      );
    for (const projectile of run.projectiles) this.drawProjectile(projectile);
    this.bursts.draw(this.graphics);
  }

  /** Draw the occupied cells of each bunker so damage leaves visible gaps. */
  private drawBunkers(bunkers: Run["bunkers"]) {
    for (const bunker of bunkers) {
      for (const { x, y } of bunker.cells) {
        this.graphics
          .fillStyle(bunkerColor)
          .fillRect(x, y, bunkerCellSize, bunkerCellSize);
        this.graphics
          .fillStyle(bunkerRim)
          .fillRect(x, y, bunkerCellSize, bunkerRimHeight);
      }
    }
  }

  /** Draw the looping starfield and the formation’s defeat line. */
  private drawBackground(tick: number) {
    for (const { x, y, speed } of this.stars) {
      const offset = Math.floor((tick * speed) / starfield.ticksPerStep);
      const color =
        speed === starfield.brightSize ? starfield.bright : starfield.dim;
      this.graphics
        .fillStyle(color)
        .fillRect(x, (y + offset) % field.height, speed, speed);
    }
    for (let x = dash.inset; x < field.width; x += dash.spacing) {
      this.graphics
        .fillStyle(dash.color)
        .fillRect(x, defenseLineY, dash.width, dash.height);
    }
  }

  /** Draw a shot’s glow, body, and core using its owner’s color. */
  private drawProjectile({ x, y, owner }: Run["projectiles"][number]) {
    for (const { name, width, height, alpha } of projectileLayers) {
      const color = name === "core" ? 0xffffff : projectileColors[owner];
      this.graphics
        .fillStyle(color, alpha)
        .fillRect(x - width / 2, y - height / 2, width, height);
    }
  }
}

/** Decide whether to draw the ship during normal play or its protection blink. */
function shipVisible(run: Run, reducedMotion: boolean) {
  if (run.status === "lost") return false;
  if (reducedMotion || run.tick >= run.protectedUntilTick) return true;
  // Alternate visible and hidden blocks of ticks. Pausing freezes the blink with the run.
  return Math.floor(run.tick / protectionBlinkTicks) % 2 === 0;
}
