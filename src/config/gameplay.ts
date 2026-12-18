import type { EnemyType } from "../entities/combat";

// Distances are logical pixels. Movement uses fixed simulation ticks.
const ticksPerSecond = 60;
export const simulation = {
  tickDurationMs: 1000 / ticksPerSecond,
  maxFrameMs: 100,
} as const;
export const player = {
  centerY: 584,
  width: 40,
  height: 28,
  speedPerTick: 4,
  startingLives: 3,
  respawnProtectionTicks: 2 * ticksPerSecond,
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
  pixelsPerBeat: 18,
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

export const difficultyCaps = {
  depth: { increasePerWave: 12, maximumIncrease: 72 },
  speed: { increasePerWave: 0.08, maximumIncrease: 0.64 },
  fire: { reductionPerWave: 3, maximumReduction: 18 },
} as const;
