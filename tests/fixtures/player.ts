import { player as rules } from "../../src/config/gameplay";
import type { TestWorld } from "./combat";

/** Put the ship on its final vulnerable life using legal event boundaries. */
export function putPlayerOnLastLife(world: TestWorld): void {
  let tick = world.tick;
  world.loop.emit({ type: "player-struck", tick });
  tick += rules.respawnProtectionTicks;
  world.loop.emit({ type: "player-struck", tick });
  // Advance the wave clock to the last protected tick so the next advance tick is vulnerable.
  const vulnerableTick = tick + rules.respawnProtectionTicks - 1;
  world.loop.emit({
    type: "wave-started",
    wave: world.wave,
    tick: vulnerableTick,
  });
}
