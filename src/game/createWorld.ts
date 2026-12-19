import { bunkerCount } from "../config/bunkers";
import { BonusFlight } from "../entities/BonusFlight";
import { Bunker } from "../entities/Bunker";
import { EnemyFormation } from "../entities/EnemyFormation";
import { Player } from "../entities/Player";
import { Projectiles } from "../entities/Projectiles";
import { Score } from "../entities/Score";
import type { GameEventLoop } from "../events/types";
import { ImpactResolver } from "./ImpactResolver";
import { TickScheduler } from "./TickScheduler";

/** Register the simulation scheduler, resolver, and entities onto an event loop. */
export function createWorld(loop: GameEventLoop) {
  const participants = [
    new TickScheduler(loop),
    new ImpactResolver(loop),
    new Player(loop),
    new EnemyFormation(loop),
    ...Array.from({ length: bunkerCount }, (_, id) => new Bunker(loop, id)),
    new BonusFlight(loop),
    new Projectiles(loop),
    new Score(loop),
  ];
  return {
    /** Remove every simulation participant registered by this world. */
    dispose(): void {
      for (const participant of participants) participant.dispose();
    },
  };
}
