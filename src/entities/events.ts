import type { EnemyType, Point } from "./combat";

type ImpactEvent =
  | "player-fired"
  | "enemy-destroyed"
  | "ship-hit"
  | "bonus-destroyed"
  | "bunker-hit";
type TickEvent = "extra-life" | "game-over" | "formation-step";

export type GameEvent =
  | { [Type in ImpactEvent]: Point & { type: Type } }[ImpactEvent]
  | { [Type in TickEvent]: { type: Type; tick: number } }[TickEvent];

export type EventSink = (event: GameEvent) => void;

/** Report a defeat to combat before scoring or sending presentation events. */
export type EnemyDefeated = Point & {
  type: "enemy-defeated";
  enemyType: EnemyType;
};
