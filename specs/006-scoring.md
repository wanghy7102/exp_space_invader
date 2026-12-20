# Scoring and records

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [x] Implement score events and bonus flight.
- [x] Persist the personal best.
- [x] Add ranked entries and initials in M4.

## Acceptance criteria

- Award upper, middle and lower targets 30, 20 and 10 points respectively once per kill. Occasionally fly a bonus UFO across the top. A hit earns 50–300 points and an escape earns zero.
- Grant one extra life per run on reaching or crossing 1,500, including a bonus kill. No repeat award above that threshold.
- Persist the personal best independently of initials. Keep up to ten local scores ordered highest first with three-character initials. Recover from corrupt or unavailable localStorage with usable in-memory state. Preserve qualifying scores saved from multiple tabs.

## Verification

Check 1,490 plus 10 and plus 300, duplicate hit events, eleventh entry, ties, reload and malformed records.
