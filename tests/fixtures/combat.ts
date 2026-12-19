import { EventLoop } from "../../src/events/EventLoop";
import type {
  EnemySnapshot,
  GameEvent,
  GameEventMap,
  PlayerInput,
  Point,
  ShotOwner,
} from "../../src/events/types";
import { createWorld } from "../../src/game/createWorld";
import type { RandomSource } from "../../src/utils/random";

export type WorldSnapshot = {
  tick: number;
  wave: number;
  status: "playing" | "lost";
  score: number;
  lives: number;
  enemyCount: number;
  player: Point | null;
  bonus: Point | null;
  enemies: EnemySnapshot[];
  bunkers: (readonly Readonly<Point>[])[];
  projectiles: { x: number; y: number; owner: ShotOwner }[];
};

export type TestWorld = {
  loop: EventLoop<GameEventMap>;
  events: GameEvent[];
  tick: number;
  wave: number;
  status: "playing" | "lost";
  score: number;
  lives: number;
  enemyCount: number;
  /** Advance one tick and return only the events emitted during that tick. */
  step: (input: PlayerInput, random: RandomSource) => GameEvent[];
  /** Collect a full read-only snapshot purely from render events. */
  snapshot: () => WorldSnapshot;
  /** Clear accumulated event history. */
  clearEvents: () => void;
  /** Tear down world and observer subscriptions. */
  dispose: () => void;
};

/** Create a booted event-driven world for isolated gameplay unit tests. */
export function createTestWorld(
  loop = new EventLoop<GameEventMap>(),
): TestWorld {
  const world = createWorld(loop);
  const events: GameEvent[] = [];
  const state = {
    tick: 0,
    wave: 1,
    status: "playing" as "playing" | "lost",
    score: 0,
    lives: 0,
    enemyCount: 0,
  };
  const stopObserving = loop.observe((event) => {
    events.push(event);
    if (event.type === "run-started") {
      state.tick = event.tick;
      state.wave = event.wave;
      state.status = "playing";
    } else if (event.type === "wave-started") {
      state.tick = event.tick;
      state.wave = event.wave;
    } else if (event.type === "phase:move") {
      state.tick = event.tick;
    } else if (event.type === "game-over") {
      state.status = "lost";
    } else if (event.type === "score-changed") {
      state.score = event.total;
    } else if (event.type === "lives-changed") {
      state.lives = event.lives;
    } else if (event.type === "enemy-count-changed") {
      state.enemyCount = event.count;
    }
  });
  loop.emit({ type: "run-started", wave: 1, tick: 0 });
  events.length = 0;

  return {
    loop,
    events,
    get tick() {
      return state.tick;
    },
    get wave() {
      return state.wave;
    },
    get status() {
      return state.status;
    },
    get score() {
      return state.score;
    },
    get lives() {
      return state.lives;
    },
    get enemyCount() {
      return state.enemyCount;
    },
    step(input: PlayerInput, random: RandomSource) {
      const start = events.length;
      loop.emit({ type: "advance", input, random });
      return events.slice(start);
    },
    snapshot() {
      return readSnapshot(loop, state);
    },
    clearEvents() {
      events.length = 0;
    },
    dispose() {
      stopObserving();
      world.dispose();
    },
  };
}

/** Collect entity geometry strictly through a render-requested event pass. */
export function readSnapshot(
  loop: EventLoop<GameEventMap>,
  state: Pick<
    WorldSnapshot,
    "tick" | "wave" | "status" | "score" | "lives" | "enemyCount"
  >,
): WorldSnapshot {
  const enemies: EnemySnapshot[] = [];
  const bunkers: (readonly Readonly<Point>[])[] = [];
  const projectiles: { x: number; y: number; owner: ShotOwner }[] = [];
  let player: Point | null = null;
  let bonus: Point | null = null;
  const stops = [
    loop.on("draw-sprite", (sprite) => {
      if (
        sprite.layer === "enemy" &&
        sprite.name !== "player" &&
        sprite.name !== "bonus"
      ) {
        enemies.push({ type: sprite.name, x: sprite.x, y: sprite.y });
      } else if (sprite.layer === "bonus") {
        bonus = { x: sprite.x, y: sprite.y };
      }
    }),
    loop.on("player-render-state", ({ x, y, defeated }) => {
      if (!defeated) player = { x, y };
    }),
    loop.on("draw-bunker-cells", ({ cells }) => {
      bunkers.push(cells.map((cell) => ({ ...cell })));
    }),
    loop.on("draw-projectile", ({ x, y, owner }) => {
      projectiles.push({ x, y, owner });
    }),
  ];
  loop.emit({ type: "render-requested", reducedMotion: true });
  for (const stop of stops) stop();
  return { ...state, player, bonus, enemies, bunkers, projectiles };
}
