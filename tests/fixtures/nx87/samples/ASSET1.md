4. `git diff --stat b5304f07` lists only these files (B1 files only if B1 was done; D/E files only if those items were
   done); no `*.glb`, no `audit/`, no `server/node_modules`:
   - `tools/npc4_lite_rebuild.mjs`, `tests/a2_npc4_textures.test.mjs`
   - `js/tour/stamps.js`, `css/tour-stamps.css`, new `tests/asset1_stamps.test.mjs`
   - `assets/uikit/art/C_job_taxi-64.png`, `-64.webp`, `-128.png`, `-128.webp`, `-256.png`, `-256.webp`,
     `docs/uikit/provenance.json` (C_job_taxi records only), new `tools/uikit_taxi_art.mjs`
   - (B1 only) `assets/art/cde/C_stamp_station.webp`, `assets/art/cde/C_stamp_bridge.webp`, `docs/art/CDE_runtime.json`,
     `docs/brand/provenance.json` (those two records), `tests/a4_cde_art.test.mjs`
   - `tools/ci_brand_grep.mjs`, `tools/data/brand_grep_baseline.json`, new `tools/data/brand_grep_allow.json`, new
     `tests/asset1_brand_grep.test.mjs`, `tests/a5_flowerbeds.test.mjs`
   - `js/cellfacade.js`, new `tests/asset1_facade.test.mjs`, new `tests/fixtures/asset1_facade_colours.json`
   - `js/flowerbeds.js`
   - comment lines only: `js/cellsink.js`, `js/herokit.js`, `js/citygen.js`, `js/clearance.js`, `js/ui/ime.js`;
     `js/world.js` comment lines (C1/C5) plus, only if C6 failed, the colour arguments of the four C6 sign calls
   - `tools/lechan_lod.mjs`, `tools/lib/glb_io_a8.mjs` (only if D1 needs it), `tests/a8_lechan.test.mjs`,
     `js/lm/lechan_lights.js` (constants only, only if D3 failed)
   - `js/models_kit.js` (vehicle builders only), `tests/a17_vehicles.test.mjs`
   - optional new `tools/qa/asset1_shots.mjs` (must use `openGame`/gpulock and ports 18300-18319)
   - `KNOWLEDGE.md`
5. Must NOT touch (other jobs' scope or shared infrastructure): `js/main.js`, `js/assets.js`/`ASSETS_SHA`/`OVERSIZE`,
   (A21/A20); `tools/qa/launch.mjs`, `tools/qa/gpulock.mjs`; other `css/**`; `server/**`; `audit/**` (read only);
