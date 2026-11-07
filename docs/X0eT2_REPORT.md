# X0eT2 — accept the 15 deferred xd2-f789 hero rows (2026-11-07)

DECISION: C XB3R 2026-11-07

WORK IN PROGRESS: catalogue generation, the exact metadata delta and targeted tests pass. The uncached used-residency index is still running. Final residency/checker/test results are pending; this checkpoint is not an acceptance claim.

Base: archived root `69a0df530a3ba8d3006d99bcdb8fcb4fd326a15e`, locally tagged `noibo`; no host history or remote is available. Evidence: `/work/evidence/x0et2/` (limit 60 MB). Scope is metadata only; no PNG generation, publication, encode, browser, GPU run or push.

## Preconditions P0–P3

| Gate | Result | Evidence |
| --- | --- | --- |
| P0 | PASS: every REQUIRES matches; decision B and XB3R GO present; exactly the 15 host UIDs, owner/date/reason exact | preconditions.json |
| P1 | PASS: all six attachment manifest entries | p1_sha256.log |
| P2 | PASS: unmodified builder, design0 without textcheck, reproduces original catalogue | preconditions.json |
| P3 | PASS: checker exits 0, accepted 68 / refused 20 / deferred 15 | p3_check.json |

P2 SHA-256:

- materials.json: `5f07db8c24950d7e2f0e6964005dd6ebb6116614dd8bb25df6782cbab0047178`
- provenance.json: `aa88ae6dc13d4b81c93e6b9405b1084c278a29ac1c47860e1796001ee780afb7`

The small initial inspection script mistakenly treated the UID-keyed deferrals object as an array; the corrected exact-key/record comparison passes. No input was changed. Initial tests/typing were interrupted by the API restart; their partial test log is retained as tests_base_interrupted.log, and the complete detached reruns below are the evidence used.

## Catalogue and delta

The builder is unchanged. The active deferrals file is removed; its generic flag, schema validation, refusal code and independent fixture tests remain. Commands:

```sh
cp -r /work/attach/X0e-in/design /work/x0et2/design
mkdir -p /work/x0et2/design/xd2-f789/qc
cp /work/attach/X0eT-in/xd2-f789/qc/textcheck.json /work/x0et2/design/xd2-f789/qc/textcheck.json
node tools/gfx/build_materials.mjs --design /work/x0et2/design --xd6 /work/attach/X0eT-in/XD6 --out content/gfx
```

| Quantity | Base B | Final C | Delta |
| --- | ---: | ---: | ---: |
| materials | 496 | 511 | +15 |
| decals | 130 | 130 | +0 |
| exclusions | 110 | 95 | -15 |
| provenance rows | 626 | 641 | +15 |
| source entries (each document) | 48 | 47 | -1 |
| classMap.rows | 94 | 94 | +0 |

Generated materials SHA-256: `b1a78e9262d414a8544ed7b509c124260f167eea2d9ef344dce33d42a615bae3`; provenance: `ba26b4b122465eb92b763568b31abdcd5e4ebbd4cdb79c57f7856a776fede131`. Both exactly match the host dry run in the task; no builder-input drift.

External delta script `/work/x0et2/check_delta.mjs` (copy: check_delta.mjs in evidence) exits 0. Its full output is catalog_delta.json / catalog_delta.log: exactly 15 material and provenance additions, exactly those 15 deferred exclusions removed, only the deferrals source removed from both documents, every other byte unchanged after reversing those permitted edits. classMap.rows has no changed keys. New provenance visualTextCheck retains the textcheck by and at verbatim.

Accepted UIDs:

- `xd2-f789/gfx_xd2_civ_render_cream_paint`
- `xd2-f789/gfx_xd2_civ_render_mint_paint`
- `xd2-f789/gfx_xd2_civ_render_paleblue_paint`
- `xd2-f789/gfx_xd2_civ_stucco_ochre_fr`
- `xd2-f789/gfx_xd2_civ_stucco_ochre_fr_aged`
- `xd2-f789/gfx_xd2_civ_trim_colonial`
- `xd2-f789/gfx_xd2_civ_trim_contemporary`
- `xd2-f789/gfx_xd2_civ_trim_socialist`
- `xd2-f789/gfx_xd2_mkt_trim_hall`
- `xd2-f789/gfx_xd2_mkt_trim_shed`
- `xd2-f789/gfx_xd2_tmp_limewash_white_aged`
- `xd2-f789/gfx_xd2_tmp_limewash_yellow`
- `xd2-f789/gfx_xd2_tmp_trim_gate`
- `xd2-f789/gfx_xd2_tmp_trim_roof`
- `xd2-f789/gfx_xd2_tmp_trim_wood`

The reviewer is `Claude Opus 5.5 (host visual QA, workflow wf_6a6fd86a-6b1)` and the date is `2026-11-06` for all 15 rows; no notes enter generated output. All are wall/trim, alphaMeaning none, with zero overlap with the unchanged 24-row X0eU alpha list.

The metadata-only checker already exits 0 (check_metadata.json); the required command with residency will be recorded after generation:

```json
{
 "ok": true,
 "accepted": 83,
 "refused": 5,
 "deferred": 0,
 "materials": 511,
 "decals": 130,
 "exclusions": 95,
 "sha256": {
  "materials": "b1a78e9262d414a8544ed7b509c124260f167eea2d9ef344dce33d42a615bae3",
  "provenance": "ba26b4b122465eb92b763568b31abdcd5e4ebbd4cdb79c57f7856a776fede131",
  "textcheck": "56187e1cb84cc07ad343218af6a8eb8c9363018de7b6f87e8ce715868b6b1e23"
 },
 "residency": null,
 "fails": []
}
```

## Residency (pending)

```sh
node tools/gfx/type_buildings.mjs --core --out /work/evidence/x0et2/typing
node tools/gfx/material_budget.mjs --catalog content/gfx/materials.json --types /work/evidence/x0et2/typing/types_core.json.gz --residency reduced --selection used --jobs 1 --index-cache /work/x0et2/index-cache --out content/gfx --evidence /work/evidence/x0et2/residency
```

Fresh typing passes, compressed SHA-256 `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957`, identical to the base citation. XB3R implements only jobs=1; jobs=2 would throw. The uncached full-city index is running with no reuse or substitution. memory.jsonl / memory_summary.json sample aggregate Node RSS, including MainThread process names; budget is 4 GiB. Profile/pool equality, source-only change, selected UIDs and --check remain to be verified by the queued finish-check supervisor. No budget, mip skip, residency option, headroom rule, pool key or row data is changed.

## Tests: base and final

Base dispatch discovery uses `rg -l "materials\.json|material_residency" tests` and the transitive importer closure for its fixture module. No XB10b look hash pin is present on this archived base. The required 30 files plus six fixture importers give these 36 files (identical final list queued):

```text
tests/gfx_budget.test.mjs
tests/gfx_budget_eval.test.mjs
tests/gfx_ktx2.test.mjs
tests/gfx_ktx2_probe.test.mjs
tests/gfx_xb2a_assemble.test.mjs
tests/gfx_xb2a_batch.test.mjs
tests/gfx_xb2a_expr.test.mjs
tests/gfx_xb2a_followup.test.mjs
tests/gfx_xb2a_geometry.test.mjs
tests/gfx_xb2a_night.test.mjs
tests/gfx_xb2a_plan_cost.test.mjs
tests/gfx_xb2a_polish.test.mjs
tests/gfx_xb2a_provides.test.mjs
tests/gfx_xb2a_shopfront.test.mjs
tests/gfx_xb2b_cards.test.mjs
tests/gfx_xb2b_compact.test.mjs
tests/gfx_xb2b_families.test.mjs
tests/gfx_xb2b_lods.test.mjs
tests/gfx_xb2b_materials.test.mjs
tests/gfx_xb2b_night.test.mjs
tests/gfx_xb3_budget.test.mjs
tests/gfx_xb3_catalog.test.mjs
tests/gfx_xb3_deferrals.test.mjs
tests/gfx_xb3_ktx2.test.mjs
tests/gfx_xb3_pool.test.mjs
tests/gfx_xb3_programs.test.mjs
tests/gfx_xb3_pure.test.mjs
tests/gfx_xb3_static.test.mjs
tests/gfx_xb3r_selection.test.mjs
tests/gfx_xb9_audit.test.mjs
tests/gfx_xb9_boot.test.mjs
tests/gfx_xb9_convert.test.mjs
tests/gfx_xb9_mapping.test.mjs
tests/gfx_xb9_shared.test.mjs
tests/gfx_xb9_worker.test.mjs
tests/v2/g4b_data.test.mjs
```

Command:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_ktx2*.test.mjs tests/gfx_xb3*.test.mjs tests/gfx_xb2a_*.test.mjs tests/gfx_xb9_*.test.mjs tests/gfx_budget*.test.mjs tests/v2/g4b_data.test.mjs tests/gfx_xb2b_cards.test.mjs tests/gfx_xb2b_compact.test.mjs tests/gfx_xb2b_families.test.mjs tests/gfx_xb2b_lods.test.mjs tests/gfx_xb2b_materials.test.mjs tests/gfx_xb2b_night.test.mjs
```

| Version | Files | Tests | Pass | Fail | Skip | Exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Base | 36 | 193 | 192 | 1 | 0 | 1 |
| Final | pending | pending | pending | pending | pending | pending |

Observed base-red list: only `XB2a static isolation: no game consumer, pure workers, brands and allowlist` in tests/gfx_xb2a_provides.test.mjs:18, asserting on js/gfx/kits/cards.js at line 23. The runtime and test are unchanged. Contrary to the historical expectation in the task, `vendor integrity, inert runtime imports, game isolation and WebGL2-only new code` already passes on this base (test 20); no KTX2 failure is inferred from the older report. Final must preserve these actual names and all base successes.

Only changed test: `XB3 committed catalogue: source coverage, provenance and class resolution`. Its expected refusals now contain only five failed files; it still forbids NO_VISUAL_CHECK, additionally forbids active budget deferrals and asserts exactly 83 xd2-f789 material/decal rows with provenance. Its builder fixture test and all three deferrals fixture tests are byte-unchanged. The five catalogue/deferral tests already pass with zero skips (tests_catalog_targeted.log); full final suite waits for the regenerated residency.

## Static and handoff gates

Current static_gates.json verifies the allowlist, protected source hashes, append-only KNOWLEDGE, unchanged builder fixture/deferrals tests, unchanged measured capacity table, no runtime edits, no texture manifest/KTX2/GLB, default flags off and no new brand/secret hits. Run again after final report/residency. check_assets base exits 1 because the archived root lacks the pinned asset-storage Git object; final stdout/exit comparison is pending, with no fetch attempted.

Remaining deferral references are the builder mechanism, independent deferrals fixture tests, the committed-catalogue negative assertion required by this task, historical docs/X0eT_REPORT.md and the untouched existing X0eT KNOWLEDGE section, plus the two updated runbooks, this report and the appended X0eT2 knowledge section. The task explicitly requires the catalogue negative assertion, which is an additional test reference beyond the reference-scan prose allowlist; no assertion is removed to suppress that hit. Exact path/line inventory will be saved at completion.

The default game path remains unchanged: materials/shared.js fetches only when loadMaterialInputs is called; gfx/lm/index.js checks the materials flag before that call, and lm/index.js gates that dynamic import. xb4_install.js loads materials only after the active sky/light/weather guard. Kit LOD modules statically import the generated metadata within the kit subsystem and have no incoming default game-entry import. All js files are unchanged; default empty query and gfx2=0 parse to no enabled flags.

45 dB gate: no changed KTX2, content/gfx/textures.json, tools/gfx/ktx2_*.mjs, texproc.mjs, tex_rules.json, tools/vendor, js/gfx/textures.js, js/gfx/tex_formats.js or js/gfx/materials/library.js. The 24 alpha rows are byte-identical before/after and none of the 15 additions belongs to them. No API keys are written.

Changed files (final intended allowlist):

- content/gfx/materials.json (generated)
- content/gfx/provenance.json (generated)
- content/gfx/material_residency.json (generated; pending)
- tools/gfx/catalog_deferrals.json (deleted)
- tests/gfx_xb3_catalog.test.mjs (committed-catalogue case only)
- docs/gfx/X0e_PIPELINE.md
- docs/gfx/XB3_MATERIALS.md
- KNOWLEDGE.md (one EOF section only)
- docs/X0eT2_REPORT.md

Open items:

1. Host publication ingest and existing RGBA ≥45 dB probe for xd2-f789 before KTX2 publication/manifest/repin. Acceptance is metadata only.
2. X0eU redo after X0eT2 with the unchanged 24-row alpha allowlist (15 cutout, nine coverage).
3. Redraw and repeat actual visual review for gfx_xd2_civ_acp_panel_silver, gfx_xd2_civ_brick_red_paver_yard, gfx_xd2_civ_cement_tile_pattern, gfx_xd2_civ_washed_stone_beige and gfx_xd2_mkt_concrete_floor_stained.
4. Kit resolver wiring for xd2-f789 with a fresh budget check against XB3R what-if (b); accepted ≠ visible.

STATUS: NO-GO: đang chờ tái sinh residency và kiểm cuối
