import type { GameEvent } from "../../src/entities/events";
import { Score } from "../../src/entities/Score";
import { expect, it } from "vitest";
import { field } from "../../src/config/display";
import { bonusCraft } from "../../src/config/scoring";
import { BonusFlight } from "../../src/entities/BonusFlight";
import { Player } from "../../src/entities/Player";
import { hitBonus } from "../../src/systems/bonus";

it.each([
  [0, 50],
  [0.99999, 300],
])(
  "awards sample %s its %i points once at the craft edge",
  (sample, points) => {
    const bonusFlight = new BonusFlight();
    const player = new Player();
    player.takeHit(0);
    bonusFlight.advance(1, () => 0);
    const tick = bonusFlight.nextSpawnTick;
    bonusFlight.advance(tick, () => 0);
    const craft = bonusFlight.craft;
    if (!craft) throw new Error("Expected a launched craft");
    const score = new Score();
    score.add(1490);
    const run = { score, player, tick, bonusFlight };
    const shot = {
      owner: "player",
      x: craft.x + bonusCraft.width / 2,
      y: craft.y,
    } as const;
    const draws = [sample, 0];
    /** Supply a payout sample followed by a separate launch-delay sample. */
    function random() {
      const next = draws.shift();
      if (next === undefined) throw new Error("Unexpected random draw");
      return next;
    }
    expect(hitBonus(run, { ...shot, owner: "enemy" }, random)).toBe(false);
    const effects: GameEvent[] = [];
    expect(
      hitBonus(run, shot, random, (event) => {
        expect(player.lives).toBe(3);
        effects.push(event);
      }),
    ).toBe(true);
    expect(effects).toEqual([
      { type: "bonus-destroyed", x: craft.x, y: craft.y },
      { type: "extra-life", tick },
    ]);
    expect(hitBonus(run, shot, random)).toBe(false);
    expect(run.score.total).toBe(1490 + points);
    expect(player.lives).toBe(3);
    expect(bonusFlight.nextSpawnTick).toBe(tick + bonusCraft.minDelayTicks);
    expect(draws).toEqual([]);
  },
);

it("waits for launch, crosses the field, and reschedules after escape", () => {
  const flight = new BonusFlight();
  /** Choose the minimum delay and travel from left to right. */
  const random = () => 0;
  flight.advance(1, random);
  const launch = 1 + bonusCraft.minDelayTicks;
  expect(flight.nextSpawnTick).toBe(launch);
  flight.advance(launch - 1, random);
  expect(flight.craft).toBeNull();
  flight.advance(launch, random);
  expect(flight.craft?.x).toBe(-bonusCraft.width / 2);
  const crossingTicks = Math.ceil(
    (field.width + bonusCraft.width) / bonusCraft.speedPerTick,
  );
  for (let n = 1; n <= crossingTicks; n++) flight.advance(launch + n, random);
  expect(flight.craft).toBeNull();
  expect(flight.nextSpawnTick).toBe(
    launch + crossingTicks + bonusCraft.minDelayTicks,
  );
});

it("can cross from right to left and ignores a shot outside its hitbox", () => {
  const flight = new BonusFlight();
  /** Choose the maximum delay and travel from right to left. */
  const random = () => 0.99999;
  flight.advance(1, random);
  expect(flight.nextSpawnTick).toBe(1 + bonusCraft.maxDelayTicks);
  const launch = flight.nextSpawnTick;
  flight.advance(launch, random);
  const startX = field.width + bonusCraft.width / 2;
  expect(flight.craft).toMatchObject({ x: startX, direction: -1 });
  flight.advance(launch + 1, random);
  expect(flight.craft?.x).toBe(startX - bonusCraft.speedPerTick);
  expect(
    flight.destroyOnHit({
      x: startX,
      y: bonusCraft.centerY + bonusCraft.height / 2 + 1,
    }),
  ).toBeUndefined();
});

it("returns one destruction event with the craft center and clears the flight", () => {
  const flight = new BonusFlight();
  flight.advance(1, () => 0);
  flight.advance(flight.nextSpawnTick, () => 0);
  const craft = flight.craft;
  if (!craft) throw new Error("Expected an active craft");
  expect(flight.destroyOnHit(craft)).toEqual({
    type: "bonus-destroyed",
    x: craft.x,
    y: craft.y,
  });
  expect(flight.craft).toBeNull();
  expect(flight.destroyOnHit(craft)).toBeUndefined();
});
