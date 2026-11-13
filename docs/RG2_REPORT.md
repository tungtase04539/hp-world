# RG2 — release references and bounded policy

BASE: `abfe84ddc2d36fc755f8031f568b5de031daab5f`; branch `mac/RG2`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/RG2`. Native arm64 macOS, Node 24.22.2. No push, deployment, server restart, installation or child agent.

**NO-GO.** All 157 original owned missing-reference observations, 17 owned sign findings and three authentication findings are removed. The required strict suffix rule refuses one newly shipped XD6 token; R7 also requires a generated JS hash outside the write set, and the required global sign additions contradict a read-only REL2 count/hash pin. The strict witnesses retain their failures.

## Contract and census

Read CLAUDE.md, relevant KNOWLEDGE.md copyright/release/sign/D9 sections, docs/RG1_REPORT.md and `git show ee7a5ea58:docs/CZP2_REPORT.md`. The abandoned CZP2F commit was a read-only reference; no merge/cherry-pick and no URL-base change.

| Precondition | Result |
| --- | --- |
| REQUIRES tools/pages_manifest.json | PASS |
| REQUIRES tools/release_asset_refs.mjs | PASS |
| REQUIRES js/npc80/npcm_bridge.js | PASS |
| REQUIRES tools/v2/gen_g5_vehicles.mjs | PASS |
| REQUIRES tools/pano_loop/sign_generic.mjs | PASS |
| REQUIRES tools/build_pages.mjs | PASS |
| REQUIRES tools/gfx/xb10_look.mjs | PASS |
| REQUIRES_NOT tests/pages/czp2_release_refs.test.mjs | PASS |
| REQUIRES_NOT tests/pages/rg2_release_policy.test.mjs | PASS |
| /^NOIBO_MERGED RG1 /m | PASS |
| /^NOIBO_MERGED RG1[cFUB]*\s/m | PASS |

`dependency.log`: `NOIBO_MERGED RG1 10cd46fa0fc9f3027d1dc99bbef9d8fbb825524f`. Both required log patterns match. `requires.json` is 11/11. `census.txt` is the A1 pinned-base Git census. The forbidden final gate log was not used.

`probe.mjs` ran planBuild(HEAD) before edits, grouped by class/file into `base_plan.json`: 4,321 files; 784 errors = 604 source-context + 18 sign + 3 provenance + 159 missing refs. The owned 157 rows remain present; two Do Son rows are additional inherited errors. Old dispatch phone/Street-view rows and old Node bare-import rows are already gone. Legacy shop_cart_data has no remaining missing edge, so it receives no new exclusion.

## Decisions for every original missing edge

The observation count preserves repeated literal/URL observations. Full original error identities and decisions are in `row_decisions.json`; 147 gfx + eight fleet + one bow-eye + one NPCM = 157 observations.

| Referrer | Target | Observations | Decision |
| --- | --- | --- | --- |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/civic.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/collective_old.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/f10_suburban.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/f11_estate.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/f12_roadside.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/fr_shop.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/fr_villa.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/highrise_new.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/index.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/market.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/port_warehouse.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/temple.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/tube_90s.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/tube_new.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/tube_old.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/civic.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/collective_old.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/f10_suburban.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/f11_estate.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/f12_roadside.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/fr_shop.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/fr_villa.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/highrise_new.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/market.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/paints.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/port_warehouse.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/temple.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/tube_90s.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/tube_new.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/kits/variant/tube_old.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/material_residency.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/materials.json | 1 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/shopfront/index.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/shopfront/shopfront_plugins.json | 2 | exclude: unreachable proof |
| js/gfx/kits/ao_sample_data.js | content/gfx/shopfront/shopfront_slot.json | 2 | exclude: unreachable proof |
| js/gfx/kits/lod0.js | content/gfx/material_residency.json | 2 | exact include / closure |
| js/gfx/kits/lod0.js | content/gfx/kits/variant/paints.json | 2 | exact include / closure |
| js/gfx/kits/lod1.js | content/gfx/kits/variant/paints.json | 2 | exact include / closure |
| js/gfx/kits/lod2.js | content/gfx/kits/variant/paints.json | 2 | exact include / closure |
| js/gfx/kits/lod2.js | content/gfx/materials.json | 2 | exact include / closure |
| js/gfx/kits/night.js | content/gfx/kits/collective_old.json | 2 | exact include / closure |
| js/gfx/kits/night.js | content/gfx/kits/highrise_new.json | 2 | exact include / closure |
| js/gfx/kits/night.js | content/gfx/kits/f10_suburban.json | 2 | exact include / closure |
| js/gfx/kits/night.js | content/gfx/kits/f11_estate.json | 2 | exact include / closure |
| js/gfx/kits/night.js | content/gfx/shopfront/shopfront_plugins.json | 2 | exact include / closure |
| js/gfx/kits/runtime.js | content/gfx/kits/index.json | 1 | exact include / closure |
| js/gfx/kits/runtime.js | content/gfx/materials.json | 1 | exact include / closure |
| js/gfx/kits/runtime.js | content/gfx/material_residency.json | 1 | exact include / closure |
| js/gfx/kits/runtime.js | content/gfx/shopfront/index.json | 1 | exact include / closure |
| js/gfx/kits/runtime.js | content/gfx/type_rules.json | 1 | exact include / closure |
| js/gfx/kits/runtime.js | content/gfx/kits/variant/paints.json | 1 | exact include / closure |
| js/gfx/kits/shopfront.js | content/gfx/shopfront/shopfront_slot.json | 2 | exact include / closure |
| js/gfx/kits/shopfront.js | content/gfx/shopfront/shopfront_plugins.json | 2 | exact include / closure |
| js/gfx/kits/types.js | content/gfx/type_rules.json | 1 | exact include / closure |
| js/gfx/materials/shared.js | content/gfx/materials.json | 1 | exact include / closure |
| js/gfx/materials/shared.js | content/gfx/material_residency.json | 1 | exact include / closure |
| js/gfx/materials/shared.js | content/gfx/lm_materials.json | 1 | exact include / closure |
| js/gfx/materials/shared.js | content/gfx/textures.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/civic.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/collective_old.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/f10_suburban.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/f11_estate.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/f12_roadside.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/fr_shop.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/fr_villa.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/highrise_new.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/index.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/market.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/port_warehouse.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/temple.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/tube_90s.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/tube_new.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/tube_old.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/civic.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/collective_old.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/f10_suburban.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/f11_estate.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/f12_roadside.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/fr_shop.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/fr_villa.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/highrise_new.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/market.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/paints.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/port_warehouse.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/temple.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/tube_90s.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/tube_new.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/kits/variant/tube_old.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/lm_materials.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/look.json | 3 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/material_residency.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/materials.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/shopfront/index.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/shopfront/shopfront_plugins.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/shopfront/shopfront_slot.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/textures.json | 1 | exact include / closure |
| js/gfx/street_qa/plans.js | content/gfx/type_rules.json | 1 | exact include / closure |
| js/gfx/xb4_install.js | content/gfx/materials.json | 2 | exact include / closure |
| js/npc80/npcm_bridge.js | content/v2/npcm/assets.json | 1 | deferred: guarded, zero ready |
| js/v2/vehicle_kit_data.js | assets/ferry_bow_eye.svg | 1 | generator: shipped v2/d7 path |
| js/v2/vehicle_kit_data.js | assets/fleet_emblems.svg | 8 | generator: eight sprite IDs |

## Exact manifest closure and proofs

The manifest adds 56 exact includes (55 repo-authored numeric/design JSON files plus the moved XB7 hash list) and one exact exclude. No directory glob or art is added. All previous rows, order and why fields are preserved; all unrelated manifest fields are identical. `a6.json` verifies this against the pinned base.

| Added exact include | Why |
| --- | --- |
| content/gfx/material_residency.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/lod0.js; no artwork. |
| content/gfx/kits/variant/paints.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/lod2.js; no artwork. |
| content/gfx/materials.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/lod2.js; no artwork. |
| content/gfx/kits/collective_old.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/night.js; no artwork. |
| content/gfx/kits/highrise_new.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/night.js; no artwork. |
| content/gfx/kits/f10_suburban.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/night.js; no artwork. |
| content/gfx/kits/f11_estate.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/night.js; no artwork. |
| content/gfx/shopfront/shopfront_plugins.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/night.js; no artwork. |
| content/gfx/kits/index.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/shopfront/index.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/type_rules.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/shopfront/shopfront_slot.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/kits/shopfront.js; no artwork. |
| content/gfx/lm_materials.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/textures.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/civic.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/f12_roadside.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/fr_shop.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/fr_villa.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/market.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/port_warehouse.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/temple.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/tube_90s.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/tube_new.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/tube_old.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/civic.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/collective_old.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/f10_suburban.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/f11_estate.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/f12_roadside.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/fr_shop.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/fr_villa.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/highrise_new.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/market.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/port_warehouse.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/temple.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/tube_90s.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/tube_new.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/kits/variant/tube_old.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/look.json | RG2: repo-authored numeric/design data referenced by shipped js/gfx/street_qa/plans.js; no artwork. |
| content/gfx/design_src/XD6/data/xd6_look.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/veg/seasons.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/veg/species.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/veg/leaf_light.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/veg/understory.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/veg/atlas_layout.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/surfaces/xd1_ground_water.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/surfaces/xd6_wet.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/surfaces/xd5_ground.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/street_rules.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/sign_system.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/design_src/XD1/data/lamps.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/design_src/XD1/data/materials_tokens.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/look.json; no artwork. |
| content/gfx/cell_mix.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/material_residency.json; no artwork. |
| content/gfx/material_repairs.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/materials.json; no artwork. |
| content/gfx/proc_decals.json | RG2: repo-authored numeric/design data referenced by shipped content/gfx/materials.json; no artwork. |
| content/gfx/design_src/XB7/MANIFEST.json | RG2: XB7 hash list referenced by shipped look.json; repo-authored hash metadata, no art. |

| Excluded exact path | Proof |
| --- | --- |
| js/gfx/kits/ao_sample_data.js | No import, Worker, new URL or fetch path from index.html/privacy.html; no reference in another js module. Standalone repo-authored AO bake sample data, unused at runtime. |

The strict CZP2 witness checks each exclusion is unplanned, absent from every planned-file reference, and still unreachable after hypothetical reinsertion into the index.html/privacy.html graph. The reachable street_qa/plans module remains shipped. The reference CZP2F shop-cart exclusion is intentionally not copied.

## Generator, deferred edges and R7

`gen_g5_vehicles.mjs` retains the original source hashes. Attached liveries.json SHA-256 = `70adf147d35af2a8790b49045a350636026a185c5b116090c0adaaf1a64761b7`; vehicles.json = `3dfbcb13c25d555a253dc633bf8c27c85184103f4eb7f66492c82bd07e208931`. All ten source hashes match the attachment. Regeneration changes exactly the header and nine values (10 added/10 removed lines): eight emblem sprite IDs and one bow-eye prose path. Two CLI --check runs pass (`generator-checks.log`).

NPCM defers only the exact bridge/assets edge with planned and parsed npcm-bodies/1 data, zero ready rows, an executable ready guard immediately before the read, and no other caller. AST parsing rejects quoted guards and async predicates. The missing path remains visible in assetRefs.deferred. Every negative variant remains missing.

`DESIGN_PROSE` is an exported frozen two-row table: `/puddles/shapes` → assets/puddle_stencils.svg and `/lut/referenceFrames` → assets/keyframe_sheet.svg, both in the exact XD6 JSON file. Parsing, pointer identity, prose after the token, absent target and exclusive source occurrence are required. Whole values, trailing tokens, other pointers/files and JS readers are refused.

`content/gfx/design_src/XD6/data/xd6_look.json:2857` ends with assets/keyframe_sheet.svg. It has no whitespace plus more prose after the token; the exact requested rule therefore refuses it. This source is read-only and SHA-pinned elsewhere. Puddle prose and pending NPCM are the two new visible deferrals; there is no blanket design/NPCM allowance.

| R7 move | SHA-256 unchanged |
| --- | --- |
| tests/fixtures/gfx_xb10b/XB7/MANIFEST.json → content/gfx/design_src/XB7/MANIFEST.json | 8681f47c82998da72b154cdfed2acf30a7e06e4eabd50420502f9f9b07cb4a13 |
| tests/fixtures/gfx_xb10b/XB7/README.txt → content/gfx/design_src/XB7/README.txt | 6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e |

Only look.json:984–985 and xb10_look.mjs:35 change their XB7 paths. MANIFEST.json is shipped; README.txt stays unshipped. No old-path reader outside WRITE_SET was found. The new registry nevertheless changes its generated LOOK_SHA256: `js/gfx/look_data.js:4` must be regenerated by its owner. That production JS is explicitly read-only. Candidate XB10 --check fails for this drift; the identical base command passes.

## Sign review and Owner veto list

The complete per-string file:line/text/class/brandHits/decision ledger is `sign_review.json`, copied into `tests/pages/fixtures/czp2/rg2_policy.json` for the witness. All 105 entries have zero brand hits: 94 generic global strings, five public-place names, six scoped non-sign strings.

| File | Strings | Class | Brand hits | Decision |
| --- | --- | --- | --- | --- |
| js/gfx/street/street_data.js | 63 | generic | 0 | approved |
| js/interior/shop4_view.js | 19 | generic | 0 | approved |
| js/interior/scene.js | 2 | generic | 0 | approved |
| js/interior/special/nhahat.js | 2 | generic | 0 | approved |
| js/props.js | 1 | generic | 0 | approved |
| js/v2/so_view.js | 2 | generic | 0 | approved |
| js/v2/world_meshes.js | 2 | generic | 0 | approved |
| js/world.js | 3 | generic | 0 | approved |
| js/lm/ga.js | 1 | public-place | 0 | approved |
| js/lm/thcsnq.js | 1 | public-place | 0 | approved |
| js/lm/thcstp.js | 1 | public-place | 0 | approved |
| js/lm/ubnd.js | 2 | public-place | 0 | approved |
| js/gfx/street/sign_atlas.js | 2 | non-sign | 0 | approved |
| js/v2/integration/materials.js | 1 | non-sign | 0 | approved |
| js/shared/v2/jobs/port/design.js | 1 | non-sign | 0 | approved |
| js/shared/v2/jobs/service/design.js | 1 | non-sign | 0 | approved |
| js/jobs4/port/ship_shift.js | 1 | non-sign | 0 | approved |

LANDMARK_SIGNS additions are uppercase public institutions: HAIPHONG STATION; NGO QUYEN SECONDARY SCHOOL; TRAN PHU SECONDARY SCHOOL; ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG; HAI PHONG CITY PEOPLE’S COMMITTEE (U+2019 retained). They were all present in the base probe. build_pages.test.mjs public-place checks and sensitive_sites stay green.

**Owner veto list: empty.** No business, brand or person-name finding was approved. BRAND_WATCH injection into an explicitly allowlisted sign remains refused in temporary Git.

The 94 mandated global additions make the string list 474 instead of 380. `tests/pages/rel2_release_blockers.test.mjs:100` and its snapshot at :103 pin the old list. They are outside WRITE_SET, and this change is policy rather than an incidental new-file census; neither assertion is changed. Candidate REL2 has one new failure; base passes this assertion.

## Google sign-in (D9)

| Path | Exact released token | Observed | maxHits |
| --- | --- | --- | --- |
| js/net/session.js | `/v1/auth/google/unlink` | 1 | 1 |
| js/shared/v2/rep.js | `googleLinkRequired` | 1 | 1 |
| js/v2/cups_tab.js | `Thi xếp hạng cần liên kết Google.` | 1 | 1 |
| js/v2/cups_tab.js | `Ranked cups require a Google link.` | 1 | 1 |
| js/v2/cups_tab.js | `me.googleLinked` | 1 | 1 |

All five new tokens occur once after releaseText, matching the RG1 report. Existing demo authentication/provenance rows are preserved. Temp Git refuses streetview/googleusercontent in cups_tab, every maxHits+1 case and a brand token even when its sign literal is allowlisted. PROVENANCE, CONTENT_DENY, image-host bans, scoped-row path bans and brand policy are unchanged.

## Plan comparison

| Measure | BASE | Candidate |
| --- | --- | --- |
| Planned files | 4321 | 4376 |
| Errors | 784 | 608 |
| Source-context errors | 604 | 604 |
| Owned original missing observations | 157 | 0 |
| Owned sign findings | 17 | 0 |
| Owned provenance findings | 3 | 0 |
| Added errors | 0 | 1 |

Removed = 177, all within TARGETS; removedOutsideTargets = 0. Planned delta is exactly 56 includes minus the one proved exclusion. Source-context errors are byte-identical. Added/remaining TARGET = content/gfx/design_src/XD6/data/xd6_look.json → assets/keyframe_sheet.svg không có trong bản dựng. A3 fails its zero-added/zero-unrejected-target condition; no error is reclassified away.

The other remaining non-context findings are inherited: js/net/nametags.js (two sign strings in one finding) and js/doson.js:158/161 → content/doson/{manifest,budget}.json. The latter are intentionally excluded corridor data per tests/doson_flagoff.test.mjs, outside the enumerated RG2 targets. The new strict CZP2 test exposes them with no inherited/owner allowance.

## Commands and results

`dl` means `node "$OUT/deadline.mjs" <seconds> ...`; all long commands have a timeout. Own tests use Node and temporary Git/data only. Isolated snapshot mac/RG2 keeps the source branch uncommitted until the selected regression; fixture Git uses inert hooks and no user Git/auth configuration.

| Command / evidence | Exit or pass/fail/skip |
| --- | --- |
| A0 dl 60 node $OUT/setup.mjs; A1 pinned-base git grep | 0; requires.json, census.txt |
| FIRST BASE dl 1200 node --test --test-concurrency=1 tests/pages/rg2_release_policy.test.mjs | 1; 0/1/0, base-red.tap; assertion lists the target errors, no syntax/export/skip red |
| A2 dl 1200 node --test --test-concurrency=1 tests/pages/{rg2_release_policy,czp2_release_refs}.test.mjs ×3 | 11/2/0; 11/2/0; 11/2/0; exit 1 each |
| A2 same pair with --import ./tests/net/register.mjs | 11/2/0; exit 1 |
| Primary committed HEAD: same new pair, dl1200, plain Node | 11/2/0; exit 1; postcommit-head.json |
| Focused refusal/generator tests after async-guard hardening | 9/0/0; exit 0 |
| A4 dl 2400 node --test --test-concurrency=1 tests/pages/{release_asset_refs,build_pages,glb_parts,rel1_headers,rel2_release_blockers,rel2_brand_gate,nx17_text_context,txp1_ui_text}.test.mjs | 171/4/0; base 171/3/0 |
| A4 dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/sensitive_sites.test.mjs tests/v2/{g5b_data,g5f_isolation,g5f_resources}.test.mjs tests/gfx_xb10b_look.test.mjs | 27/1/0; base 28/0/0 |
| A4 dl 300 node tools/ci_brand_grep.mjs | 0; 0 hits, 77 allowed, 0 stale; content 0 hits/22 files |
| A5 dl 180 node MAC_ATTACH/box-attach/primer/test_select.mjs --base abfe84ddc2d36fc755f8031f568b5de031daab5f --json --no-cache | 0; selection.json |
| A5 dl 2700 node $OUT/select_focused.mjs <isolated snapshot> --run | Selected only; regression.log and selection-focused.json |
| A5 server completion: dl 2700 node $OUT/finish_selection.mjs; dl 1800 node $OUT/finish_server_suffix.mjs | First two bounded commands exit124; ordered 171-file server prefix proved before timeout, active file plus queued 67 completed at concurrency3 |
| A6 dl 120 node $OUT/a6.mjs | 0; exact added rows, move/source hashes, syntax and diff --check verified |

A2 has 11 passing tests and two deliberately unsuppressed strict HEAD failures (XD6; XD6 plus inherited Do Son). A4 has three pre-existing build/CLI assertions, one new REL2 sign-list pin failure, and one new generated LOOK_SHA256 failure. These new failures prevent GO.

Final-code evidence is a2-strict1/2/3.log, a2-strict-preload.log and a4-final-{pages,data,brand}.log; the three final A4 groups ran concurrently. The full selected snapshot is c1597b9b9f0e26f2360f57e287b393c1b1b14c92; final a48b5b3e595d6ee12719e38f132f9f5505843fbb adds only the stricter async-predicate/private-member checks and their assertions. Every planned path and every diagnostic remains identical (strict-plan-proof.json), and the complete required A2/A4 matrix was repeated on those final bytes. The final expanded HEAD witness was also replayed on BASE: base-red-final.tap is an assertion red 0/1/0, without syntax/export errors.

Primary source commit 014979a7c9db26d518ba963ed4ca5867b78b558b was checked after commit with the same new pair: 11/2/0, exit 1. The subsequent amend updates this report only; production/test sources are unchanged. Final selector analysis (selection-final-proof.json) has exactly the same 657 files, with no additions/removals. Provides are 4/4 (provides.json). Final self-review is $OUT/self_review.md; its required-result FAIL rows preserve NO-GO.

## Selected regression and inherited findings

SELECTOR_FULL_SKIPPED: tests/fixtures/gfx_xb10b/XB7/MANIFEST.json được 49 test dùng (> 40). The requested base --run expansion would run all 1710 files, which this task forbids. The read-only selector API selects per changed file before FULL expansion and adds the exact A4 regression list: 657 unique files, full=false, equal to the raw pre-FULL selection. No source selector was edited.

Literal from regression-server.log:

```text
TEST_SELECT pass=545 fail=0 files=67 ms=132253 skip=3
```

| Completed portion | Files / modes | Pass/fail/skip |
| --- | --- | --- |
| root+net (register) | 156 | 1422/14/2 |
| root+net (register) | 1 | 4/0/0 |
| v2 | 189 | 2972/16/2 |
| pages+wave7+mapdata | 22 | 363/9/0 |
| other | 52 | 831/0/8 |
| Server before interruption | 171 | Five observed failures, all replayed on BASE; interrupted runner has no aggregate case tally |
| Server active file and queued tail | 67 | Literal TEST_SELECT completion line above |

All 657 selected unique files are covered. The tool summary above is the final 67-file completion chunk, not an invented whole-job total. server-prefix.json records the live ordered argv and single direct test worker before timeout; all prior files had completed, and the active file was included again. The one wave7 file selected in register/plain modes accounts for the client mode overlap. regression-final-coverage.json retains every filename and the exact union.

The complete per-file selection and reasons are in selection-focused.json. Existing selected browser tests run headless under their existing launchers/mac GPU lease; no browser is introduced into the new gates, and no GPU/performance result is claimed.

Pinned BASE comparisons: base-a4-pages.log (three inherited release-plan assertions), base-a4-data.log (28/0/0), base-selected-early.log (Float32 traffic rounding; stale Do Son world pin; stale AO kitGeometry), base-selected-slices.log (unchanged dispatch-tape hash), base-fix2fu.log (/proc ENOENT in all three watchdog cases). Environment-only failures are labelled base/env, never used alone as a reason for NO-GO. Do Son/AO/hash pins are inherited repository failures rather than Mac-only facts.

Additional BASE controls: base-selected-mid.log (NX78/NX86 and legacy G5b snapshot), base-selected-v2.log (NX07/NX75/NX76), base-selected-pages.log (NX83), base-selected-server.log (both I1 /proc cases), and base-selected-nx140.log (all three NX140 cases). base/env: exact Float32 round trip, missing /proc/prlimit/Linux subreaper and /opt/box fixture paths. Source-pin/AO/tape snapshot failures are base/inherited. tests/v2/i1e_activation.test.mjs:153 is not directly replayed and remains explicitly unverified; its /proc diagnostic is not used as a NO-GO reason.

diagnostic_comparison.json preserves assertions, actual/expected values and source hashes. It normalizes only repository/temp paths, /proc PID paths, durations and Node test frames. Current comparison classifications: {"base: normalized diagnostic identical":19,"RG2 / documented blocker":4,"base: same test fails; raw diagnostic differs":14,"not reproduced yet":1,"base: same test fails; candidate detail interrupted":5}. A matching test name with a differing raw diagnostic is recorded separately from an identical diagnostic.

Process cleanup is limited to recorded child PIDs with current verified ancestry to our command shell and cwd inside the worktree/OUT. Evidence: owned-fixture-signals.jsonl and deadline-audit.jsonl. No name/port/SHA-based signal or cleanup of another job was used.

Base replay cleanup left an idle worker reparented to PID1. Further signals were withheld under the live-ancestry rule; the worker subsequently exited naturally (orphan-final.json, 2026-11-13 16:11:08 UTC). The temporary cleanup question is obsolete and no exception is needed.

## Incidental and scope

Incidental: none. No count/hash/assertion outside WRITE_SET is edited. Changed paths and syntax exits are in a6.json; diff-stat.txt contains the pinned-base stat. All read-only source/context/build tools, XD sources and KNOWLEDGE.md are unchanged. Reports are identical bytes in docs/RG2_REPORT.md and OUT/RG2_REPORT.md.

## RG2 (2026-11-14)

Release exceptions need executable evidence and exact JSON pointers, with negative tests for changed readiness, caller, pointer and occurrence count. A token inside prose is insufficient when the contract requires prose after the token. Relocating a source manifest also changes generated registry hashes; audit those consumers and fixed policy snapshots before declaring the relocation complete. Preserve refusals when the required repair is read-only.

STATUS: NO-GO: XD6 suffix condition fails; generated LOOK_SHA256 and legacy global-sign pins require edits outside WRITE_SET
