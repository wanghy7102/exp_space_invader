# Space Invader

Approved foundation. Applies to the complete game. The roadmap defines the smaller playable releases.

Build an original single-player pixel arcade shooter for short browser sessions. Players dodge, choose when to leave cover and aim for a personal best. The bonus craft rewards taking a risk while the formation closes in.

## Release acceptance

- From a fresh browser, learn controls, start a run, shoot, take cover, lose a life, clear a wave and retry after defeat without reloading.
- Complete the same loop with keyboard or touch. Both expose the same playfield and scoring opportunities.
- Return after reload to retained preferences and local records when browser storage is available.
- Run the production build on GitHub Pages and from an extracted ZIP served by a static host. Native installers, accounts, online rankings and gamepad support are outside this release.

## Review decisions

The following are approved starting defaults. Validate feel in playtests before locking tuning values.

- Use a five-row, eight-column formation with one upper, two middle and two lower rows. Start with one live player shot at a time.
- Let enemy shots come from the lowest survivor in a randomly chosen occupied column. Mark the loss line at the top of the player's ship.
- Keep lives and score across waves. Lose a life on a hit only once per simulation step. Freeze play on focus loss.
- Allow tied leaderboard entries in arrival order. Offer a skip option for initials.

## Work

Use the [roadmap](../docs/roadmap.md) to create milestone issues. Verify the complete loop on desktop and mobile before release.
