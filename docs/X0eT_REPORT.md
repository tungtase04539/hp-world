# X0eT — xd2-f789 metadata re-ingest (2026-11-07)

DECISION: B 2026-11-07

Implemented decision B: accept 68 reviewed rows, defer exactly 15 hero plaster/trim rows, retain the five failed visual checks as refusals. Catalogue validation and all ten residency combinations pass. The final suite preserves every base success and the same single base failure, with three new passing tests and zero skips. The strict requirement that all ingest/KTX2 tests be green is still unmet: the inherited isolation assertion rejects `js/gfx/xb4_install.js`. This report therefore records NO-GO; no assertion was weakened and no runtime repair outside the allowlist was made.

Base is the box's single root commit `5a595e0b6cb9979dffee0a8e45ee3c3466550e05`, locally tagged `noibo`. The host reference `957cdd68` is context only; no host history, remote or push is used. All evidence is under `/work/evidence/x0et/`. Work is metadata only: no raster processing, encoding, browser or GPU measurement.

## Preconditions P0–P4

| Check | Result | Evidence |
|---|---|---|
| P0 | PASS | Binding decision B dated 2026-11-07. |
| P1 | PASS | All eight REQUIRES content patterns match `noibo`; full list in `preconditions.json`. |
| P2 | PASS | `sha256sum -c SHA256SUMS` passed all six files. Textcheck has 88 ids: 83 pass with by/at, five fail; every id and its file resolve through the supplied index/listing. |
| P3 | PASS | Unmodified builder with design0 (no textcheck) and supplied XD6 reproduced materials/provenance byte for byte. No differing top-level keys or source entries. |
| P4 | PASS | Fresh `--core` typing and reduced base residency exactly match allocatedBytes, fits and worst id for all ten committed profile/caps combinations. |

Base SHA-256 values:

| File | SHA-256 |
|---|---|
| materials.json | `5f07db8c24950d7e2f0e6964005dd6ebb6116614dd8bb25df6782cbab0047178` |
| provenance.json | `aa88ae6dc13d4b81c93e6b9405b1084c278a29ac1c47860e1796001ee780afb7` |
| material_residency.json | `6ba7d51c8594aaf9b4b03bc7b0dfcec7052e924c61afdaa95a6566636a9050e2` |

Typing compressed SHA-256: `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957`. The P4 table is in `preconditions.json`; raw commands/output are `typing.log`, `typing/report.json`, `res_base.log`, and `res_base/`. After the changes, rebuilding design0 with the optional deferrals input omitted still reproduces both base documents exactly (`default_rebuild_comparison.json`).

## Implementation and catalogue counts

`normalisePackage()` now emits `VISUAL_CHECK_FAIL` when `visualRecord()` returns null and the row's selected object record (`source.visual_text_check ?? source.textCheck ?? textcheck[id]`) has by/checked_by, an explicit at and a result beginning fail/reject, case insensitive. Missing records, wrong ids, missing reviewer/date and string records keep their old rules. Refusal shape stays `{pkg,file,reason,refused:true}`. Notes are never emitted. `visualRecord()` itself and every accepted normalized row field are byte-identical to the original adapter: the comparison covers all 560 design0 rows and all 643 reviewed-input rows; only the five refusal codes differ (`adapter_equivalence.json`, reproducible with `verify_adapter.mjs`).

Builder input `deferrals` / CLI `--deferrals <file>` is optional and defaults to none. Its only allowed reason is `DEFERRED_RESIDENCY_BUDGET`; accepted deferred rows become `{pkg,id,file,reason,refused:true}` and receive no provenance. Unknown or otherwise refused UIDs throw `STALE_DEFERRAL:<uid>` before output is written. The file is read with the existing `read()` and recorded in both sources lists as `tools/gfx/catalog_deferrals.json`.

| Catalogue quantity | Base | Final | Delta |
|---|---:|---:|---:|
| materials | 437 | 496 | +59 |
| decals | 121 | 130 | +9 |
| exclusions | 178 | 110 | -68 |
| provenance | 558 | 626 | +68 |
| sources | 46 | 48 | +2 |
| classMapRows | 89 | 94 | +5 |

The 68 new rows are 59 materials and nine decals: civic 20, market 26, temple 22. Refused xd2-f789 rows are exactly five `VISUAL_CHECK_FAIL` and 15 `DEFERRED_RESIDENCY_BUDGET`; no `NO_VISUAL_CHECK` remains. The other 14 ordinary xd2-f789 exclusions and all other packages are unchanged. The original host reviewer string, `Claude Opus 5.5 (host visual QA, workflow wf_6a6fd86a-6b1)`, and at `2026-11-06` are retained verbatim in all 68 new provenance rows (`catalog_validation.json`).

Only two source entries were added; every existing source hash, including `js/gfx/budget.js`, is unchanged:

- `design/xd2-f789/qc/textcheck.json`: `56187e1cb84cc07ad343218af6a8eb8c9363018de7b6f87e8ce715868b6b1e23`
- `tools/gfx/catalog_deferrals.json`: `0b4cfc166aa250caaddd6e83cab1d0f75c13d542161f1b61e7f5e1859fc7493b`

Five ids awaiting redraw and recheck:

- `gfx_xd2_civ_acp_panel_silver`
- `gfx_xd2_civ_brick_red_paver_yard`
- `gfx_xd2_civ_cement_tile_pattern`
- `gfx_xd2_civ_washed_stone_beige`
- `gfx_xd2_mkt_concrete_floor_stained`

Exactly 15 deferred UIDs (reason `DEFERRED_RESIDENCY_BUDGET`, by `owner`, at `2026-11-07`):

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

All three committed JSON outputs were generated by the tools, never edited by hand:

```sh
node tools/gfx/build_materials.mjs --design /work/x0et/design --xd6 /work/attach/X0eT-in/XD6 --out content/gfx --deferrals tools/gfx/catalog_deferrals.json
node tools/gfx/type_buildings.mjs --core --out /work/evidence/x0et/typing
node tools/gfx/material_budget.mjs --catalog content/gfx/materials.json --types /work/evidence/x0et/typing/types_core.json.gz --residency reduced --out content/gfx --evidence /work/evidence/x0et/residency
```

| Final file | SHA-256 |
|---|---|
| `materials.json` | `04d948cc013991556c54f96394a07c1e074a00982d2ee08d7e3c09027400e607` |
| `provenance.json` | `3e0a9f6abbfd0d2701bf402e98b92a13cb2c1418e9e93cea6d37da6beeef1791` |
| `material_residency.json` | `d0325e8c3fc6137eedcd80f22ddf51c14813a51ae1fd50202b15806d83725619` |

The reference hashes for decision A do not apply to this decision B output: B removes 15 rows and adds the deferrals source, while retaining the original budget source. P3 proves there is no builder-input drift.

## Residency: base versus final

`residencyOption` remains `reduced`; `pass:true`, `fits:true` and `capacityLimited:false` hold for all ten combinations. Limits, mip skips, headroom rules, pool-key policy and row data were not changed to obtain a fit. All overBytes are zero. Headroom below is the allocator's multiplier, not unused bytes. The regenerated residency cites the final materials SHA-256 above. Raw final output is `residency_final.json`; spatial evidence is `residency/residency_views.json.gz`.

| Profile/caps | Allocated base B | Allocated final B | Limit B (both) | Headroom base → final | Fits base → final | Worst base → final |
|---|---:|---:|---:|---|---|---|
| T3/desktop | 402037888 | 401077760 | 402653184 | 1.0495049504950495 → 1 | true → true | street_extra_3 → street_extra_3 |
| T3/phone | 391909920 | 398729728 | 402653184 | 1.25 → 1.2 | true → true | street_extra_3 → street_extra_4 |
| T2/desktop | 266064640 | 267724416 | 268435456 | 1.0714285714285714 → 1 | true → true | street_extra_3 → street_extra_4 |
| T2/phone | 242949856 | 259735008 | 268435456 | 1.25 → 1.25 | true → true | street_extra_3 → street_extra_4 |
| T2M/desktop | 100005696 | 100005696 | 100663296 | 1.1594202898550725 → 1.1594202898550725 | true → true | high_1 → high_1 |
| T2M/phone | 86899872 | 86899872 | 100663296 | 1.25 → 1.25 | true → true | high_1 → high_1 |
| T1/desktop | 37575040 | 37575040 | 50331648 | 1.25 → 1.25 | true → true | pano_014_h180 → pano_014_h180 |
| T1/phone | 29714272 | 29714272 | 50331648 | 1.25 → 1.25 | true → true | pano_014_h180 → pano_014_h180 |
| T0/desktop | 3642560 | 3642560 | 16777216 | 1.25 → 1.25 | true → true | cam_high_center → cam_high_center |
| T0/phone | 1825632 | 1825632 | 16777216 | 1.25 → 1.25 | true → true | cam_high_center → cam_high_center |

T3 desktop has 1575424 B left (382.4976/384 MiB); T2 desktop has 711040 B left (255.3219/256 MiB). These are allocation calculations, not GPU performance measurements. Owner budget values and their literal pins are unchanged under B.

## Ingest plan comparison

Commands (both exit 1 as expected while refusals exist):

```sh
node tools/gfx/ingest.mjs --plan --design /work/x0et/design0 --out /work/evidence/x0et/plan_base.json
node tools/gfx/ingest.mjs --plan --design /work/x0et/design --out /work/evidence/x0et/plan.json
```

| Plan | Rows | Exclusions incl. refusals | Ordinary exclusions | Refusals | Refusal reasons | budget.pass | Exit |
|---|---:|---:|---:|---:|---|---|---:|
| Base/design0 | 560 | 176 | 88 | 88 | NO_VISUAL_CHECK: 88 | false | 1 |
| Final/design | 643 | 93 | 88 | 5 | VISUAL_CHECK_FAIL: 5 | false | 1 |

`budget.pass` is false in both plans, as required for unchanged B budgets; it is the pipeline's independent 40-material/20-decal stress estimate, not the reduced residency result. Deferrals are applied by the catalogue builder only: ingest sees 83 new passing candidates, whereas the catalogue accepts 68. The builder also excludes the same two emit rows as on base. Thus plan rows 560/643 correspond to catalogue totals 558/626, and plan exclusions 176/93 correspond to catalogue exclusions 178/110. Per-profile stress bytes/fits and exact refusal counts are in `plan_comparison.json`; original plans/logs are retained.

## Acceptance checker output

Command exits 0 (`check_x0et_exit.json`):

```sh
node /work/attach/X0eT-in/check_x0et.mjs --base /work/evidence/x0et/base --new content/gfx --textcheck /work/attach/X0eT-in/xd2-f789/qc/textcheck.json --index /work/attach/X0e-in/design/xd2-f789/index.json --residency content/gfx/material_residency.json --deferred tools/gfx/catalog_deferrals.json
```

Exact stdout, also saved as `check_x0et.json`:

```json
{
 "ok": true,
 "accepted": 68,
 "refused": 20,
 "deferred": 15,
 "materials": 496,
 "decals": 130,
 "exclusions": 110,
 "sha256": {
  "materials": "04d948cc013991556c54f96394a07c1e074a00982d2ee08d7e3c09027400e607",
  "provenance": "3e0a9f6abbfd0d2701bf402e98b92a13cb2c1418e9e93cea6d37da6beeef1791",
  "textcheck": "56187e1cb84cc07ad343218af6a8eb8c9363018de7b6f87e8ce715868b6b1e23"
 },
 "residency": {
  "T0/desktop": {
   "allocatedBytes": 3642560,
   "limit": 16777216,
   "fits": true,
   "headroom": 1.25,
   "worst": "cam_high_center"
  },
  "T0/phone": {
   "allocatedBytes": 1825632,
   "limit": 16777216,
   "fits": true,
   "headroom": 1.25,
   "worst": "cam_high_center"
  },
  "T1/desktop": {
   "allocatedBytes": 37575040,
   "limit": 50331648,
   "fits": true,
   "headroom": 1.25,
   "worst": "pano_014_h180"
  },
  "T1/phone": {
   "allocatedBytes": 29714272,
   "limit": 50331648,
   "fits": true,
   "headroom": 1.25,
   "worst": "pano_014_h180"
  },
  "T2/desktop": {
   "allocatedBytes": 267724416,
   "limit": 268435456,
   "fits": true,
   "headroom": 1,
   "worst": "street_extra_4"
  },
  "T2/phone": {
   "allocatedBytes": 259735008,
   "limit": 268435456,
   "fits": true,
   "headroom": 1.25,
   "worst": "street_extra_4"
  },
  "T2M/desktop": {
   "allocatedBytes": 100005696,
   "limit": 100663296,
   "fits": true,
   "headroom": 1.1594202898550725,
   "worst": "high_1"
  },
  "T2M/phone": {
   "allocatedBytes": 86899872,
   "limit": 100663296,
   "fits": true,
   "headroom": 1.25,
   "worst": "high_1"
  },
  "T3/desktop": {
   "allocatedBytes": 401077760,
   "limit": 402653184,
   "fits": true,
   "headroom": 1,
   "worst": "street_extra_3"
  },
  "T3/phone": {
   "allocatedBytes": 398729728,
   "limit": 402653184,
   "fits": true,
   "headroom": 1.2,
   "worst": "street_extra_4"
  }
 },
 "fails": []
}
```

Checker §§6–7 prove byte identity outside the permitted xd2-f789 catalogue/provenance changes. All tokens, render/family data, other material/decal/exclusion rows and existing provenance rows remain unchanged; only five accepted xd2-f789 classMap row keys are added. The two authorized new source entries are checked separately. Free-text/brand assertions for both generated documents pass.

## Tests: baseline and final

The required command was run once on each version with the supplied dependencies:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_ktx2*.test.mjs tests/gfx_xb3_*.test.mjs tests/gfx_xb2a_plan_cost.test.mjs tests/gfx_xb9_*.test.mjs tests/gfx_budget*.test.mjs
```

| Version | Files | Tests | Pass | Fail | Skip | Cancelled/todo | Exit |
|---|---:|---:|---:|---:|---:|---|---:|
| Base | 18 | 78 | 77 | 1 | 0 | 0/0 | 1 |
| Final | 19 | 81 | 80 | 1 | 0 | 0/0 | 1 |

Base and final share these 18 files; final additionally includes `tests/gfx_xb3_deferrals.test.mjs`:

```text
tests/gfx_ktx2.test.mjs
tests/gfx_ktx2_probe.test.mjs
tests/gfx_xb3_budget.test.mjs
tests/gfx_xb3_catalog.test.mjs
tests/gfx_xb3_ktx2.test.mjs
tests/gfx_xb3_pool.test.mjs
tests/gfx_xb3_programs.test.mjs
tests/gfx_xb3_pure.test.mjs
tests/gfx_xb3_static.test.mjs
tests/gfx_xb2a_plan_cost.test.mjs
tests/gfx_xb9_audit.test.mjs
tests/gfx_xb9_boot.test.mjs
tests/gfx_xb9_convert.test.mjs
tests/gfx_xb9_mapping.test.mjs
tests/gfx_xb9_shared.test.mjs
tests/gfx_xb9_worker.test.mjs
tests/gfx_budget.test.mjs
tests/gfx_budget_eval.test.mjs
```

Every base-green test remains green. The base-red list is identical, with one name:

- `vendor integrity, inert runtime imports, game isolation and WebGL2-only new code` (`tests/gfx_ktx2.test.mjs`, base line 204 / final line 215). Its relative-import scan rejects the existing import of `./textures.js` in `js/gfx/xb4_install.js:14`; assertion location base line 210 / final line 221. The module and this assertion are unchanged. This failure is inside the required KTX2 suite, so the strict all-green condition is false despite zero regressions and zero skips. Repair requires a separate authorized change to the isolation contract or runtime consumer; X0eT does neither.

Changed test names (both pass):

- `xd2-f789 style package: the row is refused without a qc/textcheck.json record and accepted with one`: now asserts the failed/rejected codes and exact refusal shape, including `fail record without reviewer ⇒ NO_VISUAL_CHECK`, missing date and existing string behaviour.
- `XB3 committed catalogue: source coverage, provenance and class resolution`: pins exactly five failed files plus 15 deferred files and forbids any remaining `NO_VISUAL_CHECK`. The builder-fixture test's independent missing-record assertion is preserved.

New passing test names:

- `XB3 --deferrals excludes an accepted row, omits provenance and records its source`
- `XB3 deferrals allow only the residency budget reason`
- `XB3 deferrals reject unknown and visually refused UIDs as stale`

The image/encode/ingest cases actually ran; no image dependency skip occurred. All other KTX2 cases, including the XB3 encoded-sample tests, pass. Full per-name base/final pass/fail lists and regression comparison are in `tests_comparison.json`; stdout/stderr and expanded command/file lists are in `tests_base.log`, `tests_final.log` and `tests_*_run.json`.

## Asset, brand, default-path and 45 dB gates

`node tools/check_assets.mjs` exits 1 on both base and final because the archived box lacks the pinned assets-storage Git object `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`. Stdout is byte-identical (SHA-256 `85b43ca4cc362d043b9918487f9b55b0f981cd405c3990173ce81b974115041e`); stderr is also byte-identical (`assets_comparison.json`). No fetch was attempted. `ASSETS_SHA` and `tools/check_assets.mjs` are unchanged; no texture manifest is added. This is the specified equality check, not proof that the unavailable storage object passed validation.

The repository brand matcher reports no new hits across changed files (`brand_comparison.json`); the committed-catalogue test separately verifies zero `brandHits` for both JSON documents.

Default fetch paths remain gated and all runtime files are unchanged:

- `js/gfx/materials/shared.js:13` fetches materials and residency inside `loadMaterialInputs()`. Its consumer `js/gfx/lm/index.js:4` returns before loading inputs without the materials flag, and `js/lm/index.js:201` checks the URL and parsed materials flag before importing that consumer.
- `js/gfx/xb4_install.js:250` loads materials only after `installXb4()`'s active guard at line 239. The predicate at line 24 requires sky, light or weather; `js/gfx/index.js:26` also returns an inert install path when flags are off.
- `js/gfx/flags.js:6` starts with an empty set when gfx2 is absent. `default_flags.json` verifies both the default URL and `?gfx2=0` produce on=false and no flags. No browser/diag/tour is required for this metadata task.

The diff from `noibo` contains no KTX2 and no `content/gfx/textures.json`; no shipped variant changes. It contains no changes to `tools/gfx/ktx2_*.mjs`, texproc, tex_rules, vendor, runtime textures/tex_formats or materials library. The existing RGBA ≥45 dB gate and the recorded X0eFFUFU/X0eU failures remain as recorded; X0eT does not claim a new 45 dB pass. `scope_validation.json` and `diff_stat.txt` record the complete allowlist check. The metadata acceptance alone does not make F7–F9 textures visible in XB10 golden scenes.

## Mandatory accepted alpha rows for publication and X0eU redo

All 24 are verified present in the accepted catalogue with the specified alpha meaning (`catalog_validation.json`). The host publication probe and the X0eU redo allowlist must include them in ETC1S versus UASTC measurements at the existing RGBA ≥45 dB gate before a publication allowlist is final.

Cutout (15):

- `xd2-f789/gfx_xd2_civ_atlas_doors`
- `xd2-f789/gfx_xd2_civ_atlas_windows_colonial`
- `xd2-f789/gfx_xd2_civ_atlas_windows_contemporary`
- `xd2-f789/gfx_xd2_civ_atlas_windows_socialist`
- `xd2-f789/gfx_xd2_civ_breeze_block_circle`
- `xd2-f789/gfx_xd2_civ_breeze_block_geo`
- `xd2-f789/gfx_xd2_mkt_atlas_goods_containers`
- `xd2-f789/gfx_xd2_mkt_atlas_goods_dry`
- `xd2-f789/gfx_xd2_mkt_atlas_goods_produce`
- `xd2-f789/gfx_xd2_mkt_atlas_kiosk_fronts`
- `xd2-f789/gfx_xd2_mkt_vent_block_market`
- `xd2-f789/gfx_xd2_tmp_atlas_doors_windows`
- `xd2-f789/gfx_xd2_tmp_atlas_ornaments`
- `xd2-f789/gfx_xd2_tmp_atlas_props`
- `xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent`

Coverage decals (9):

- `xd2-f789/gfx_xd2_civ_decal_damp_base`
- `xd2-f789/gfx_xd2_civ_decal_rust_runs`
- `xd2-f789/gfx_xd2_civ_decal_sill_streaks`
- `xd2-f789/gfx_xd2_mkt_decal_floor_stains`
- `xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof`
- `xd2-f789/gfx_xd2_mkt_decal_shutter_grime`
- `xd2-f789/gfx_xd2_tmp_decal_incense_soot`
- `xd2-f789/gfx_xd2_tmp_decal_lichen_spots`
- `xd2-f789/gfx_xd2_tmp_decal_moss_edges`

## Files changed and remaining handoff

Only these 13 allowed paths change:

- `tools/gfx/ingest_adapters.mjs`: failure-code classification only.
- `tools/gfx/build_materials.mjs`: optional deferrals input only.
- `tools/gfx/catalog_deferrals.json`: exactly the owner's 15 UIDs/date/reason.
- `content/gfx/materials.json`, `content/gfx/provenance.json`, `content/gfx/material_residency.json`: regenerated outputs.
- `tests/gfx_ktx2.test.mjs`, `tests/gfx_xb3_catalog.test.mjs`: specified cases/assertions.
- `tests/gfx_xb3_deferrals.test.mjs`: CLI/source/exclusion, stale UID and reason guards.
- `docs/gfx/X0e_PIPELINE.md`, `docs/gfx/XB3_MATERIALS.md`: results, flag and catalogue/residency coupling.
- `KNOWLEDGE.md`: one appended dated section.
- `docs/X0eT_REPORT.md`: this report.

Remaining work:

1. Resolve the inherited KTX2 isolation-contract failure under its owner's scope before declaring X0eT_GO. Current metadata and budget checks pass, but the strict test requirement does not.
2. Run host publication ingest and quality probes for the accepted rows, including the 24 alpha cases above. Publish paired FULL/LITE KTX2 to assets-storage separately; the manifest and ASSETS_SHA repin follow the serialized queue after A20/A22 and require REL2/XB11 Pages entries.
3. Run the new X0eU redo after X0eT and include these 24 rows in its ETC1S/UASTC measurement and allowlist. The original docs-only X0eU NO-GO already precedes this job.
4. Redraw and actually recheck the five failed ids; preserve their refusal until an authentic passing record exists. The 15 budget deferrals remain in effect under decision B.
5. Coordinate integration timing: X0eT_GO belongs before XB10b dispatch or after XB10h1 capture, never between them. No GO marker, deployment, publication or push is performed here. Real-GPU validation remains with the host graphics jobs; this box establishes metadata/functionality only.

STATUS: NO-GO: lỗi nền kiểm thử cách ly import KTX2 tại js/gfx/xb4_install.js; yêu cầu toàn suite ingest/KTX2 xanh chưa đạt

GHI CHÚ (duyệt): dòng STATUS NO-GO phản ánh lỗi nền kế thừa (tests/gfx_ktx2.test.mjs chặn import ./textures.js ở js/gfx/xb4_install.js), đỏ cả trên base; X0eT không hồi quy, không đụng hai tệp đó. Coi là "inherited base-red"; sửa ở job chủ XB4/KTX2.
