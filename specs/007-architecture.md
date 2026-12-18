# Module boundaries

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [ ] Scaffold modular TypeScript and wire the simulation to Phaser through adapters.

## Acceptance criteria

- Use src/main.ts for composition, config for tuning, entities for state and systems for simulation. Inject randomness and advance in fixed steps.
- Keep Phaser in scenes and presentation code. Route commands through input, cues through audio, records through storage and menus through ui. Bundle original assets with Vite.
- Restart disposes listeners, sounds and timers. Domain modules run without DOM, Phaser or audio devices.

## Verification

Replay identical input and seed at different render rates. Compare state after equal tick counts and count events after restart.
