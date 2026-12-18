# Screens and settings

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [ ] Build screen transitions and accessible menu controls.
- [ ] Connect settings and score entry.

## Acceptance criteria

- Title offers Start, Settings, How to Play and Leaderboard. Each secondary screen returns to title. Explain controls, bunker damage, scoring and loss conditions.
- Pause freezes simulation including protection timers. Resume continues the same run. Game over shows score, qualifying initials entry, Play Again and Main Menu. Retry resets run state.
- Expose volume, sound, CRT and supported fullscreen controls. Persist sound, volume and CRT. Handle denied fullscreen without blocking play.

## Verification

Navigate every path with keyboard and touch. Reload after settings changes and repeat with storage blocked.
