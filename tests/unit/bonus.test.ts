import { Player } from "../../src/entities/Player";
import type { BonusCraft } from "../../src/entities/combat";
import { expect, it } from "vitest";
import { field } from "../../src/config/display";
import { bonusCraft } from "../../src/config/scoring";
import { advanceBonus, hitBonus } from "../../src/systems/bonus";

/** Set up a bonus flight whose payout can earn an extra ship. */
function createFlight() {
  const ship = new Player();
  ship.takeHit(0);
  return {
    score: 1490,
    player: ship,
    tick: 1,
    bonus: null as BonusCraft | null,
    nextBonusTick: 0,
  };
}

it.each([
  [0, 50],
  [0.99999, 300],
])(
  "awards sample %s its %i points once at the craft edge",
  (sample, points) => {
    const run = createFlight();
    run.bonus = { x: 240, y: bonusCraft.centerY, direction: 1 };
    const shot = { owner: "player", x: 260, y: bonusCraft.centerY } as const;
    expect(hitBonus(run, { ...shot, owner: "enemy" }, () => sample)).toBe(
      false,
    );
    expect(hitBonus(run, shot, () => sample)).toBe(true);
    expect(hitBonus(run, shot, () => sample)).toBe(false);
    expect(run.score).toBe(1490 + points);
    expect(run.player.lives).toBe(3);
    expect(run.nextBonusTick).toBeGreaterThan(run.tick);
  },
);

it("waits for the scheduled tick and awards nothing for an escape", () => {
  const run = createFlight();
  const random = () => 0;
  advanceBonus(run, random);
  expect(run.nextBonusTick).toBe(run.tick + bonusCraft.minDelayTicks);
  run.tick = run.nextBonusTick - 1;
  advanceBonus(run, random);
  expect(run.bonus).toBeNull();
  run.tick++;
  advanceBonus(run, random);
  expect(run.bonus?.x).toBe(-bonusCraft.width / 2);
  run.bonus = {
    x: field.width + bonusCraft.width / 2 - 1,
    y: bonusCraft.centerY,
    direction: 1,
  };
  run.tick++;
  advanceBonus(run, random);
  expect(run.bonus).toBeNull();
  expect(run.score).toBe(1490);
  expect(run.nextBonusTick).toBe(run.tick + bonusCraft.minDelayTicks);
});

it("can cross from right to left and ignores a shot outside its hitbox", () => {
  const run = createFlight();
  run.nextBonusTick = run.tick;
  const random = () => 0.99999;

  advanceBonus(run, random);
  expect(run.bonus).toMatchObject({
    x: field.width + bonusCraft.width / 2,
    direction: -1,
  });
  run.tick++;
  advanceBonus(run, random);
  const shot = {
    owner: "player",
    x: field.width,
    y: bonusCraft.centerY + bonusCraft.height / 2 + 1,
  } as const;
  expect(hitBonus(run, shot, random)).toBe(false);
  expect(run.bonus?.x).toBe(
    field.width + bonusCraft.width / 2 - bonusCraft.speedPerTick,
  );
});
