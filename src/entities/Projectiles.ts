import { field } from "../config/display";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, ShotOwner } from "../events/types";

const projectile = {
  playerSpeedPerTick: 10,
  enemySpeedPerTick: 4,
} as const;

type ActiveShot = {
  readonly id: number;
  readonly owner: ShotOwner;
  readonly x: number;
  y: number;
};

/** Own all active player and enemy projectiles and emit swept paths each tick. */
export class Projectiles {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #shots: ActiveShot[] = [];
  #nextId = 1;

  /** Register projectile handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => this.clear()),
      loop.on("wave-started", () => this.clear()),
      loop.on("player-fire-requested", ({ x, y }) => this.firePlayer(x, y)),
      loop.on("enemy-shot-fired", ({ x, y }) => this.spawn("enemy", x, y)),
      loop.on("projectile-spawned", ({ owner, x, y }) =>
        this.spawn(owner, x, y),
      ),
      loop.on("phase:player-shots", ({ tick }) =>
        this.sweep("player", -projectile.playerSpeedPerTick, tick),
      ),
      loop.on("phase:enemy-shots", ({ tick }) =>
        this.sweep("enemy", projectile.enemySpeedPerTick, tick),
      ),
      loop.on("shot-consumed", ({ shotId }) => this.remove(shotId)),
      loop.on("phase:cleanup-shots", () => this.removeOffscreen()),
      loop.on("render:entities", () => this.emitDraw()),
    ]);
  }

  /** Remove all projectile handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Drop every live projectile at run or wave transitions. */
  private clear(): void {
    this.#shots = [];
  }

  /** Accept a player shot only when no previous player shot is still active. */
  private firePlayer(x: number, y: number): void {
    if (this.#shots.some((shot) => shot.owner === "player")) return;
    this.spawn("player", x, y);
    this.#loop.emit({ type: "player-fired", x, y });
  }

  /** Add a live projectile with a unique identifier. */
  private spawn(owner: ShotOwner, x: number, y: number): void {
    this.#shots.push({ id: this.#nextId++, owner, x, y });
  }

  /** Advance shots of one owner and emit their swept segments for collision tests. */
  private sweep(owner: ShotOwner, deltaY: number, tick: number): void {
    const moving = this.#shots.filter((shot) => shot.owner === owner);
    for (const shot of moving) {
      const fromY = shot.y;
      shot.y += deltaY;
      this.#loop.emit({
        type: "shot-swept",
        shotId: shot.id,
        owner,
        x: shot.x,
        fromY,
        toY: shot.y,
        tick,
      });
    }
  }

  /** Remove a projectile after an impact resolver consumes it. */
  private remove(shotId: number): void {
    this.#shots = this.#shots.filter((shot) => shot.id !== shotId);
  }

  /** Discard projectiles that have traveled beyond the vertical playfield bounds. */
  private removeOffscreen(): void {
    this.#shots = this.#shots.filter(
      (shot) => shot.y >= 0 && shot.y < field.height,
    );
  }

  /** Emit a draw event for every surviving projectile. */
  private emitDraw(): void {
    for (const shot of this.#shots) {
      this.#loop.emit({
        type: "draw-projectile",
        x: shot.x,
        y: shot.y,
        owner: shot.owner,
      });
    }
  }
}
