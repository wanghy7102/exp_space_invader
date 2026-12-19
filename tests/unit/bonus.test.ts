import { expect, it } from "vitest";
import { field } from "../../src/config/display";
import { bonusCraft } from "../../src/config/scoring";
import { BonusFlight } from "../../src/entities/BonusFlight";
import { Player } from "../../src/entities/Player";
import { Score } from "../../src/entities/Score";
import { EventLoop } from "../../src/events/EventLoop";
import type { GameEventMap } from "../../src/events/types";
import { ImpactResolver } from "../../src/game/ImpactResolver";

/** Create an isolated loop with BonusFlight, Score, Player, and ImpactResolver. */
function setupBonus() {
  const loop = new EventLoop<GameEventMap>();
  new BonusFlight(loop);
  new Score(loop);
  new Player(loop);
  new ImpactResolver(loop);
  const log: string[] = [];
  let score = 0;
  let lives = 3;
  let lastDestroyed: { x: number; y: number; points: number } | undefined;
  let spawned: { x: number; y: number; direction: -1 | 1 } | null = null;
  let exited = 0;
  loop.on("score-changed", ({ total }) => {
    score = total;
  });
  loop.on("lives-changed", (event) => {
    lives = event.lives;
  });
  loop.on("bonus-spawned", (event) => {
    spawned = { x: event.x, y: event.y, direction: event.direction };
  });
  loop.on("bonus-exited", () => {
    spawned = null;
    exited++;
  });
  loop.on("bonus-destroyed", (event) => {
    spawned = null;
    lastDestroyed = { x: event.x, y: event.y, points: event.points };
    log.push("bonus-destroyed");
  });
  loop.on("extra-life", () => {
    log.push("extra-life");
  });
  return {
    loop,
    log,
    get score() {
      return score;
    },
    get lives() {
      return lives;
    },
    get lastDestroyed() {
      return lastDestroyed;
    },
    get spawned() {
      return spawned;
    },
    get exited() {
      return exited;
    },
  };
}

it.each([
  [0, 50],
  [0.99999, 300],
])(
  "awards sample %s its %i points once at the craft edge",
  (sample, points) => {
    const setup = setupBonus();
    setup.loop.emit({ type: "player-struck", tick: 0 });
    setup.loop.emit({ type: "phase:bonus-advance", tick: 1, random: () => 0 });
    const launchTick = 1 + bonusCraft.minDelayTicks;
    setup.loop.emit({
      type: "phase:bonus-advance",
      tick: launchTick,
      random: () => 0,
    });
    const craft = setup.spawned;
    if (!craft) throw new Error("Expected a launched craft");
    setup.loop.emit({ type: "points-awarded", points: 1490, tick: launchTick });

    const draws = [sample, 0];
    const random = () => {
      const next = draws.shift();
      if (next === undefined) throw new Error("Unexpected random draw");
      return next;
    };
    const shotX = craft.x + bonusCraft.width / 2;
    setup.loop.emitPhases(
      {
        type: "shot-swept",
        shotId: 1,
        owner: "enemy",
        x: shotX,
        fromY: craft.y,
        toY: craft.y,
        tick: launchTick,
      },
      { type: "phase:resolve-enemy-shots", tick: launchTick },
    );
    expect(setup.lastDestroyed).toBeUndefined();

    setup.loop.emitPhases(
      {
        type: "shot-swept",
        shotId: 2,
        owner: "player",
        x: shotX,
        fromY: craft.y,
        toY: craft.y,
        tick: launchTick,
      },
      { type: "phase:resolve-player-shots", tick: launchTick, random },
    );
    expect(setup.log).toEqual(["bonus-destroyed", "extra-life"]);
    expect(setup.lastDestroyed).toEqual({ x: craft.x, y: craft.y, points });
    expect(setup.score).toBe(1490 + points);
    expect(setup.lives).toBe(3);
    expect(draws).toEqual([]);

    // Next craft schedules using the second random draw (0 -> minDelayTicks).
    setup.loop.emit({
      type: "phase:bonus-advance",
      tick: launchTick + bonusCraft.minDelayTicks - 1,
      random: () => 0,
    });
    expect(setup.spawned).toBeNull();
    setup.loop.emit({
      type: "phase:bonus-advance",
      tick: launchTick + bonusCraft.minDelayTicks,
      random: () => 0,
    });
    expect(setup.spawned).not.toBeNull();
  },
);

it("waits for launch, crosses the field, and reschedules after escape", () => {
  const setup = setupBonus();
  const random = () => 0;
  setup.loop.emit({ type: "phase:bonus-advance", tick: 1, random });
  const launch = 1 + bonusCraft.minDelayTicks;
  setup.loop.emit({ type: "phase:bonus-advance", tick: launch - 1, random });
  expect(setup.spawned).toBeNull();
  setup.loop.emit({ type: "phase:bonus-advance", tick: launch, random });
  expect(setup.spawned?.x).toBe(-bonusCraft.width / 2);
  const crossingTicks = Math.ceil(
    (field.width + bonusCraft.width) / bonusCraft.speedPerTick,
  );
  for (let n = 1; n <= crossingTicks; n++) {
    setup.loop.emit({ type: "phase:bonus-advance", tick: launch + n, random });
  }
  expect(setup.spawned).toBeNull();
  expect(setup.exited).toBe(1);
  setup.loop.emit({
    type: "phase:bonus-advance",
    tick: launch + crossingTicks + bonusCraft.minDelayTicks,
    random,
  });
  expect(setup.spawned).not.toBeNull();
});

it("can cross from right to left and ignores a shot outside its hitbox", () => {
  const setup = setupBonus();
  const random = () => 0.99999;
  setup.loop.emit({ type: "phase:bonus-advance", tick: 1, random });
  const launch = 1 + bonusCraft.maxDelayTicks;
  setup.loop.emit({ type: "phase:bonus-advance", tick: launch, random });
  const startX = field.width + bonusCraft.width / 2;
  expect(setup.spawned).toMatchObject({ x: startX, direction: -1 });
  setup.loop.emit({ type: "phase:bonus-advance", tick: launch + 1, random });
  const candidates: string[] = [];
  setup.loop.on("impact-candidate", (event) => candidates.push(event.kind));
  setup.loop.emit({
    type: "shot-swept",
    shotId: 1,
    owner: "player",
    x: startX,
    fromY: bonusCraft.centerY + bonusCraft.height / 2 + 1,
    toY: bonusCraft.centerY + bonusCraft.height / 2 + 1,
    tick: launch + 1,
  });
  expect(candidates).toEqual([]);
});
