| R2 | `js/act3d/chess-set-data.js: 1 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'M13 0C15 …'` (SVG path data) | J13c (design data; ACT1 must keep this file byte-identical, so the likely fix is a `signTextAllowed` entry in `tools/pages_manifest.json`, A13/A14) | no |
| R5 | `js/hobby/fish_world.js → assets/uikit/activities/icons/ic-phao-can-24.svg không có trong bản dựng` | J12a; the fix is a `tools/pages_manifest.json` include (A13/A14 own it) | no |
noibo `js/assets.js:43`): 3,199 files, GLB `assets/**` 936.3 MiB, `assets_lite/**` GLB 257.1 MiB, 422 audio files. In that
  check in the report (host from `tools/pages_manifest.json` `sites[]` for the default target `haiphong3d`); do not run
batch's drafts fixes them). `ASSETS_SHA`, assets-storage, 2D recompression, `tools/pages_manifest.json` (A13/A14/A20).
   ```
   ```
5. `git diff --stat b5304f07` lists only these files:
   `tools/build_pages.mjs`, `tools/release_ban.json`, `js/lm/idle_build.js` (workerMain `moduleURL` + the exported helper
   `tests/pages/build_pages.test.mjs`, `tests/solo_public.test.mjs` (the line-72 `makeHeaders` assertion only),
   `tests/audio.test.mjs` (the one test named in Item 2.5 only), new `tests/pages/rel1_headers.test.mjs`, new
   `tests/rel1_worker_imports.test.mjs`, new `tests/rel1_audio_cache.test.mjs`, new `tools/qa/rel1_pages_smoke.mjs`,
   `KNOWLEDGE.md`; and, only for a defect the real build shows, with a test: `tools/asset_urls.mjs`,
   `tools/check_assets.mjs`, `tools/release_asset_refs.mjs`, `tests/a11_lm_budget.test.mjs` (only if the helper
   Must NOT touch: `tools/pages_manifest.json` and `assets/**` (A13/A14), `js/assets.js` / `ASSETS_SHA` / assets-storage
   `js/traffic*`, `tools/traffic*` (TRAFFIC-CD11), `js/phone/**` (A14), `js/world.js`, `js/main.js`, `js/mapdata.js`,
