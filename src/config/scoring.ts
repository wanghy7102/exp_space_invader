import type { EnemyType } from "../entities/combat";

export const enemyPoints = {
  commander: 30,
  fighter: 20,
  scout: 10,
} as const satisfies Record<EnemyType, number>;

export const extraLifeScore = 1500;

export const bonusCraft = {
  centerY: 76,
  width: 40,
  height: 20,
  speedPerTick: 2,
  minDelayTicks: 720,
  maxDelayTicks: 1200,
  minPoints: 50,
  maxPoints: 300,
} as const;
