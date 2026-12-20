# Finding your way around a frame

Start at [Arcade.create](../src/scenes/Arcade.ts). It creates one [EventLoop](../src/events/EventLoop.ts), connects the simulation world, session, input, rendering, HUD, storage, and audio adapters to it, and unsubscribes all of them when Phaser shuts down the scene.

## The event loop

[EventLoop](../src/events/EventLoop.ts) is the sole router. It maintains two FIFO queues:

1. **Reaction queue (`emit`)**: normal events emitted while handling an event. Always drains completely before the next phase runs.
2. **Phase queue (`emitPhases`)**: ordered stage events queued for a tick or frame render. `clearPhases()` lets a tick abort early (for example, when the formation breaches the defense line).

A cycle guard stops runaway event loops immediately. All handlers return an unsubscribe callback so teardown is deterministic and safe even during dispatch.

## Frame and tick flow

1. [KeyboardController](../src/input/KeyboardController.ts) and [TouchController](../src/input/TouchController.ts) report held movement and a pending fire press. Arcade combines them before each tick. Mode changes clear both input sources.
2. [GameSession](../src/game/GameSession.ts) owns pause, retry, fixed 60 Hz time steps, and injected randomness. Each whole step emits `advance`.
3. [TickScheduler](../src/game/TickScheduler.ts) handles `advance` and queues nine ordered phase events:
   - `phase:move` — `Player`, `EnemyFormation` (emits `formation-moved`, `formation-step`, or `defense-breached`), and 4 `Bunker` instances (erode on `formation-moved`).
   - `phase:player-fire` — `Player` keeps one fire press pending and emits `player-fire-requested` from its current position. `Projectiles` enforces one live player shot and emits `player-fired` when it accepts the request. Player then clears the pending press.
   - `phase:bonus-advance` — `BonusFlight` schedules, spawns, moves, or exits the bonus craft.
   - `phase:player-shots` — `Projectiles` moves player shots and emits `shot-swept`; `Bunker` instances, `EnemyFormation`, and `BonusFlight` emit `impact-candidate`.
   - `phase:resolve-player-shots` — [ImpactResolver](../src/game/ImpactResolver.ts) picks one winning hit per shot (earliest bunker cell, then enemy, then bonus) so any earned extra life resolves before enemy shots move.
   - `phase:enemy-shots` — `Projectiles` moves enemy shots and emits `shot-swept`; `Bunker` instances and `Player` emit `impact-candidate`.
   - `phase:resolve-enemy-shots` — [ImpactResolver](../src/game/ImpactResolver.ts) picks one winning hit per shot (earliest bunker cell, then player).
   - `phase:cleanup-shots` — `Projectiles` discards offscreen shots.
   - `phase:finalize` — [TickScheduler](../src/game/TickScheduler.ts) gives loss priority over wave clear, emits `game-over` or `wave-started`, or emits `enemy-fire-phase`.
4. **Rendering** is also event-driven. The scene emits `render-requested`, and `TickScheduler` queues `render:begin`, `render:entities`, and `render:end`. Entities and [PixelBursts](../src/rendering/PixelBursts.ts) emit Phaser-free frame events. Player reports its position, defeat, and protection through `player-render-state`. [GameRenderer](../src/rendering/GameRenderer.ts) uses the frame tick for sprite animation and the ship blink. With reduced motion, it freezes sprite animation on the first frame and keeps the protected ship visible. It draws the frame in fixed M3 layer order.
5. **HUD, storage, and audio** subscribe directly to events: [GameHud](../src/ui/GameHud.ts) updates DOM text on state events, [bestScore](../src/storage/bestScore.ts) persists new personal bests on `score-changed`, and [GameAudio](../src/audio/GameAudio.ts) drives Web Audio cues and the bonus hum from `bonus-spawned` / `bonus-exited` / `bonus-destroyed` events.

[GameScreens](../src/ui/GameScreens.ts) handles title navigation, pause and game-over menus from session events. Its [rankings store](../src/storage/rankings.ts) saves qualifying scores after initials entry. The HUD personal best is tracked independently.

## Follow a hit on the final enemy

1. During `phase:player-shots`, Projectiles moves the shot and emits `shot-swept` with its ID, owner, and path. EnemyFormation checks the shot's end position against its surviving enemies and emits an `impact-candidate` with the matching enemy ID. Bunkers and BonusFlight can report candidates for the same shot. [Projectiles](../src/entities/Projectiles.ts) · [EnemyFormation](../src/entities/EnemyFormation.ts)
2. Each candidate reaches ImpactResolver before `phase:resolve-player-shots`. The resolver picks at most one target per shot, giving the earliest crossed bunker cell priority, followed by an enemy and then the bonus craft. In this example the enemy wins. The resolver queues `enemy-struck` followed by `shot-consumed`. EnemyFormation removes the target and queues `enemy-destroyed` with `remaining: 0`, while Projectiles removes the spent shot. FIFO delivery means the already queued `shot-consumed` runs before `enemy-destroyed`. [ImpactResolver](../src/game/ImpactResolver.ts) · [EventLoop](../src/events/EventLoop.ts)
3. On `enemy-destroyed`, TickScheduler records that the formation is clear. Score awards points based on the enemy type and emits `score-changed`. If the award reaches or crosses 1,500 for the first time that run, Score also emits `extra-life` and Player adds a life. These reactions drain before `phase:enemy-shots`, so the extra life counts against an incoming hit on the same tick. [Score](../src/entities/Score.ts) · [Player](../src/entities/Player.ts)
4. Existing enemy shots still move and resolve. During `phase:finalize`, TickScheduler emits `game-over` if the player lost their last life. If the player survived, it increments the wave and emits `wave-started`. EnemyFormation builds the next formation, Bunker restores cover, Projectiles clears stray shots, and BonusFlight resets. Score and lives carry into the new wave. [TickScheduler](../src/game/TickScheduler.ts) · [Same-tick and wave tests](../tests/unit/combat.test.ts)

## Entity boundaries

Entities only **handle events** and **emit events**. They have no `advance()` methods, no peer imports (not even types), and no shared mutable `Run` object. [createWorld](../src/game/createWorld.ts) wires `TickScheduler`, `ImpactResolver`, `Player`, `EnemyFormation`, four independent `Bunker` instances (`id` `0`–`3`), `BonusFlight`, `Projectiles`, and `Score` onto the loop.

| Change                                                  | Start here                                          |
| ------------------------------------------------------- | --------------------------------------------------- |
| Inspect or extend event contracts                       | [Event types](../src/events/types.ts)               |
| Adjust shared geometry or simulation timing             | [Gameplay configuration](../src/config/gameplay.ts) |
| Change tick phase order or loss vs. wave-clear priority | [TickScheduler](../src/game/TickScheduler.ts)       |
| Change collision priority or earliest-cover selection   | [ImpactResolver](../src/game/ImpactResolver.ts)     |
| Change who can fire or how the formation moves          | [EnemyFormation](../src/entities/EnemyFormation.ts) |
| Change how cover erodes or loses cells                  | [Bunker](../src/entities/Bunker.ts)                 |
| Change UFO launch, movement, or payout RNG order        | [BonusFlight](../src/entities/BonusFlight.ts)       |
| Change shot limits or sweep bounds                      | [Projectiles](../src/entities/Projectiles.ts)       |
| Add a control scheme                                    | [PlayerInput](../src/events/types.ts)               |

Keep tuning beside the entity that uses it. Shared geometry and timing live in `src/config` so entities can use them without importing peers.

The domain (`events`, `game`, `entities`, `config`, `utils`) stays independent of storage, Phaser, DOM, and wall-clock time. The session injects gameplay randomness; the starfield uses a separate random sequence.
