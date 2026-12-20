import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, SparkView } from "../events/types";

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

/** Manage transient pixel bursts strictly through events without Phaser dependencies. */
export class PixelBursts {
  #sparks: Spark[] = [];

  /** Register burst handlers onto the shared event loop. */
  connect(loop: GameEventLoop, initialReducedMotion = false): Unsubscribe {
    let reducedMotion = initialReducedMotion;
    const spawnFor = (
      type: keyof typeof styles,
      event: { x: number; y: number },
    ) => {
      if (!reducedMotion) this.spawn(event.x, event.y, styles[type]);
    };
    return combineUnsubscribes([
      loop.on("run-started", () => this.reset()),
      loop.on("motion-preference-changed", (event) => {
        reducedMotion = event.reducedMotion;
        if (reducedMotion) this.reset();
      }),
      loop.on("advance", () => {
        // Age existing sparks before phase events spawn new bursts for this tick.
        if (!reducedMotion) this.ageBy(1);
      }),
      loop.on("enemy-destroyed", (event) => spawnFor("enemy-destroyed", event)),
      loop.on("ship-hit", (event) => spawnFor("ship-hit", event)),
      loop.on("bonus-destroyed", (event) => spawnFor("bonus-destroyed", event)),
      loop.on("bunker-hit", (event) => spawnFor("bunker-hit", event)),
      loop.on("player-fired", (event) => spawnFor("player-fired", event)),
      loop.on("effects-age", (event) => {
        if (!event.reducedMotion && this.ageBy(event.ticks)) {
          loop.emit({
            type: "render-requested",
            reducedMotion: event.reducedMotion,
          });
        }
      }),
      loop.on("render:entities", () => {
        if (this.#sparks.length === 0) return;
        loop.emit({ type: "draw-particles", sparks: this.toViews() });
      }),
    ]);
  }

  /** Age active sparks and report whether a redraw is needed to clear old pixels. */
  ageBy(ticks: number): boolean {
    if (this.#sparks.length === 0) return false;
    for (const spark of this.#sparks) spark.age += ticks;
    this.#sparks = this.#sparks.filter(({ age, lifetime }) => age < lifetime);
    return true;
  }

  /** Remove effects left over from a previous run. */
  reset(): void {
    this.#sparks = [];
  }

  /** Convert active sparks into renderable pixel coordinates and fade levels. */
  private toViews(): SparkView[] {
    return this.#sparks.map((spark) => ({
      x: Math.round(spark.x + spark.dx * spark.age - originOffset),
      y: Math.round(spark.y + spark.dy * spark.age - originOffset),
      alpha: 1 - spark.age / spark.lifetime,
      color: spark.color,
    }));
  }

  /** Distribute sparks over a circle with alternating speeds for varied reach. */
  private spawn(x: number, y: number, style: BurstStyle): void {
    for (let index = 0; index < style.count; index++) {
      const angle = 2 * Math.PI * (index / style.count);
      const speed = index % 2 === 0 ? style.speed : style.speed / 2;
      this.#sparks.push({
        x,
        y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        age: 0,
        color: style.color,
        lifetime: style.lifetime,
      });
    }
    if (this.#sparks.length > particlesPerFrameLimit) {
      this.#sparks = this.#sparks.slice(-particlesPerFrameLimit);
    }
  }
}
