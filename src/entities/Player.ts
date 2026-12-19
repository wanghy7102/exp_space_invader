import { field } from "../config/display";
import { player as rules } from "../config/gameplay";

import type { ShipHit } from "./events";

/** Own the ship's position, lives, and respawn protection for one run. */
export class Player {
  #x = field.width / 2;
  #lives: number = rules.startingLives;
  #protectedUntilTick = 0;

  /** Read the ship's horizontal center in logical pixels. */
  get x() {
    return this.#x;
  }

  /** Read the fixed vertical center used by both collision and rendering. */
  get y() {
    return rules.centerY;
  }

  /** Read how many ships remain, including the active ship. */
  get lives() {
    return this.#lives;
  }

  /** Apply one tick of horizontal movement without crossing either field edge. */
  move(direction: number) {
    const halfWidth = rules.width / 2;
    const targetX = this.#x + direction * rules.speedPerTick;
    this.#x = Math.max(halfWidth, Math.min(field.width - halfWidth, targetX));
  }

  /** Report whether a hit would be absorbed by protection at the given tick. */
  isProtected(tick: number) {
    return tick < this.#protectedUntilTick;
  }

  /** Apply an incoming hit and return a ShipHit event only if it costs a life. */
  takeHit(tick: number): ShipHit | undefined {
    if (this.#lives === 0 || this.isProtected(tick)) return;
    this.#lives--;
    if (this.#lives > 0) {
      // The deadline is exclusive. It also blocks any other hits in this tick.
      this.#protectedUntilTick = tick + rules.respawnProtectionTicks;
    }
    return { type: "ship-hit", x: this.x, y: this.y };
  }

  /** Add a life awarded by the scoring system. */
  grantLife() {
    this.#lives++;
  }
}
