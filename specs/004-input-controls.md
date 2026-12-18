# Input

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [ ] Map keyboard and touch to common actions.
- [ ] Clear held actions on interruption.

## Acceptance criteria

- Left and right arrows or A and D move horizontally within bounds. Space fires manually. Enter starts or retries. Esc or P pauses and resumes. M toggles mute.
- Place movement and fire buttons below the field on touch devices. Allow simultaneous movement and firing and expose pause through touch. Keep controls reachable in short viewports.
- Release movement on keyup, pointer cancellation or focus loss. Initials entry consumes typed characters without triggering gameplay shortcuts.

## Verification

Exercise two pointers, cancel movement while firing and switch tabs while holding a direction. Compare movement over equal simulated time.
