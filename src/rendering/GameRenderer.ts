import type Phaser from "phaser";
import { field } from "../config/display";
import { defenseLineY, player } from "../config/gameplay";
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
const projectileColors = { player: 0x60ffcf, enemy: 0xff4459 };
const projectileLayers = [
  { name: "glow", width: 8, height: 20, alpha: 0.28 },
  { name: "body", width: 4, height: 14, alpha: 1 },
  { name: "core", width: 2, height: 8, alpha: 1 },
] as const;

export class GameRenderer {
  private readonly stars = makeStars(seededRandom(starfield.seed));
  constructor(private readonly graphics: Phaser.GameObjects.Graphics) {}

  render(run: Run) {
    this.graphics.clear();
    this.drawBackground(run.tick);
    for (const enemy of run.enemies)
      drawSprite(this.graphics, enemy.type, enemy.x, enemy.y);
    if (run.status !== "lost")
      drawSprite(this.graphics, "player", run.playerX, player.centerY);
    for (const projectile of run.projectiles) this.drawProjectile(projectile);
  }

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

  private drawProjectile({ x, y, owner }: Run["projectiles"][number]) {
    for (const { name, width, height, alpha } of projectileLayers) {
      const color = name === "core" ? 0xffffff : projectileColors[owner];
      this.graphics
        .fillStyle(color, alpha)
        .fillRect(x - width / 2, y - height / 2, width, height);
    }
  }
}
