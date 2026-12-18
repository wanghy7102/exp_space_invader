import type { Player } from "./Player";

export type EnemyType = "commander" | "fighter" | "scout";
export type Point = { x: number; y: number };
export type Bunker = { cells: Point[] };
export type BonusCraft = Point & { direction: -1 | 1 };
export type Enemy = Point & { type: EnemyType };
export type Projectile = Point & { owner: "player" | "enemy" };
export interface Run {
  readonly player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  tick: number;
  status: "playing" | "lost";
  wave: number;
  score: number;
  bunkers: Bunker[];
  bonus: BonusCraft | null;
  nextBonusTick: number;
  heading: number;
  formationBeatProgress: number;
  nextEnemyFireTick: number;
}

export type PlayerInput = { direction: number; fire: boolean };
