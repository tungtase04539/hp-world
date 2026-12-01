# SITE-ONLINE report — 2026-10-26

Implemented per-site release selection in `tools/build_pages.mjs` and `tools/deploy_pages.mjs`. `--project phocang` now selects the manifest site (`https://phocang.app/`, online, `wss://play.phocang.app`); `haiphong3d` remains public solo/offline. The site definition in `tools/pages_manifest.json` is the single configuration source, and generated `dist` files are never edited.

Evidence (commit `ba7b860`):

- `node --test tests/pages/site_network.test.mjs`: 2/2 pass.
- `node tools/qa/online_verify_build.mjs`: phocang build 2648 files, 1291.9 MB.
- Dry-run both projects completed successfully; wrangler deploy was not called.
- haiphong3d dist: canonical/og URLs `https://haiphong3d.legendarytvst-d1d.workers.dev/`, `PUBLIC_SOLO_SITE=true`, `DEFAULT_SERVER=""`.
- phocang dist: canonical/og URLs `https://phocang.app/`, `PUBLIC_SOLO_SITE=false`, `DEFAULT_SERVER="wss://play.phocang.app"`, `NET_DEFAULT_ON=true`.

The browser/Compose online smoke was not run in this checkout; no deployment or Cloudflare mutation was performed. Copyright/build guard remains enforced by the existing pages build checks.
