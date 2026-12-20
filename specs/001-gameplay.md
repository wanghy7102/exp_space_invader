# Combat and waves

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [x] Build formation and projectile simulation.
- [x] Add bunker masks, respawn and wave transitions.

## Acceptance criteria

- Move the formation horizontally as a group. At either edge descend once and reverse. Increase pace as enemies fall. Surviving enemies fire at randomized intervals.
- Delay Wave 1's first enemy shot until 1.8 seconds of active play. Subsequent shots use the normal firing cadence.
- Both sides’ shots remove only impacted bunker pixels. A shot through an existing hole passes through. Descending enemies erase overlapping cover.
- Start with three lives. A vulnerable hit costs one life. Protect a respawn for two seconds of active play. End immediately at zero lives or when the formation reaches the defense line, even during protection.
- After the last kill remove stray shots, restore four bunkers and begin another wave. Increase speed, firing frequency and starting depth up to configurable safe caps. Continue indefinitely.

## M2 tuning and collision order

- Respawn at the current horizontal position and blink during protection. Pause freezes the protection timer.
- A projectile removes the first occupied bunker cell crossed by its center. Enemy contact erases overlapping cells.
- Wave clears carry score and lives forward. Rebuild cover, clear projectiles and reset the bonus flight.
- Resolve player shots and the points they earn before incoming hits in the same tick. If the last life is lost on that tick, end the run even if the formation was cleared.
- Difficulty increases are capped at 60 logical pixels of starting depth, 0.48 pixels per tick of additional speed and 18 ticks of reduced firing delay.

## Verification

Use seeded edge and hole fixtures. Hit at 1.99 and 2 seconds after respawn. Compare consecutive waves before and after each cap.
