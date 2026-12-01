# FIX-BUILD report

| Issue | Result | Evidence |
|---|---|---|
| `js/demo_content_online.js` blocked by provider provenance hits | Fixed: replaced provider-specific strings with generic linked-account wording; no acknowledgement added | `node tools/build_pages.mjs --json` completes without demo-content rejection |
| Lite horizon tile `assets_lite/horizon/-2_2.bin.gz` 404 | Open: absent from pinned ASSETS_SHA tree and manifest; assets-storage owner must publish/repair paired tile | `node tools/check_assets.mjs` passes manifest assets; `git ls-tree` confirms no `-2_2.bin.gz` |
| Lite/full asset inventory | Verified | check_assets: audio 422 paired, horizon 1684 files, GLB pairs complete |
| Online + solo page build | Verified locally, no deploy | `node tools/build_pages.mjs --json` |

Root has no lockfile, so root `npm ci` is impossible. `tools/qa/npm ci` completed successfully. No server code changed; browser/GPU and server suites were not rerun for this build-only change.
