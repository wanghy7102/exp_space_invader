# Quality checks

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [x] Configure ESLint, Prettier, strict type checks, Vitest and Playwright.
- [ ] Add fixtures with each feature.

## Acceptance criteria

- Require formatting, lint, type checking, unit tests, browser tests, visual comparisons and production build to pass before merge.
- Run simulation tests under tests/unit and browser journeys under tests/e2e. Include start, pause, restart, record persistence and touch paths as features land.
- Keep reviewed screenshots under tests/visual. Pin browser environment, viewport, seed, fonts and tick. Inspect diffs before baseline updates. Retain failure artifacts.

## Verification

Demonstrate that a deliberate scoring error and a visible sprite offset fail the respective checks in an isolated test run. Restore fixtures and verify green.
