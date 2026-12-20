// Distances are logical pixels. Movement uses fixed simulation ticks.
export const ticksPerSecond = 60;
export const simulation = {
  tickDurationMs: 1000 / ticksPerSecond,
  maxFrameMs: 100,
} as const;
export const playerGeometry = {
  centerY: 584,
  height: 28,
} as const;
export const defenseLineY = playerGeometry.centerY - playerGeometry.height / 2;
export const enemy = { width: 32, height: 24 } as const;
