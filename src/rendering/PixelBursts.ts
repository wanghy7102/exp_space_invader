import type Phaser from "phaser";
import type { GameEvent } from "../entities/events";

type BurstStyle = {
  color: number;
  speed: number;
  lifetime: number;
  count: number;
};
type Spark = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  age: number;
  lifetime: number;
  color: number;
};
const styles = {
  "enemy-destroyed": { color: 0xf9ce7d, speed: 2, lifetime: 18, count: 12 },
  "ship-hit": { color: 0x93ffbc, speed: 2.8, lifetime: 24, count: 16 },
  "bonus-destroyed": { color: 0xff82a0, speed: 2.4, lifetime: 24, count: 16 },
  "bunker-hit": { color: 0x74dbab, speed: 1.3, lifetime: 10, count: 5 },
  "player-fired": { color: 0xb7ffdb, speed: 0.7, lifetime: 6, count: 5 },
} as const satisfies Record<string, BurstStyle>;
const particlesPerFrameLimit = 192;
const particleSize = 3;
const originOffset = particleSize / 2;

/** Keep transient pixel effects separate from simulation and gameplay randomness. */
export class PixelBursts {
  private sparks: Spark[] = [];

  /** Age effects once per simulation tick and spawn sparks for positional events. */
  update(events: readonly GameEvent[]) {
    this.ageBy(1);
    for (const event of events) {
      if (!("x" in event)) continue;
      const style = styles[event.type];
      if (style) this.spawn(event.x, event.y, style);
    }
  }

  /** Age active sparks and report whether a redraw is needed to clear old pixels. */
  ageBy(ticks: number) {
    if (this.sparks.length === 0) return false;
    for (const spark of this.sparks) spark.age += ticks;
    this.sparks = this.sparks.filter(({ age, lifetime }) => age < lifetime);
    return true;
  }

  /** Remove effects left over from a previous run. */
  reset() {
    this.sparks = [];
  }

  /** Render fading particles at their analytic positions for the current age. */
  draw(graphics: Phaser.GameObjects.Graphics) {
    for (const spark of this.sparks) {
      const x = Math.round(spark.x + spark.dx * spark.age - originOffset);
      const y = Math.round(spark.y + spark.dy * spark.age - originOffset);
      graphics
        .fillStyle(spark.color, 1 - spark.age / spark.lifetime)
        .fillRect(x, y, particleSize, particleSize);
    }
  }

  /** Distribute sparks over a circle with alternating speeds for varied reach. */
  private spawn(x: number, y: number, style: BurstStyle) {
    for (let index = 0; index < style.count; index++) {
      const angle = 2 * Math.PI * (index / style.count);
      const speed = index % 2 === 0 ? style.speed : style.speed / 2;
      this.sparks.push({
        x,
        y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        age: 0,
        color: style.color,
        lifetime: style.lifetime,
      });
    }
    if (this.sparks.length > particlesPerFrameLimit) {
      this.sparks = this.sparks.slice(-particlesPerFrameLimit);
    }
  }
}
