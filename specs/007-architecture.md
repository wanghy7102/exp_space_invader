# Module boundaries

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [x] Scaffold modular TypeScript and wire the simulation to Phaser through adapters.

## Acceptance criteria

- Use `src/main.ts` for composition, `src/events` for the central `EventLoop` and event contracts, `config` for tuning, `entities` for event-driven state, and `game` for session, tick scheduling, and impact resolution. Inject randomness and advance in fixed steps.
- Entities only handle and emit events—including ticking (`advance`), ordered phase events, collisions (`shot-swept` → `impact-candidate`), lifecycle resets, and draw requests (`render:entities` → `draw-*`).
- Route all gameplay and presentation through `EventLoop` with two FIFO queues (reactions drain completely before the next phase runs). Four independent `Bunker` instances register separately on the loop.
- If an event handler throws, discard pending reactions and phases and propagate the error to the caller.
- Keep Phaser in scenes and rendering adapters. Route commands through input, cues through audio, records through storage and menus through ui. Bundle original assets with Vite.
- Restart resets entities via `run-started` and teardown unsubscribes listeners, sounds and timers. Domain modules run without DOM, Phaser or audio devices.

## Verification

Replay identical input and seed at different render rates. Compare state after equal tick counts and count events after restart.
