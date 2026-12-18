# Combat and waves

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [ ] Build formation and projectile simulation.
- [ ] Add bunker masks, respawn and wave transitions.

## Acceptance criteria

- Move the formation horizontally as a group. At either edge descend once and reverse. Increase pace as enemies fall. Surviving enemies fire at randomized intervals.
- Both sides’ shots remove only impacted bunker pixels. A shot through an existing hole passes through. Descending enemies erase overlapping cover.
- Start with three lives. A vulnerable hit costs one life. Protect a respawn for two seconds of active play. End immediately at zero lives or when the formation reaches the defense line, even during protection.
- After the last kill remove stray shots, restore four bunkers and begin another wave. Increase speed, firing frequency and starting depth up to configurable safe caps. Continue indefinitely.

## Verification

Use seeded edge and hole fixtures. Hit at 1.99 and 2 seconds after respawn. Compare consecutive waves before and after each cap.
