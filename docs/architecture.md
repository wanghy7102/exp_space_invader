# Finding your way around a frame

Start at [Arcade.create](../src/scenes/Arcade.ts). It connects the following components and removes their listeners when Phaser shuts down the scene.

1. [KeyboardController](../src/input/KeyboardController.ts) tracks held movement keys. A shot is a single press consumed on the next simulation tick. Mode changes clear pending inputs.
2. [GameSession](../src/game/GameSession.ts) handles pause, retry and fixed time steps. A display frame can produce zero or several ticks. The time cap bounds catch-up work after a stall.
3. The [Player entity](../src/entities/Player.ts) owns position, lives and respawn protection. Combat detects collisions, forwards the hit event when the player loses a life, and resolves game over and wave transitions. The formation returns a defeat event. Combat passes it to [Score](../src/entities/Score.ts). A bonus craft hit returns a destruction event and combat draws its payout before scheduling the next launch. Combat grants an earned extra life before processing incoming damage.
4. [simulateTick](../src/systems/combat.ts) moves the player and calls the formation to march, checks the defense line, erodes cover through [Bunker](../src/entities/Bunker.ts), advances the [bonus flight](../src/entities/BonusFlight.ts) and resolves projectiles. When a shot destroys a bunker cell, combat forwards the hit event before it checks any other target. A lethal hit takes priority over moving to the next wave. Enemy shots begin moving on the next tick.
5. Simulation events feed [pixel bursts](../src/rendering/PixelBursts.ts) and [synthesized audio](../src/audio/GameAudio.ts). Formation travel paces the bass notes. Pause freezes tick-driven visuals and cancels sound voices.
6. [GameRenderer](../src/rendering/GameRenderer.ts) draws the resulting state. [GameHud](../src/ui/GameHud.ts) updates score, personal best, lives, wave, remaining targets and mode messages.

The scene records new personal bests through the [storage adapter](../src/storage/bestScore.ts). Combat stays independent of storage and Phaser.

## Where to change a rule

| Change                                                          | Start here                                                                           | Check                                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Adjust speed, row composition, hitbox dimensions or shot timing | [Gameplay configuration](../src/config/gameplay.ts)                                  | Speeds use pixels per tick. The defense line follows the top of the player hitbox. |
| Change who can shoot                                            | [Formation](../src/entities/EnemyFormation.ts)                                       | Preserve uniform selection among occupied columns.                                 |
| Change collision behavior                                       | [Projectiles](../src/systems/projectiles.ts)                                         | Test contact at the exact edge and simultaneous hits.                              |
| Add an enemy type                                               | [Domain types](../src/entities/combat.ts) and [sprites](../src/rendering/sprites.ts) | The sprite table must cover every type, including types absent from a wave.        |
| Add a control scheme                                            | [PlayerInput](../src/entities/combat.ts)                                             | Sample once per tick and clear on focus loss.                                      |

Keep browser APIs in adapters. The session injects randomness into combat. Starfield randomness uses an independent sequence so a visual change cannot change enemy fire.
