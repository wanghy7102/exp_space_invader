# 001 · Separate simulation from Phaser

Accepted at M0.

Scene timers and browser input complicate repeatable collision and pause tests. Use strict TypeScript for game state and a fixed simulation step with injected randomness. Phaser 3 scenes translate input into commands and render snapshots and events. Vite bundles the browser app.

This adds an adapter boundary but lets Vitest replay runs without a canvas. Keep state in small modules. Reconsider an entity component system only if entity interactions become difficult to express.
