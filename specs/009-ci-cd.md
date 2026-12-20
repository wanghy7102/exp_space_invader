# Deployment and releases

Approved with the [product requirements](000-product-requirements.md). Initial defaults there apply across features.

## Implementation tasks

- [x] Prepare ci.yml, deploy.yml and release.yml after approval.
- [ ] Configure Pages and tag distribution when authorized.

## Acceptance criteria

- Validate pull requests without publishing. Install from the lockfile and require all quality checks on the exact revision being shipped.
- Deploy passing main revisions to GitHub Pages. Package passing semantic version tags as GitHub Releases with a versioned web ZIP.
- Use minimal job permissions. Include index.html at archive root and all assets via relative paths. A failed check blocks publication.

## Verification

Serve output under a repository subpath and extracted archive under another prefix. Start a run in each, inspect asset failures and verify failed validation skips deployment.
