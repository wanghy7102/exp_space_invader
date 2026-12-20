# Delivery roadmap

Track implementation in GitHub Issues using the relevant acceptance criteria. [M2 issue #3](https://github.com/wanghy7102/exp_space_invader/issues/3) and [M3 issue #5](https://github.com/wanghy7102/exp_space_invader/issues/5) track the milestone criteria.

## M0 · Foundation

- Owner approved the specs, roles, decisions and initial defaults for playtesting.
- Strict TypeScript, Phaser 3, Vite, lockfile, CI and deterministic calibration scene are in place.

## M1 · v0.1.0 playable slice

- Connect keyboard movement and manual fire to a visible ship and original placeholder targets.
- Implement formation motion, return fire and collisions. Allow a simple restart after a hit or clearing the formation.
- Playtest aiming and dodging. Record whether players can read incoming fire and recover from mistakes before expanding scope.

Chromium playtest at 960 × 800 with keyboard and seed 500 confirmed a hit while moving left and firing. Staying centered costs the run on tick 142. The first incoming shot gives about 1.17 seconds to dodge. Enter retries immediately. Check player feedback on shot visibility and aiming before tuning M2.

## M1.1 · Maintainability before M2

- Keep the M1 gameplay and existing visual baselines. Separate input, session, simulation, rendering and HUD responsibilities.
- Centralize gameplay tuning, document the game loop and enforce module boundaries.
- Verify deterministic input, pause, listener cleanup and restart. Complete independent review before M2.

## M2 · v0.2.0 mechanics

- Add terrain erosion and wave restoration.
- Add scoring, bonus craft, extra life and defeat rules.
- Tune endless waves and verify caps with seeded simulations.

## M3 · v0.3.0 presentation

- Replace placeholder art and add particles, stars and optional CRT effects.
- Synchronize generated audio to simulation events.

## M4 · v0.4.0 experience

- Deliver navigation, instructions, pause and preferences.
- Add local rankings and initials entry.
- Verify responsive touch input and fullscreen.

## M5 · Release

- v0.5.0 · Balance late waves, check keyboard access and reduced effects, profile mobile performance and review visual baselines.
- v1.0.0 · Verify both distribution paths, run the full acceptance loop and document release evidence.

See [release evidence](release-evidence.md) for v0.5.0 and v1.0.0 verification results, draft PR tracking, and owner publication steps.

The release numbers describe scope. Once publication is enabled, main deploys to Pages and approved version tags produce ZIP releases.
