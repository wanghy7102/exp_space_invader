# Space Invader

An original retro browser shooter built around destructible cover, manual fire and endless waves. Built with Phaser 3, strict TypeScript and Vite.

**M5 · v1.0.0 release candidate.** Clear each formation before it reaches the dashed line. Four bunkers absorb shots from either side and are restored each wave. You start with three ships and get two seconds of protection after each respawn. A red bonus craft crosses the top of the field periodically. Reach 1,500 points for one extra ship.

Press **Enter** to start or retry. Move with **← / →** or **A / D** and tap **Space** to shoot. Press **P** or **Escape** to pause and resume. Losing focus pauses the run. Toggle mute with **M** or use the volume slider. Open **Settings** to adjust sound, CRT and fullscreen. On touch screens, use the movement, fire and pause buttons below the field. Display and audio preferences and the local leaderboard are saved in your browser.

## Local setup

Use Node 24 and npm. With nvm, run `nvm install` in the repository to select the version in `.nvmrc`.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open the URL printed by Vite. For a repeatable test, open `/?seed=500`. Stay centered to see a ship lost and the game continue. Use the gaps between bunkers to aim and earn points. The original rendering fixture remains at `/?calibration`.

## Verification

Run `npm run check` for formatting, lint, type checks, unit tests, production build and Chromium tests. Playwright starts the production preview on port 4173. Run `npm test` for simulation tests alone.

Review screenshot differences in test-results before updating an intentional visual change with `npm run build && npm run test:browser -- --update-snapshots`. Inspect the new PNG in tests/visual before committing. The baseline captures the canvas alone to avoid operating system font differences. See [release evidence](docs/release-evidence.md) for M5 verification results.

## Feature specifications

- [Combat and waves](specs/001-gameplay.md)
- [Visual design](specs/002-visual-design.md)
- [Audio](specs/003-audio.md)
- [Input](specs/004-input-controls.md)
- [Screens and settings](specs/005-ui-navigation.md)
- [Scoring and records](specs/006-scoring.md)
- [Module boundaries](specs/007-architecture.md)
- [Quality checks](specs/008-testing.md)
- [Deployment and releases](specs/009-ci-cd.md)

## Engineering decisions

Start with the [module map and tuning guide](docs/architecture.md) when reviewing or changing gameplay.

- [Simulation boundary](docs/decisions/001-simulation.md)
- [Static distribution](docs/decisions/002-distribution.md)

## Collaboration

Follow [AGENTS.md](AGENTS.md). Track delivery in GitHub Issues using the [feature](.github/ISSUE_TEMPLATE/feature.md) and [bug](.github/ISSUE_TEMPLATE/bug.md) templates.

[Local skills](.agents/skills/) support discovery ($grill-me), requirements ($write-spec), delivery ($implement-feature), evaluation ($playtest) and review ($review-code). [Specialist roles](.codex/agents/) cover design, development, art, QA, review and deployment.
