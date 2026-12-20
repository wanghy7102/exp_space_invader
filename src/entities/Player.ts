import { field } from "../config/display";
import {
  defenseLineY,
  playerGeometry,
  ticksPerSecond,
} from "../config/gameplay";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, Point } from "../events/types";

const hitboxWidth = 40;
const speedPerTick = 4;
const startingLives = 3;
export const respawnProtectionTicks = 2 * ticksPerSecond;

const halfWidth = hitboxWidth / 2;
const halfHeight = playerGeometry.height / 2;

/** Check a projectile center against the player's centered hitbox, including edges. */
function touchesPlayer(point: Point, playerX: number) {
  return (
    Math.abs(playerX - point.x) <= halfWidth &&
    Math.abs(playerGeometry.centerY - point.y) <= halfHeight
  );
}

/** Own the player ship's position, lives, and protection state via events only. */
export class Player {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #x = field.width / 2;
  #lives: number = startingLives;
  #protectedUntilTick = 0;
  #defeated = false;
  #fireQueued = false;

  /** Register all player event handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => this.reset()),
      loop.on("wave-started", () => this.clearFire()),
      loop.on("mode-changed", () => this.clearFire()),
      loop.on("phase:move", ({ input }) => this.move(input.direction)),
      loop.on("phase:player-fire", ({ input }) => this.requestFire(input.fire)),
      loop.on("player-fired", () => this.clearFire()),
      loop.on("shot-swept", (event) => {
        if (
          event.owner === "enemy" &&
          touchesPlayer({ x: event.x, y: event.toY }, this.#x)
        ) {
          this.#loop.emit({
            type: "impact-candidate",
            shotId: event.shotId,
            kind: "player",
          });
        }
      }),
      loop.on("player-struck", ({ tick }) => this.applyHit(tick)),
      loop.on("extra-life", () => {
        this.#lives++;
        this.#loop.emit({ type: "lives-changed", lives: this.#lives });
      }),
      loop.on("game-over", () => {
        this.#defeated = true;
      }),
      loop.on("render:entities", ({ tick }) => this.emitRenderState(tick)),
    ]);
  }

  /** Remove all player handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Reset ship position, lives, and protection at the start of a run. */
  private reset(): void {
    this.#x = field.width / 2;
    this.#lives = startingLives;
    this.#protectedUntilTick = 0;
    this.#defeated = false;
    this.clearFire();
    this.#loop.emit({ type: "lives-changed", lives: this.#lives });
  }

  /** Keep one manual press pending until Projectiles accepts it. */
  private requestFire(pressed: boolean): void {
    this.#fireQueued ||= pressed;
    if (!this.#fireQueued) return;
    this.#loop.emit({
      type: "player-fire-requested",
      x: this.#x,
      y: defenseLineY,
    });
  }

  /** Discard the pending fire press on acceptance or interruption. */
  private clearFire(): void {
    this.#fireQueued = false;
  }

  /** Apply one tick of horizontal movement without crossing either field edge. */
  private move(direction: number): void {
    const targetX = this.#x + direction * speedPerTick;
    this.#x = Math.max(halfWidth, Math.min(field.width - halfWidth, targetX));
  }

  /** Report whether a hit would be absorbed by respawn protection at the given tick. */
  private isProtected(tick: number): boolean {
    return tick < this.#protectedUntilTick;
  }

  /** Apply a confirmed hit and emit life-loss events only when damage is accepted. */
  private applyHit(tick: number): void {
    if (this.#lives === 0 || this.isProtected(tick)) return;
    this.#lives--;
    this.clearFire();
    if (this.#lives > 0) {
      // The deadline is exclusive. It also blocks any other hits in this tick.
      this.#protectedUntilTick = tick + respawnProtectionTicks;
    }
    this.#loop.emit({ type: "lives-changed", lives: this.#lives });
    this.#loop.emit({
      type: "ship-hit",
      x: this.#x,
      y: playerGeometry.centerY,
    });
    if (this.#lives === 0) {
      this.#loop.emit({ type: "player-out-of-lives", tick });
    }
  }

  /** Report the ship's position, defeat, and protection at the requested tick. */
  private emitRenderState(tick: number): void {
    this.#loop.emit({
      type: "player-render-state",
      x: this.#x,
      y: playerGeometry.centerY,
      defeated: this.#defeated,
      protected: this.isProtected(tick),
    });
  }
}
