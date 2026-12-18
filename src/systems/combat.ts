import { field } from "../config/display";

type Point = { x: number; y: number };
type Enemy = Point & { kind: number };
type Shot = Point & { friendly: boolean };
export type Run = {
  playerX: number;
  enemies: Enemy[];
  shots: Shot[];
  tick: number;
  status: "playing" | "won" | "lost";
  heading: number;
  nextFire: number;
};

const playerY = 584;
const enemyCount = 40;
export function createRun(): Run {
  return {
    playerX: field.width / 2,
    enemies: Array.from({ length: enemyCount }, (_, i) => {
      const row = Math.floor(i / 8);
      return {
        x: 65 + (i % 8) * 50,
        y: 104 + row * 44,
        kind: Math.ceil(row / 2),
      };
    }),
    shots: [],
    tick: 0,
    status: "playing",
    heading: 1,
    nextFire: 72,
  };
}

function march(run: Run) {
  const dx = run.heading * (0.375 + (enemyCount - run.enemies.length) / 32);
  const turn = run.enemies.some(
    (e) => e.x + dx < 16 || e.x + dx > field.width - 16,
  );
  if (turn) run.heading *= -1;
  for (const enemy of run.enemies) {
    if (turn) enemy.y += 18;
    else enemy.x += dx;
    if (enemy.y + 12 >= playerY - 14) run.status = "lost";
  }
}

function returnFire(run: Run, random: () => number) {
  const columns = new Map<number, Enemy>();
  for (const enemy of run.enemies) {
    const current = columns.get(enemy.x);
    if (!current || enemy.y > current.y) columns.set(enemy.x, enemy);
  }
  const shooter = Array.from(columns.values())[
    Math.floor(random() * columns.size)
  ]!;
  run.shots.push({ x: shooter.x, y: shooter.y + 12, friendly: false });
  run.nextFire = run.tick + 36 + Math.floor(random() * 37);
}

// Each call advances one 60 Hz tick. Fire is a press edge, not held state.
export function step(
  run: Run,
  input: { direction: number; fire: boolean },
  random: () => number,
) {
  if (run.status !== "playing") return;
  run.tick++;
  run.playerX = Math.max(
    20,
    Math.min(field.width - 20, run.playerX + input.direction * 4),
  );
  march(run);
  if (run.status !== "playing") return;
  if (input.fire && !run.shots.some((s) => s.friendly)) {
    run.shots.push({ x: run.playerX, y: playerY - 14, friendly: true });
  }
  run.shots = run.shots.filter((shot) => {
    shot.y += shot.friendly ? -10 : 4;
    if (shot.friendly) {
      const hit = run.enemies.findIndex(
        (e) => Math.abs(e.x - shot.x) <= 16 && Math.abs(e.y - shot.y) <= 12,
      );
      if (hit !== -1) {
        run.enemies.splice(hit, 1);
        return false;
      }
    } else if (
      Math.abs(run.playerX - shot.x) <= 20 &&
      Math.abs(playerY - shot.y) <= 14
    ) {
      run.status = "lost";
      return false;
    }
    return shot.y >= 0 && shot.y < field.height;
  });
  if (run.status !== "playing") return;
  if (!run.enemies.length) run.status = "won";
  else if (run.tick === run.nextFire) returnFire(run, random);
}
