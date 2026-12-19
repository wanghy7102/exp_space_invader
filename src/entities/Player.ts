import { field } from "../config/display";
import { defenseLineY, player as rules } from "../config/gameplay";
import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type { GameEventLoop, Point } from "../events/types";

const protectionBlinkTicks = 6;
const halfWidth = rules.width / 2;
const halfHeight = rules.height / 2;

/** Check a projectile center against the player's centered hitbox, including edges. */
function touchesPlayer(point: Point, playerX: number) {
  return (
    Math.abs(playerX - point.x) <= halfWidth &&
    Math.abs(rules.centerY - point.y) <= halfHeight
  );
}

/** Own the player ship's position, lives, and protection state via events only. */
export class Player {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  #x = field.width / 2;
  #lives: number = rules.startingLives;
  #protectedUntilTick = 0;
  #defeated = false;

  /** Register all player event handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => this.reset()),
      loop.on("phase:move", ({ input }) => this.move(input.direction)),
      loop.on("phase:player-fire", ({ input }) => {
        if (input.fire) {
          this.#loop.emit({
            type: "player-fire-requested",
            x: this.#x,
            y: defenseLineY,
          });
        }
      }),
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
      loop.on("render:entities", ({ tick, reducedMotion }) =>
        this.emitDraw(tick, reducedMotion),
      ),
    ]);
  }

  /** Remove all player handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Reset ship position, lives, and protection at the start of a run. */
  private reset(): void {
    this.#x = field.width / 2;
    this.#lives = rules.startingLives;
    this.#protectedUntilTick = 0;
    this.#defeated = false;
    this.#loop.emit({ type: "lives-changed", lives: this.#lives });
  }

  /** Apply one tick of horizontal movement without crossing either field edge. */
  private move(direction: number): void {
    const targetX = this.#x + direction * rules.speedPerTick;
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
    if (this.#lives > 0) {
      // The deadline is exclusive. It also blocks any other hits in this tick.
      this.#protectedUntilTick = tick + rules.respawnProtectionTicks;
    }
    this.#loop.emit({ type: "lives-changed", lives: this.#lives });
    this.#loop.emit({ type: "ship-hit", x: this.#x, y: rules.centerY });
    if (this.#lives === 0) {
      this.#loop.emit({ type: "player-out-of-lives", tick });
    }
  }

  /** Emit a draw event when the ship is alive and visible in its blink cycle. */
  private emitDraw(tick: number, reducedMotion: boolean): void {
    if (this.#defeated) return;
    const blinkVisible =
      reducedMotion ||
      !this.isProtected(tick) ||
      Math.floor(tick / protectionBlinkTicks) % 2 === 0;
    if (!blinkVisible) return;
    this.#loop.emit({
      type: "draw-sprite",
      layer: "player",
      name: "player",
      x: this.#x,
      y: rules.centerY,
      tick: reducedMotion ? 0 : tick,
    });
  }
}
