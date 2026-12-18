# 002 · Ship one static build

Accepted at M0.

The game must work on Pages and on third-party static hosts. Use relative asset references and bundle all runtime assets with the Vite output. Package the contents of the build directory with index.html at the ZIP root. Validate the same output under two URL prefixes.

This avoids separate builds per host. It requires HTTP serving for local previews. Browser records remain local to each origin, so rankings will differ between hosts.
