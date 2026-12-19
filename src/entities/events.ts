import type { EnemyType, Point } from "./combat";

type ImpactEvent = "player-fired" | "enemy-destroyed";
type TickEvent = "extra-life" | "game-over" | "formation-step";

/** Report a bonus craft hit at the craft's center in logical pixels. */
export type BonusDestroyed = Point & { type: "bonus-destroyed" };

/** Report a lost life at the ship's center in logical pixels. */
export type ShipHit = Point & { type: "ship-hit" };

/** Report a destroyed bunker cell at its center in logical pixels. */
export type BunkerHit = Point & { type: "bunker-hit" };

export type GameEvent =
  | BunkerHit
  | ShipHit
  | BonusDestroyed
  | { [Type in ImpactEvent]: Point & { type: Type } }[ImpactEvent]
  | { [Type in TickEvent]: { type: Type; tick: number } }[TickEvent];

export type EventSink = (event: GameEvent) => void;

/** Report a defeat to combat before scoring or sending presentation events. */
export type EnemyDefeated = Point & {
  type: "enemy-defeated";
  enemyType: EnemyType;
};
