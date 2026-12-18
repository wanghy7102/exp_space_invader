# Visual design

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [x] Create an original sprite atlas and bitmap HUD.
- [x] Add effects and responsive framing.

## Acceptance criteria

- Render a 480 × 640 portrait field at 3:4 without stretching or cropping. Use nearest-neighbor sampling and decorative side panels where space permits.
- Use a green ship and bunkers, cyan, magenta and yellow enemy silhouettes, a flashing red bonus craft, subtle stars on black and pixel bursts. Display score, best, lives and wave.
- Toggle scanlines, glow and subtle curvature together. Keep HUD readable and collisions unchanged.

## Verification

Compare fixed-tick snapshots with effects on and off on phone and wide desktop. Check silhouettes in grayscale.
