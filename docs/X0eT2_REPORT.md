# X0eT2 — accept the 15 deferred xd2-f789 hero rows; X0eT2F final fix (2026-11-07)

DECISION: C XB3R

The final residency is regenerated from this box's current kit sources with `selection: "used"`, `residencyOption: "reduced"` and `pass:true`. All ten profile/caps combinations fit, all cited sources match, the cached `--check` exits 0, and no xd2-f789 material is selected. The nine existing xd2-f789 coverage decals remain reserved. The accepted catalogue and provenance are byte-identical to round 1. The final test suite records one stale T0 snapshot-pin failure (42 pass / 1 fail / 2 documented skips); it is reported below and the protected test is unchanged. GO here applies to the requested current-source regeneration and report gates.

Fix-round baseline: local root/tag `noibo` = `f62eb70a01e775b8bcbfa89ff0b813b338760dc0`, the supplied host `b9319689` snapshot (current noibo plus round 1). The historical residency comparison requested below uses the XB3R committed plan at host `7feb2437` before round 1, as published in `docs/XB3R_REPORT.md` and corroborated by `docs/XB3RFU_REPORT.md`. The archive has no host ancestors or original XB3R blob; those historical measurements are cited, not reconstructed. The supplied round-1 residency is preserved separately as `old_material_residency.json` in this round's evidence.

Current evidence: `/work/evidence/x0et2f/` (under 60 MB). Round-1 evidence references below retain their original `/work/evidence/x0et2/` meaning. This fix changes generated residency and its documentation only; publication, runtime wiring and visual approval remain separate work.

## Preconditions P0–P3 retained from round 1

| Gate | Result | Round-1 evidence |
| --- | --- | --- |
| P0 | PASS: every REQUIRES matched; decision B and XB3R GO present; exactly the 15 host UIDs, owner/date/reason exact | preconditions.json |
| P1 | PASS: all six attachment manifest entries | p1_sha256.log |
| P2 | PASS: unmodified builder, design0 without textcheck, reproduced the original catalogue | preconditions.json |
| P3 | PASS: checker exited 0, accepted 68 / refused 20 / deferred 15 | p3_check.json |

P2 SHA-256:

- materials.json: `5f07db8c24950d7e2f0e6964005dd6ebb6116614dd8bb25df6782cbab0047178`
- provenance.json: `aa88ae6dc13d4b81c93e6b9405b1084c278a29ac1c47860e1796001ee780afb7`

The corrected round-1 UID-keyed deferral comparison passed; no input changed. This fix's `preconditions.json` verifies its four required anchors and the protected catalogue/provenance/tool/test hashes. The only external catalogue rebuilt here is the checker's pre-textcheck baseline under `checker-base/`, using the unchanged builder and supplied inputs; both hashes exactly match P2. The committed catalogue is not rebuilt.

## Catalogue and delta retained from round 1

The builder is unchanged. Round 1 removed the active deferrals file; the generic flag, schema validation, refusal code and independent fixture tests remain. Its accepted build command was:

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

Final materials SHA-256: `b1a78e9262d414a8544ed7b509c124260f167eea2d9ef344dce33d42a615bae3`; provenance: `ba26b4b122465eb92b763568b31abdcd5e4ebbd4cdb79c57f7856a776fede131`. Both match the host dry run and remain unchanged in this fix.

Round-1 external delta script `/work/x0et2/check_delta.mjs` (evidence copy `check_delta.mjs`) exited 0. `catalog_delta.json` / `catalog_delta.log` proved exactly 15 material and provenance additions, exactly those 15 deferred exclusions removed, only the deferrals source removed from both documents, and every other byte unchanged after reversing those permitted edits. `classMap.rows` had no changed keys. New provenance `visualTextCheck` retained the textcheck reviewer and date verbatim.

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

The reviewer is `Claude Opus 5.5 (host visual QA, workflow wf_6a6fd86a-6b1)` and the date is `2026-11-06` for all 15 rows. Notes do not enter generated output. All are wall/trim with `alphaMeaning: none`, and none belongs to the unchanged 24-row X0eU alpha list.

## Final residency and source audit

The current-source run used one external cache for generation and all checks:

```sh
node tools/gfx/type_buildings.mjs --core --out /work/evidence/x0et2f/typing
node tools/gfx/material_budget.mjs --catalog content/gfx/materials.json --types /work/evidence/x0et2f/typing/types_core.json.gz --residency reduced --selection used --jobs 1 --index-cache /work/evidence/x0et2f/index-cache --out content/gfx --evidence /work/evidence/x0et2f/residency
node tools/gfx/material_budget.mjs --check --types /work/evidence/x0et2f/typing/types_core.json.gz --index-cache /work/evidence/x0et2f/index-cache
```

Typing, generation and the cached check all exit 0. Final residency SHA-256: `dad75c6a2bb79b66081222714bb0aed1e82ffe05a0e7be5a2ce2cd115ba23dd2`. `analyze_final.py` hashes every source entry: **77/77 match, `staleSources: []`** (76 repository files plus the external typing file). `check.log` records `XB3 residency is current`; the cache hit is source-keyed and uses the one external cache above.

| Typing SHA-256 | Value |
| --- | --- |
| Starting residency | `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957` |
| Final recorded | `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957` |
| Fresh file / check input | `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957` |

The typing hashes are identical; no typing-only exception is needed.

The full index covers 43,919 kitted buildings per profile from 44,056 core records, 118 cells and 202 blocks. The 39 standard/d13 and eight golden views give **470 passing view/caps checks and zero failures**. Every profile retains headroom 1.25, no capacity-limited pool, the owner limit, and extra mip skip 1 for T3/T2/T2M/T1 or 0 for T0. No budget, option, mip skip, headroom rule, pool key or catalogue row was edited.

The following table compares the **old XB3R committed plan at host `7feb2437` before round 1** with **this final current-source plan**. Allocated bytes include parameter tables and fallback reserve. Headroom is the allocator multiplier, not free memory.

| Profile/caps | Old bytes | Final bytes | Limit bytes (both) | Headroom old → final | Fits old → final | Worst block old → final |
| --- | --- | --- | --- | --- | --- | --- |
| T3/desktop | 175293696 | 178091136 | 402653184 | 1.25 → 1.25 | true → true | `block:-1,0` → `block:0,-1` |
| T3/phone | 140326496 | 142424832 | 402653184 | 1.25 → 1.25 | true → true | `block:1,-1` → `block:0,-1` |
| T2/desktop | 110279296 | 110279296 | 268435456 | 1.25 → 1.25 | true → true | `block:-1,0` → `block:0,-1` |
| T2/phone | 91565312 | 91565312 | 268435456 | 1.25 → 1.25 | true → true | `block:1,-1` → `block:0,-1` |
| T2M/desktop | 43877632 | 44577920 | 100663296 | 1.25 → 1.25 | true → true | `block:-1,0` → `block:0,-1` |
| T2M/phone | 35133024 | 35658496 | 100663296 | 1.25 → 1.25 | true → true | `block:1,-1` → `block:0,-1` |
| T1/desktop | 16158912 | 16859200 | 50331648 | 1.25 → 1.25 | true → true | `block:2,-2` → `block:2,-2` |
| T1/phone | 12656128 | 13181600 | 50331648 | 1.25 → 1.25 | true → true | `block:2,-2` → `block:2,-2` |
| T0/desktop | 3992960 | 5943424 | 16777216 | 1.25 → 1.25 | true → true | `block:-1,-1` → `block:-1,-1` |
| T0/phone | 2001216 | 3328640 | 16777216 | 1.25 → 1.25 | true → true | `block:-1,-1` → `block:-1,-1` |

For completeness, the supplied fix-round `noibo` already contained round-1 allocations after the earlier XB3RFU drift. It is not the old XB3R baseline above:

| Profile/caps | Supplied round-1 bytes | Final bytes | Final worst view |
| --- | --- | --- | --- |
| T3/desktop | 178091136 | 178091136 | `cam_spawn` |
| T3/phone | 142424832 | 142424832 | `cam_spawn` |
| T2/desktop | 110279296 | 110279296 | `cam_spawn` |
| T2/phone | 91565312 | 91565312 | `cam_spawn` |
| T2M/desktop | 44577920 | 44577920 | `far_0` |
| T2M/phone | 35658496 | 35658496 | `far_0` |
| T1/desktop | 16859200 | 16859200 | `far_0` |
| T1/phone | 13181600 | 13181600 | `far_0` |
| T0/desktop | 3992960 | 5943424 | `cam_high_center` |
| T0/phone | 2001216 | 3328640 | `cam_high_center` |

### Changed pools and cause

The spec's **“profiles identical” expectation did not hold because of kit-source drift after XB3R**, rather than the 15 accepted rows. XB3RFU already measured a broader far union from canonical LOD1/LOD2 builders: 4 → 27 UIDs at T3/T2/T2M/T1 and 4 → 5 at T0. Its old/fresh source audit names `lod1.js`, `cards.js`, `cards_data.js` and `render_consts.js`. The later XB2bcFUFU integration changed `cards_data.js` and `lod1.js` again. The latter includes the T0 site/petrol minimum-T1 assembly path; current builder output, including every far UID, is captured in this round's index and `final-analysis.json`. This fix uses those current sources without editing them.

| Source stale in supplied round-1 file | Recorded SHA-256 | Current SHA-256 |
| --- | --- | --- |
| `js/gfx/kits/cards_data.js` | `4767bf2de054e31fe18a7d6284c840e32ce3eb04f2538fda9cc7e037bcf5e544` | `8c1994678cb8075f11cf99cdb4c40bc8aab22d1825d3a1d57335916f94031aed` |
| `js/gfx/kits/lod1.js` | `27e344869491ab487a1217e5a09246c0d720a4df2e94c3cf8b7437dbb713329e` | `7b4b03bbee505e99e4c7462be2835f516bcaf01f2d7e2fcac4b0f7bf915535be` |

All historical pools whose measured layers or allocated capacities changed are listed below. Each row applies to both desktop and phone where shown. **Cause K** is the expanded current kit far/near UID inventory after the source changes above, with the unchanged allocator recalculating each pool maximum. NRAO tracks its paired colour pool. Equal capacities with higher layers mean the extra rows fit the existing rounded allocation; they do not imply an unchanged measured profile.

| Profile/caps | Pool | Layers old → final | Capacity old → final | Final maximum-count block | CAUSE |
| --- | --- | --- | --- | --- | --- |
| T3/desktop+phone | `albedo:512x512` | 48 → 50 | 60 → 64 | `block:2,-2` | K; current kit UID maximum |
| T3/desktop+phone | `nrao:albedo:512x512` | 48 → 50 | 60 → 64 | `block:2,-2` | K; paired colour maximum |
| T2/desktop+phone | `albedo:512x512` | 68 → 70 | 88 → 88 | `block:2,-2` | K; current kit UID maximum |
| T2/desktop+phone | `nrao:albedo:512x512` | 68 → 70 | 88 → 88 | `block:2,-2` | K; paired colour maximum |
| T2M/desktop+phone | `albedo:256x256` | 48 → 50 | 60 → 64 | `block:2,-2` | K; current kit UID maximum |
| T2M/desktop+phone | `nrao:albedo:256x256` | 48 → 50 | 60 → 64 | `block:2,-2` | K; paired colour maximum |
| T1/desktop+phone | `albedo:256x256` | 53 → 55 | 68 → 72 | `block:2,-2` | K; current kit UID maximum |
| T1/desktop+phone | `nrao:albedo:256x256` | 53 → 55 | 68 → 72 | `block:2,-2` | K; paired colour maximum |
| T0/desktop+phone | `albedo:256x144` | 0 → 2 | 0 → 4 | `block:-7,-4` | K; current kit UID maximum |
| T0/desktop+phone | `albedo:256x256` | 31 → 39 | 40 → 52 | `block:-7,-4` | K; current kit UID maximum |
| T0/desktop+phone | `albedoA:256x256` | 0 → 4 | 0 → 8 | `block:-7,-4` | K; current kit UID maximum |

The original historical blob is unavailable, so the old-XB3R comparison above uses its published complete layers/capacities tables. It does not invent old descriptor fields. The exact available round-1 blob is also compared field by field below; this covers every changed pool descriptor relative to the supplied fix-round base, including a change in the winning count block without a capacity change.

| Profile/caps | Pool | Every changed descriptor field (round 1 → final) | CAUSE |
| --- | --- | --- | --- |
| T0/desktop | `albedo:256x144` | allocatedBytes: null → 198208; capacity: null → 4; capacityLimited: null → false; fallbackBytes: null → 256; flatSlots: null → 2; h: null → 144; key: null → "albedo:256x144"; layers: null → 2; levels: null → 9; requestedCapacity: null → 4; table: null → true; tableBytes: null → 768; target: null → {"block":[4,4,16],"bpp":8,"fallback":false,"format":36492,"name":"BC7","transcoder":7}; textureBytes: null → 197184; w: null → 256; worstCountView: null → "block:-7,-4" | K; current sources replace stale round-1 index |
| T0/desktop | `albedo:256x256` | allocatedBytes: 3504256 → 4555456; capacity: 40 → 52; fallbackBytes: 2560 → 3328; layers: 32 → 39; requestedCapacity: 40 → 52; tableBytes: 5376 → 6912; textureBytes: 3496320 → 4545216 | K; current sources replace stale round-1 index |
| T0/desktop | `albedoA:256x256` | allocatedBytes: null → 701056; capacity: null → 8; capacityLimited: null → false; fallbackBytes: null → 512; flatSlots: null → 2; h: null → 256; key: null → "albedoA:256x256"; layers: null → 4; levels: null → 9; requestedCapacity: null → 8; table: null → true; tableBytes: null → 1280; target: null → {"block":[4,4,16],"bpp":8,"fallback":false,"format":36492,"name":"BC7","transcoder":7}; textureBytes: null → 699264; w: null → 256; worstCountView: null → "block:-7,-4" | K; current sources replace stale round-1 index |
| T0/phone | `albedo:256x144` | allocatedBytes: null → 99616; capacity: null → 4; capacityLimited: null → false; fallbackBytes: null → 256; flatSlots: null → 2; h: null → 144; key: null → "albedo:256x144"; layers: null → 2; levels: null → 9; requestedCapacity: null → 4; table: null → true; tableBytes: null → 768; target: null → {"block":[4,4,8],"bpp":4,"fallback":false,"format":37492,"name":"ETC2_RGB","transcoder":0}; textureBytes: null → 98592; w: null → 256; worstCountView: null → "block:-7,-4" | K; current sources replace stale round-1 index |
| T0/phone | `albedo:256x256` | allocatedBytes: 1756096 → 2282848; capacity: 40 → 52; fallbackBytes: 2560 → 3328; layers: 32 → 39; requestedCapacity: 40 → 52; tableBytes: 5376 → 6912; textureBytes: 1748160 → 2272608 | K; current sources replace stale round-1 index |
| T0/phone | `albedoA:256x256` | allocatedBytes: null → 701056; capacity: null → 8; capacityLimited: null → false; fallbackBytes: null → 512; flatSlots: null → 2; h: null → 256; key: null → "albedoA:256x256"; layers: null → 4; levels: null → 9; requestedCapacity: null → 8; table: null → true; tableBytes: null → 1280; target: null → {"block":[4,4,16],"bpp":8,"fallback":false,"format":37496,"name":"ETC2_RGBA","transcoder":1}; textureBytes: null → 699264; w: null → 256; worstCountView: null → "block:-7,-4" | K; current sources replace stale round-1 index |

T0 changes again in this fix: the far union grows from the supplied round-1 five UIDs to **18**, including the minimum-T1 assembly used by current site/petrol LOD1 paths. Its existing `albedo:256x256` pool grows from 32 to 39 layers (capacity 40 → 52), and two existing pool-key kinds become populated at T0: `albedo:256x144` (2 layers / capacity 4) and `albedoA:256x256` (4 layers / capacity 8). Those three generated pool changes account for the T0 byte increase. The higher profiles retain the supplied round-1 pool descriptors; their differences from historical XB3R are the earlier kit drift shown above.

### Selection and catalogue counterfactual

The audit unions every selected `rowUids` list from all blocks and views, across all profiles/caps, and separately inspects the complete builder near/far inventories:

```json
{"selectedXd2f789Materials": []}
```

The selected xd2-f789 decals are exactly the same nine coverage decals in the host baseline:

- `xd2-f789/gfx_xd2_civ_decal_damp_base`
- `xd2-f789/gfx_xd2_civ_decal_rust_runs`
- `xd2-f789/gfx_xd2_civ_decal_sill_streaks`
- `xd2-f789/gfx_xd2_mkt_decal_floor_stains`
- `xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof`
- `xd2-f789/gfx_xd2_mkt_decal_shutter_grime`
- `xd2-f789/gfx_xd2_tmp_decal_incense_soot`
- `xd2-f789/gfx_xd2_tmp_decal_lichen_spots`
- `xd2-f789/gfx_xd2_tmp_decal_moss_edges`

| Profile | Kitted buildings | Near UID count | Far UID count | Kit xd2-f789 UIDs |
| --- | --- | --- | --- | --- |
| T3 | 43919 | 61 | 27 | `[]` |
| T2 | 43919 | 61 | 27 | `[]` |
| T2M | 43919 | 61 | 27 | `[]` |
| T1 | 43919 | 62 | 27 | `[]` |
| T0 | 43919 | 0 | 18 | `[]` |

`counterfactual.mjs` removes exactly the 15 accepted material rows in memory (511 → 496 materials), then invokes the unchanged `measureUsedProfile` against the same complete current-builder inventory. **All ten complete profile records are identical**, including allocations, pools, headroom, limits, worst blocks/views and fits. None of the removed UIDs occurs in the builder inventory. This is a selection/allocation counterfactual, not a second full builder run under an older catalogue; `counterfactual.json` records that boundary. It proves that the 15 rows contribute zero to this measured plan. The earlier independent XB3R what-if (a) likewise rebuilt all 83 accepted rows, verified the 4,395-building-per-profile sample against the prior catalogue, and retained the historical allocations in the old column above (`docs/XB3R_REPORT.md`, “All 83 visually passed rows”). The cause of the changed measured pools is kit drift, not acceptance of those rows.

## Final check_x0et

```sh
node /work/attach/X0eT-in/check_x0et.mjs --base /work/evidence/x0et2f/checker-base --new content/gfx --textcheck /work/attach/X0eT-in/xd2-f789/qc/textcheck.json --index /work/attach/X0e-in/design/xd2-f789/index.json --residency content/gfx/material_residency.json
```

Exit **0**, **accepted/refused/deferred = 83/5/0**, with `--residency`, no failures. The full output, including all ten residency entries, is `check-x0et-final.log`; its allocation values match the final table above. Summary:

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
  "residency": "all ten profile/caps fit; included in full output",
  "fails": []
}
```

## Tests: supplied base versus final

Only the behaviour-sensitive test selection requested for this fix was rerun, against the supplied untouched base and the regenerated final residency. The glob includes the explicitly named guard file; Node runs each of the 12 distinct files once.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb3*.test.mjs tests/gfx_xb3rfu_guards.test.mjs tests/gfx_budget*.test.mjs
```

| Version / scope | Files | Tests | Pass | Fail | Skip | Exit |
| --- | --- | --- | --- | --- | --- | --- |
| Supplied fix-round base, required selection | 12 | 45 | 43 | 0 | 2 | 0 |
| Final, same selection | 12 | 45 | 42 | 1 | 2 | 1 |
| Round-1 broader base run (historical) | 36 | 193 | 192 | 1 | 0 | 1 |

There is **no base-red test in the fix-round required selection**. Historical round 1 recorded `XB2a static isolation: no game consumer, pure workers, brands and allowlist` in `tests/gfx_xb2a_provides.test.mjs:18`, asserting on `js/gfx/kits/cards.js:23`. That broader suite is accepted history and was not rerun in this fix. Its `vendor integrity, inert runtime imports, game isolation and WebGL2-only new code` case already passed; no KTX2 failure is inferred from older reports.

The final suite has **one new failure relative to the supplied base**: `XB3 quality option is selectable, reversible and leaves the complete T0 plan unchanged`, at `tests/gfx_xb3_budget.test.mjs:35`. It pins old desktop/phone allocations 3992960/2001216 and the old three-pool tuple list. The fresh T0 allocations are 5943424/3328640 with five pools. The first failing assertion is 5943424 !== 3992960. The option round-trip and full T0 equality between quality options on line 34 pass before that assertion; the separate all-profile fit/recount and runtime-allocation tests also pass. This is a stale snapshot expectation exposed by current kit-source regeneration, not a failed capacity bound. Tests are outside the fix allowlist and remain unchanged. Updating those T0 snapshot pins is an integration follow-up; the final suite is explicitly **42 pass / 1 fail / 2 skip, exit 1**, not a green-suite claim. The regeneration/report acceptance gates all pass, so the requested final status is GO for this scoped fix; it does not waive this test failure.

The two documented skips are unchanged:

- `XB3RFU real runtime hysteresis agrees with the residency proof`: no hysteresis declaration exists under `js/gfx`; the separate tool guard checks h=0.08 and real budget radii.
- `XB3RFU CITYX LOD1 roof uids are a subset of each profile far set`: no CITYX path exists under `js/gfx/kits`; XB8b2 roof capacity remains outside `--check`.

This snapshot's guard file contains the tool radius/hysteresis check plus those two conditional checks. Its repository-source hash assertions belong to the skipped CITYX proof; it has no separate active global residency-drift test. The required drift result is therefore established directly by the passing cached `material_budget --check` and the complete current-source audit above. Tests remain unchanged.

Round 1 changed only the committed-catalogue case in `gfx_xb3_catalog.test.mjs`: exactly five visual failures, no active budget deferral or `NO_VISUAL_CHECK`, and 83 accepted xd2-f789 rows with provenance. Its builder fixture and three independent deferral fixture tests remained unchanged; the five catalogue/deferral tests passed with zero skips. This fix reruns them within the required selection. Evidence: `tests-base-target.tap` / `tests-base-summary.json` and `tests-final-target.log` / `tests-final-summary.json`.

## Static and handoff gates

| check_assets | Exit | Output |
| --- | --- | --- |
| Supplied base | 1 | inherited missing pinned Git object |
| Final | 1 | byte-identical to base |

`node tools/check_assets.mjs` retains the inherited exit 1 because pinned `ASSETS_SHA` `7e488f9fb56ce25704c1598d50683d8f0e1cac23` is unavailable in this archive. Combined stdout/stderr SHA-256 is `0250fa6da87a29385bbb0d0fb5ae226fd5153e3690118fa17c7663ba20462cb7` in both runs. `check-assets-comparison.json` records byte equality; no fetch or asset/pin change was made.

The accepted round-1 static gates covered the original allowlist, protected hashes, append-only knowledge section, unchanged builder/deferral fixtures, default flags off and no new brand/secret hits. This fix's final diff is restricted to the three files listed below. No tools, tests, `js/**`, catalogue/provenance, budget constants, deferral mechanism, textures manifest, KTX2 or asset pin is changed. The default materials/game activation path and 45 dB gate are untouched. The measured-capacity documentation is updated only to match the generated result and close the stale regeneration sentence.

All Node processes were monitored while building and checking. Peak sampled aggregate RSS: **1,646,702,592 bytes** (1.647 GB), below the 4,000,000,000-byte ceiling. Completed profile build time was 7827.896 s. The first interrupted attempt never produced a reusable cache; the detached continuation completed the full current-source index, then checks reused its single external cache. Logs and memory samples remain in evidence. These are offline tool measurements, not runtime/GPU performance claims.

Files changed versus this box's `noibo`:

- `content/gfx/material_residency.json` — generated from current kit sources.
- `docs/X0eT2_REPORT.md` — completed report and measured evidence.
- `docs/gfx/XB3_MATERIALS.md` — current measured capacities and regeneration handoff.

Typing, the index cache and evidence are outside the repository and are not committed. `KNOWLEDGE.md` already requires current-source regeneration and records that the 15 rows alone do not increase residency; that statement remains true.

Open items:

1. Host KTX2 publication ingest and the existing RGBA ≥45 dB probe for xd2-f789 before publication, manifest changes or repinning. Catalogue acceptance remains metadata acceptance.
2. X0eU redo after X0eT2 with the unchanged 24-row alpha allowlist: 15 cutout and nine coverage.
3. Redraw and repeat visual review for `gfx_xd2_civ_acp_panel_silver`, `gfx_xd2_civ_brick_red_paver_yard`, `gfx_xd2_civ_cement_tile_pattern`, `gfx_xd2_civ_washed_stone_beige` and `gfx_xd2_mkt_concrete_floor_stained`.
4. Wire xd2-f789 rows in the kit resolver, then run a fresh budget check against XB3R what-if (b). Accepted rows are not yet visible kit art.

STATUS: GO
