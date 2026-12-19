import type { Score } from "./Score";
import type { BonusFlight } from "./BonusFlight";
import type { Bunker } from "./Bunker";
import type { EnemyFormation } from "./EnemyFormation";
import type { Player } from "./Player";

export type EnemyType = "commander" | "fighter" | "scout";
export type Point = { x: number; y: number };
export type BonusCraft = Point & { direction: -1 | 1 };
export type Enemy = Point & { type: EnemyType };
export type Projectile = Point & { owner: "player" | "enemy" };
export interface Run {
  readonly player: Player;
  formation: EnemyFormation;
  projectiles: Projectile[];
  tick: number;
  status: "playing" | "lost";
  wave: number;
  readonly score: Score;
  bunkers: Bunker[];
  bonusFlight: BonusFlight;
}

export type PlayerInput = { direction: number; fire: boolean };
