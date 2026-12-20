# M5 Release Evidence (v0.5.0 and v1.0.0)

Verification record for the M5 milestone across [product requirements](../specs/000-product-requirements.md), [quality checks](../specs/008-testing.md), and [deployment and releases](../specs/009-ci-cd.md).

## v0.5.0 · Balance, accessibility, performance, and visuals

### Reduced effects and keyboard access

- Live reduced-motion updates and system-default CRT handling landed in PR #50 (closing #49).
- Keyboard-only navigation, browser shortcut preservation (`Ctrl`/`Alt`/`Meta` and `defaultPrevented`), `Escape` submenu return with opener focus restoration, and `Paused` heading focus are tracked in draft PR #54 (closing #51, commit `7a642db`).

### Late-wave balance (#52, draft PR #55, commit `ebe2d70`)

Pending merge of draft PR #55, which updates `difficultyCaps` in `src/entities/EnemyFormation.ts` and `specs/001-gameplay.md` while keeping Wave 1 values and visual baselines unchanged:

- Starting depth: `+10 px/wave`, capped at `+60 px` at Wave 7 (was `+12 px`, cap `+72 px`).
- Formation speed: `+0.06 px/tick/wave`, capped at `+0.48 px/tick` at Wave 9 (was `+0.08`, cap `+0.64`).
- Firing delay reduction: `3 ticks/wave`, capped at `18 ticks` at Wave 7 (unchanged).

| Wave | Depth  | Speed range      | Enemy fire interval  | Idle to bunkers | Idle to breach |
| ---- | ------ | ---------------- | -------------------- | --------------- | -------------- |
| 1    | +0 px  | 0.375–1.594 px/t | 36–72 t (1.80s open) | 41.6s           | 67.9s          |
| 2    | +10 px | 0.435–1.654 px/t | 33–69 t (1.15s open) | 35.9s           | 54.9s          |
| 3    | +20 px | 0.495–1.714 px/t | 30–66 t (1.10s open) | 28.2s           | 48.1s          |
| 5    | +40 px | 0.615–1.834 px/t | 24–60 t (1.00s open) | 20.1s           | 36.2s          |
| 6    | +50 px | 0.675–1.894 px/t | 21–57 t (0.95s open) | 18.4s           | 30.6s          |
| 7    | +60 px | 0.735–1.954 px/t | 18–54 t (0.90s open) | 14.6s           | 28.1s          |
| 8    | +60 px | 0.795–2.014 px/t | 18–54 t (0.90s open) | 13.5s           | 26.0s          |
| 9    | +60 px | 0.855–2.074 px/t | 18–54 t (0.90s open) | 12.6s           | 24.2s          |
| 10   | +60 px | 0.855–2.074 px/t | 18–54 t (0.90s open) | 12.6s           | 24.2s          |

Unit tests verify Wave 1 baseline, cap progression through Waves 7 and 9, simulation-level Wave 9 vs. Wave 10 parity, and a `seededRandom(900)` Wave 9 clearability check confirming bunker damage and clean restoration for Wave 10.

### Mobile performance profile

Measured in headless Chromium against the production build (`dist/`) at a `390 × 667` mobile touch viewport with CRT enabled during active firing, movement, enemy kills, and particle bursts (`88` DOM nodes, `480 × 640` canvas):

| CPU throttle | Frames | Avg      | p50     | p95     | Max     | > 20 ms | > 33.3 ms | Progress             |
| ------------ | ------ | -------- | ------- | ------- | ------- | ------- | --------- | -------------------- |
| 4×           | 180    | 16.68 ms | 16.7 ms | 16.8 ms | 33.4 ms | 1       | 1         | Score 60, `36 LEFT`  |
| 6×           | 180    | 16.62 ms | 16.7 ms | 16.7 ms | 16.8 ms | 0       | 0         | Score 110, `32 LEFT` |

No rendering optimization was required.

### Visual baselines review

All four PNG baselines in `tests/visual/` were inspected and remain unchanged:

- `calibration.png` (`480 × 640`): clean pixel art calibration scene.
- `formation.png` (`480 × 640`): distinct silhouettes for magenta commander (diamond/split tail), yellow fighter (swept wings), cyan scout (upright pincers), green bunkers, dashed defense line, and green player ship.
- `crt-desktop.png` (`480 × 641` `#screen` capture at `1280 × 900` viewport): CRT-enabled title screen with legible Flight Deck HUD and centered menu.
- `clear-phone.png` (`353 × 471` `#screen` capture at `375 × 667` viewport): reduced-motion phone layout with full playfield visible and no CRT overlay.

## v1.0.0 · Distribution, workflows, and check sensitivity (#53)

### Workflows

- `.github/workflows/ci.yml`: validates pull requests and `main`/`codex/**` pushes with `contents: read` and no publishing.
- `.github/workflows/deploy.yml`: runs `npm run check` (`contents: read`) before uploading `dist` and deploying to GitHub Pages (`pages: write`, `id-token: write`).
- `.github/workflows/release.yml`: validates strict `vMAJOR.MINOR.PATCH` tags matching `package.json`, runs `npm run check` (`contents: read`), packages `dist/` contents into `space-invader-${GITHUB_REF_NAME}.zip` with `index.html` at archive root, and publishes the GitHub Release (`contents: write`) using `--repo "${GITHUB_REPOSITORY}" --verify-tag`.

### Distribution path verification

`tests/e2e/distribution.spec.ts` runs against `dist/` via ephemeral local HTTP servers:

- Serves `dist/` under `/exp_space_invader/?seed=500`, verifies Flight Deck font loads, scores `10`, and asserts zero `pageerror`, `requestfailed`, or HTTP `>= 400` responses.
- Creates a ZIP from `dist/`, asserts `index.html` is at archive root (no `dist/` wrapper), extracts it to a temporary directory, serves under `/hosted/arcade/?seed=500`, verifies font load, scores `10`, and asserts zero errors.

### Check sensitivity (`specs/008-testing.md`)

Both deliberate regressions failed the expected automated checks and were immediately restored (`git diff src/` empty afterward):

1. **Scoring error** (`src/entities/Score.ts`: `scout: 10` → `15`): `npm test` exited `1`, failing `tests/unit/scoring.test.ts` (`expected 15 to be 10`) and two assertions in `tests/unit/combat.test.ts` (`score: 55` vs `50`, `score: 1505` vs `1500`).
2. **Visible sprite offset** (`src/rendering/sprites.ts`: `left` shifted `+4 px`): `npx playwright test tests/e2e/combat.spec.ts -g "fires, tracks score"` exited `1`, failing `formation.png` (`13887 pixels (ratio 0.05 of all image pixels) are different`).

### Full release acceptance loop coverage

- Desktop keyboard start, move, shoot, bunker cover, life loss, pause/blur, retry without reload: `tests/e2e/combat.spec.ts`.
- Title menus, settings, initials entry, skip, cross-tab ranking preservation, blocked storage recovery: `tests/e2e/navigation.spec.ts`, `tests/unit/rankings.test.ts`, `tests/unit/bestScore.test.ts`.
- Multi-touch simultaneous movement/fire, cancelled touch release, pause, short landscape viewport: `tests/e2e/touch.spec.ts`.
- Reduced-motion live updates, CRT system default/override, fullscreen toggle/deny/hidden, audio-less play: `tests/e2e/presentation.spec.ts`.
- Subpath and extracted-ZIP static hosting: `tests/e2e/distribution.spec.ts`.
- Fixed-step determinism, event ordering, wave caps, scoring, and bonus UFO: `tests/unit/*.test.ts`.

### Environment notes and owner release steps

- Local checks ran with Homebrew Node `v26.7.0` (`package.json` specifies `24.x`; default nvm `v17.8.0` lacks `node:util` `styleText`).
- Existing Vite chunk-size warning for the single Phaser bundle (`~1.24 MB` minified, `~332 kB` gzip) remains unchanged.
- Draft PRs require owner review and squash merge to `main`: PR #54 (`#51`), PR #55 (`#52`), and the PR for `#53`.
- After merging, the owner enables GitHub Pages (Source: GitHub Actions) and creates/pushes semantic version tag `v1.0.0` to trigger `.github/workflows/release.yml`.
