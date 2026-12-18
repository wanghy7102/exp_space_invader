# Space Invader

An original retro browser shooter built around destructible cover, manual fire and endless waves. Built with Phaser 3, strict TypeScript and Vite.

**M0 · Foundation approved.** The calibration scene renders a fixed starfield and ship at tick 60. Playable controls and combat begin in [M1](docs/roadmap.md). See the [approved starting defaults](specs/000-product-requirements.md).

## Local setup

Use Node 24 and npm. With nvm, run `nvm install` in the repository to select the version in `.nvmrc`.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open the URL printed by Vite. The footer reads “M0 · SYSTEMS ONLINE” after Phaser renders.

## Verification

Run `npm run check` for formatting, lint, type checks, unit tests, production build and Chromium tests. Playwright starts the production preview on port 4173. Run `npm test` for simulation tests alone.

Review screenshot differences in test-results before updating an intentional visual change with `npm run build && npm run test:browser -- --update-snapshots`. Inspect the new PNG in tests/visual before committing. The baseline captures the canvas alone to avoid operating system font differences.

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

- [Simulation boundary](docs/decisions/001-simulation.md)
- [Static distribution](docs/decisions/002-distribution.md)

## Collaboration

Follow [AGENTS.md](AGENTS.md). Track delivery in GitHub Issues using the [feature](.github/ISSUE_TEMPLATE/feature.md) and [bug](.github/ISSUE_TEMPLATE/bug.md) templates.

[Local skills](.agents/skills/) support discovery ($grill-me), requirements ($write-spec), delivery ($implement-feature), evaluation ($playtest) and review ($review-code). [Specialist roles](.codex/agents/) cover design, development, art, QA, review and deployment.
