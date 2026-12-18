# Audio

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [ ] Build a Web Audio event adapter and a shared volume control.

## Acceptance criteria

- Unlock audio on user interaction. Play a pulse on fire, a short burst on a kill, a falling burst on ship loss, a hum during bonus flight, a jingle on extra life and a descending game-over melody.
- Accelerate bass rhythm with formation cadence. Pause suspends rhythm. Restart clears old voices. M toggles mute and preserves volume across reloads.
- When audio is unavailable the run remains playable.

## Verification

Spy on cue dispatch and voice cleanup. Listen through pause, mute, resume and two restarts.
