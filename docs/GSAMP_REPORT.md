# GSAMPF laptop D3D11 fix round

Generated 2026-11-13T19:18:13.285Z. Result: **NO-GO**. Required gates not satisfied: A2, A3, A4, A5, A6.

BASE: `cf1944b61179a5eb6bf6bf38c4c02b5509de1c8b`. Pinned fix/GSAMP: `762400bf5aad0d87f0feea95da2d53b4697f2a4a`. HEAD validated before the report commit: `a4e9eced1a311331702b3a18e8ce32ad234ea1b6`. The final commit identity is recorded in jobs-out/GSAMPF/final-commit.json and in the delivery message; a report cannot embed its own containing commit hash.

GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11). Chrome 157.0.8103.78. WebGL caps fragment/vertex/combined: 16/16/32. Every completed hardware measurement retains actual __hp.tier, __hp.gpu and Chrome version; requested T2M reported tier 1. Browser failures before readiness are invalid attempts, not hardware results. All captures are serial under the dgpu lease. Software calibration is labelled separately.

Evidence root: `C:/Users/Admin/hp-world-work/jobs-out/GSAMPF`. Commands, browser logs, shader sources/translations, paired PNGs and BASE repeats are retained there. No remote imagery was read or sent; assets came from the local git object store. Ring stayed OFF.

## Required gate results

| Gate | Result | Evidence |
| --- | --- | --- |
| P0 | PASS | requires.json; P0 merge and disk logs |
| F1 | PASS | a1-final.log; library-worst.json; generated sampler_budget.json |
| F3 | PASS | cardmeta_investigation.json; census_sets.json; b4-base-identity.json |
| F5 | PASS | probe_criterion.test.mjs; fails-on-base.log; a1-final.log |
| A1 | PASS | a1-final.log: 28 pass, 0 fail, 0 skip |
| A2 | FAIL | calibration.json |
| A3 | FAIL | flags_off.json; pd1.json; pd2.json; pd3.json with complete row counts |
| A4 | FAIL | after/sampler_probe.json; after-street/sampler_probe.json |
| A5 | FAIL | perf.json: four comparisons and 36 windows |
| A6 | FAIL | a6-explicit-comparison.json; selected-comparison.json |
| A7 | PASS | final-checks.json (locked files, runtime, provides, write set); brand.log |
| F6 | PASS | matching reports, merge-tree-final.json; self_review.md/json |

## Fix and retained reductions

F1 uses an explicit library-cap-exact-T3 exception (16 fragment samplers) and library-one-spare-T2 exception (15) for xb3_opaque, xb3_cut and the same city_pbr factory path. The JSON lists names, scope and rationale; assertions verify the real factory counts. Card, LOD2 and lettering retain the 14-sampler bound. The separate unpublished real-factory GPU compile fixture supplies the hardware proof; it is not a gameplay frame or a substitute for publication/pixel checks.

Unpublished library compile: {"pass":true,"rows":[{"profile":"T3","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","family":"xb3_opaque","source":{"vertex":2,"fragment":16,"combined":18},"translated":{"vertex":4,"fragment":32,"combined":36},"linked":true,"expected":16},{"profile":"T3","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","family":"xb3_cut","source":{"vertex":2,"fragment":16,"combined":18},"translated":{"vertex":4,"fragment":32,"combined":36},"linked":true,"expected":16},{"profile":"T2","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","family":"xb3_opaque","source":{"vertex":2,"fragment":15,"combined":17},"translated":{"vertex":4,"fragment":30,"combined":34},"linked":true,"expected":15},{"profile":"T2","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","family":"xb3_cut","source":{"vertex":2,"fragment":15,"combined":17},"translated":{"vertex":4,"fragment":30,"combined":34},"linked":true,"expected":15}]}.

F5 judges D3D11/ANGLE-D3D by every program LINK_STATUS=true and kits error=null. HLSL dump counts remain diagnostics. Metal retains finite, nonnegative integer stage counts within fragment, vertex and combined caps. Requested kits also need ready published cells/buildings, nonblank frames and no shader errors. The probe now rejects wrong hardware immediately, records Chrome/caps/banks, defaults to system Chrome on Windows/macOS, and allows revision lookup to be absent. The three pure criterion/publication tests fail on dispatch BASE (0 pass, 3 fail, 0 skip).

R0 shadow preprocessor selection, R1 kit-fade lookup moved to the vertex stage, R2 packed cardMeta, R3 LOD2 live-resource removal, R5 capability/bank admission with face packet/batch handling, and R6 lettering arrays are retained from the pinned merge. R4 shadow-atlas work remains reverted. There is no additional runtime.js hunk beyond fix/GSAMP. The sampler-cap: guard and unknown-factory fail-closed inventory remain active.

## D3D11 before and after

Main hardware commands (each shell sources jobs-out/GSAMPF/env.sh first; the same command is used against the detached BASE via --base):

```bash
timeout 2400s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/sampler_probe.mjs --gpu d3d11 --out "$E/after" --profiles T3,T2,T2M,T1 --gfx2 sky,light,weather,water,lod,kits
timeout 2400s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/sampler_probe.mjs --gpu d3d11 --out "$E/base_probe" --profiles T3,T2,T2M,T1 --gfx2 sky,light,weather,water,lod,kits --base "$W/phaseD/jobs/wt/GSAMPF-base"
timeout 2400s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/sampler_probe.mjs --gpu d3d11 --out "$E/after-street" --profiles T3 --gfx2 1 --views street
```

Full K probe BASE exit 1 (expected unlinked bug); new exit 0. BASE 8 unlinked programs → new 0. Main inventory: BASE 649 programs, new 658; the program-count performance gate is measured separately on its prescribed PD1/PD2 sets.

Counts in the next table are vertex/fragment/combined. Successful D3D debug dumps include both INITIAL HLSL and COMPILER INPUT HLSL; failed-link dumps can contain INITIAL only. Thus a source 14 card can be recorded as translated 28. Those translated counts are not compared with WebGL unit limits.

| Profile | Program | B | BASE GLSL | New GLSL | BASE HLSL dump | New HLSL dump | Link BASE → new |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| T3 | card | 1 | 1/23/24 | 2/14/16 | 1/23/24 | 4/28/32 | false → true |
| T3 | lod2 | 1 | 1/23/24 | 2/12/14 | 1/23/24 | 4/24/28 | false → true |
| T3 | kit_emit | 1 | 2/2/4 | 2/2/4 | 4/4/8 | 4/4/8 | true → true |
| T2 | card | 1 | 1/22/23 | 2/13/15 | 1/22/23 | 4/26/30 | false → true |
| T2 | lod2 | 1 | 1/22/23 | 2/11/13 | 1/22/23 | 4/22/26 | false → true |
| T2 | kit_emit | 1 | 2/2/4 | 2/2/4 | 4/4/8 | 4/4/8 | true → true |
| T2M | card | 2 | 1/20/21 | 2/13/15 | 1/20/21 | 4/26/30 | false → true |
| T2M | lod2 | 2 | 1/20/21 | 2/9/11 | 1/20/21 | 4/18/22 | false → true |
| T2M | kit_emit | 2 | 2/2/4 | 2/2/4 | 4/4/8 | 4/4/8 | true → true |
| T1 | card | 2 | 6/19/25 | 7/12/19 | 6/19/25 | 14/24/38 | false → true |
| T1 | lod2 | 2 | 6/19/25 | 7/8/15 | 6/19/25 | 14/16/30 | false → true |
| T1 | kit_emit | 2 | 2/2/4 | 2/2/4 | 4/4/8 | 4/4/8 | true → true |

Street gfx2=1 T3 literal CLI result: new exit 0, BASE exit 1. Street settled=false; actual lettering program covered=false. A literal CLI exit 0 is not promoted to a complete A4 family-coverage pass when planning times out and no lettering descriptor/program is observed. See after-street/base-street sampler_probe.json.

Full-K resolved B on 16/16/32 is T3=1, T2=1, T2M=2, T1=2. Kits-only is measured separately in pd1.json/pd3.json. The 32/16/32 Node mock resolves B=4; actual dispatch BASE factories match all 20 cache-key records and 210 packet hashes in the frozen oracle (b4-base-identity.json), and the fixed tests match the same oracle.

## Pixel, publication and performance results

Flags off: identical=false. Module/cache-key identity is checked per T3/T2/T1 alongside exact pixels and BASE-vs-BASE repeats. Earlier non-atomic captures are retained as flags_off-pre-atomic.json/flags_off-stable-raw.json. The final atomic-camera capture holds across golden.apply() dependency loading and observes main-scene draw stability in addition to atlas/stream queues; it keeps native MSAA. Exact pixel mismatches are never relabelled as identity.

| Profile | Modules | Cache keys | Exact pixels | Changed pixels | Max channel diff | BASE repeat pixels |
| --- | --- | --- | --- | ---: | ---: | ---: |
| T3 | true | true | true | 0 | 0 | 0 |
| T2 | true | true | true | 0 | 0 | 11 |
| T1 | true | true | false | 5 | 1 | 6 |

PD1 pass=false (15/15 comparisons); PD2 pass=false (10/10); PD3 pass=false (2/2); performance pass=false (4/4). Completed per-view comparisons, calls/program deltas and repeated timings are in pd1.json, pd2.json, pd3.json and perf.json. Completed nonzero comparisons retain both PNG paths. Required poses are C8, C3 kit-dense and C2 street at 10:00, C8 at 21:00 and C8 at 21:00/showers, 1280×720 DPR1. Kit queue timeouts limit the causal interpretation of PD3 call deltas; PD3 lacks its own B=4 repeat and is not promoted to a pixel-identity pass.

PD1 exposes the pre-existing Facade exceeds flat material rectangle limit at the dense C3 pose for T3/T2 on BASE and new. Dispatch BASE and the fixed branch both have the 256-material bound. An independent actual-core reproducer (civic index5968, cell -4,1, 395m from C3) has 288/272 distinct rectangles on two faces and identical BASE/new face hashes; the browser error does not record its failed packet ID, so this is not claimed as positive identification of that browser packet. See facade-limit-investigation.json/md. The error sticks in kit state and invalidates subsequent shots in that session even when generic golden settlement says true. It is recorded as a required publication gap, not dismissed as a shader success. Some kit queue waits time out; queue state is retained. A broad nonblank view cannot prove every facade seam/bay boundary is absent. No owner approval is claimed.

Performance method: Three real-clock 180-completed-frame windows per profile/flag/side directly from gfx.stats.window at the frame cutoff; native dynamics, no golden/image clock, no perfstatic; median p50/p95 of repetitions; BASE-vs-BASE noise reported without subtraction. No unrelated texture graph audit in the timing collector; first texture-audit deadline failure retained separately.. Per-set/profile results:

All 18 PD1 timing windows retain kit queues of 90–106 and changing LOD residency. Their sessionHealthy flag means the collector stayed alive with valid pose/hardware; it does not establish a drained streaming state. The PD1/T2 numerical pass is therefore not proof of settled comparable performance. BASE repeats expose noise without subtracting it or relaxing the 3% gate. This streaming limitation constrains causal attribution; the overall A5 result remains FAIL.

```json
[
  {
    "set": "pd1",
    "profile": "T3",
    "tier": 3,
    "gpu": "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "chromeVersion": "157.0.8103.78",
    "repetitions": {
      "base": 3,
      "new": 3,
      "baseRepeat": 3
    },
    "pinsValid": true,
    "completed": true,
    "programs": {
      "base": 238,
      "new": 267
    },
    "p50": {
      "base": 16.900000000001455,
      "new": 16.69999999999709,
      "baseRepeat": 16.69999999999709,
      "deltaPercent": -1.1834319526884518,
      "noisePercent": -1.1834319526884518,
      "within3Percent": true
    },
    "p95": {
      "base": 50,
      "new": 33.200000000004366,
      "baseRepeat": 16.80000000000291,
      "deltaPercent": -33.59999999999127,
      "noisePercent": -66.39999999999418,
      "within3Percent": true
    },
    "sessionHealthy": true,
    "pass": false
  },
  {
    "set": "pd1",
    "profile": "T2",
    "tier": 2,
    "gpu": "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "chromeVersion": "157.0.8103.78",
    "repetitions": {
      "base": 3,
      "new": 3,
      "baseRepeat": 3
    },
    "pinsValid": true,
    "completed": true,
    "programs": {
      "base": 261,
      "new": 240
    },
    "p50": {
      "base": 16.700000000004366,
      "new": 16.69999999999709,
      "baseRepeat": 16.69999999999709,
      "deltaPercent": -4.356515148629114e-11,
      "noisePercent": -4.356515148629114e-11,
      "within3Percent": true
    },
    "p95": {
      "base": 33.400000000001455,
      "new": 16.799999999999272,
      "baseRepeat": 16.80000000000291,
      "deltaPercent": -49.700598802399576,
      "noisePercent": -49.70059880238868,
      "within3Percent": true
    },
    "sessionHealthy": true,
    "pass": true
  },
  {
    "set": "pd2",
    "profile": "T3",
    "tier": 3,
    "gpu": "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "chromeVersion": "157.0.8103.78",
    "repetitions": {
      "base": 3,
      "new": 3,
      "baseRepeat": 3
    },
    "pinsValid": true,
    "completed": true,
    "programs": {
      "base": 161,
      "new": 162
    },
    "p50": {
      "base": 50,
      "new": 66.69999999999709,
      "baseRepeat": 50.10000000000582,
      "deltaPercent": 33.39999999999419,
      "noisePercent": 0.20000000001163531,
      "within3Percent": false
    },
    "p95": {
      "base": 66.69999999999709,
      "new": 100,
      "baseRepeat": 83.30000000000291,
      "deltaPercent": 49.92503748126591,
      "noisePercent": 24.887556221898866,
      "within3Percent": false
    },
    "sessionHealthy": true,
    "pass": false
  },
  {
    "set": "pd2",
    "profile": "T2",
    "tier": 2,
    "gpu": "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "chromeVersion": "157.0.8103.78",
    "repetitions": {
      "base": 3,
      "new": 3,
      "baseRepeat": 3
    },
    "pinsValid": true,
    "completed": true,
    "programs": {
      "base": 163,
      "new": 162
    },
    "p50": {
      "base": 50,
      "new": 66.60000000000582,
      "baseRepeat": 50,
      "deltaPercent": 33.20000000001164,
      "noisePercent": 0,
      "within3Percent": false
    },
    "p95": {
      "base": 66.69999999999709,
      "new": 83.39999999999418,
      "baseRepeat": 66.69999999999709,
      "deltaPercent": 25.037481259367045,
      "noisePercent": 0,
      "within3Percent": false
    },
    "sessionHealthy": true,
    "pass": false
  }
]
```

## Calibration and resource census

SwiftShader calibrationOnly: {"pass":false,"rows":392,"unexplainedMismatches":392}. Original GLSL Node counts are compared against the retained driver translation per program/profile; any named built-in explanation remains visible in calibration.json. D3D11 HLSL register totals are not used as cap calibration. Metal is a pending Mac confirmation row.

This Chrome/SwiftShader backend returned SPIR-V hexadecimal binary diagnostics instead of GLSL/HLSL. The current counter rejects that format with Shader has no main. These rows remain uncalibrated failures; an unsupported format is not relabelled as an accepted backend built-in mismatch. Context deadlines also left profile/family coverage incomplete, and lettering remains missing because street planning never supplied descriptors. The counter fix was not completed before the T+120 feature stop. No assertion was weakened to pass A2.

Card metadata: PASS across all five profiles. In the Node cardCatalog fixture, shared card arrays remain 196608 bytes / 0.1875 MiB through material creation/disposal. Runtime PD1/perf records report 0.3125 MiB separately; the fixture figure is not the full runtime allocation. Both temporary staging tables and the owned cardMeta texture are disposed exactly once; borrowed card banks/fade survive until their owner cleanup. The representative packed metadata allocation is 507904 bytes versus 500848 logical old table bytes (+7056 final-row padding). Shared cardMiB equality does not claim identical aggregate raw metadata bytes.

Core census complete=true; 43919 actual kitted buildings/profile. T3/T2/T2M/T1 each have 182636 faces, including 22899 with three planned card sets and 10769 with four. T0 has 178790 faces (22885 three-set, 10843 four-set). All errors are enumerated in census_sets.json. Existing GSAMP Mac histograms are only a cross-check, not a new Metal measurement. CITYX committed legacy tiles contain no GFX2 card payload/input; the local CSV copies and identities are recorded without inventing/rebuilding card input.

## Regression checks

Explicit A6 list: 135 tests, 127 pass, 8 fail, 0 skip. Dispatch BASE replay reproduces all eight: 2 INHERITED, 6 ENV-INHERITED, 0 regressions, 0 unresolved.

| Failure | Classification | BASE proof |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | INHERITED | Same name/error=true; Existing census assertion: tests/pages/txp2c_modules.test.mjs does not declare its pinned Git input environment contract. |
| XB2b planner CLI refuses an over-budget publication instead of lowering density | ENV-INHERITED | Same name/error=true; Planner child produced no plan.json; source launches URL.pathname on Windows. The missing output is observed on both revisions; the child-path root cause is an inference from tests/gfx_xb2b_cards.test.mjs:27. |
| XB2b data alpha is checked independently of the X0e RGB gate | ENV-INHERITED | Same name/error=true; Missing optional host dependency sharp (MODULE_NOT_FOUND). |
| XB2b CIEDE2000 uses the published reference pair | ENV-INHERITED | Same name/error=true; Missing optional host dependency sharp (MODULE_NOT_FOUND). |
| XB3 is isolated, worker-safe helpers and checked r186 shader targets | ENV-INHERITED | Same name/error=true; Windows URL/path conversion produced an invalid doubled-drive C:\C:\ path. |
| NX225 real E10 census passes every assertion with an empty missing list | INHERITED | Same name/error=true; Existing census assertion: tests/pages/txp2c_modules.test.mjs does not declare its pinned Git input environment contract. |
| NX225 real NX20 census passes by test name | ENV-INHERITED | Same name/error=true; Windows absolute C: path was passed to the ESM loader instead of a file: URL. |
| tests\rel1_worker_imports.test.mjs | ENV-INHERITED | Same name/error=true; Missing optional host dependency esbuild (MODULE_NOT_FOUND). |

The host prohibits the full suite. The selector initially auto-expanded to all 1717 files because a new helper reached >40 tests. Its exact pre-expansion closure (676) was retained explicitly via --files-from; the selector then selects 700/1717 files, full=false. selector-policy.json, affected-tests.txt and selection-final.json preserve this derivation. --base is supplied, but the tool prints base=files for this explicit file scope.

```text
NO_FINAL_TEST_SELECT_LINE
```

Candidate selector exit=124; complete=false. A missing final line is recorded verbatim above. BASE replay selector line:

```text
NO_FINAL_TEST_SELECT_LINE
```

Selected failure BASE replay: {"complete":false,"nonFull":true,"allFailedFilesAccounted":false,"failures":108,"inherited":36,"environmentInherited":70,"regressions":2,"unresolved":2}. Full details and failure classifications: selected-comparison.json. Missing esbuild/sharp are never installed.

Candidate completed-group progress (not a final selector total): {"completedGroups":[{"group":"root+net (register)","files":216,"tests":1786,"suites":0,"pass":1646,"fail":110,"cancelled":0,"skipped":30,"todo":0,"duration_ms":1014825.1956},{"group":"root+net (register)","files":1,"tests":4,"suites":0,"pass":4,"fail":0,"cancelled":0,"skipped":0,"todo":0,"duration_ms":12943.729}],"footerFailures":108,"coverageEvidence":"test_select-diagnostics.json"}. The 110 root+net failure events comprise 108 detailed failure blocks plus two aggregate NX20 parents; the detailed children and both parent files are covered by the conservative BASE replay set.

Two confirmed existing-check regressions pass on the actual BASE replay and fail on this branch: tests/gfx_xb3r_selection.test.mjs, XB3R residency pins every local source even when CITYX is absent (js/gfx/kits/lod1.js pin), and tests/gfx_xb5b8_contract.test.mjs, dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile (js/gfx/street/render.js pin). f4-regressions.json/md retain exact candidate assertion and BASE pass lines. Their pinned artifacts are outside WRITE_SET and were not silently rewritten. These are A6 failures even if other errors are inherited.

| Selected failure | File | Classification | BASE comparison |
| --- | --- | --- | --- |
| build plan checks manifest-injected banned files and intentionally omitted LM literals | tests/a1_release_guard.test.mjs:69:1 | INHERITED | Error: Thiếu esbuild (gỡ chú thích bản phát hành): cd tools/qa && npm ci; full comparison in selected-comparison.json |
| generated tiles match SHA, budgets, public schema and preserve the entire core roadnet | tests/cityx_data.test.mjs:13:1 | INHERITED | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; full comparison in selected-comparison.json |
| E5a ships the import-safe generator and the real gzip sidecar | tests/cityx_traffic_data.test.mjs:104:1 | INHERITED | Error: CITYX traffic: source hash mismatch; full comparison in selected-comparison.json |
| generator requires an explicit output and keeps scratch files outside the repository | tests/cityx_traffic_data.test.mjs:122:1 | INHERITED | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /scratch output must be outside/. Input:; full comparison in selected-comparison.json |
| provenance hashes actual LF sources and original raw cells; release selection excludes the sidecar | tests/cityx_traffic_data.test.mjs:422:1 | INHERITED | AssertionError [ERR_ASSERTION]: js/bridges.js; full comparison in selected-comparison.json |
| M1c flag-off leaves boot bytes and the module import boundary intact | tests/doson_flagoff.test.mjs:9:1 | INHERITED | AssertionError [ERR_ASSERTION]: js/main.js; full comparison in selected-comparison.json |
| E10 every pinned Git, host or box input declares its environment contract | tests/e10_hermetic_census.test.mjs:79:1 | INHERITED | Existing census assertion: tests/pages/txp2c_modules.test.mjs does not declare its pinned Git input environment contract.; full comparison in selected-comparison.json |
| AO1a: generated default data imports inertly and validates against current real inputs | tests/gfx_ao1a_bake.test.mjs:183:1 | INHERITED | Error: Stale AO kitGeometry; full comparison in selected-comparison.json |
| tests\gfx_gbdc_decal_gen.test.mjs | tests/gfx_gbdc_decal_gen.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| vendor integrity, inert runtime imports, game isolation and WebGL2-only new code | tests/gfx_ktx2.test.mjs:215:1 | INHERITED | Error: ENOENT: no such file or directory, open 'C:\C:\Users\Admin\hp-world-work\phaseD\jobs\wt\GSAMPF\tools\gfx\basis_node.mjs'; full comparison in selected-comparison.json |
| tests\gfx_x0es2_publication.test.mjs | tests/gfx_x0es2_publication.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| tests\gfx_x0es3_repairs.test.mjs | tests/gfx_x0es3_repairs.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| XB10a traversal, absolute paths, duplicate inventory and symlink escapes are invalid | tests/gfx_xb10a_bundle.test.mjs:36:1 | ENV-INHERITED | Same Windows EPERM symlink failure; only fixture temp name/worktree differs.; full comparison in selected-comparison.json |
| XB10a existing golden CLI resolves finite C1 world coordinates and HH:MM | tests/gfx_xb10a_perf.test.mjs:17:1 | INHERITED | AssertionError [ERR_ASSERTION]: golden teleport must contain finite world coordinates; full comparison in selected-comparison.json |
| XB10a existing golden CLI records 48 distinct condition/camera cells and live dynamics | tests/gfx_xb10a_perf.test.mjs:26:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| XB10a golden flags reach both URLs and keyed raw windows | tests/gfx_xb10a_perf.test.mjs:39:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| XB10a flags reach both legacy URLs; empty flags preserve d13/std defaults byte for byte | tests/gfx_xb10a_perf.test.mjs:48:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| XB10a legacy omitted options preserve tier, viewport, default d13 and five ABBA groups | tests/gfx_xb10a_perf.test.mjs:56:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| GBRc plans: strict manifest/source/profile/missing-entry/gzip failures, confined GET/HEAD server | tests/gfx_xb10ardy_street.test.mjs:98:1 | ENV-INHERITED | Same Windows EPERM symlink failure; only fixture temp name/worktree differs.; full comparison in selected-comparison.json |
| GBRc actual probe CLI: boot and EVERY count cell propagate bound after updated facts; off rows N/A | tests/gfx_xb10ardy_street.test.mjs:167:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| GBRc actual perf CLI: boot and every ABBA cell propagate bound before 1800ms and 60-frame windows | tests/gfx_xb10ardy_street.test.mjs:177:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| GBRc actual CLIs: boot rejection retained as FAILED cell; invalid perf flag rejected before launch | tests/gfx_xb10ardy_street.test.mjs:186:1 | ENV-INHERITED | Same missing CLI output on both revisions; only owned temporary/run names differ.; full comparison in selected-comparison.json |
| GBRc actual golden CLI: bound reaches boot, warmup, every image, clips and both sides of ablations | tests/gfx_xb10ardy_street.test.mjs:205:1 | ENV-INHERITED | Same missing CLI output on both revisions; only owned temporary/run names differ.; full comparison in selected-comparison.json |
| GBRc actual combined CLI: positive/zero flags mark ready once immediately before the 60s drive and check the mark | tests/gfx_xb10ardy_street.test.mjs:212:1 | ENV-INHERITED | Same missing CLI output on both revisions; only owned temporary/run names differ.; full comparison in selected-comparison.json |
| GBRc injected actual CLIs: enabled URLs only, source equality and boot settlement before first fact change | tests/gfx_xb10ardy_street.test.mjs:219:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| GBRc missing injected fact entry: post-boot count/perf failures retain the cell and never use a live fallback | tests/gfx_xb10ardy_street.test.mjs:235:1 | ENV-INHERITED | Same missing CLI output on both revisions; only owned temporary/run names differ.; full comparison in selected-comparison.json |
| GBRc golden FAILED cells survive warmup, image, clip, ablation and blocked-view retry deadlines | tests/gfx_xb10ardy_street.test.mjs:244:1 | ENV-INHERITED | Same missing CLI output on both revisions; only owned temporary/run names differ.; full comparison in selected-comparison.json |
| GBRc combined boot failure retains FAILED readiness and an unstarted drive without a ready mark | tests/gfx_xb10ardy_street.test.mjs:261:1 | ENV-INHERITED | Same missing CLI output on both revisions; only owned temporary/run names differ.; full comparison in selected-comparison.json |
| XB10b two independent generations preserve every upstream byte and frozen runtime | tests/gfx_xb10b_look.test.mjs:52:1 | ENV-INHERITED | Same doubled-drive C:\C:\ generator input failure; only temporary fixture path differs.; full comparison in selected-comparison.json |
| XB10b numeric fixtures exercise every source section and shared overlay closure | tests/gfx_xb10b_look.test.mjs:62:1 | ENV-INHERITED | Same doubled-drive C:\C:\ generator input failure; only temporary fixture path differs.; full comparison in selected-comparison.json |
| XB10b --check drift is exit one, old mismatch exit two, and neither writes | tests/gfx_xb10b_look.test.mjs:118:1 | ENV-INHERITED | Same doubled-drive C:\C:\ generator input failure; only temporary fixture path differs.; full comparison in selected-comparison.json |
| XB10b nested runtime branch reaches a real material uniform without dropping siblings | tests/gfx_xb10b_look.test.mjs:143:1 | ENV-INHERITED | Same doubled-drive C:\C:\ generator input failure; only temporary fixture path differs.; full comparison in selected-comparison.json |
| XB2b planner CLI refuses an over-budget publication instead of lowering density | tests/gfx_xb2b_cards.test.mjs:25:1 | ENV-INHERITED | Planner child produced no plan.json; source launches URL.pathname on Windows. The missing output is observed on both revisions; the child-path root cause is an inference from tests/gfx_xb2b_cards.test.mjs:27.; full comparison in selected-comparison.json |
| XB2b data alpha is checked independently of the X0e RGB gate | tests/gfx_xb2b_cards.test.mjs:36:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| tests\gfx_xb2b_encoding.test.mjs | tests/gfx_xb2b_encoding.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| XB2b CIEDE2000 uses the published reference pair | tests/gfx_xb2b_materials.test.mjs:25:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| tests\gfx_xb2b_street_night.test.mjs | tests/gfx_xb2b_street_night.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| tests\gfx_xb2bk_baker_api.test.mjs | tests/gfx_xb2bk_baker_api.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency sharp (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| citygen data is identical with geometry skipping on/off on 128 seeded real RB records | tests/gfx_xb2c_citygen.test.mjs:5:1 | ENV-INHERITED | Same Windows CLI/module-loader failure; only warning/child PIDs and owned fixture names differ.; full comparison in selected-comparison.json |
| browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | tests/gfx_xb2c_health_world_t1.test.mjs:15:1 | ENV-INHERITED | Both health runs fail only the same pinned horizon PNG 404; all profile, phase, worker and upload gates pass.; full comparison in selected-comparison.json |
| browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | tests/gfx_xb2c_health_world_t3.test.mjs:15:1 | ENV-INHERITED | Both health runs fail only the same pinned horizon PNG 404; all profile, phase, worker and upload gates pass.; full comparison in selected-comparison.json |
| XB3 is isolated, worker-safe helpers and checked r186 shader targets | tests/gfx_xb3_static.test.mjs:12:1 | ENV-INHERITED | Windows URL/path conversion produced an invalid doubled-drive C:\C:\ path.; full comparison in selected-comparison.json |
| XB3R residency pins every local source even when CITYX is absent | tests/gfx_xb3r_selection.test.mjs:128:1 | REGRESSION | Existing test fails candidate and passes on the real untouched BASE worktree; source-hash difference retained.; full comparison in selected-comparison.json |
| XB4a runtime import allowlist, no new game imports, no network or obsolete renderer API | tests/gfx_xb4a_static.test.mjs:13:1 | ENV-INHERITED | Windows URL/path conversion produced an invalid doubled-drive C:\C:\ path.; full comparison in selected-comparison.json |
| dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile | tests/gfx_xb5b8_contract.test.mjs:51:1 | REGRESSION | Existing test fails candidate and passes on the real untouched BASE worktree; source-hash difference retained.; full comparison in selected-comparison.json |
| budget CLI exits zero only for complete measured fixture and one for actual caps x2 fixture | tests/gfx_xb5b8_contract.test.mjs:317:1 | INHERITED | AssertionError [ERR_ASSERTION]: node:internal/modules/cjs/loader:1479; full comparison in selected-comparison.json |
| XB5bSLFU timing measures slow JSON saves outside every planner phase | tests/gfx_xb5bsl_slices.test.mjs:145:1 | INHERITED | AssertionError [ERR_ASSERTION]: node:internal/modules/esm/resolve:271; full comparison in selected-comparison.json |
| XB6 flag-off shader and uniform identity against archived base | tests/gfx_xb6_identity.test.mjs:5:1 | INHERITED | Error: ENOENT: no such file or directory, open 'C:\C:\Users\Admin\hp-world-work\phaseD\jobs\wt\GSAMPF\tools\qa\gfx\xb6_base_sha.json'; full comparison in selected-comparison.json |
| XB6 committed data equals fresh in-memory generation | tests/gfx_xb6_identity.test.mjs:8:1 | INHERITED | Error: ENOENT: no such file or directory, open 'C:\C:\Users\Admin\hp-world-work\phaseD\jobs\wt\GSAMPF\content\gfx\veg\seasons.json'; full comparison in selected-comparison.json |
| XB6 new runtime modules contain no external APIs or reference sources | tests/gfx_xb6_identity.test.mjs:11:1 | ENV-INHERITED | Windows URL/path conversion produced an invalid doubled-drive C:\C:\ path.; full comparison in selected-comparison.json |
| XB8c1 bake resume rejects stale inputs, selected keys and damaged baked maps | tests/gfx_xb8c1_scale.test.mjs:53:1 | INHERITED | Error: ENOENT: no such file or directory, open 'C:\C:\Users\Admin\hp-world-work\phaseD\jobs\wt\GSAMPF\tools\qa\gfx\golden_scenes.json'; full comparison in selected-comparison.json |
| XB8c1 stream resume requires every selected payload and its checkpoint hash | tests/gfx_xb8c1_scale.test.mjs:69:1 | INHERITED | Error: ENOENT: no such file or directory, open 'C:\C:\Users\Admin\hp-world-work\phaseD\jobs\wt\GSAMPF\tools\qa\gfx\golden_scenes.json'; full comparison in selected-comparison.json |
| tests\ld_queue_frontage.test.mjs | tests/ld_queue_frontage.test.mjs:1:1 | ENV-INHERITED | Missing host dependency ws (ERR_MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| tests\ld_queue_server.test.mjs | tests/ld_queue_server.test.mjs:1:1 | ENV-INHERITED | Missing host dependency ws (ERR_MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| NX77 traffic16_sim: assertion cleanup and the next real deterministic scenario | tests/net/nx77_traffic_fixture_isolation.test.mjs:15:3 | ENV-INHERITED | Both process supervisors fail reading Windows C:\proc with equal exit/signal/cleanup/case outcomes; only timestamps, owner PID and TAP timings differ.; full comparison in selected-comparison.json |
| NX77 traffic16_sim: allocation cleanup and the next real deterministic scenario | tests/net/nx77_traffic_fixture_isolation.test.mjs:15:3 | ENV-INHERITED | Both process supervisors fail reading Windows C:\proc with equal exit/signal/cleanup/case outcomes; only timestamps, owner PID and TAP timings differ.; full comparison in selected-comparison.json |
| NX77 traffic_cd: assertion cleanup and the next real deterministic scenario | tests/net/nx77_traffic_fixture_isolation.test.mjs:15:3 | ENV-INHERITED | Both process supervisors fail reading Windows C:\proc with equal exit/signal/cleanup/case outcomes; only timestamps, owner PID and TAP timings differ.; full comparison in selected-comparison.json |
| NX77 traffic_cd: allocation cleanup and the next real deterministic scenario | tests/net/nx77_traffic_fixture_isolation.test.mjs:15:3 | ENV-INHERITED | Both process supervisors fail reading Windows C:\proc with equal exit/signal/cleanup/case outcomes; only timestamps, owner PID and TAP timings differ.; full comparison in selected-comparison.json |
| NX188 scenario SIGKILL has resource diagnostics and the next real deterministic scenario runs | tests/net/nx77_traffic_fixture_isolation.test.mjs:49:1 | ENV-INHERITED | Both process supervisors fail reading Windows C:\proc with equal exit/signal/cleanup/case outcomes; only timestamps, owner PID and TAP timings differ.; full comparison in selected-comparison.json |
| NX188 native process evidence includes ownership, RSS and explicit memory availability | tests/net/nx77_traffic_fixture_isolation.test.mjs:99:1 | ENV-INHERITED | Both process supervisors fail reading Windows C:\proc with equal exit/signal/cleanup/case outcomes; only timestamps, owner PID and TAP timings differ.; full comparison in selected-comparison.json |
| NX79 lifetime: the existing capture consumer settles success and cancellation without owned leftovers | tests/net/nx79_road_scope_lifetime.test.mjs:88:1 | INHERITED | AssertionError [ERR_ASSERTION]: full original named-test inventory; full comparison in selected-comparison.json |
| NX20 real E10 census has zero owned misses and no added misses | tests/nx20_hermetic_inputs.test.mjs:42:1 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| xd3 | tests/nx20_hermetic_inputs.test.mjs:142:60 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| g4b | tests/nx20_hermetic_inputs.test.mjs:142:60 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| g5a | tests/nx20_hermetic_inputs.test.mjs:142:60 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| g5b | tests/nx20_hermetic_inputs.test.mjs:142:60 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| g5d | tests/nx20_hermetic_inputs.test.mjs:142:60 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| g7 | tests/nx20_hermetic_inputs.test.mjs:142:60 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| NX20 fixture manifest canonicalizes CRLF and rejects absent/corrupt manifest | tests/nx20_hermetic_inputs.test.mjs:162:1 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| XD3 source hash | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| XD3 part reference | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| G4 dish | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| G4 anchor | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| G5a layout | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| G5d SVG | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| D3 parts | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| shader patch | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| legacy constant | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| legacy callback | tests/nx20_hermetic_inputs.test.mjs:193:57 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| NX20 historical opt-ins reject supplied bad paths/refs independently of strict mode | tests/nx20_hermetic_inputs.test.mjs:196:1 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| NX20 HH:MM accepts exactly the old digit language; G2d expected quality still controls evaluation | tests/nx20_hermetic_inputs.test.mjs:218:1 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| NX20 NX08 validates live metadata and bridge, coalesces its owner, restores env and cleans owned outputs without a browser | tests/nx20_hermetic_inputs.test.mjs:230:1 | INHERITED | AssertionError [ERR_ASSERTION]: node:fs:1570; full comparison in selected-comparison.json |
| NX20 shader pins are required and invalid explicit history never substitutes them | tests/nx20_hermetic_inputs.test.mjs:284:1 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| NX225 real E10 census passes every assertion with an empty missing list | tests/nx225_hermetic_census.test.mjs:66:1 | INHERITED | Existing census assertion: tests/pages/txp2c_modules.test.mjs does not declare its pinned Git input environment contract.; full comparison in selected-comparison.json |
| NX225 real NX20 census passes by test name | tests/nx225_hermetic_census.test.mjs:77:1 | ENV-INHERITED | Windows absolute C: path was passed to the ESM loader instead of a file: URL.; full comparison in selected-comparison.json |
| E5a ships the import-safe generator and the real gzip sidecar | tests/cityx_traffic_data.test.mjs:104:1 | INHERITED | Error: CITYX traffic: source hash mismatch; full comparison in selected-comparison.json |
| generator requires an explicit output and keeps scratch files outside the repository | tests/cityx_traffic_data.test.mjs:122:1 | INHERITED | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /scratch output must be outside/. Input:; full comparison in selected-comparison.json |
| provenance hashes actual LF sources and original raw cells; release selection excludes the sidecar | tests/cityx_traffic_data.test.mjs:422:1 | INHERITED | AssertionError [ERR_ASSERTION]: js/bridges.js; full comparison in selected-comparison.json |
| NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation | tests/nx78_cityx_fixture_isolation.test.mjs:14:1 | ENV-INHERITED | Both runs fail spawn /usr/bin/prlimit ENOENT; only the target process ID differs.; full comparison in selected-comparison.json |
| queue consumer cleans interrupted client setup and runs a fresh fixture | tests/nx80_queue_fixture_isolation.test.mjs:75:1 | ENV-INHERITED | Same real child import failure for missing ws; only TAP timing and evidence temp names differ.; full comparison in selected-comparison.json |
| frontage consumer cleans interrupted lease setup and runs a fresh fixture | tests/nx80_queue_fixture_isolation.test.mjs:79:1 | ENV-INHERITED | Same real child import failure for missing ws; only TAP timing and evidence temp names differ.; full comparison in selected-comparison.json |
| real disposable frontage service preserves owner refusal and exact lease expiry | tests/nx80_queue_fixture_isolation.test.mjs:100:1 | ENV-INHERITED | Same real child import failure for missing ws; only TAP timing and evidence temp names differ.; full comparison in selected-comparison.json |
| killed fresh queue child reports resource diagnostics, reaps descendants and permits the next fresh fixture | tests/nx80_queue_fixture_isolation.test.mjs:105:1 | INHERITED | AssertionError [ERR_ASSERTION]: kill follows actual server readiness; full comparison in selected-comparison.json |
| concurrent runner invocations own separate evidence and temporary roots and remove successful output | tests/nx80_queue_fixture_isolation.test.mjs:145:1 | ENV-INHERITED | Same missing descendant telemetry assertions; child TAP passes on both, with only timing/temp evidence names differing.; full comparison in selected-comparison.json |
| runner cancellation and deadline reap children and remove owned temporary output | tests/nx80_queue_fixture_isolation.test.mjs:163:1 | INHERITED | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; full comparison in selected-comparison.json |
| process evidence includes owned descendants and explicit darwin memory unavailability | tests/nx80_queue_fixture_isolation.test.mjs:189:1 | INHERITED | AssertionError [ERR_ASSERTION]: native process-tree evidence is available; full comparison in selected-comparison.json |
| NX86 actual original consumer passes inside a three-slot outer environment | tests/nx86_mackit_negative_fixture.test.mjs:8:1 | INHERITED | Error: Supervisor exit 9009: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps > Advanced app settings > App execution aliases.; full comparison in selected-comparison.json |
| NX86 supervisor reaps detached descendants and removes owned fixtures on failure | tests/nx86_mackit_negative_fixture.test.mjs:34:3 | INHERITED | Error: Supervisor exit 9009: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps > Advanced app settings > App execution aliases.; full comparison in selected-comparison.json |
| NX86 supervisor reaps detached descendants and removes owned fixtures on abort | tests/nx86_mackit_negative_fixture.test.mjs:34:3 | INHERITED | Error: Supervisor exit 9009: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps > Advanced app settings > App execution aliases.; full comparison in selected-comparison.json |
| NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | tests/nx86_mackit_negative_fixture.test.mjs:34:3 | INHERITED | Error: Supervisor exit 9009: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps > Advanced app settings > App execution aliases.; full comparison in selected-comparison.json |
| complete original consumer with absent host archives and unrelated cwd | tests/nx87_overlap_fixture_contract.test.mjs:59:46 | INHERITED | AssertionError [ERR_ASSERTION]: supervisor must record exit, resources and reap observations: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps; full comparison in selected-comparison.json |
| complete original consumer with misleading host archives and unrelated cwd | tests/nx87_overlap_fixture_contract.test.mjs:59:46 | INHERITED | AssertionError [ERR_ASSERTION]: supervisor must record exit, resources and reap observations: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps; full comparison in selected-comparison.json |
| all 32 actual spec mutations fail their relevant original assertion and restore cleanly | tests/nx87_overlap_fixture_contract.test.mjs:66:1 | INHERITED | AssertionError [ERR_ASSERTION]: supervisor must record exit, resources and reap observations: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps; full comparison in selected-comparison.json |
| missing and inherited-missing inputs fail explicitly in the complete original consumer | tests/nx87_overlap_fixture_contract.test.mjs:95:1 | INHERITED | AssertionError [ERR_ASSERTION]: supervisor must record exit, resources and reap observations: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps; full comparison in selected-comparison.json |
| deadline and abort reap owned descendants and close supervisor handles | tests/nx87_overlap_fixture_contract.test.mjs:109:1 | INHERITED | AssertionError [ERR_ASSERTION]: supervisor must record exit, resources and reap observations: Python was not found; run without arguments to install from the Microsoft Store, or disable this shortcut from Settings > Apps; full comparison in selected-comparison.json |
| tests\rel1_worker_imports.test.mjs | tests/rel1_worker_imports.test.mjs:1:1 | ENV-INHERITED | Missing optional host dependency esbuild (MODULE_NOT_FOUND).; full comparison in selected-comparison.json |
| R1b index pins committed inventories and every payload descriptor | tests/ring_a_ne.test.mjs:42:1 | INHERITED | AssertionError [ERR_ASSERTION]: js/bridges.js; full comparison in selected-comparison.json |
| R1c committed index and inventory hashes agree | tests/ring_a_sw.test.mjs:51:1 | INHERITED | AssertionError [ERR_ASSERTION]: js/bridges.js; full comparison in selected-comparison.json |

Unresolved selected-run infrastructure: [{"reason":"Candidate selector did not complete"},{"reason":"BASE selected-failure replay did not complete"}]. A deadline, missing final TEST_SELECT line, unaccounted failed file, or incomplete BASE replay is an A6 failure. A completed narrower replay cannot substitute for an incomplete candidate selection.

## Scope, merge and gaps

MERGE_TREE_GBDCPIN: clean (fix/GBDCpinR, fix/GBDCpinRF)
MERGE_HAZARD: STREET_PLAN_SOURCE_PATHS js/gfx/kits/lod1.js, js/gfx/kits/render_consts.js, js/gfx/kits/runtime.js, js/gfx/kits/worker.js, js/gfx/materials/facade_card.js, js/gfx/street/render.js

Merging changes the baked street-plan source identity from XB10bKM. XB10h1 capture must run only after the GSAMP merge and a re-bake. plans.js remains read-only. The GBDCpinR/RF texManifest shared runtime hunk is not altered by this fix round.

MERGE_ADVICE: HOLD_MERGE flags-off exact frame identity not proven

Required failures above forbid GO regardless of merge-tree cleanliness. Metal confirmation and phone coverage remain gaps unless explicitly measured; no phone/Metal/owner result is inferred. Extra second-dense/aerial/facade-close/phone comparisons are cut first under the T+140 capture stop. The report and self_review.md list unfinished or failed required work rather than weakening gates.

Process gaps: CLAUDE.md was read at approximately T+66, later than the original GSAMP A0 document-read precondition; the laptop merge/disk/BASE contract checks completed near T+2. PD2 completed before the completed performance collection/recovery, rather than following the requested priority sequence exactly. process-notes.json and per-artifact timestamps preserve these deviations. Feature code stopped at T+120, and the last acceptance GPU collection finished at 18:45:40 UTC, before T+140.

## GSAMP (2026-11-1x)

D3D11 translated shader text can repeat register declarations in multiple diagnostic sections. Check actual link state and kit publication on the failing hardware, while preserving the translated text as evidence. Every new lit GFX2 sampler must enter sampler_budget.json and the explicit real-factory inventory. Keep source-counter calibration separate on SwiftShader. A stable post-process quad does not prove world-draw stability; hold the camera across asynchronous golden setup and observe the actual main scene. Shared-resource byte metrics and owned metadata padding/disposal are separate quantities. KNOWLEDGE.md remains read-only; the orchestrator can fold this lesson into #108 (that numbered heading was absent from the dispatch snapshot).

## Complete A4 program inventory

Each observed program/profile/side is listed below. The full cache key, raw driver link result, source/translation hashes and exact before/after cache-group matching are lossless in d3d11-before-after.json. Empty shader names use their family and key prefix; key prefixes here are display labels only.

| Profile | Side | Program / key prefix | GLSL v/f/c | HLSL dump v/f/c | Linked |
| --- | --- | --- | --- | --- | --- |
| T3 | before | HPSkyEnv / 1ef3b99980839e66 | 0/0/0 | 0/0/0 | true |
| T3 | before | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/2/2 | true |
| T3 | before | PMREMGGXConvolution / c99c1ad9a5f7158e | 0/1/1 | 0/2/2 | true |
| T3 | before |  / aafb8a0ad3cd91ec | 0/9/9 | 0/18/18 | true |
| T3 | before | landuse_ground / c09c02098575c2fd | 0/12/12 | 0/24/24 | true |
| T3 | before | water / bf60805f46e4cbbd | 0/14/14 | 0/28/28 | true |
| T3 | before | water_tb / fe6bfd8e67568a53 | 0/14/14 | 0/28/28 | true |
| T3 | before | roadnet / b026a8ea14fd7240 | 0/11/11 | 0/22/22 | true |
| T3 | before |  / 2fed20b0fbaa1d25 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / d0f97937715097f7 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / b2e64b32c33bad19 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 6fae98d6dbd56470 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / 9cef6e5f4f67c295 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / 7f9620bc67f41764 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / 50c99004aa6a9bcf | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 5633a9033a075a80 | 0/9/9 | 0/18/18 | true |
| T3 | before | hedge_leaf / 9a82d220b3ee4241 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 4aa4fc1370a57099 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / f509c43ce645e764 | 0/10/10 | 0/20/20 | true |
| T3 | before | fabric_mat / 4cce5db35548656b | 0/11/11 | 0/22/22 | true |
| T3 | before | parcel_rail / cf828b276c037e1e | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 5c98fa5ce1e1a6dc | 0/10/10 | 0/20/20 | true |
| T3 | before |  / f586a46a089788f9 | 0/11/11 | 0/22/22 | true |
| T3 | before | qh_flat / ad2a8e7a1ee5386d | 0/9/9 | 0/18/18 | true |
| T3 | before | qh_wood / b877ce0d9fb7830b | 0/10/10 | 0/20/20 | true |
| T3 | before | lm_glass / 0062da67a3b17753 | 0/11/11 | 0/22/22 | true |
| T3 | before | lm_nhahat_portrait / 71cedf15589cca4f | 0/10/10 | 0/20/20 | true |
| T3 | before |  / f21609648babb8aa | 0/11/11 | 0/22/22 | true |
| T3 | before |  / cfa656010da4645a | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 2f11a9ab71a7e168 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / d234a1d4b927c6fa | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 06482512888f1895 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / 158a1f566762023c | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 0f365c7050627d26 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / c4afd452ba3a287f | 0/10/10 | 0/20/20 | true |
| T3 | before |  / d2d5fe1514d38a2d | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 1318036cc9d753be | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 3ad43d5fa634232b | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 5003e29ea7273bda | 0/0/0 | 0/0/0 | true |
| T3 | before |  / db383da9f69c8160 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / bc6e6415118a5986 | 0/0/0 | 0/0/0 | true |
| T3 | before | kit_veh / 0a85785467c05b6e | 0/11/11 | 0/22/22 | true |
| T3 | before | props_car2 / 6ff43f2755d37bfe | 0/9/9 | 0/18/18 | true |
| T3 | before | props_glow / 467edb91e895a219 | 0/9/9 | 0/18/18 | true |
| T3 | before | green / daef41c1baa3a7f7 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 8e0677a78c6af8d5 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / c708242d3a30953a | 0/10/10 | 0/20/20 | true |
| T3 | before |  / e7bb99d507e008c4 | 0/10/10 | 0/20/20 | true |
| T3 | before | kit_props_ped / 62e0913c53d9a77b | 0/11/11 | 0/22/22 | true |
| T3 | before |  / a7a9811a8bc40c1e | 0/11/11 | 0/22/22 | true |
| T3 | before |  / 0b7945b7a31b971b | 0/11/11 | 0/22/22 | true |
| T3 | before |  / 4cc5dbd83402c771 | 0/11/11 | 0/22/22 | true |
| T3 | before |  / f4428dd547be545d | 0/11/11 | 0/22/22 | true |
| T3 | before |  / f56782bcda733eb9 | 0/11/11 | 0/22/22 | true |
| T3 | before |  / ad7160f28d81257d | 0/11/11 | 0/22/22 | true |
| T3 | before |  / 2768a47894ab22a4 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / 81637bb2b8ed6142 | 0/9/9 | 0/18/18 | true |
| T3 | before |  / b28988e86e0c8647 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 20c16906e34729d3 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 2f9cac1fe8b8a9de | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 80d7f47546a18072 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 742ee46c8f8c23e7 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 3e0fc1eded1edb32 | 0/1/1 | 0/2/2 | true |
| T3 | before | hp_humanoid / 0ba1d6ec62c4028b | 1/11/12 | 2/22/24 | true |
| T3 | before |  / 07d8ba0d8efe256d | 0/0/0 | 0/0/0 | true |
| T3 | before | kit_veh / 90b0c09cec8767bd | 0/11/11 | 0/22/22 | true |
| T3 | before | XB4H.rain.lightgrid / b683e737866405c4 | 5/1/6 | 10/2/12 | true |
| T3 | before |  / 35dd544cae0296d1 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 934e921029de71fc | 0/1/1 | 0/2/2 | true |
| T3 | before | kit_traffic_walk / 5374e163bb4466ec | 0/11/11 | 0/22/22 | true |
| T3 | before |  / f402e36e82a7216d | 0/0/0 | 0/0/0 | true |
| T3 | before | BakedMaterial.001 / cab87fa3489d3c32 | 2/16/18 | 4/32/36 | true |
| T3 | before |  / f8b2b9d042231152 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 9e0f6697860a0d4f | 0/13/13 | 0/26/26 | true |
| T3 | before |  / 1ba673f29fc7ad86 | 0/13/13 | 0/26/26 | true |
| T3 | before | opera_displays_night / 5d0c54097277a80d | 0/10/10 | 0/20/20 | true |
| T3 | before | GFX2Sky / 1f2829b7cf9c0731 | 0/2/2 | 0/4/4 | true |
| T3 | before |  / bc397f616bc35bd5 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 682f45e06fe102e4 | 0/4/4 | 0/8/8 | true |
| T3 | before |  / 4b3ba84d4c2cfdcf | 0/15/15 | 0/30/30 | true |
| T3 | before | fabric_mat / 0be64c37f0beecf8 | 0/13/13 | 0/26/26 | true |
| T3 | before |  / c0d7185ab2bb8267 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / f713e124b46a298f | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 8edc377758641d03 | 0/11/11 | 0/22/22 | true |
| T3 | before | roadnet / 2f375d20a5e46565 | 0/12/12 | 0/24/24 | true |
| T3 | before | roadnet / 1dc1d11dc15927c5 | 0/12/12 | 0/24/24 | true |
| T3 | before |  / d340f18455f44c7a | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 8c597211a0d9447d | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 90a349fffb1aa466 | 0/11/11 | 0/22/22 | true |
| T3 | before |  / a6079f7ba270c6b3 | 0/2/2 | 0/4/4 | true |
| T3 | before |  / 3caa02e4172bfaf4 | 0/2/2 | 0/4/4 | true |
| T3 | before | landuse_ground / 8db6e9884d3604a3 | 0/12/12 | 0/24/24 | true |
| T3 | before | fabric_mat / 491e01179fde6b88 | 0/12/12 | 0/24/24 | true |
| T3 | before | lm_bronze / 1d8c16236b86d80a | 0/9/9 | 0/18/18 | true |
| T3 | before | lm_ga_sign / 441a15ae22e42c96 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 30ad8ea415e9d371 | 0/11/11 | 0/22/22 | true |
| T3 | before | lm_museum_zinc / c14f494f80204921 | 0/11/11 | 0/22/22 | true |
| T3 | before | GFX2SkyEnv / 69ab6037a80cdc9e | 0/2/2 | 0/4/4 | true |
| T3 | before |  / 261a4b73bb57a6ed | 0/1/1 | 0/2/2 | true |
| T3 | before |  / c300a4d44942e685 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 5067f28a8eab8feb | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 2b622ed8f8da9ddd | 0/1/1 | 0/2/2 | true |
| T3 | before |  / f573153efbf800cc | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 487f33d22a56e423 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 2914248b76170971 | 0/5/5 | 0/10/10 | true |
| T3 | before |  / dfc0ffa8c16bb4e2 | 0/1/1 | 0/2/2 | true |
| T3 | before | gfx4c-splat / 56d7d9efe81c23b5 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 9f1e1236c9b84ac3 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / ceeefbc22e37b5e4 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / e9e1fed58e910512 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 0ff2db3ae46589e6 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / a8d0f7ed04695d9b | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 9aacf1ab723e1b75 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 86db1f8ab513fe5f | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 53116e0c0ef9a7f6 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 13cecddd6e04eeec | 0/1/1 | 0/2/2 | true |
| T3 | before |  / e80dd9a74c0f0c7a | 0/1/1 | 0/2/2 | true |
| T3 | before |  / d512951ba605525d | 2/1/3 | 4/2/6 | true |
| T3 | before |  / f4887624a1c09b7d | 1/0/1 | 2/0/2 | true |
| T3 | before |  / 887f8c5943800020 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / a9b8c3d5a2f57ab0 | 0/13/13 | 0/26/26 | true |
| T3 | before | X0d.dynres.ao / ddd79adbf684627c | 0/1/1 | 0/2/2 | true |
| T3 | before | X0d.dynres.blur / 9ba0c01867a4cbaf | 0/1/1 | 0/2/2 | true |
| T3 | before | X0d.dynres.comp / 1e50e40258b7c984 | 0/3/3 | 0/6/6 | true |
| T3 | before | X0d.dynres.copy / 8a218f0bb9d07e49 | 0/1/1 | 0/2/2 | true |
| T3 | before | X0d.final.none.lut1 / 490d371bd10e80c9 | 0/2/2 | 0/4/4 | true |
| T3 | before | X0d.final.fxaa.lut1 / 6943382fe5e0d122 | 0/2/2 | 0/4/4 | true |
| T3 | before | X0d.final.none.lut3 / 11629471c8ee103a | 0/4/4 | 0/8/8 | true |
| T3 | before | X0d.final.fxaa.lut3 / 3f50f591d7a59087 | 0/4/4 | 0/8/8 | true |
| T3 | before |  / e73f4d47ed868623 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 106cfb4573569b9f | 0/2/2 | 0/4/4 | true |
| T3 | before |  / 7e1309fb5df8db88 | 0/7/7 | 0/14/14 | true |
| T3 | before |  / 4d7ab240974c87c6 | 0/12/12 | 0/24/24 | true |
| T3 | before |  / c77f06cadfe1b73f | 0/12/12 | 0/24/24 | true |
| T3 | before |  / 25a4cb27188c68bf | 0/12/12 | 0/24/24 | true |
| T3 | before |  / 41367207412ea9e7 | 0/12/12 | 0/24/24 | true |
| T3 | before |  / dbf13c8da8a829bc | 0/12/12 | 0/24/24 | true |
| T3 | before |  / 5b422d68cf6f9771 | 0/9/9 | 0/18/18 | true |
| T3 | before | BakedMaterial.003 / 61a99813ba3c8a97 | 1/16/17 | 2/32/34 | true |
| T3 | before | BakedMaterial.003 / 69ef2ff8462645d0 | 1/16/17 | 2/32/34 | true |
| T3 | before |  / 1f13ac57da4ece54 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 205ab01ba5967935 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 8caf6765adae95b4 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / 5b38690a945442de | 0/0/0 | 0/0/0 | true |
| T3 | before | BakedMaterial.001 / f5b92aadf7975576 | 2/16/18 | 4/32/36 | true |
| T3 | before |  / 209b46d86dd0f265 | 1/1/2 | 2/2/4 | true |
| T3 | before |  / df7a437e83ea1c6a | 0/1/1 | 0/2/2 | true |
| T3 | before |  / e4f86cd6de09cfb3 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 97f9c3911d4c7b66 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 54e7ca5d1909ecdb | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 48e0c4b32ab1f84f | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 3eadde306ab3aa17 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 0b6df49cb9a2cf7c | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 1874ef6ebd0a1f53 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 9c4ea2ff4a8e99c9 | 0/5/5 | 0/10/10 | true |
| T3 | before |  / 5251b67f1bb870f2 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 04d80be3b9e4e5a0 | 0/14/14 | 0/28/28 | true |
| T3 | before | xb3_opaque / cdff09090671379c | 1/9/10 | 2/18/20 | true |
| T3 | before | xb3_opaque / 0d9a27a2bd358cdd | 1/9/10 | 2/18/20 | true |
| T3 | before | xb3_opaque / 7782e9f096ede96f | 3/9/12 | 6/18/24 | true |
| T3 | before | xb3_cut / 34d17ee56ecfed86 | 1/9/10 | 2/18/20 | true |
| T3 | before | xb3_cut / cd27a60eb726008f | 1/9/10 | 2/18/20 | true |
| T3 | before | xb3_cut / e717cf53d6222664 | 3/9/12 | 6/18/24 | true |
| T3 | before | xb3_decal / 7635339ac8040b01 | 1/8/9 | 2/16/18 | true |
| T3 | before | gfx_kit_emit_T3 / a87fff10cdc8c801 | 2/2/4 | 4/4/8 | true |
| T3 | before | gfx_kit_card_T3 / b46171b682bc813f | 1/23/24 | 1/23/24 | false |
| T3 | before | gfx_kit_l2_T3 / d3d81a51b66d5410 | 1/23/24 | 1/23/24 | false |
| T3 | before |  / 710fcec73bb0b49e | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 861f25c77978e07f | 0/1/1 | 0/2/2 | true |
| T3 | before |  / bcf78d2a3cb20f13 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / dc85b7c81d26bc64 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / c331f7ed3c48ef26 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 0c4a005d1aa7c3e8 | 0/0/0 | 0/0/0 | true |
| T3 | before |  / f4edf9e5ea6ce8d2 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 404be448610c790f | 0/0/0 | 0/0/0 | true |
| T3 | before |  / eb06109c85d71cbe | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 92f7ddc3a5e81473 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / ca79c363a84e167e | 0/1/1 | 0/2/2 | true |
| T3 | before |  / 05a8b498a2ab9636 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / a2d16040466a5173 | 1/0/1 | 2/0/2 | true |
| T3 | before |  / f578a11ef2d45b34 | 2/1/3 | 4/2/6 | true |
| T3 | before |  / b102f94f81d38e44 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / cec276cb6c413c16 | 0/1/1 | 0/2/2 | true |
| T3 | before |  / a74e2c4ed92776ca | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 7d1644dfff4feb97 | 0/10/10 | 0/20/20 | true |
| T3 | before |  / 9b62688a744221d5 | 2/1/3 | 4/2/6 | true |
| T3 | before |  / 10322e5967859d11 | 2/1/3 | 4/2/6 | true |
| T3 | after | HPSkyEnv / 1ef3b99980839e66 | 0/0/0 | 0/0/0 | true |
| T3 | after | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/2/2 | true |
| T3 | after | PMREMGGXConvolution / c99c1ad9a5f7158e | 0/1/1 | 0/2/2 | true |
| T3 | after |  / aafb8a0ad3cd91ec | 0/9/9 | 0/18/18 | true |
| T3 | after | landuse_ground / c09c02098575c2fd | 0/12/12 | 0/24/24 | true |
| T3 | after | water / bf60805f46e4cbbd | 0/14/14 | 0/28/28 | true |
| T3 | after | water_tb / fe6bfd8e67568a53 | 0/14/14 | 0/28/28 | true |
| T3 | after | roadnet / b026a8ea14fd7240 | 0/11/11 | 0/22/22 | true |
| T3 | after |  / 2fed20b0fbaa1d25 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / d0f97937715097f7 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / b2e64b32c33bad19 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 6fae98d6dbd56470 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / 9cef6e5f4f67c295 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / 7f9620bc67f41764 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / 50c99004aa6a9bcf | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 5633a9033a075a80 | 0/9/9 | 0/18/18 | true |
| T3 | after | hedge_leaf / 9a82d220b3ee4241 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 4aa4fc1370a57099 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / f509c43ce645e764 | 0/10/10 | 0/20/20 | true |
| T3 | after | fabric_mat / 4cce5db35548656b | 0/11/11 | 0/22/22 | true |
| T3 | after | parcel_rail / cf828b276c037e1e | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 5c98fa5ce1e1a6dc | 0/10/10 | 0/20/20 | true |
| T3 | after |  / f586a46a089788f9 | 0/11/11 | 0/22/22 | true |
| T3 | after | qh_flat / ad2a8e7a1ee5386d | 0/9/9 | 0/18/18 | true |
| T3 | after | qh_wood / b877ce0d9fb7830b | 0/10/10 | 0/20/20 | true |
| T3 | after | lm_glass / 0062da67a3b17753 | 0/11/11 | 0/22/22 | true |
| T3 | after | lm_nhahat_portrait / 71cedf15589cca4f | 0/10/10 | 0/20/20 | true |
| T3 | after |  / f21609648babb8aa | 0/11/11 | 0/22/22 | true |
| T3 | after |  / cfa656010da4645a | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 2f11a9ab71a7e168 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / d234a1d4b927c6fa | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 06482512888f1895 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / 158a1f566762023c | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 0f365c7050627d26 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / c4afd452ba3a287f | 0/10/10 | 0/20/20 | true |
| T3 | after |  / d2d5fe1514d38a2d | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 1318036cc9d753be | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 3ad43d5fa634232b | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 5003e29ea7273bda | 0/0/0 | 0/0/0 | true |
| T3 | after |  / db383da9f69c8160 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / bc6e6415118a5986 | 0/0/0 | 0/0/0 | true |
| T3 | after | kit_veh / 0a85785467c05b6e | 0/11/11 | 0/22/22 | true |
| T3 | after | props_car2 / 6ff43f2755d37bfe | 0/9/9 | 0/18/18 | true |
| T3 | after | props_glow / 467edb91e895a219 | 0/9/9 | 0/18/18 | true |
| T3 | after | green / daef41c1baa3a7f7 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 8e0677a78c6af8d5 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / c708242d3a30953a | 0/10/10 | 0/20/20 | true |
| T3 | after |  / e7bb99d507e008c4 | 0/10/10 | 0/20/20 | true |
| T3 | after | kit_props_ped / 62e0913c53d9a77b | 0/11/11 | 0/22/22 | true |
| T3 | after |  / a7a9811a8bc40c1e | 0/11/11 | 0/22/22 | true |
| T3 | after |  / 0b7945b7a31b971b | 0/11/11 | 0/22/22 | true |
| T3 | after |  / 4cc5dbd83402c771 | 0/11/11 | 0/22/22 | true |
| T3 | after |  / f4428dd547be545d | 0/11/11 | 0/22/22 | true |
| T3 | after |  / f56782bcda733eb9 | 0/11/11 | 0/22/22 | true |
| T3 | after |  / ad7160f28d81257d | 0/11/11 | 0/22/22 | true |
| T3 | after |  / 2768a47894ab22a4 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / 81637bb2b8ed6142 | 0/9/9 | 0/18/18 | true |
| T3 | after |  / b28988e86e0c8647 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 20c16906e34729d3 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 2f9cac1fe8b8a9de | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 80d7f47546a18072 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 742ee46c8f8c23e7 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 3e0fc1eded1edb32 | 0/1/1 | 0/2/2 | true |
| T3 | after | hp_humanoid / 0ba1d6ec62c4028b | 1/11/12 | 2/22/24 | true |
| T3 | after |  / 07d8ba0d8efe256d | 0/0/0 | 0/0/0 | true |
| T3 | after | kit_veh / 90b0c09cec8767bd | 0/11/11 | 0/22/22 | true |
| T3 | after | XB4H.rain.lightgrid / b683e737866405c4 | 5/1/6 | 10/2/12 | true |
| T3 | after |  / 35dd544cae0296d1 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 934e921029de71fc | 0/1/1 | 0/2/2 | true |
| T3 | after | kit_traffic_walk / 5374e163bb4466ec | 0/11/11 | 0/22/22 | true |
| T3 | after |  / f402e36e82a7216d | 0/0/0 | 0/0/0 | true |
| T3 | after | BakedMaterial.001 / cab87fa3489d3c32 | 2/16/18 | 4/32/36 | true |
| T3 | after |  / f8b2b9d042231152 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 9e0f6697860a0d4f | 0/13/13 | 0/26/26 | true |
| T3 | after |  / 1ba673f29fc7ad86 | 0/13/13 | 0/26/26 | true |
| T3 | after | opera_displays_night / 5d0c54097277a80d | 0/10/10 | 0/20/20 | true |
| T3 | after | GFX2Sky / 1f2829b7cf9c0731 | 0/2/2 | 0/4/4 | true |
| T3 | after |  / bc397f616bc35bd5 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 682f45e06fe102e4 | 0/4/4 | 0/8/8 | true |
| T3 | after |  / 4b3ba84d4c2cfdcf | 0/15/15 | 0/30/30 | true |
| T3 | after | fabric_mat / 0be64c37f0beecf8 | 0/13/13 | 0/26/26 | true |
| T3 | after |  / c0d7185ab2bb8267 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / f713e124b46a298f | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 8edc377758641d03 | 0/11/11 | 0/22/22 | true |
| T3 | after | roadnet / 2f375d20a5e46565 | 0/12/12 | 0/24/24 | true |
| T3 | after | roadnet / 1dc1d11dc15927c5 | 0/12/12 | 0/24/24 | true |
| T3 | after |  / d340f18455f44c7a | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 8c597211a0d9447d | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 90a349fffb1aa466 | 0/11/11 | 0/22/22 | true |
| T3 | after |  / a6079f7ba270c6b3 | 0/2/2 | 0/4/4 | true |
| T3 | after |  / 3caa02e4172bfaf4 | 0/2/2 | 0/4/4 | true |
| T3 | after | landuse_ground / 8db6e9884d3604a3 | 0/12/12 | 0/24/24 | true |
| T3 | after | fabric_mat / 491e01179fde6b88 | 0/12/12 | 0/24/24 | true |
| T3 | after | lm_bronze / 1d8c16236b86d80a | 0/9/9 | 0/18/18 | true |
| T3 | after |  / 30ad8ea415e9d371 | 0/11/11 | 0/22/22 | true |
| T3 | after | lm_ga_sign / 441a15ae22e42c96 | 0/10/10 | 0/20/20 | true |
| T3 | after | lm_museum_zinc / c14f494f80204921 | 0/11/11 | 0/22/22 | true |
| T3 | after | GFX2SkyEnv / 69ab6037a80cdc9e | 0/2/2 | 0/4/4 | true |
| T3 | after |  / 261a4b73bb57a6ed | 0/1/1 | 0/2/2 | true |
| T3 | after |  / c300a4d44942e685 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 5067f28a8eab8feb | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 2b622ed8f8da9ddd | 0/1/1 | 0/2/2 | true |
| T3 | after |  / f573153efbf800cc | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 487f33d22a56e423 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 2914248b76170971 | 0/5/5 | 0/10/10 | true |
| T3 | after |  / dfc0ffa8c16bb4e2 | 0/1/1 | 0/2/2 | true |
| T3 | after | gfx4c-splat / 56d7d9efe81c23b5 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 9f1e1236c9b84ac3 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / ceeefbc22e37b5e4 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / e9e1fed58e910512 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 0ff2db3ae46589e6 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / a8d0f7ed04695d9b | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 9aacf1ab723e1b75 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 86db1f8ab513fe5f | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 53116e0c0ef9a7f6 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 13cecddd6e04eeec | 0/1/1 | 0/2/2 | true |
| T3 | after |  / e80dd9a74c0f0c7a | 0/1/1 | 0/2/2 | true |
| T3 | after |  / d512951ba605525d | 2/1/3 | 4/2/6 | true |
| T3 | after |  / f4887624a1c09b7d | 1/0/1 | 2/0/2 | true |
| T3 | after |  / 887f8c5943800020 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / a9b8c3d5a2f57ab0 | 0/13/13 | 0/26/26 | true |
| T3 | after | X0d.dynres.ao / ddd79adbf684627c | 0/1/1 | 0/2/2 | true |
| T3 | after | X0d.dynres.blur / 9ba0c01867a4cbaf | 0/1/1 | 0/2/2 | true |
| T3 | after | X0d.dynres.comp / 1e50e40258b7c984 | 0/3/3 | 0/6/6 | true |
| T3 | after | X0d.dynres.copy / 8a218f0bb9d07e49 | 0/1/1 | 0/2/2 | true |
| T3 | after | X0d.final.none.lut1 / 490d371bd10e80c9 | 0/2/2 | 0/4/4 | true |
| T3 | after | X0d.final.fxaa.lut1 / 6943382fe5e0d122 | 0/2/2 | 0/4/4 | true |
| T3 | after | X0d.final.none.lut3 / 11629471c8ee103a | 0/4/4 | 0/8/8 | true |
| T3 | after | X0d.final.fxaa.lut3 / 3f50f591d7a59087 | 0/4/4 | 0/8/8 | true |
| T3 | after |  / e73f4d47ed868623 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 106cfb4573569b9f | 0/2/2 | 0/4/4 | true |
| T3 | after |  / 7e1309fb5df8db88 | 0/7/7 | 0/14/14 | true |
| T3 | after |  / 4d7ab240974c87c6 | 0/12/12 | 0/24/24 | true |
| T3 | after |  / c77f06cadfe1b73f | 0/12/12 | 0/24/24 | true |
| T3 | after |  / 25a4cb27188c68bf | 0/12/12 | 0/24/24 | true |
| T3 | after |  / 41367207412ea9e7 | 0/12/12 | 0/24/24 | true |
| T3 | after |  / dbf13c8da8a829bc | 0/12/12 | 0/24/24 | true |
| T3 | after |  / 5b422d68cf6f9771 | 0/9/9 | 0/18/18 | true |
| T3 | after | BakedMaterial.003 / 61a99813ba3c8a97 | 1/16/17 | 2/32/34 | true |
| T3 | after | BakedMaterial.003 / 69ef2ff8462645d0 | 1/16/17 | 2/32/34 | true |
| T3 | after |  / 1f13ac57da4ece54 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 205ab01ba5967935 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 8caf6765adae95b4 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / 5b38690a945442de | 0/0/0 | 0/0/0 | true |
| T3 | after | BakedMaterial.001 / f5b92aadf7975576 | 2/16/18 | 4/32/36 | true |
| T3 | after |  / 209b46d86dd0f265 | 1/1/2 | 2/2/4 | true |
| T3 | after |  / df7a437e83ea1c6a | 0/1/1 | 0/2/2 | true |
| T3 | after |  / e4f86cd6de09cfb3 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 97f9c3911d4c7b66 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 54e7ca5d1909ecdb | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 48e0c4b32ab1f84f | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 3eadde306ab3aa17 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 0b6df49cb9a2cf7c | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 1874ef6ebd0a1f53 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 9c4ea2ff4a8e99c9 | 0/5/5 | 0/10/10 | true |
| T3 | after |  / 5251b67f1bb870f2 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 04d80be3b9e4e5a0 | 0/14/14 | 0/28/28 | true |
| T3 | after | xb3_opaque / f1301fd51dd6d4be | 2/8/10 | 4/16/20 | true |
| T3 | after | xb3_opaque / 483531d3ee76f742 | 2/8/10 | 4/16/20 | true |
| T3 | after | xb3_opaque / 800531ad0bb360e0 | 4/8/12 | 8/16/24 | true |
| T3 | after | xb3_cut / ff9a5c7c10d4d052 | 2/8/10 | 4/16/20 | true |
| T3 | after | xb3_cut / 6cb81c059fa23bbe | 2/8/10 | 4/16/20 | true |
| T3 | after | xb3_cut / 4aef421bf924bd05 | 4/8/12 | 8/16/24 | true |
| T3 | after | xb3_decal / 9eaaf65dc099e18d | 2/7/9 | 4/14/18 | true |
| T3 | after | gfx_kit_emit_T3 / a87fff10cdc8c801 | 2/2/4 | 4/4/8 | true |
| T3 | after | gfx_kit_card_T3 / 5fb237743aa1199e | 2/14/16 | 4/28/32 | true |
| T3 | after | gfx_kit_l2_T3 / fe601090b62efbef | 2/12/14 | 4/24/28 | true |
| T3 | after |  / 710fcec73bb0b49e | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 861f25c77978e07f | 0/1/1 | 0/2/2 | true |
| T3 | after |  / bcf78d2a3cb20f13 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / dc85b7c81d26bc64 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / c331f7ed3c48ef26 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 0c4a005d1aa7c3e8 | 0/0/0 | 0/0/0 | true |
| T3 | after |  / f4edf9e5ea6ce8d2 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 404be448610c790f | 0/0/0 | 0/0/0 | true |
| T3 | after |  / eb06109c85d71cbe | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 92f7ddc3a5e81473 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / ca79c363a84e167e | 0/1/1 | 0/2/2 | true |
| T3 | after |  / 05a8b498a2ab9636 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / a2d16040466a5173 | 1/0/1 | 2/0/2 | true |
| T3 | after |  / f578a11ef2d45b34 | 2/1/3 | 4/2/6 | true |
| T3 | after |  / b102f94f81d38e44 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / cec276cb6c413c16 | 0/1/1 | 0/2/2 | true |
| T3 | after |  / a74e2c4ed92776ca | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 7d1644dfff4feb97 | 0/10/10 | 0/20/20 | true |
| T3 | after |  / 9b62688a744221d5 | 3/0/3 | 6/0/6 | true |
| T3 | after |  / 10322e5967859d11 | 3/0/3 | 6/0/6 | true |
| T2 | before | HPSkyEnv / 1ef3b99980839e66 | 0/0/0 | 0/0/0 | true |
| T2 | before | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/1/1 | true |
| T2 | before | PMREMGGXConvolution / c99c1ad9a5f7158e | 0/1/1 | 0/1/1 | true |
| T2 | before |  / d45821c762126ab3 | 0/8/8 | 0/16/16 | true |
| T2 | before | landuse_ground / 0a3f28086e6db8d3 | 0/11/11 | 0/22/22 | true |
| T2 | before | water / 7b7d84f65f29b1d3 | 0/13/13 | 0/26/26 | true |
| T2 | before | water_tb / cd206d9963f66613 | 0/13/13 | 0/26/26 | true |
| T2 | before | roadnet / f7eb8bf1f8d9d89a | 0/10/10 | 0/20/20 | true |
| T2 | before |  / 6f4f071faeee1c3f | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 7c03fc009591c90f | 0/9/9 | 0/18/18 | true |
| T2 | before |  / a9b7ebfd0c619897 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 533f51c2fd7865e9 | 0/8/8 | 0/16/16 | true |
| T2 | before |  / 1cb0a1d243a96448 | 0/8/8 | 0/16/16 | true |
| T2 | before |  / fe24ab0655cf5039 | 0/8/8 | 0/16/16 | true |
| T2 | before |  / 50c99004aa6a9bcf | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 5c12447c539b8c07 | 0/8/8 | 0/16/16 | true |
| T2 | before | hedge_leaf / 14095b371f5b47c3 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / ad4e3a71ddf3ed19 | 0/8/8 | 0/16/16 | true |
| T2 | before |  / 912a096fea61224b | 0/9/9 | 0/18/18 | true |
| T2 | before | fabric_mat / 342875392c9fdfe9 | 0/10/10 | 0/20/20 | true |
| T2 | before | parcel_rail / 87e8875433b463eb | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 355e810512373c19 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 5d7309642144550f | 0/10/10 | 0/20/20 | true |
| T2 | before | qh_flat / 25a33b885560669e | 0/8/8 | 0/16/16 | true |
| T2 | before | qh_wood / 9959fccdc8d90068 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / ac11bd7da28fbbce | 0/10/10 | 0/20/20 | true |
| T2 | before |  / cfa656010da4645a | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 2f11a9ab71a7e168 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / d234a1d4b927c6fa | 0/1/1 | 0/1/1 | true |
| T2 | before |  / fd7728192aea073b | 0/8/8 | 0/16/16 | true |
| T2 | before |  / 158a1f566762023c | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 8500ab768b204c90 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 4b91ab9e5d4a1f57 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 2bb81d335c4e0046 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 19e4dd146590862a | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 3ad43d5fa634232b | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 5003e29ea7273bda | 0/0/0 | 0/0/0 | true |
| T2 | before |  / db383da9f69c8160 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / bc6e6415118a5986 | 0/0/0 | 0/0/0 | true |
| T2 | before | kit_veh / dbd6916f248dc46a | 0/10/10 | 0/20/20 | true |
| T2 | before | props_car2 / 2b65443a18f63218 | 0/8/8 | 0/16/16 | true |
| T2 | before | props_glow / 175c2ed4fc0d73b2 | 0/8/8 | 0/16/16 | true |
| T2 | before | green / 98a64ca2078ff3ef | 0/9/9 | 0/18/18 | true |
| T2 | before |  / bf3b887c00aad26b | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 7213dad9e647da76 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 29eb9205e59842a1 | 0/9/9 | 0/18/18 | true |
| T2 | before | kit_props_ped / 35b872a5ea732046 | 0/10/10 | 0/20/20 | true |
| T2 | before |  / 55357b4540b7e3ac | 0/10/10 | 0/20/20 | true |
| T2 | before |  / 17ff732f280204a9 | 0/10/10 | 0/20/20 | true |
| T2 | before |  / b4a6b716705c61ea | 0/10/10 | 0/20/20 | true |
| T2 | before |  / 6608e81147c7e19f | 0/10/10 | 0/20/20 | true |
| T2 | before |  / 98a5f94d75a8d454 | 0/10/10 | 0/20/20 | true |
| T2 | before |  / fbcd95e6151b9f40 | 0/10/10 | 0/20/20 | true |
| T2 | before |  / d40e75c9d5d7d355 | 0/8/8 | 0/16/16 | true |
| T2 | before |  / 025453d4d47899a2 | 0/8/8 | 0/16/16 | true |
| T2 | before |  / fb052d75ec948f7e | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 36d34e874bd057ce | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 2f9cac1fe8b8a9de | 0/0/0 | 0/0/0 | true |
| T2 | before |  / ccde09e694007b19 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / a45632bcc204a451 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 3e0fc1eded1edb32 | 0/1/1 | 0/1/1 | true |
| T2 | before | hp_humanoid / 04477d388b232f8e | 1/10/11 | 2/20/22 | true |
| T2 | before |  / 07d8ba0d8efe256d | 0/0/0 | 0/0/0 | true |
| T2 | before | kit_veh / 9ccf4a5c9ae2d400 | 0/10/10 | 0/20/20 | true |
| T2 | before | XB4H.rain.lightgrid / b683e737866405c4 | 5/1/6 | 5/1/6 | true |
| T2 | before |  / 35dd544cae0296d1 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 934e921029de71fc | 0/1/1 | 0/1/1 | true |
| T2 | before | kit_traffic_walk / ccf08e1a10859841 | 0/10/10 | 0/20/20 | true |
| T2 | before |  / f402e36e82a7216d | 0/0/0 | 0/0/0 | true |
| T2 | before | BakedMaterial.001 / 0a4766f982761b06 | 2/15/17 | 4/30/34 | true |
| T2 | before |  / f8b2b9d042231152 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 462d65185207c7bb | 0/12/12 | 0/24/24 | true |
| T2 | before |  / d1a92e3632c06412 | 0/12/12 | 0/24/24 | true |
| T2 | before | opera_displays_night / f7b0709942645c78 | 0/9/9 | 0/18/18 | true |
| T2 | before | GFX2Sky / 6761818358c531ec | 0/2/2 | 0/4/4 | true |
| T2 | before |  / bc397f616bc35bd5 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 682f45e06fe102e4 | 0/4/4 | 0/4/4 | true |
| T2 | before |  / eecf8faea9f6c8d4 | 0/14/14 | 0/28/28 | true |
| T2 | before | fabric_mat / 0587ce09ab677f1a | 0/12/12 | 0/24/24 | true |
| T2 | before |  / c0d7185ab2bb8267 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 067105fc9fa6f878 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / dc7dbd6ba5b35ca6 | 0/10/10 | 0/20/20 | true |
| T2 | before | roadnet / bf801b2c8ced89aa | 0/11/11 | 0/22/22 | true |
| T2 | before | roadnet / 289159919772a257 | 0/11/11 | 0/22/22 | true |
| T2 | before |  / da76fdc7945a3c20 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 8c597211a0d9447d | 0/1/1 | 0/1/1 | true |
| T2 | before |  / fbc61899c406cf14 | 0/10/10 | 0/20/20 | true |
| T2 | before |  / a6079f7ba270c6b3 | 0/2/2 | 0/2/2 | true |
| T2 | before |  / 3caa02e4172bfaf4 | 0/2/2 | 0/2/2 | true |
| T2 | before | landuse_ground / f3223ca21d86ffff | 0/11/11 | 0/22/22 | true |
| T2 | before | fabric_mat / bbd7169f02212e2c | 0/11/11 | 0/22/22 | true |
| T2 | before | lm_glass / 38316d3e7348a7fb | 0/10/10 | 0/20/20 | true |
| T2 | before | lm_nhahat_portrait / 57375a7f7335186f | 0/9/9 | 0/18/18 | true |
| T2 | before | lm_bronze / 79ce30533edcaf0c | 0/8/8 | 0/16/16 | true |
| T2 | before |  / 4fe735d31faf83d3 | 0/10/10 | 0/20/20 | true |
| T2 | before | lm_ga_sign / f566b6b27f0e5b04 | 0/9/9 | 0/18/18 | true |
| T2 | before | lm_museum_zinc / 7139ed17c28951b7 | 0/10/10 | 0/20/20 | true |
| T2 | before | GFX2SkyEnv / e4ab1ee316718408 | 0/2/2 | 0/4/4 | true |
| T2 | before |  / 261a4b73bb57a6ed | 0/1/1 | 0/1/1 | true |
| T2 | before |  / c300a4d44942e685 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 5067f28a8eab8feb | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 2b622ed8f8da9ddd | 0/1/1 | 0/1/1 | true |
| T2 | before |  / f573153efbf800cc | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 487f33d22a56e423 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 2914248b76170971 | 0/5/5 | 0/5/5 | true |
| T2 | before |  / dfc0ffa8c16bb4e2 | 0/1/1 | 0/1/1 | true |
| T2 | before | gfx4c-splat / 56d7d9efe81c23b5 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 9f1e1236c9b84ac3 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / ceeefbc22e37b5e4 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / e9e1fed58e910512 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 0ff2db3ae46589e6 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / a8d0f7ed04695d9b | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 9aacf1ab723e1b75 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 86db1f8ab513fe5f | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 53116e0c0ef9a7f6 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 13cecddd6e04eeec | 0/1/1 | 0/1/1 | true |
| T2 | before |  / e80dd9a74c0f0c7a | 0/1/1 | 0/1/1 | true |
| T2 | before |  / d512951ba605525d | 2/1/3 | 2/1/3 | true |
| T2 | before |  / f4887624a1c09b7d | 1/0/1 | 1/0/1 | true |
| T2 | before |  / 887f8c5943800020 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 2cf10e03e2773c41 | 0/12/12 | 0/24/24 | true |
| T2 | before | X0d.dynres.ao / 2842cef22af198a8 | 0/1/1 | 0/2/2 | true |
| T2 | before | X0d.dynres.blur / 9ba0c01867a4cbaf | 0/1/1 | 0/1/1 | true |
| T2 | before | X0d.dynres.comp / 1e50e40258b7c984 | 0/3/3 | 0/3/3 | true |
| T2 | before | X0d.dynres.copy / 8a218f0bb9d07e49 | 0/1/1 | 0/1/1 | true |
| T2 | before | X0d.final.none.lut1 / 490d371bd10e80c9 | 0/2/2 | 0/2/2 | true |
| T2 | before | X0d.final.fxaa.lut1 / 6943382fe5e0d122 | 0/2/2 | 0/2/2 | true |
| T2 | before | X0d.final.none.lut3 / 11629471c8ee103a | 0/4/4 | 0/4/4 | true |
| T2 | before | X0d.final.fxaa.lut3 / 3f50f591d7a59087 | 0/4/4 | 0/4/4 | true |
| T2 | before |  / e73f4d47ed868623 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 106cfb4573569b9f | 0/2/2 | 0/2/2 | true |
| T2 | before |  / 7e1309fb5df8db88 | 0/7/7 | 0/7/7 | true |
| T2 | before |  / dd9b6aed73046c92 | 0/11/11 | 0/22/22 | true |
| T2 | before |  / de82f6b2bcf7f9dd | 0/11/11 | 0/22/22 | true |
| T2 | before |  / 17f7869b071157cc | 0/11/11 | 0/22/22 | true |
| T2 | before |  / 3c94d6532e0ea16b | 0/11/11 | 0/22/22 | true |
| T2 | before |  / 331389d42518ea5c | 0/11/11 | 0/22/22 | true |
| T2 | before |  / fed1fe22b2d18085 | 0/8/8 | 0/16/16 | true |
| T2 | before | BakedMaterial.003 / 61f6620ef550aff6 | 1/15/16 | 2/30/32 | true |
| T2 | before | BakedMaterial.003 / 0d2bc4046bd96744 | 1/15/16 | 2/30/32 | true |
| T2 | before |  / 1f13ac57da4ece54 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 205ab01ba5967935 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 8caf6765adae95b4 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / 5b38690a945442de | 0/0/0 | 0/0/0 | true |
| T2 | before | BakedMaterial.001 / 663bbbb7cec89a3c | 2/15/17 | 4/30/34 | true |
| T2 | before |  / 209b46d86dd0f265 | 1/1/2 | 1/1/2 | true |
| T2 | before |  / df7a437e83ea1c6a | 0/1/1 | 0/1/1 | true |
| T2 | before |  / e4f86cd6de09cfb3 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 97f9c3911d4c7b66 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 54e7ca5d1909ecdb | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 48e0c4b32ab1f84f | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 3eadde306ab3aa17 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 0b6df49cb9a2cf7c | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 1874ef6ebd0a1f53 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 9c4ea2ff4a8e99c9 | 0/5/5 | 0/5/5 | true |
| T2 | before |  / 5251b67f1bb870f2 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 56f1ac41e6648622 | 0/13/13 | 0/26/26 | true |
| T2 | before | xb3_opaque / 7cb205d9f20f4577 | 1/8/9 | 2/16/18 | true |
| T2 | before | xb3_opaque / 2c6012bdd0eb4780 | 1/8/9 | 2/16/18 | true |
| T2 | before | xb3_opaque / 6a70934f42b26faa | 3/8/11 | 6/16/22 | true |
| T2 | before | xb3_cut / cf4f530ef27799bf | 1/8/9 | 2/16/18 | true |
| T2 | before | xb3_cut / 3b4591b24e939384 | 1/8/9 | 2/16/18 | true |
| T2 | before | xb3_cut / c93d87a5f83ccb42 | 3/8/11 | 6/16/22 | true |
| T2 | before | xb3_decal / 8e2f40c856f9c8f6 | 1/7/8 | 2/14/16 | true |
| T2 | before | gfx_kit_emit_T2 / a91f5e03eed4acec | 2/2/4 | 4/4/8 | true |
| T2 | before | gfx_kit_card_T2 / ae5c21733a9a3eda | 1/22/23 | 1/22/23 | false |
| T2 | before | gfx_kit_l2_T2 / c78f8da964dd446e | 1/22/23 | 1/22/23 | false |
| T2 | before |  / 710fcec73bb0b49e | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 861f25c77978e07f | 0/1/1 | 0/1/1 | true |
| T2 | before |  / bcf78d2a3cb20f13 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / dc85b7c81d26bc64 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / c331f7ed3c48ef26 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 0c4a005d1aa7c3e8 | 0/0/0 | 0/0/0 | true |
| T2 | before |  / f4edf9e5ea6ce8d2 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 404be448610c790f | 0/0/0 | 0/0/0 | true |
| T2 | before |  / eb06109c85d71cbe | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 92f7ddc3a5e81473 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / ca79c363a84e167e | 0/1/1 | 0/1/1 | true |
| T2 | before |  / 05a8b498a2ab9636 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / a2d16040466a5173 | 1/0/1 | 1/0/1 | true |
| T2 | before |  / f578a11ef2d45b34 | 2/1/3 | 2/1/3 | true |
| T2 | before |  / b102f94f81d38e44 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / cec276cb6c413c16 | 0/1/1 | 0/1/1 | true |
| T2 | before |  / db008bb0b206bee1 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / d1148c4fd2f58fe7 | 0/9/9 | 0/18/18 | true |
| T2 | before |  / 9a27d638c10deb7a | 2/1/3 | 2/1/3 | true |
| T2 | before |  / d8f27cc3afc4475e | 2/1/3 | 2/1/3 | true |
| T2 | after | HPSkyEnv / 1ef3b99980839e66 | 0/0/0 | 0/0/0 | true |
| T2 | after | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/2/2 | true |
| T2 | after | PMREMGGXConvolution / c99c1ad9a5f7158e | 0/1/1 | 0/2/2 | true |
| T2 | after |  / d45821c762126ab3 | 0/8/8 | 0/16/16 | true |
| T2 | after | landuse_ground / 0a3f28086e6db8d3 | 0/11/11 | 0/22/22 | true |
| T2 | after | water / 7b7d84f65f29b1d3 | 0/13/13 | 0/26/26 | true |
| T2 | after | water_tb / cd206d9963f66613 | 0/13/13 | 0/26/26 | true |
| T2 | after | roadnet / f7eb8bf1f8d9d89a | 0/10/10 | 0/20/20 | true |
| T2 | after |  / 6f4f071faeee1c3f | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 7c03fc009591c90f | 0/9/9 | 0/18/18 | true |
| T2 | after |  / a9b7ebfd0c619897 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 533f51c2fd7865e9 | 0/8/8 | 0/16/16 | true |
| T2 | after |  / 1cb0a1d243a96448 | 0/8/8 | 0/16/16 | true |
| T2 | after |  / fe24ab0655cf5039 | 0/8/8 | 0/16/16 | true |
| T2 | after |  / 50c99004aa6a9bcf | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 5c12447c539b8c07 | 0/8/8 | 0/16/16 | true |
| T2 | after | hedge_leaf / 14095b371f5b47c3 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / ad4e3a71ddf3ed19 | 0/8/8 | 0/16/16 | true |
| T2 | after |  / 912a096fea61224b | 0/9/9 | 0/18/18 | true |
| T2 | after | fabric_mat / 342875392c9fdfe9 | 0/10/10 | 0/20/20 | true |
| T2 | after | parcel_rail / 87e8875433b463eb | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 355e810512373c19 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 5d7309642144550f | 0/10/10 | 0/20/20 | true |
| T2 | after | qh_flat / 25a33b885560669e | 0/8/8 | 0/16/16 | true |
| T2 | after | qh_wood / 9959fccdc8d90068 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / ac11bd7da28fbbce | 0/10/10 | 0/20/20 | true |
| T2 | after |  / cfa656010da4645a | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 2f11a9ab71a7e168 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / d234a1d4b927c6fa | 0/1/1 | 0/2/2 | true |
| T2 | after |  / fd7728192aea073b | 0/8/8 | 0/16/16 | true |
| T2 | after |  / 158a1f566762023c | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 8500ab768b204c90 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 4b91ab9e5d4a1f57 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 2bb81d335c4e0046 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 19e4dd146590862a | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 3ad43d5fa634232b | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 5003e29ea7273bda | 0/0/0 | 0/0/0 | true |
| T2 | after |  / db383da9f69c8160 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / bc6e6415118a5986 | 0/0/0 | 0/0/0 | true |
| T2 | after | kit_veh / dbd6916f248dc46a | 0/10/10 | 0/20/20 | true |
| T2 | after | props_car2 / 2b65443a18f63218 | 0/8/8 | 0/16/16 | true |
| T2 | after | props_glow / 175c2ed4fc0d73b2 | 0/8/8 | 0/16/16 | true |
| T2 | after | green / 98a64ca2078ff3ef | 0/9/9 | 0/18/18 | true |
| T2 | after |  / bf3b887c00aad26b | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 7213dad9e647da76 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 29eb9205e59842a1 | 0/9/9 | 0/18/18 | true |
| T2 | after | kit_props_ped / 35b872a5ea732046 | 0/10/10 | 0/20/20 | true |
| T2 | after |  / 55357b4540b7e3ac | 0/10/10 | 0/20/20 | true |
| T2 | after |  / 17ff732f280204a9 | 0/10/10 | 0/20/20 | true |
| T2 | after |  / b4a6b716705c61ea | 0/10/10 | 0/20/20 | true |
| T2 | after |  / 6608e81147c7e19f | 0/10/10 | 0/20/20 | true |
| T2 | after |  / 98a5f94d75a8d454 | 0/10/10 | 0/20/20 | true |
| T2 | after |  / fbcd95e6151b9f40 | 0/10/10 | 0/20/20 | true |
| T2 | after |  / d40e75c9d5d7d355 | 0/8/8 | 0/16/16 | true |
| T2 | after |  / 025453d4d47899a2 | 0/8/8 | 0/16/16 | true |
| T2 | after |  / fb052d75ec948f7e | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 36d34e874bd057ce | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 2f9cac1fe8b8a9de | 0/0/0 | 0/0/0 | true |
| T2 | after |  / ccde09e694007b19 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / a45632bcc204a451 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 3e0fc1eded1edb32 | 0/1/1 | 0/2/2 | true |
| T2 | after | hp_humanoid / 04477d388b232f8e | 1/10/11 | 2/20/22 | true |
| T2 | after |  / 07d8ba0d8efe256d | 0/0/0 | 0/0/0 | true |
| T2 | after | kit_veh / 9ccf4a5c9ae2d400 | 0/10/10 | 0/20/20 | true |
| T2 | after | XB4H.rain.lightgrid / b683e737866405c4 | 5/1/6 | 10/2/12 | true |
| T2 | after |  / 35dd544cae0296d1 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 934e921029de71fc | 0/1/1 | 0/2/2 | true |
| T2 | after | kit_traffic_walk / ccf08e1a10859841 | 0/10/10 | 0/20/20 | true |
| T2 | after |  / f402e36e82a7216d | 0/0/0 | 0/0/0 | true |
| T2 | after | BakedMaterial.001 / 0a4766f982761b06 | 2/15/17 | 4/30/34 | true |
| T2 | after |  / f8b2b9d042231152 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 462d65185207c7bb | 0/12/12 | 0/24/24 | true |
| T2 | after |  / d1a92e3632c06412 | 0/12/12 | 0/24/24 | true |
| T2 | after | opera_displays_night / f7b0709942645c78 | 0/9/9 | 0/18/18 | true |
| T2 | after | GFX2Sky / 6761818358c531ec | 0/2/2 | 0/4/4 | true |
| T2 | after |  / bc397f616bc35bd5 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 682f45e06fe102e4 | 0/4/4 | 0/8/8 | true |
| T2 | after |  / eecf8faea9f6c8d4 | 0/14/14 | 0/28/28 | true |
| T2 | after | fabric_mat / 0587ce09ab677f1a | 0/12/12 | 0/24/24 | true |
| T2 | after |  / c0d7185ab2bb8267 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 067105fc9fa6f878 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / dc7dbd6ba5b35ca6 | 0/10/10 | 0/20/20 | true |
| T2 | after | roadnet / bf801b2c8ced89aa | 0/11/11 | 0/22/22 | true |
| T2 | after | roadnet / 289159919772a257 | 0/11/11 | 0/22/22 | true |
| T2 | after |  / da76fdc7945a3c20 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 8c597211a0d9447d | 0/1/1 | 0/2/2 | true |
| T2 | after |  / fbc61899c406cf14 | 0/10/10 | 0/20/20 | true |
| T2 | after |  / a6079f7ba270c6b3 | 0/2/2 | 0/4/4 | true |
| T2 | after |  / 3caa02e4172bfaf4 | 0/2/2 | 0/4/4 | true |
| T2 | after | landuse_ground / f3223ca21d86ffff | 0/11/11 | 0/22/22 | true |
| T2 | after | fabric_mat / bbd7169f02212e2c | 0/11/11 | 0/22/22 | true |
| T2 | after | lm_glass / 38316d3e7348a7fb | 0/10/10 | 0/20/20 | true |
| T2 | after | lm_nhahat_portrait / 57375a7f7335186f | 0/9/9 | 0/18/18 | true |
| T2 | after | lm_bronze / 79ce30533edcaf0c | 0/8/8 | 0/16/16 | true |
| T2 | after |  / 4fe735d31faf83d3 | 0/10/10 | 0/20/20 | true |
| T2 | after | lm_ga_sign / f566b6b27f0e5b04 | 0/9/9 | 0/18/18 | true |
| T2 | after | lm_museum_zinc / 7139ed17c28951b7 | 0/10/10 | 0/20/20 | true |
| T2 | after | GFX2SkyEnv / e4ab1ee316718408 | 0/2/2 | 0/4/4 | true |
| T2 | after |  / 261a4b73bb57a6ed | 0/1/1 | 0/2/2 | true |
| T2 | after |  / c300a4d44942e685 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 5067f28a8eab8feb | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 2b622ed8f8da9ddd | 0/1/1 | 0/2/2 | true |
| T2 | after |  / f573153efbf800cc | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 487f33d22a56e423 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 2914248b76170971 | 0/5/5 | 0/10/10 | true |
| T2 | after |  / dfc0ffa8c16bb4e2 | 0/1/1 | 0/2/2 | true |
| T2 | after | kit_veh / 98e7fa2c2c543870 | 0/10/10 | 0/20/20 | true |
| T2 | after | BakedMaterial.001 / 663bbbb7cec89a3c | 2/15/17 | 4/30/34 | true |
| T2 | after | qh_flat / 9ef9b0e861ad7eab | 0/8/8 | 0/16/16 | true |
| T2 | after | qh_flat / d47ea500a87ef8cd | 0/8/8 | 0/16/16 | true |
| T2 | after | qh_wood / f1ab7a9c8a8e9878 | 0/9/9 | 0/18/18 | true |
| T2 | after | qh_wood / 8fb25c2dbdfa0caf | 0/9/9 | 0/18/18 | true |
| T2 | after | qh_flowers / 192009211fcb5787 | 0/9/9 | 0/18/18 | true |
| T2 | after | qh_flowers / 8b12abb3e24d9f65 | 0/9/9 | 0/18/18 | true |
| T2 | after | lm_dn_atlas / ca4d5ce06e3975e0 | 0/9/9 | 0/18/18 | true |
| T2 | after | lm_dn_atlas / d8571dac9bbe31bc | 0/9/9 | 0/18/18 | true |
| T2 | after | lm_glass / 81c9f33208efd246 | 0/10/10 | 0/20/20 | true |
| T2 | after | lm_nhahat_portrait / d83b457bd58f38d2 | 0/9/9 | 0/18/18 | true |
| T2 | after | lm_bronze / 38e4c6ce15d7532f | 0/8/8 | 0/16/16 | true |
| T2 | after | lm_museum_zinc / 002a6b0f2ef80db7 | 0/10/10 | 0/20/20 | true |
| T2 | after | gfx4c-splat / 56d7d9efe81c23b5 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 9f1e1236c9b84ac3 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / ceeefbc22e37b5e4 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / e9e1fed58e910512 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 0ff2db3ae46589e6 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / a8d0f7ed04695d9b | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 9aacf1ab723e1b75 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 86db1f8ab513fe5f | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 53116e0c0ef9a7f6 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 13cecddd6e04eeec | 0/1/1 | 0/2/2 | true |
| T2 | after |  / e80dd9a74c0f0c7a | 0/1/1 | 0/2/2 | true |
| T2 | after |  / d512951ba605525d | 2/1/3 | 4/2/6 | true |
| T2 | after |  / f4887624a1c09b7d | 1/0/1 | 2/0/2 | true |
| T2 | after |  / 887f8c5943800020 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 2cf10e03e2773c41 | 0/12/12 | 0/24/24 | true |
| T2 | after | X0d.dynres.ao / 2842cef22af198a8 | 0/1/1 | 0/2/2 | true |
| T2 | after | X0d.dynres.blur / 9ba0c01867a4cbaf | 0/1/1 | 0/2/2 | true |
| T2 | after | X0d.dynres.comp / 1e50e40258b7c984 | 0/3/3 | 0/6/6 | true |
| T2 | after | X0d.dynres.copy / 8a218f0bb9d07e49 | 0/1/1 | 0/2/2 | true |
| T2 | after | X0d.final.none.lut1 / 490d371bd10e80c9 | 0/2/2 | 0/4/4 | true |
| T2 | after | X0d.final.fxaa.lut1 / 6943382fe5e0d122 | 0/2/2 | 0/4/4 | true |
| T2 | after | X0d.final.none.lut3 / 11629471c8ee103a | 0/4/4 | 0/8/8 | true |
| T2 | after | X0d.final.fxaa.lut3 / 3f50f591d7a59087 | 0/4/4 | 0/8/8 | true |
| T2 | after |  / e73f4d47ed868623 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 106cfb4573569b9f | 0/2/2 | 0/4/4 | true |
| T2 | after |  / 7e1309fb5df8db88 | 0/7/7 | 0/14/14 | true |
| T2 | after |  / dd9b6aed73046c92 | 0/11/11 | 0/22/22 | true |
| T2 | after |  / de82f6b2bcf7f9dd | 0/11/11 | 0/22/22 | true |
| T2 | after |  / 17f7869b071157cc | 0/11/11 | 0/22/22 | true |
| T2 | after |  / 3c94d6532e0ea16b | 0/11/11 | 0/22/22 | true |
| T2 | after |  / 331389d42518ea5c | 0/11/11 | 0/22/22 | true |
| T2 | after |  / fed1fe22b2d18085 | 0/8/8 | 0/16/16 | true |
| T2 | after | BakedMaterial.003 / 61f6620ef550aff6 | 1/15/16 | 2/30/32 | true |
| T2 | after | BakedMaterial.003 / 0d2bc4046bd96744 | 1/15/16 | 2/30/32 | true |
| T2 | after |  / 1f13ac57da4ece54 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 205ab01ba5967935 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 8caf6765adae95b4 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 5b38690a945442de | 0/0/0 | 0/0/0 | true |
| T2 | after |  / 209b46d86dd0f265 | 1/1/2 | 2/2/4 | true |
| T2 | after |  / df7a437e83ea1c6a | 0/1/1 | 0/2/2 | true |
| T2 | after |  / e4f86cd6de09cfb3 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 97f9c3911d4c7b66 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 54e7ca5d1909ecdb | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 48e0c4b32ab1f84f | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 3eadde306ab3aa17 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 0b6df49cb9a2cf7c | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 1874ef6ebd0a1f53 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 9c4ea2ff4a8e99c9 | 0/5/5 | 0/10/10 | true |
| T2 | after |  / 5251b67f1bb870f2 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 56f1ac41e6648622 | 0/13/13 | 0/26/26 | true |
| T2 | after | xb3_opaque / fa95f8e07bb90252 | 2/7/9 | 4/14/18 | true |
| T2 | after | xb3_opaque / da9babeca953c0f0 | 2/7/9 | 4/14/18 | true |
| T2 | after | xb3_opaque / fabfd34b47e3028a | 4/7/11 | 8/14/22 | true |
| T2 | after | xb3_cut / a09a39d15caeca8b | 2/7/9 | 4/14/18 | true |
| T2 | after | xb3_cut / 5b4bf37c3b9c9d29 | 2/7/9 | 4/14/18 | true |
| T2 | after | xb3_cut / 97fd1871f3a0c50e | 4/7/11 | 8/14/22 | true |
| T2 | after | xb3_decal / dbfd04df48135a0f | 2/6/8 | 4/12/16 | true |
| T2 | after | gfx_kit_emit_T2 / a91f5e03eed4acec | 2/2/4 | 4/4/8 | true |
| T2 | after | gfx_kit_card_T2 / e5edb317d8cd3ce2 | 2/13/15 | 4/26/30 | true |
| T2 | after | gfx_kit_l2_T2 / 2ecaba230e9bb777 | 2/11/13 | 4/22/26 | true |
| T2 | after |  / 710fcec73bb0b49e | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 861f25c77978e07f | 0/1/1 | 0/2/2 | true |
| T2 | after |  / bcf78d2a3cb20f13 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / dc85b7c81d26bc64 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / c331f7ed3c48ef26 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 0c4a005d1aa7c3e8 | 0/0/0 | 0/0/0 | true |
| T2 | after |  / f4edf9e5ea6ce8d2 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 404be448610c790f | 0/0/0 | 0/0/0 | true |
| T2 | after |  / eb06109c85d71cbe | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 92f7ddc3a5e81473 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / ca79c363a84e167e | 0/1/1 | 0/2/2 | true |
| T2 | after |  / 05a8b498a2ab9636 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / a2d16040466a5173 | 1/0/1 | 2/0/2 | true |
| T2 | after |  / f578a11ef2d45b34 | 2/1/3 | 4/2/6 | true |
| T2 | after |  / b102f94f81d38e44 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / cec276cb6c413c16 | 0/1/1 | 0/2/2 | true |
| T2 | after |  / db008bb0b206bee1 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / d1148c4fd2f58fe7 | 0/9/9 | 0/18/18 | true |
| T2 | after |  / 9a27d638c10deb7a | 3/0/3 | 3/0/3 | true |
| T2 | after |  / d8f27cc3afc4475e | 3/0/3 | 3/0/3 | true |
| T2M | before | HPSkyEnv / 1ef3b99980839e66 | 0/0/0 | 0/0/0 | true |
| T2M | before | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/1/1 | true |
| T2M | before | PMREMGGXConvolution / d2ef4af8fad5d298 | 0/1/1 | 0/2/2 | true |
| T2M | before |  / 327e987595040d84 | 0/6/6 | 0/12/12 | true |
| T2M | before | landuse_ground / 0051aecfb1614b8d | 0/9/9 | 0/18/18 | true |
| T2M | before | water / 95bde792e03d779b | 0/11/11 | 0/22/22 | true |
| T2M | before | water_tb / 840f2d459137b768 | 0/11/11 | 0/22/22 | true |
| T2M | before | roadnet / 5371d3ca115871e4 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / f81fca287f7851b8 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 9610701c28b52ecd | 0/7/7 | 0/14/14 | true |
| T2M | before |  / c64e50ca174fc43b | 0/7/7 | 0/14/14 | true |
| T2M | before |  / f41bec138f35db32 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / a826487a313b5830 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / 87804adaee56002b | 0/6/6 | 0/12/12 | true |
| T2M | before |  / 50c99004aa6a9bcf | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 59f5502a61d261a1 | 0/6/6 | 0/12/12 | true |
| T2M | before | hedge_leaf / c7faa35e90cafb17 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 6c4d3ad12e5e0f23 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / e0340ce3947871dd | 0/7/7 | 0/14/14 | true |
| T2M | before | fabric_mat / 2b980d7fc3ab7997 | 0/8/8 | 0/16/16 | true |
| T2M | before | parcel_rail / 3d34a6f8ceddc626 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 571a58b01b56ac6c | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 8ba6bf3c9e51446f | 0/8/8 | 0/16/16 | true |
| T2M | before | qh_flat / 2789b976fb5e2b4b | 0/6/6 | 0/12/12 | true |
| T2M | before | qh_wood / 9f25776995b65553 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 544600a5d570f3c4 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / cfa656010da4645a | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 2f11a9ab71a7e168 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / d234a1d4b927c6fa | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 983dc9dc5799d9f7 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / 158a1f566762023c | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 036f125b32969888 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 8b75b54f169616f9 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / faca60538447a1b1 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / a73d0029150ccf49 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 5003e29ea7273bda | 0/0/0 | 0/0/0 | true |
| T2M | before |  / db383da9f69c8160 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / bc6e6415118a5986 | 0/0/0 | 0/0/0 | true |
| T2M | before | kit_veh / 63a8f561f3cec997 | 0/6/6 | 0/12/12 | true |
| T2M | before | props_car2 / 0bf4b260bd948191 | 0/6/6 | 0/12/12 | true |
| T2M | before | props_glow / f7810e917091c3b9 | 0/6/6 | 0/12/12 | true |
| T2M | before | green / 1ac920a256ae59fe | 0/7/7 | 0/14/14 | true |
| T2M | before |  / c0b9c07819d9a019 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / e8199fc19523f00f | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 2863cdfddcabea81 | 0/7/7 | 0/14/14 | true |
| T2M | before | kit_props_ped / 00902b0d693edcf5 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / 5892bcb2f7b84812 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / a1910a0b878a194f | 0/8/8 | 0/16/16 | true |
| T2M | before |  / 6d2e636dbfd9ec33 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / 30026910bb1b5f1c | 0/8/8 | 0/16/16 | true |
| T2M | before |  / 5964a01356bf9a8c | 0/8/8 | 0/16/16 | true |
| T2M | before |  / b27cbf522ebc5991 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / 6f2a4099ad5b8f07 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / baf2d76a3463f6e6 | 0/6/6 | 0/12/12 | true |
| T2M | before |  / 84f5f9c6cf3e5cfa | 0/7/7 | 0/14/14 | true |
| T2M | before |  / eba1fdde3d1e5ac8 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 2f9cac1fe8b8a9de | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 1e8f202ae5a93046 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / d79aab70bee8646a | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 3e0fc1eded1edb32 | 0/1/1 | 0/1/1 | true |
| T2M | before | hp_humanoid / 5ccb4909b43f951d | 1/6/7 | 2/12/14 | true |
| T2M | before |  / 07d8ba0d8efe256d | 0/0/0 | 0/0/0 | true |
| T2M | before | kit_veh / 104f9779f5045389 | 0/6/6 | 0/12/12 | true |
| T2M | before | XB4H.rain.lightgrid / b683e737866405c4 | 4/1/5 | 8/2/10 | true |
| T2M | before |  / 35dd544cae0296d1 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 934e921029de71fc | 0/1/1 | 0/1/1 | true |
| T2M | before | kit_traffic_walk / 53ecd2d5ead9537f | 0/6/6 | 0/12/12 | true |
| T2M | before |  / f402e36e82a7216d | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 874f3ebc0176ed62 | 2/8/10 | 4/16/20 | true |
| T2M | before |  / f8b2b9d042231152 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 8aaf2b7ade2359ee | 0/10/10 | 0/20/20 | true |
| T2M | before |  / 17fa16dddb118855 | 0/10/10 | 0/20/20 | true |
| T2M | before | opera_displays_night / 4c0bf09d5f4c0aef | 0/7/7 | 0/14/14 | true |
| T2M | before | GFX2Sky / 389f00c56385ef84 | 0/2/2 | 0/4/4 | true |
| T2M | before |  / bc397f616bc35bd5 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / a9ecb544505693af | 0/11/11 | 0/22/22 | true |
| T2M | before | fabric_mat / 8c9fb75bdfc5e6a7 | 0/10/10 | 0/20/20 | true |
| T2M | before |  / c0d7185ab2bb8267 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 8ec8d9fcedb85032 | 0/7/7 | 0/14/14 | true |
| T2M | before |  / a30faf7c9b4f6089 | 0/8/8 | 0/16/16 | true |
| T2M | before | roadnet / 64585601a33199e8 | 0/9/9 | 0/18/18 | true |
| T2M | before | roadnet / 2e723a9452647920 | 0/9/9 | 0/18/18 | true |
| T2M | before |  / 990e270f2c29886f | 0/7/7 | 0/14/14 | true |
| T2M | before |  / 8c597211a0d9447d | 0/1/1 | 0/1/1 | true |
| T2M | before |  / c790d2b869443cc0 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / a6079f7ba270c6b3 | 0/2/2 | 0/2/2 | true |
| T2M | before |  / 3caa02e4172bfaf4 | 0/2/2 | 0/2/2 | true |
| T2M | before | landuse_ground / 8a43a61924c746a3 | 0/9/9 | 0/18/18 | true |
| T2M | before | fabric_mat / 021487b7c7afac91 | 0/9/9 | 0/18/18 | true |
| T2M | before | lm_glass / e6a83ce5672d3aef | 0/8/8 | 0/16/16 | true |
| T2M | before | lm_nhahat_portrait / 42fa2eeb659d7df8 | 0/7/7 | 0/14/14 | true |
| T2M | before | lm_bronze / 286c7943703ea0ac | 0/6/6 | 0/12/12 | true |
| T2M | before |  / 90ca69b1fd4a236a | 0/8/8 | 0/16/16 | true |
| T2M | before | lm_ga_sign / ef581799ad5b3aa6 | 0/7/7 | 0/14/14 | true |
| T2M | before | lm_museum_zinc / 4609fdf8953487a1 | 0/8/8 | 0/16/16 | true |
| T2M | before | GFX2SkyEnv / 7269c2b46a31e4d8 | 0/2/2 | 0/4/4 | true |
| T2M | before | kit_veh / 2a3d0c2bb9c12da3 | 0/6/6 | 0/12/12 | true |
| T2M | before | qh_flat / 6a7b8b9c0e37abad | 0/6/6 | 0/12/12 | true |
| T2M | before | qh_flat / 0289269d4ddc3f0c | 0/6/6 | 0/12/12 | true |
| T2M | before | qh_wood / 91f2b3b8dbd800a3 | 0/7/7 | 0/14/14 | true |
| T2M | before | qh_wood / b3e286440ff65515 | 0/7/7 | 0/14/14 | true |
| T2M | before | qh_flowers / 502048a4dc6c268e | 0/7/7 | 0/14/14 | true |
| T2M | before | qh_flowers / 63f944379046a438 | 0/7/7 | 0/14/14 | true |
| T2M | before | lm_dn_atlas / e6bb6c6e83b4754d | 0/7/7 | 0/14/14 | true |
| T2M | before | lm_dn_atlas / 38bc2af4990a8ae8 | 0/7/7 | 0/14/14 | true |
| T2M | before | lm_glass / be242c418c082c7f | 0/8/8 | 0/16/16 | true |
| T2M | before | lm_nhahat_portrait / 50dd9ffe7cb3a12a | 0/7/7 | 0/14/14 | true |
| T2M | before | lm_bronze / 5fcb7ec8693aa7f0 | 0/6/6 | 0/12/12 | true |
| T2M | before | lm_museum_zinc / 057c1844dc9cc411 | 0/8/8 | 0/16/16 | true |
| T2M | before |  / cdb83c8725c26ebb | 0/6/6 | 0/12/12 | true |
| T2M | before | BakedMaterial.003 / d03f32fd71e923e2 | 1/13/14 | 2/26/28 | true |
| T2M | before | BakedMaterial.003 / 5ad8b082d15c402b | 1/13/14 | 2/26/28 | true |
| T2M | before |  / bcf78d2a3cb20f13 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / dc85b7c81d26bc64 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 0c4a005d1aa7c3e8 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 710fcec73bb0b49e | 0/1/1 | 0/1/1 | true |
| T2M | before |  / f4edf9e5ea6ce8d2 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 404be448610c790f | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 861f25c77978e07f | 0/1/1 | 0/1/1 | true |
| T2M | before |  / cec276cb6c413c16 | 0/1/1 | 0/1/1 | true |
| T2M | before | gfx4c-splat / 17bdb4f681e1a958 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 0ff2db3ae46589e6 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / ceeefbc22e37b5e4 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / e9e1fed58e910512 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 9f1e1236c9b84ac3 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / e80dd9a74c0f0c7a | 0/1/1 | 0/1/1 | true |
| T2M | before |  / d775f56dd8ad4f2e | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 9aacf1ab723e1b75 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 53116e0c0ef9a7f6 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / bb69241293eadc17 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / b17bb13fd556068c | 0/10/10 | 0/20/20 | true |
| T2M | before | X0d.dynres.copy / 5e662cbd00fa70b9 | 0/1/1 | 0/1/1 | true |
| T2M | before | X0d.final.fxaa.lut1 / aa11c532531de381 | 0/2/2 | 0/2/2 | true |
| T2M | before | X0d.final.none.lut1 / 2038afe8d355f198 | 0/2/2 | 0/2/2 | true |
| T2M | before |  / e73f4d47ed868623 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 5747f39ed1955b4d | 0/7/7 | 0/7/7 | true |
| T2M | before |  / 8a4507c310227b6e | 0/9/9 | 0/18/18 | true |
| T2M | before |  / 45bd4d0475189803 | 0/9/9 | 0/18/18 | true |
| T2M | before |  / f13407e21e4d810b | 0/9/9 | 0/18/18 | true |
| T2M | before |  / 66250e81f926b72e | 0/9/9 | 0/18/18 | true |
| T2M | before |  / c6b8d1b154a17f46 | 0/9/9 | 0/18/18 | true |
| T2M | before |  / 205ab01ba5967935 | 0/1/1 | 0/1/1 | true |
| T2M | before |  / 5b38690a945442de | 0/0/0 | 0/0/0 | true |
| T2M | before |  / df7a437e83ea1c6a | 0/1/1 | 0/1/1 | true |
| T2M | before |  / e4f86cd6de09cfb3 | 0/1/1 | 0/1/1 | true |
| T2M | before | xb3_opaque / 7454158e6c57dbad | 1/6/7 | 2/12/14 | true |
| T2M | before | xb3_opaque / 82735af6bb5aeb4a | 1/6/7 | 2/12/14 | true |
| T2M | before | xb3_opaque / 39508b0e3d1b3f0b | 3/6/9 | 6/12/18 | true |
| T2M | before | xb3_cut / 238a1c3b58867335 | 1/6/7 | 2/12/14 | true |
| T2M | before | xb3_cut / 289c14a57450387d | 1/6/7 | 2/12/14 | true |
| T2M | before | xb3_cut / 75256eeff08c28f1 | 3/6/9 | 6/12/18 | true |
| T2M | before | xb3_decal / 16ac20ccb59f0c0b | 1/5/6 | 2/10/12 | true |
| T2M | before | gfx_kit_emit_T2M / 1abf738c2b95d720 | 2/2/4 | 4/4/8 | true |
| T2M | before | gfx_kit_card_T2M / 09e94c42a25ba3e6 | 1/20/21 | 1/20/21 | false |
| T2M | before | gfx_kit_l2_T2M / 1199c3825b3dfcd9 | 1/20/21 | 1/20/21 | false |
| T2M | before |  / 7eb4c687fa2d2ee7 | 0/0/0 | 0/0/0 | true |
| T2M | before |  / 92f7ddc3a5e81473 | 0/1/1 | 0/1/1 | true |
| T2M | after | HPSkyEnv / 1ef3b99980839e66 | 0/0/0 | 0/0/0 | true |
| T2M | after | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/2/2 | true |
| T2M | after | PMREMGGXConvolution / d2ef4af8fad5d298 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 327e987595040d84 | 0/6/6 | 0/12/12 | true |
| T2M | after | landuse_ground / 0051aecfb1614b8d | 0/9/9 | 0/18/18 | true |
| T2M | after | water / 95bde792e03d779b | 0/11/11 | 0/22/22 | true |
| T2M | after | water_tb / 840f2d459137b768 | 0/11/11 | 0/22/22 | true |
| T2M | after | roadnet / 5371d3ca115871e4 | 0/8/8 | 0/16/16 | true |
| T2M | after |  / f81fca287f7851b8 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 9610701c28b52ecd | 0/7/7 | 0/14/14 | true |
| T2M | after |  / c64e50ca174fc43b | 0/7/7 | 0/14/14 | true |
| T2M | after |  / f41bec138f35db32 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / a826487a313b5830 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / 87804adaee56002b | 0/6/6 | 0/12/12 | true |
| T2M | after |  / 50c99004aa6a9bcf | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 59f5502a61d261a1 | 0/6/6 | 0/12/12 | true |
| T2M | after | hedge_leaf / c7faa35e90cafb17 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 6c4d3ad12e5e0f23 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / e0340ce3947871dd | 0/7/7 | 0/14/14 | true |
| T2M | after | fabric_mat / 2b980d7fc3ab7997 | 0/8/8 | 0/16/16 | true |
| T2M | after | parcel_rail / 3d34a6f8ceddc626 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 571a58b01b56ac6c | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 8ba6bf3c9e51446f | 0/8/8 | 0/16/16 | true |
| T2M | after | qh_flat / 2789b976fb5e2b4b | 0/6/6 | 0/12/12 | true |
| T2M | after | qh_wood / 9f25776995b65553 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 544600a5d570f3c4 | 0/8/8 | 0/16/16 | true |
| T2M | after |  / cfa656010da4645a | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 2f11a9ab71a7e168 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / d234a1d4b927c6fa | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 983dc9dc5799d9f7 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / 158a1f566762023c | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 036f125b32969888 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 8b75b54f169616f9 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / faca60538447a1b1 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / a73d0029150ccf49 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 5003e29ea7273bda | 0/0/0 | 0/0/0 | true |
| T2M | after |  / db383da9f69c8160 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / bc6e6415118a5986 | 0/0/0 | 0/0/0 | true |
| T2M | after | kit_veh / 63a8f561f3cec997 | 0/6/6 | 0/12/12 | true |
| T2M | after | props_car2 / 0bf4b260bd948191 | 0/6/6 | 0/12/12 | true |
| T2M | after | props_glow / f7810e917091c3b9 | 0/6/6 | 0/12/12 | true |
| T2M | after | green / 1ac920a256ae59fe | 0/7/7 | 0/14/14 | true |
| T2M | after |  / c0b9c07819d9a019 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / e8199fc19523f00f | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 2863cdfddcabea81 | 0/7/7 | 0/14/14 | true |
| T2M | after | kit_props_ped / 00902b0d693edcf5 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / 5892bcb2f7b84812 | 0/8/8 | 0/16/16 | true |
| T2M | after |  / a1910a0b878a194f | 0/8/8 | 0/16/16 | true |
| T2M | after |  / 6d2e636dbfd9ec33 | 0/8/8 | 0/16/16 | true |
| T2M | after |  / 30026910bb1b5f1c | 0/8/8 | 0/16/16 | true |
| T2M | after |  / 5964a01356bf9a8c | 0/8/8 | 0/16/16 | true |
| T2M | after |  / b27cbf522ebc5991 | 0/8/8 | 0/16/16 | true |
| T2M | after |  / 6f2a4099ad5b8f07 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / baf2d76a3463f6e6 | 0/6/6 | 0/12/12 | true |
| T2M | after |  / 84f5f9c6cf3e5cfa | 0/7/7 | 0/14/14 | true |
| T2M | after |  / eba1fdde3d1e5ac8 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 2f9cac1fe8b8a9de | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 1e8f202ae5a93046 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / d79aab70bee8646a | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 3e0fc1eded1edb32 | 0/1/1 | 0/2/2 | true |
| T2M | after | hp_humanoid / 5ccb4909b43f951d | 1/6/7 | 2/12/14 | true |
| T2M | after |  / 07d8ba0d8efe256d | 0/0/0 | 0/0/0 | true |
| T2M | after | kit_veh / 104f9779f5045389 | 0/6/6 | 0/12/12 | true |
| T2M | after | XB4H.rain.lightgrid / b683e737866405c4 | 4/1/5 | 8/2/10 | true |
| T2M | after |  / 35dd544cae0296d1 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 934e921029de71fc | 0/1/1 | 0/2/2 | true |
| T2M | after | kit_traffic_walk / 53ecd2d5ead9537f | 0/6/6 | 0/12/12 | true |
| T2M | after |  / f402e36e82a7216d | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 874f3ebc0176ed62 | 2/8/10 | 4/16/20 | true |
| T2M | after |  / f8b2b9d042231152 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 8aaf2b7ade2359ee | 0/10/10 | 0/20/20 | true |
| T2M | after |  / 17fa16dddb118855 | 0/10/10 | 0/20/20 | true |
| T2M | after | opera_displays_night / 4c0bf09d5f4c0aef | 0/7/7 | 0/14/14 | true |
| T2M | after | GFX2Sky / 389f00c56385ef84 | 0/2/2 | 0/4/4 | true |
| T2M | after |  / bc397f616bc35bd5 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / a9ecb544505693af | 0/11/11 | 0/22/22 | true |
| T2M | after | fabric_mat / 8c9fb75bdfc5e6a7 | 0/10/10 | 0/20/20 | true |
| T2M | after |  / c0d7185ab2bb8267 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 8ec8d9fcedb85032 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / a30faf7c9b4f6089 | 0/8/8 | 0/16/16 | true |
| T2M | after | roadnet / 64585601a33199e8 | 0/9/9 | 0/18/18 | true |
| T2M | after | roadnet / 2e723a9452647920 | 0/9/9 | 0/18/18 | true |
| T2M | after |  / 990e270f2c29886f | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 8c597211a0d9447d | 0/1/1 | 0/2/2 | true |
| T2M | after |  / c790d2b869443cc0 | 0/8/8 | 0/16/16 | true |
| T2M | after |  / a6079f7ba270c6b3 | 0/2/2 | 0/4/4 | true |
| T2M | after |  / 3caa02e4172bfaf4 | 0/2/2 | 0/4/4 | true |
| T2M | after | landuse_ground / 8a43a61924c746a3 | 0/9/9 | 0/18/18 | true |
| T2M | after | fabric_mat / 021487b7c7afac91 | 0/9/9 | 0/18/18 | true |
| T2M | after | lm_glass / e6a83ce5672d3aef | 0/8/8 | 0/16/16 | true |
| T2M | after | lm_nhahat_portrait / 42fa2eeb659d7df8 | 0/7/7 | 0/14/14 | true |
| T2M | after | lm_bronze / 286c7943703ea0ac | 0/6/6 | 0/12/12 | true |
| T2M | after |  / 90ca69b1fd4a236a | 0/8/8 | 0/16/16 | true |
| T2M | after | lm_ga_sign / ef581799ad5b3aa6 | 0/7/7 | 0/14/14 | true |
| T2M | after | lm_museum_zinc / 4609fdf8953487a1 | 0/8/8 | 0/16/16 | true |
| T2M | after | GFX2SkyEnv / 7269c2b46a31e4d8 | 0/2/2 | 0/4/4 | true |
| T2M | after | kit_veh / 2a3d0c2bb9c12da3 | 0/6/6 | 0/12/12 | true |
| T2M | after | qh_flat / 6a7b8b9c0e37abad | 0/6/6 | 0/12/12 | true |
| T2M | after | qh_flat / 0289269d4ddc3f0c | 0/6/6 | 0/12/12 | true |
| T2M | after | qh_wood / 91f2b3b8dbd800a3 | 0/7/7 | 0/14/14 | true |
| T2M | after | qh_wood / b3e286440ff65515 | 0/7/7 | 0/14/14 | true |
| T2M | after | qh_flowers / 502048a4dc6c268e | 0/7/7 | 0/14/14 | true |
| T2M | after | qh_flowers / 63f944379046a438 | 0/7/7 | 0/14/14 | true |
| T2M | after | lm_dn_atlas / e6bb6c6e83b4754d | 0/7/7 | 0/14/14 | true |
| T2M | after | lm_dn_atlas / 38bc2af4990a8ae8 | 0/7/7 | 0/14/14 | true |
| T2M | after | lm_glass / be242c418c082c7f | 0/8/8 | 0/16/16 | true |
| T2M | after | lm_nhahat_portrait / 50dd9ffe7cb3a12a | 0/7/7 | 0/14/14 | true |
| T2M | after | lm_bronze / 5fcb7ec8693aa7f0 | 0/6/6 | 0/12/12 | true |
| T2M | after | lm_museum_zinc / 057c1844dc9cc411 | 0/8/8 | 0/16/16 | true |
| T2M | after | gfx4c-splat / c3d058cbadcc0dd6 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 0ff2db3ae46589e6 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / ceeefbc22e37b5e4 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / e9e1fed58e910512 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 9f1e1236c9b84ac3 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / e80dd9a74c0f0c7a | 0/1/1 | 0/2/2 | true |
| T2M | after |  / d775f56dd8ad4f2e | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 9aacf1ab723e1b75 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 53116e0c0ef9a7f6 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / bb69241293eadc17 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / b17bb13fd556068c | 0/10/10 | 0/20/20 | true |
| T2M | after | X0d.dynres.copy / 97f9c3911d4c7b66 | 0/1/1 | 0/2/2 | true |
| T2M | after | X0d.final.fxaa.lut1 / 5d87a1a8b89432de | 0/2/2 | 0/4/4 | true |
| T2M | after | X0d.final.none.lut1 / 0b5da4e7c2c0bdda | 0/2/2 | 0/4/4 | true |
| T2M | after |  / e73f4d47ed868623 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 1f8196e1a5ad2971 | 0/7/7 | 0/14/14 | true |
| T2M | after |  / 8a4507c310227b6e | 0/9/9 | 0/18/18 | true |
| T2M | after |  / 45bd4d0475189803 | 0/9/9 | 0/18/18 | true |
| T2M | after |  / f13407e21e4d810b | 0/9/9 | 0/18/18 | true |
| T2M | after |  / 66250e81f926b72e | 0/9/9 | 0/18/18 | true |
| T2M | after |  / c6b8d1b154a17f46 | 0/9/9 | 0/18/18 | true |
| T2M | after |  / cdb83c8725c26ebb | 0/6/6 | 0/12/12 | true |
| T2M | after | BakedMaterial.003 / d03f32fd71e923e2 | 1/13/14 | 2/26/28 | true |
| T2M | after | BakedMaterial.003 / 5ad8b082d15c402b | 1/13/14 | 2/26/28 | true |
| T2M | after |  / 205ab01ba5967935 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 5b38690a945442de | 0/0/0 | 0/0/0 | true |
| T2M | after |  / df7a437e83ea1c6a | 0/1/1 | 0/2/2 | true |
| T2M | after |  / e4f86cd6de09cfb3 | 0/1/1 | 0/2/2 | true |
| T2M | after | xb3_opaque / 45f17c5cfae7e00b | 2/5/7 | 4/10/14 | true |
| T2M | after | xb3_opaque / a9b32c2a47c1e223 | 2/5/7 | 4/10/14 | true |
| T2M | after | xb3_opaque / f99fcb72e0f1a462 | 4/5/9 | 8/10/18 | true |
| T2M | after | xb3_cut / 9d78c328cb8c8f1d | 2/5/7 | 4/10/14 | true |
| T2M | after | xb3_cut / fba0d48790a69ccf | 2/5/7 | 4/10/14 | true |
| T2M | after | xb3_cut / 6d46fad10b236f3f | 4/5/9 | 8/10/18 | true |
| T2M | after | xb3_decal / 0d2dd436858d2d03 | 2/4/6 | 4/8/12 | true |
| T2M | after | gfx_kit_emit_T2M / 1abf738c2b95d720 | 2/2/4 | 4/4/8 | true |
| T2M | after | gfx_kit_card_T2M / ccf21c23996d75e5 | 2/13/15 | 4/26/30 | true |
| T2M | after | gfx_kit_l2_T2M / 35b3cdd755ec5d17 | 2/9/11 | 4/18/22 | true |
| T2M | after |  / dc85b7c81d26bc64 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 0c4a005d1aa7c3e8 | 0/0/0 | 0/0/0 | true |
| T2M | after |  / 710fcec73bb0b49e | 0/1/1 | 0/2/2 | true |
| T2M | after |  / f4edf9e5ea6ce8d2 | 0/1/1 | 0/2/2 | true |
| T2M | after |  / 404be448610c790f | 0/0/0 | 0/0/0 | true |
| T2M | after |  / cec276cb6c413c16 | 0/1/1 | 0/2/2 | true |
| T1 | before | PMREMGGXConvolution / d2ef4af8fad5d298 | 0/1/1 | 0/1/1 | true |
| T1 | before | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/1/1 | true |
| T1 | before |  / 3a0b0c243d46adac | 5/5/10 | 10/10/20 | true |
| T1 | before | landuse_ground / ee796d3dbd3d8417 | 5/8/13 | 10/16/26 | true |
| T1 | before | water / 2911c14f3e2bb95b | 5/10/15 | 10/20/30 | true |
| T1 | before | water_tb / 29bcaa8aa7a3a14c | 5/10/15 | 10/20/30 | true |
| T1 | before | roadnet / 696a30931a65bba3 | 5/7/12 | 10/14/24 | true |
| T1 | before |  / 62c4141ba9288f4b | 5/6/11 | 10/12/22 | true |
| T1 | before |  / bfdafb28eadaab7e | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 2e81e193de761b97 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / df00ddc0cca13e8b | 5/5/10 | 10/10/20 | true |
| T1 | before |  / f0305ea0a374c41a | 5/5/10 | 10/10/20 | true |
| T1 | before |  / 2b96f33c038468a9 | 5/5/10 | 10/10/20 | true |
| T1 | before |  / 25b76ea0661dc16c | 0/1/1 | 0/2/2 | true |
| T1 | before | hedge_leaf / 8a87e821222c5e72 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 798d7baf1bc56a27 | 5/5/10 | 10/10/20 | true |
| T1 | before | fabric_mat / 49e8d5340a20e85d | 5/7/12 | 10/14/24 | true |
| T1 | before | parcel_rail / 9ee391d945930283 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 13d171d1def792d3 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / faebc00bd6a88a42 | 5/7/12 | 10/14/24 | true |
| T1 | before | qh_flat / aa4a6cab8124030b | 5/5/10 | 10/10/20 | true |
| T1 | before | qh_wood / c92647811b66bb7a | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 155945c0eb16f1fb | 5/7/12 | 10/14/24 | true |
| T1 | before |  / 46b66d4289de2112 | 0/0/0 | 0/0/0 | true |
| T1 | before |  / 31952c0bcde67690 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / 4b6a174ea2065769 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / 0f51c5d149c1fbf1 | 5/5/10 | 10/10/20 | true |
| T1 | before |  / 14bf76dadd860b39 | 0/0/0 | 0/0/0 | true |
| T1 | before |  / 0e7f4632adcc8bb2 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 39ab55a1908f341c | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 245aa559e384572a | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 63b3ce8d08eeec5e | 5/6/11 | 10/12/22 | true |
| T1 | before |  / e12a2412ea72cfa8 | 0/0/0 | 0/0/0 | true |
| T1 | before |  / 1e30f0d0c08b0001 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / 2ea5f8d4f6ad633f | 0/0/0 | 0/0/0 | true |
| T1 | before | kit_veh / 5cf34ec1d7b5f191 | 5/5/10 | 10/10/20 | true |
| T1 | before | props_car2 / 0f6ac2cab4b45ee9 | 5/5/10 | 10/10/20 | true |
| T1 | before | props_glow / 4e1930b1c5f85d8b | 5/5/10 | 10/10/20 | true |
| T1 | before | green / f0ba4b16d297a8a5 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 33e18453f5e5bd10 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 9ebc7975dc01036f | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 87b454ac21f6715b | 5/6/11 | 10/12/22 | true |
| T1 | before | kit_props_ped / ea93bf1f766c2830 | 5/5/10 | 10/10/20 | true |
| T1 | before |  / 47a866bbb437d9c0 | 5/7/12 | 10/14/24 | true |
| T1 | before |  / ee7f07227b647cf6 | 5/7/12 | 10/14/24 | true |
| T1 | before |  / d37b71ff95d49235 | 5/7/12 | 10/14/24 | true |
| T1 | before |  / bbf2205ff17d411d | 5/7/12 | 10/14/24 | true |
| T1 | before |  / d03e05a69d3ba96c | 5/7/12 | 10/14/24 | true |
| T1 | before |  / a71cc548600df4f7 | 5/7/12 | 10/14/24 | true |
| T1 | before |  / d0aafc5749168c8d | 5/5/10 | 10/10/20 | true |
| T1 | before |  / 865a0afe1cde751e | 5/5/10 | 10/10/20 | true |
| T1 | before |  / fabbbf0de517476a | 5/6/11 | 10/12/22 | true |
| T1 | before |  / dadfd38edc9407fd | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 0d7697cae5e2409d | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 838693969b7bf2e1 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 2dca542be0758f1b | 0/1/1 | 0/2/2 | true |
| T1 | before | hp_humanoid / e33a14cea07fe89c | 6/5/11 | 12/10/22 | true |
| T1 | before |  / 8c5a4899f8bb7ed1 | 0/0/0 | 0/0/0 | true |
| T1 | before | kit_veh / d7959d3f21f78677 | 5/5/10 | 10/10/20 | true |
| T1 | before | XB4H.rain.lightgrid / c887461fabe39f01 | 4/1/5 | 8/2/10 | true |
| T1 | before |  / fb2929908ff14910 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / ceeebe52d5056ade | 0/1/1 | 0/2/2 | true |
| T1 | before | kit_traffic_walk / 98bbee4095d0f67d | 5/5/10 | 10/10/20 | true |
| T1 | before |  / bf4bdd46ce5e6dad | 0/0/0 | 0/0/0 | true |
| T1 | before |  / 386b06c9133f0cb0 | 7/7/14 | 14/14/28 | true |
| T1 | before |  / 141b80ad95b0a381 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / 38fbbebacd7149b1 | 5/9/14 | 10/18/28 | true |
| T1 | before |  / 9153f11446075886 | 5/9/14 | 10/18/28 | true |
| T1 | before | opera_displays_night / e2cbe4040d36969a | 5/6/11 | 10/12/22 | true |
| T1 | before | GFX2Sky / 66cc3bb48bcbd1cc | 0/2/2 | 0/4/4 | true |
| T1 | before |  / 58773717118585c1 | 5/10/15 | 10/20/30 | true |
| T1 | before | fabric_mat / 63a359d2796816ca | 5/9/14 | 10/18/28 | true |
| T1 | before |  / 3a538d51702357b6 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / 0976c0631e3ef172 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / b786a81caa920d38 | 5/7/12 | 10/14/24 | true |
| T1 | before | roadnet / 653a51b2da047b66 | 5/8/13 | 10/16/26 | true |
| T1 | before | roadnet / db1ee754cf2d9cf6 | 5/8/13 | 10/16/26 | true |
| T1 | before |  / 08202dd9057884a0 | 5/6/11 | 10/12/22 | true |
| T1 | before |  / 2279b87daec89580 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / ef5390b504a32ec7 | 5/7/12 | 10/14/24 | true |
| T1 | before |  / 78276350ddded473 | 0/2/2 | 0/4/4 | true |
| T1 | before |  / 10c9bd231f289202 | 0/2/2 | 0/4/4 | true |
| T1 | before | landuse_ground / 83f0c15f037979d1 | 5/8/13 | 10/16/26 | true |
| T1 | before | fabric_mat / d3e81f37d6afc34c | 5/8/13 | 10/16/26 | true |
| T1 | before | lm_glass / e43e87faa8484238 | 5/7/12 | 10/14/24 | true |
| T1 | before | lm_nhahat_portrait / e71b2f60abac24a0 | 5/6/11 | 10/12/22 | true |
| T1 | before | lm_bronze / 9d3ff21151ec89dc | 5/5/10 | 10/10/20 | true |
| T1 | before | lm_ga_sign / 541f4b58df55b98d | 5/6/11 | 10/12/22 | true |
| T1 | before | lm_museum_zinc / 50d689a8b86ee95c | 5/7/12 | 10/14/24 | true |
| T1 | before |  / 5284864052c3aeb3 | 5/7/12 | 10/14/24 | true |
| T1 | before | GFX2SkyEnv / 8727c0458fd92eae | 0/2/2 | 0/4/4 | true |
| T1 | before |  / 010124d609fb90e9 | 5/9/14 | 10/18/28 | true |
| T1 | before | kit_veh / ccb764c97d7729d5 | 5/5/10 | 10/10/20 | true |
| T1 | before | gfx4c-splat / 584d8b07c6d75508 | 0/0/0 | 0/0/0 | true |
| T1 | before | X0d.dynres.copy / 3cf06032a46b2c84 | 0/1/1 | 0/1/1 | true |
| T1 | before | X0d.final.fxaa.lut1 / 49a34ee3fac97774 | 0/2/2 | 0/2/2 | true |
| T1 | before | X0d.final.none.lut1 / d1d705655ae68b07 | 0/2/2 | 0/2/2 | true |
| T1 | before |  / b7d74a22bead54a7 | 0/0/0 | 0/0/0 | true |
| T1 | before |  / 2fde56bb721d36ea | 5/8/13 | 10/16/26 | true |
| T1 | before |  / d69e3f69eb07eaee | 5/8/13 | 10/16/26 | true |
| T1 | before |  / 3c2c35971fb20c1d | 5/8/13 | 10/16/26 | true |
| T1 | before |  / 068f39f02ac102b2 | 5/8/13 | 10/16/26 | true |
| T1 | before |  / 9092e9862bbedc7d | 5/8/13 | 10/16/26 | true |
| T1 | before |  / f617bbfda542a97d | 5/5/10 | 10/10/20 | true |
| T1 | before | BakedMaterial.003 / 887688458ca3dda0 | 6/12/18 | 12/24/36 | true |
| T1 | before | BakedMaterial.003 / 8dc8e5ba73a44d38 | 6/12/18 | 12/24/36 | true |
| T1 | before |  / 9c81ce0729db3dbb | 0/1/1 | 0/2/2 | true |
| T1 | before |  / c009a3b0392cce53 | 0/0/0 | 0/0/0 | true |
| T1 | before |  / c7adca8f78a3da66 | 0/1/1 | 0/2/2 | true |
| T1 | before |  / ce7e3d65bd524ec5 | 0/1/1 | 0/2/2 | true |
| T1 | before | xb3_opaque / 4db1db4c457e3d7e | 1/5/6 | 2/10/12 | true |
| T1 | before | xb3_opaque / 7a797c7e7f5abd12 | 1/5/6 | 2/10/12 | true |
| T1 | before | xb3_opaque / 55e5f6a0f1f9aff1 | 3/5/8 | 6/10/16 | true |
| T1 | before | xb3_decal / 510158a8896f6748 | 1/4/5 | 2/8/10 | true |
| T1 | before | gfx_kit_emit_T1 / fff53af435df6076 | 2/2/4 | 4/4/8 | true |
| T1 | before | gfx_kit_card_T1 / 7eb209f7096ef0dd | 6/19/25 | 6/19/25 | false |
| T1 | before | gfx_kit_l2_T1 / 3afb1cc8a29f14fb | 6/19/25 | 6/19/25 | false |
| T1 | before |  / d10c943c3430339f | 5/6/11 | 10/12/22 | true |
| T1 | after | PMREMGGXConvolution / d2ef4af8fad5d298 | 0/1/1 | 0/1/1 | true |
| T1 | after | CubemapToCubeUV / e833db32d16c68d0 | 0/1/1 | 0/1/1 | true |
| T1 | after |  / 3a0b0c243d46adac | 5/5/10 | 10/10/20 | true |
| T1 | after | landuse_ground / ee796d3dbd3d8417 | 5/8/13 | 10/16/26 | true |
| T1 | after | water / 2911c14f3e2bb95b | 5/10/15 | 10/20/30 | true |
| T1 | after | water_tb / 29bcaa8aa7a3a14c | 5/10/15 | 10/20/30 | true |
| T1 | after | roadnet / 696a30931a65bba3 | 5/7/12 | 10/14/24 | true |
| T1 | after |  / 62c4141ba9288f4b | 5/6/11 | 10/12/22 | true |
| T1 | after |  / bfdafb28eadaab7e | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 2e81e193de761b97 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / df00ddc0cca13e8b | 5/5/10 | 10/10/20 | true |
| T1 | after |  / f0305ea0a374c41a | 5/5/10 | 10/10/20 | true |
| T1 | after |  / 2b96f33c038468a9 | 5/5/10 | 10/10/20 | true |
| T1 | after |  / 25b76ea0661dc16c | 0/1/1 | 0/2/2 | true |
| T1 | after | hedge_leaf / 8a87e821222c5e72 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 798d7baf1bc56a27 | 5/5/10 | 10/10/20 | true |
| T1 | after | fabric_mat / 49e8d5340a20e85d | 5/7/12 | 10/14/24 | true |
| T1 | after | parcel_rail / 9ee391d945930283 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 13d171d1def792d3 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / faebc00bd6a88a42 | 5/7/12 | 10/14/24 | true |
| T1 | after | qh_flat / aa4a6cab8124030b | 5/5/10 | 10/10/20 | true |
| T1 | after | qh_wood / c92647811b66bb7a | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 155945c0eb16f1fb | 5/7/12 | 10/14/24 | true |
| T1 | after |  / 46b66d4289de2112 | 0/0/0 | 0/0/0 | true |
| T1 | after |  / 31952c0bcde67690 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / 4b6a174ea2065769 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / 0f51c5d149c1fbf1 | 5/5/10 | 10/10/20 | true |
| T1 | after |  / 14bf76dadd860b39 | 0/0/0 | 0/0/0 | true |
| T1 | after |  / 0e7f4632adcc8bb2 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 39ab55a1908f341c | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 245aa559e384572a | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 63b3ce8d08eeec5e | 5/6/11 | 10/12/22 | true |
| T1 | after |  / e12a2412ea72cfa8 | 0/0/0 | 0/0/0 | true |
| T1 | after |  / 1e30f0d0c08b0001 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / 2ea5f8d4f6ad633f | 0/0/0 | 0/0/0 | true |
| T1 | after | kit_veh / 5cf34ec1d7b5f191 | 5/5/10 | 10/10/20 | true |
| T1 | after | props_car2 / 0f6ac2cab4b45ee9 | 5/5/10 | 10/10/20 | true |
| T1 | after | props_glow / 4e1930b1c5f85d8b | 5/5/10 | 10/10/20 | true |
| T1 | after | green / f0ba4b16d297a8a5 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 33e18453f5e5bd10 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 9ebc7975dc01036f | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 87b454ac21f6715b | 5/6/11 | 10/12/22 | true |
| T1 | after | kit_props_ped / ea93bf1f766c2830 | 5/5/10 | 10/10/20 | true |
| T1 | after |  / 47a866bbb437d9c0 | 5/7/12 | 10/14/24 | true |
| T1 | after |  / ee7f07227b647cf6 | 5/7/12 | 10/14/24 | true |
| T1 | after |  / d37b71ff95d49235 | 5/7/12 | 10/14/24 | true |
| T1 | after |  / bbf2205ff17d411d | 5/7/12 | 10/14/24 | true |
| T1 | after |  / d03e05a69d3ba96c | 5/7/12 | 10/14/24 | true |
| T1 | after |  / a71cc548600df4f7 | 5/7/12 | 10/14/24 | true |
| T1 | after |  / d0aafc5749168c8d | 5/5/10 | 10/10/20 | true |
| T1 | after |  / 865a0afe1cde751e | 5/5/10 | 10/10/20 | true |
| T1 | after |  / fabbbf0de517476a | 5/6/11 | 10/12/22 | true |
| T1 | after |  / dadfd38edc9407fd | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 0d7697cae5e2409d | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 838693969b7bf2e1 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 2dca542be0758f1b | 0/1/1 | 0/2/2 | true |
| T1 | after | hp_humanoid / e33a14cea07fe89c | 6/5/11 | 12/10/22 | true |
| T1 | after |  / 8c5a4899f8bb7ed1 | 0/0/0 | 0/0/0 | true |
| T1 | after | kit_veh / d7959d3f21f78677 | 5/5/10 | 10/10/20 | true |
| T1 | after | XB4H.rain.lightgrid / c887461fabe39f01 | 4/1/5 | 8/2/10 | true |
| T1 | after |  / fb2929908ff14910 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / ceeebe52d5056ade | 0/1/1 | 0/2/2 | true |
| T1 | after | kit_traffic_walk / 98bbee4095d0f67d | 5/5/10 | 10/10/20 | true |
| T1 | after |  / bf4bdd46ce5e6dad | 0/0/0 | 0/0/0 | true |
| T1 | after |  / 386b06c9133f0cb0 | 7/7/14 | 14/14/28 | true |
| T1 | after |  / 141b80ad95b0a381 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / 38fbbebacd7149b1 | 5/9/14 | 10/18/28 | true |
| T1 | after |  / 9153f11446075886 | 5/9/14 | 10/18/28 | true |
| T1 | after | opera_displays_night / e2cbe4040d36969a | 5/6/11 | 10/12/22 | true |
| T1 | after | GFX2Sky / 66cc3bb48bcbd1cc | 0/2/2 | 0/4/4 | true |
| T1 | after |  / 58773717118585c1 | 5/10/15 | 10/20/30 | true |
| T1 | after | fabric_mat / 63a359d2796816ca | 5/9/14 | 10/18/28 | true |
| T1 | after |  / 3a538d51702357b6 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / 0976c0631e3ef172 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / b786a81caa920d38 | 5/7/12 | 10/14/24 | true |
| T1 | after | roadnet / 653a51b2da047b66 | 5/8/13 | 10/16/26 | true |
| T1 | after | roadnet / db1ee754cf2d9cf6 | 5/8/13 | 10/16/26 | true |
| T1 | after |  / 08202dd9057884a0 | 5/6/11 | 10/12/22 | true |
| T1 | after |  / 2279b87daec89580 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / ef5390b504a32ec7 | 5/7/12 | 10/14/24 | true |
| T1 | after |  / 78276350ddded473 | 0/2/2 | 0/4/4 | true |
| T1 | after |  / 10c9bd231f289202 | 0/2/2 | 0/4/4 | true |
| T1 | after | landuse_ground / 83f0c15f037979d1 | 5/8/13 | 10/16/26 | true |
| T1 | after | fabric_mat / d3e81f37d6afc34c | 5/8/13 | 10/16/26 | true |
| T1 | after | lm_glass / e43e87faa8484238 | 5/7/12 | 10/14/24 | true |
| T1 | after | lm_nhahat_portrait / e71b2f60abac24a0 | 5/6/11 | 10/12/22 | true |
| T1 | after | lm_bronze / 9d3ff21151ec89dc | 5/5/10 | 10/10/20 | true |
| T1 | after |  / 5284864052c3aeb3 | 5/7/12 | 10/14/24 | true |
| T1 | after | lm_ga_sign / 541f4b58df55b98d | 5/6/11 | 10/12/22 | true |
| T1 | after | lm_museum_zinc / 50d689a8b86ee95c | 5/7/12 | 10/14/24 | true |
| T1 | after | GFX2SkyEnv / 8727c0458fd92eae | 0/2/2 | 0/4/4 | true |
| T1 | after |  / 010124d609fb90e9 | 5/9/14 | 10/18/28 | true |
| T1 | after | kit_veh / ccb764c97d7729d5 | 5/5/10 | 10/10/20 | true |
| T1 | after | gfx4c-splat / 08e312291da41057 | 0/0/0 | 0/0/0 | true |
| T1 | after | X0d.dynres.copy / 81cb76790afc4ddf | 0/1/1 | 0/1/1 | true |
| T1 | after | X0d.final.fxaa.lut1 / 6effa3c3418b2a8b | 0/2/2 | 0/2/2 | true |
| T1 | after | X0d.final.none.lut1 / 0d6e85547dadafc3 | 0/2/2 | 0/2/2 | true |
| T1 | after |  / b7d74a22bead54a7 | 0/0/0 | 0/0/0 | true |
| T1 | after |  / 2fde56bb721d36ea | 5/8/13 | 10/16/26 | true |
| T1 | after |  / d69e3f69eb07eaee | 5/8/13 | 10/16/26 | true |
| T1 | after |  / 3c2c35971fb20c1d | 5/8/13 | 10/16/26 | true |
| T1 | after |  / 068f39f02ac102b2 | 5/8/13 | 10/16/26 | true |
| T1 | after |  / 9092e9862bbedc7d | 5/8/13 | 10/16/26 | true |
| T1 | after |  / f617bbfda542a97d | 5/5/10 | 10/10/20 | true |
| T1 | after | BakedMaterial.003 / 887688458ca3dda0 | 6/12/18 | 12/24/36 | true |
| T1 | after | BakedMaterial.003 / 8dc8e5ba73a44d38 | 6/12/18 | 12/24/36 | true |
| T1 | after |  / 9c81ce0729db3dbb | 0/1/1 | 0/2/2 | true |
| T1 | after |  / c009a3b0392cce53 | 0/0/0 | 0/0/0 | true |
| T1 | after |  / c7adca8f78a3da66 | 0/1/1 | 0/2/2 | true |
| T1 | after |  / ce7e3d65bd524ec5 | 0/1/1 | 0/2/2 | true |
| T1 | after | xb3_opaque / 23deaf25c4fc3582 | 2/4/6 | 4/8/12 | true |
| T1 | after | xb3_opaque / 9738ba759f63c8a4 | 2/4/6 | 4/8/12 | true |
| T1 | after | xb3_opaque / 88ad3ab59b04cde6 | 4/4/8 | 8/8/16 | true |
| T1 | after | xb3_decal / a9eb07ac7cb3a3c9 | 2/3/5 | 4/6/10 | true |
| T1 | after | gfx_kit_emit_T1 / fff53af435df6076 | 2/2/4 | 4/4/8 | true |
| T1 | after | gfx_kit_card_T1 / e47e543b0e530100 | 7/12/19 | 14/24/38 | true |
| T1 | after | gfx_kit_l2_T1 / 8a6299ce42661278 | 7/8/15 | 14/16/30 | true |
| T1 | after |  / d10c943c3430339f | 5/6/11 | 10/12/22 | true |

SAMPLER16 {"cap":16,"platform":"d3d11-rtx4060","perProgram":{"card_T3":{"before":{"vertex":1,"fragment":23,"combined":24,"linked":false},"after":{"vertex":2,"fragment":14,"combined":16,"linked":true}},"l2_T3":{"before":{"vertex":1,"fragment":23,"combined":24,"linked":false},"after":{"vertex":2,"fragment":12,"combined":14,"linked":true}},"kit_emit_T3":{"before":{"vertex":2,"fragment":2,"combined":4,"linked":true},"after":{"vertex":2,"fragment":2,"combined":4,"linked":true}},"card_T2":{"before":{"vertex":1,"fragment":22,"combined":23,"linked":false},"after":{"vertex":2,"fragment":13,"combined":15,"linked":true}},"l2_T2":{"before":{"vertex":1,"fragment":22,"combined":23,"linked":false},"after":{"vertex":2,"fragment":11,"combined":13,"linked":true}},"kit_emit_T2":{"before":{"vertex":2,"fragment":2,"combined":4,"linked":true},"after":{"vertex":2,"fragment":2,"combined":4,"linked":true}},"card_T2M":{"before":{"vertex":1,"fragment":20,"combined":21,"linked":false},"after":{"vertex":2,"fragment":13,"combined":15,"linked":true}},"l2_T2M":{"before":{"vertex":1,"fragment":20,"combined":21,"linked":false},"after":{"vertex":2,"fragment":9,"combined":11,"linked":true}},"kit_emit_T2M":{"before":{"vertex":2,"fragment":2,"combined":4,"linked":true},"after":{"vertex":2,"fragment":2,"combined":4,"linked":true}},"card_T1":{"before":{"vertex":6,"fragment":19,"combined":25,"linked":false},"after":{"vertex":7,"fragment":12,"combined":19,"linked":true}},"l2_T1":{"before":{"vertex":6,"fragment":19,"combined":25,"linked":false},"after":{"vertex":7,"fragment":8,"combined":15,"linked":true}},"kit_emit_T1":{"before":{"vertex":2,"fragment":2,"combined":4,"linked":true},"after":{"vertex":2,"fragment":2,"combined":4,"linked":true}}},"banks":{"fullK":{"T3":1,"T2":1,"T2M":2,"T1":2},"kitsOnly":{"T3":4,"T2":4,"T1":4},"class32":{"frag":32,"vert":16,"combined":32,"B":4,"identity":true}},"flagsOffIdentical":false,"pixelDiff":{"flagsOff":{"T3":{"tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","modulesIdentical":true,"cacheKeysIdentical":true,"mainDrawsIdentical":true,"settled":true,"frames":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"noiseDrawsIdentical":true,"identical":true},"T2":{"tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","modulesIdentical":true,"cacheKeysIdentical":true,"mainDrawsIdentical":true,"settled":true,"frames":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"noise":{"identical":false,"diffPixels":11,"maxDelta":1,"bbox":{"x":173,"y":328,"width":971,"height":93}},"noiseDrawsIdentical":true,"identical":false},"T1":{"tier":1,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","modulesIdentical":true,"cacheKeysIdentical":true,"mainDrawsIdentical":true,"settled":true,"frames":{"identical":false,"diffPixels":5,"maxDelta":1,"bbox":{"x":160,"y":6,"width":1045,"height":211}},"noise":{"identical":false,"diffPixels":6,"maxDelta":1,"bbox":{"x":160,"y":6,"width":1045,"height":211}},"noiseDrawsIdentical":true,"identical":false}},"pd1":[{"profile":"T3","view":"c8_day","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":84183,"maxDelta":159,"bbox":{"x":0,"y":277,"width":1280,"height":443}},"noise":{"identical":false,"diffPixels":81246,"maxDelta":134,"bbox":{"x":0,"y":75,"width":1280,"height":644}},"callsDelta":-5,"programsDelta":0,"pass":false},{"profile":"T3","view":"kit_dense_day","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":48,"maxDelta":89,"bbox":{"x":6,"y":362,"width":777,"height":75}},"noise":{"identical":false,"diffPixels":48,"maxDelta":89,"bbox":{"x":6,"y":362,"width":777,"height":75}},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T3","view":"street_day","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":5418,"maxDelta":147,"bbox":{"x":30,"y":360,"width":1250,"height":347}},"noise":{"identical":false,"diffPixels":6789,"maxDelta":147,"bbox":{"x":1,"y":4,"width":1279,"height":715}},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T3","view":"c8_night","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":98226,"maxDelta":204,"bbox":{"x":0,"y":1,"width":1280,"height":719}},"noise":{"identical":false,"diffPixels":97694,"maxDelta":204,"bbox":{"x":0,"y":1,"width":1280,"height":719}},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T3","view":"c8_rain","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":33421,"maxDelta":146,"bbox":{"x":0,"y":0,"width":1280,"height":720}},"noise":{"identical":false,"diffPixels":33421,"maxDelta":146,"bbox":{"x":0,"y":0,"width":1280,"height":720}},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T2","view":"c8_day","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":73173,"maxDelta":169,"bbox":{"x":26,"y":408,"width":1254,"height":312}},"noise":{"identical":false,"diffPixels":53799,"maxDelta":169,"bbox":{"x":26,"y":408,"width":1254,"height":312}},"callsDelta":-3,"programsDelta":0,"pass":false},{"profile":"T2","view":"kit_dense_day","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":3834,"maxDelta":187,"bbox":{"x":189,"y":300,"width":80,"height":68}},"noise":{"identical":false,"diffPixels":3834,"maxDelta":187,"bbox":{"x":189,"y":300,"width":80,"height":68}},"callsDelta":-11,"programsDelta":0,"pass":false},{"profile":"T2","view":"street_day","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":55068,"maxDelta":180,"bbox":{"x":0,"y":6,"width":719,"height":415}},"noise":{"identical":false,"diffPixels":56498,"maxDelta":180,"bbox":{"x":0,"y":5,"width":1279,"height":714}},"callsDelta":-6,"programsDelta":0,"pass":false},{"profile":"T2","view":"c8_night","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":914822,"maxDelta":208,"bbox":{"x":0,"y":0,"width":1280,"height":720}},"noise":{"identical":false,"diffPixels":884045,"maxDelta":207,"bbox":{"x":0,"y":0,"width":1280,"height":720}},"callsDelta":-7,"programsDelta":0,"pass":false},{"profile":"T2","view":"c8_rain","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":false,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":890060,"maxDelta":202,"bbox":{"x":0,"y":0,"width":1280,"height":720}},"noise":{"identical":false,"diffPixels":737341,"maxDelta":202,"bbox":{"x":0,"y":0,"width":1280,"height":720}},"callsDelta":-7,"programsDelta":0,"pass":false},{"profile":"T1","view":"c8_day","side":"new","tier":1,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":64287,"maxDelta":160,"bbox":{"x":0,"y":376,"width":1280,"height":344}},"noise":{"identical":false,"diffPixels":30725,"maxDelta":158,"bbox":{"x":0,"y":376,"width":1280,"height":344}},"callsDelta":-15,"programsDelta":0,"pass":false},{"profile":"T1","view":"kit_dense_day","side":"new","tier":1,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":63698,"maxDelta":181,"bbox":{"x":0,"y":181,"width":1280,"height":198}},"noise":{"identical":false,"diffPixels":63698,"maxDelta":181,"bbox":{"x":0,"y":181,"width":1280,"height":198}},"callsDelta":11,"programsDelta":0,"pass":false},{"profile":"T1","view":"street_day","side":"new","tier":1,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":361285,"maxDelta":173,"bbox":{"x":0,"y":0,"width":1280,"height":551}},"noise":{"identical":false,"diffPixels":361227,"maxDelta":173,"bbox":{"x":0,"y":0,"width":1280,"height":551}},"callsDelta":-38,"programsDelta":0,"pass":false},{"profile":"T1","view":"c8_night","side":"new","tier":1,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":1874,"maxDelta":206,"bbox":{"x":19,"y":385,"width":1103,"height":118}},"noise":{"identical":false,"diffPixels":683,"maxDelta":190,"bbox":{"x":19,"y":385,"width":559,"height":91}},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T1","view":"c8_rain","side":"new","tier":1,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":4,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":1420,"maxDelta":164,"bbox":{"x":20,"y":386,"width":1101,"height":117}},"noise":{"identical":false,"diffPixels":479,"maxDelta":161,"bbox":{"x":20,"y":386,"width":558,"height":90}},"callsDelta":0,"programsDelta":0,"pass":false}],"pd2":[{"profile":"T3","view":"c8_day","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":106,"maxDelta":62,"bbox":{"x":628,"y":424,"width":194,"height":6}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T3","view":"kit_dense_day","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":true},{"profile":"T3","view":"street_day","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":78,"maxDelta":1,"bbox":{"x":309,"y":70,"width":970,"height":266}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T3","view":"c8_night","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":106,"maxDelta":9,"bbox":{"x":628,"y":424,"width":194,"height":6}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T3","view":"c8_rain","side":"new","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":3,"maxDelta":1,"bbox":{"x":636,"y":426,"width":22,"height":1}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T2","view":"c8_day","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":106,"maxDelta":61,"bbox":{"x":628,"y":424,"width":194,"height":6}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T2","view":"kit_dense_day","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":true},{"profile":"T2","view":"street_day","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":82,"maxDelta":1,"bbox":{"x":343,"y":70,"width":937,"height":269}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T2","view":"c8_night","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":105,"maxDelta":9,"bbox":{"x":484,"y":424,"width":338,"height":263}},"noise":{"identical":false,"diffPixels":1,"maxDelta":1,"bbox":{"x":484,"y":686,"width":1,"height":1}},"callsDelta":0,"programsDelta":0,"pass":false},{"profile":"T2","view":"c8_rain","side":"new","tier":2,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":null,"samplerCaps":null,"settled":true,"pixels":{"identical":false,"diffPixels":3,"maxDelta":1,"bbox":{"x":636,"y":426,"width":22,"height":1}},"noise":{"identical":true,"diffPixels":0,"maxDelta":0,"bbox":null},"callsDelta":0,"programsDelta":0,"pass":false}],"pd3":[{"profile":"T3","view":"c8_day","side":"banks2","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":2,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":80993,"maxDelta":126,"bbox":{"x":0,"y":277,"width":1280,"height":442}},"noise":null,"callsDelta":1,"programsDelta":0,"pass":false},{"profile":"T3","view":"c8_day","side":"banks1","tier":3,"gpu":"ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)","chromeVersion":"157.0.8103.78","baseLinks":true,"newLinks":true,"newKitsPublished":true,"baseBanks":4,"newBanks":1,"samplerCaps":{"frag":16,"vert":16,"combined":32},"settled":true,"pixels":{"identical":false,"diffPixels":29,"maxDelta":8,"bbox":{"x":471,"y":680,"width":150,"height":24}},"noise":null,"callsDelta":7,"programsDelta":0,"pass":false}]}}

STATUS: NO-GO: A2, A3, A4, A5, A6 required gates failed or incomplete
