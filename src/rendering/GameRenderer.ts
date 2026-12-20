import type Phaser from "phaser";
import { field } from "../config/display";
import { defenseLineY } from "../config/gameplay";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type {
  GameEventLoop,
  GameEventMap,
  Point,
  ShotOwner,
  SparkView,
} from "../events/types";
import { makeStars } from "../rendering/stars";
import { seededRandom } from "../utils/random";
import { drawBunker, drawSprite } from "./sprites";

const starfield = {
  seed: 42,
  ticksPerStep: 8,
  brightSize: 3,
  bright: 0x707dbd,
  dim: 0x333966,
};
const dash = { inset: 4, spacing: 12, width: 6, height: 2, color: 0x314169 };
const particleSize = 3;
const protectionBlinkTicks = 6;
const projectileColors = { player: 0x60ffcf, enemy: 0xff4459 };
const projectileLayers = [
  { name: "glow", width: 8, height: 20, alpha: 0.28 },
  { name: "body", width: 4, height: 14, alpha: 1 },
  { name: "core", width: 2, height: 8, alpha: 1 },
] as const;

type SpriteCommand = Pick<GameEventMap["draw-sprite"], "name" | "x" | "y">;
type ProjectileCommand = { x: number; y: number; owner: ShotOwner };

/** Render frame draw events in fixed M3 layer order onto Phaser graphics. */
export class GameRenderer {
  private readonly stars = makeStars(seededRandom(starfield.seed));
  private enemies: SpriteCommand[] = [];
  private bonus: SpriteCommand[] = [];
  private player: GameEventMap["player-render-state"] | undefined;
  private frameTick = 0;
  private reducedMotion = false;
  private bunkers: (readonly Readonly<Point>[])[] = [];
  private projectiles: ProjectileCommand[] = [];
  private particles: readonly SparkView[] = [];

  /** Use the scene's graphics layer to draw incoming draw events. */
  constructor(private readonly graphics: Phaser.GameObjects.Graphics) {}

  /** Register rendering handlers onto the shared event loop. */
  connect(loop: GameEventLoop): Unsubscribe {
    return combineUnsubscribes([
      loop.on("render:begin", ({ tick, reducedMotion }) => {
        this.resetBuckets();
        this.frameTick = tick;
        this.reducedMotion = reducedMotion;
        this.graphics.clear();
        this.drawBackground(this.animationTick);
      }),
      loop.on("draw-sprite", ({ layer, name, x, y }) => {
        const bucket = layer === "enemy" ? this.enemies : this.bonus;
        bucket.push({ name, x, y });
      }),
      loop.on("player-render-state", (player) => {
        this.player = player;
      }),
      loop.on("draw-bunker-cells", ({ cells }) => {
        this.bunkers.push(cells);
      }),
      loop.on("draw-projectile", (projectile) => {
        this.projectiles.push(projectile);
      }),
      loop.on("draw-particles", ({ sparks }) => {
        this.particles = sparks;
      }),
      loop.on("render:end", () => this.flush()),
    ]);
  }

  /** Clear per-frame draw buckets before collecting entity draw events. */
  private resetBuckets(): void {
    this.enemies = [];
    this.bonus = [];
    this.player = undefined;
    this.bunkers = [];
    this.projectiles = [];
    this.particles = [];
  }

  /** Use the first animation frame whenever reduced motion is enabled. */
  private get animationTick(): number {
    return this.reducedMotion ? 0 : this.frameTick;
  }

  /** Paint collected commands in exact M3 Z-order regardless of handler order. */
  private flush(): void {
    const animationTick = this.animationTick;
    for (const sprite of this.enemies) {
      drawSprite(this.graphics, sprite.name, sprite.x, sprite.y, animationTick);
    }
    for (const cells of this.bunkers) drawBunker(this.graphics, cells);
    for (const sprite of this.bonus) {
      drawSprite(this.graphics, sprite.name, sprite.x, sprite.y, animationTick);
    }
    this.drawPlayer();
    for (const projectile of this.projectiles) this.drawProjectile(projectile);
    for (const spark of this.particles) {
      this.graphics
        .fillStyle(spark.color, spark.alpha)
        .fillRect(spark.x, spark.y, particleSize, particleSize);
    }
  }

  /** Paint the active ship, blinking during protection when motion is enabled. */
  private drawPlayer(): void {
    const player = this.player;
    if (!player || player.defeated) return;
    // Alternate visible and hidden six-tick intervals on the simulation clock.
    const blinkHidden =
      Math.floor(this.frameTick / protectionBlinkTicks) % 2 !== 0;
    if (player.protected && !this.reducedMotion && blinkHidden) return;

    drawSprite(this.graphics, "player", player.x, player.y, this.animationTick);
  }

  /** Draw the looping starfield and the formation's defeat line. */
  private drawBackground(tick: number): void {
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

  /** Draw a shot's glow, body, and core using its owner's color. */
  private drawProjectile({ x, y, owner }: ProjectileCommand): void {
    for (const { name, width, height, alpha } of projectileLayers) {
      const color = name === "core" ? 0xffffff : projectileColors[owner];
      this.graphics
        .fillStyle(color, alpha)
        .fillRect(x - width / 2, y - height / 2, width, height);
    }
  }
}
