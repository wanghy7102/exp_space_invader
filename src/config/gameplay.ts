import type { EnemyType } from "../entities/combat";

// Distances are logical pixels. Movement uses fixed simulation ticks.
export const simulation = {
  tickDurationMs: 1000 / 60,
  maxFrameMs: 100,
} as const;
export const player = {
  centerY: 584,
  width: 40,
  height: 28,
  speedPerTick: 4,
} as const;
export const defenseLineY = player.centerY - player.height / 2;
export const enemy = { width: 32, height: 24 } as const;
export const formation = {
  columns: 8,
  rows: [
    "commander",
    "fighter",
    "fighter",
    "scout",
    "scout",
  ] as const satisfies readonly EnemyType[],
  startX: 65,
  startY: 104,
  columnSpacing: 50,
  rowSpacing: 44,
  initialSpeedPerTick: 0.375,
  speedGainPerKill: 1 / 32,
  descentDistance: 18,
} as const;

export const fireTiming = {
  initialDelayTicks: 72,
  minIntervalTicks: 36,
  maxIntervalTicks: 72,
} as const;
export const projectile = {
  playerSpeedPerTick: 10,
  enemySpeedPerTick: 4,
} as const;
