export type EnemyType = "commander" | "fighter" | "scout";
export type Point = { x: number; y: number };
export type Enemy = Point & { type: EnemyType };
export type Projectile = Point & { owner: "player" | "enemy" };
export interface Run {
  playerX: number;
  enemies: Enemy[];
  projectiles: Projectile[];
  tick: number;
  status: "playing" | "won" | "lost";
  heading: number;
  nextEnemyFireTick: number;
}

export type PlayerInput = { direction: number; fire: boolean };
