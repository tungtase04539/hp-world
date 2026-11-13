# R2dR — SE ring B, RSURF + RSEAM

Date: 2026-11-13. Result: dependency NO-GO. Ring budget choice O0 remains OFF.

RSURF returns `cell:null` for OWN cell `16,4`, including exact R0 bridge way `1008852109`, reason `layer > 1`. The single-edge fixture reproduces it with the unchanged BASE surface source. The R0 inventory has 81 bridge ways touching OWN; 13 ways across 20 OWN cells are outside the documented RSURF layer support. TASK 2 requires every listed deck and explicitly forbids substituting a partial square. Full generation stops here. No content index or R2e payload is admitted.

## Sources and scope

BASE: `9b8af5a9aa2f822a1761e02a1c39aa4dbe9a0e3f`. M0: `986c4259dbc69df9047ccafb7ce68855669680e6` (commit `merge fix/R2d`, four attached files; BASE..M0 stays inside WRITE_SET). The attached source revision was fix/R2d 13b80ee8b.

CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`; source JSON and R0b agree. OWN: 262 keys, all WORLD-in, ordered (z,x), disjoint from all ring-A ownedKeys; LF-terminated SHA-256 `84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a`.

| Blob | SHA-256 |
| --- | --- |
| tools/gfx/ring_lib/surface.mjs | `b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34` |
| tools/gfx/ring_lib/cell.mjs | `e835d635cc1f10223a21dd24ba22849eae5e9f369f187bfa460d1226334d96a2` |
| tools/gfx/ring_scale.mjs | `e807843cfba8263dcc4c8b11d546df58ff5a3b42f0ac2a0b9b250330751fd32b` |
| content/cityx/ring_seam/se.json | `0b393c70ca454e991ecb7f6a66a75f12f798b542e72d5c450d3eb578e0ebb53c` |
| content/cityx/ring_a/se/seams.json | `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` |
| tools/data/ring_b_se.mjs | `35ab408de203e3896e8bb1d79e8088eb7a7f29bc4a89e6570e9d93de6dad6414` |
| tests/ring_b_se.test.mjs | `7e30890255172669d7212b15384df76360073c25dc009bbc1d0e6ecf46bb467b` |

A0 file contracts and CSV: 14/14 PASS on `git show BASE:<path>` plus the attached bytes (`requires.json`). Host orchestration log markers are not present in this single-root box snapshot; they were neither rewritten nor fabricated. A1 census and ownership are in census.txt and own.json.

Only four WRITE_SET files change: the driver, its test, docs/ring/R2_SE.md and this report. No content/cityx/ring_b/se/ index is created. The driver now uses partitionRing inside withDarwinResourceAdapter, unfiltered global 60 m readHalo/context inputs, ringTerrain, ringSurfaceCell and measureRingCell with its documented surface argument and owned-key ring-B region. It stages real per-cell payloads and atomically checkpoints verified files. Workers use the R1dR 768 MiB limit; main uses 2048 MiB. No generator/roadnet/terrain/kit/surface code is copied. The old buildRingASector attempt is removed.

This is a dependency-blocked per-cell implementation. The complete sector/index emitter, graph/water handoff, proposed rows, all-OWN XB1R audit and R2b/R2c/10 km port inventories are unfinished. `--check` cannot certify a checkpoint without a complete audited sector index. No missing data is replaced by metadata claiming 262 completed cells.

## P1–P3 and retained probe

P1 initially passed at T+8 and the canonical final-source run finished at 19:13:39 UTC, before T+25 (start 18:54:00 UTC). Cell 13,4 uses the pinned raw CSV: 197 source/typed records, full ground and roads, supported deck 240892516, finite geometry and deep hp.gfx.cityx/1 validation with zero errors. Direct deck sampling hits 8/8 points, all within the shared height tolerance. Diagnostics roadOverWater=0.

Canonical partition p=92177.053 ms, cell c=9547.124 ms. RSURF_MS_PER_CELL=18003 from docs/RSURF_REPORT.md; m=18003. D=1.25*(2p+m*262*2/6)=36.596169 min. Projected completion at the time gate: 2026-11-13T19:51:14.834202+00:00 (T+57.247 min), mode=full by time alone. The mandatory RSURF bridge stop overrides that eligibility; no full A3 run starts. This is not a timeout-continuation handoff.

Native peak RSS=1319424 KiB (1288.500 MiB). Partition cgroup=3326832640 bytes; /work used=1598304256 bytes, both below its unchanged safety guards on the successful run. One retry was incorrectly overlapped with two memory-heavy Pages checks and hit the cgroup/tmpfs guard; the failure log is retained. After those checks exited, the final-source probe succeeded. Raw spill is deleted before another partition.

Resume proves full-match reuse: 1 reused, 0 rebuilt, no partition. Source fingerprint misses were logged and rebuilt. The retained checkpoint is checkpoints/probe/manifest.json, SHA-256 `571386ff63f8ea81cf6e8e9b7fb697074bbf78a1a069424aedf3fdc342ffcbdb`, with CSV/OWN/source blob pins and all 7 cell files. It contains 1/262 cells and is not a complete hp.gfx.cityx/1 sector manifest. Probe bytes=362393; largest file=13_4.json.gz (206810 bytes), decompressed LF SHA-256 `7f6e777425a74c6056f3fc735c7e3d80f0a18def4eedc8d41927ea89fc0aa00a`. Scratch is removed after these files are retained. No payload is placed in ring_b/se/ for attachment to R2e.

## Surface, seams and costs

RSEAM cites the exact R1 seams SHA `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4`, covers all 180 FACING IDs (sorted-ID SHA prefix bdff1d637805), and pins the current surface source. All 180 input records have genuine road/alley/deck heights and unchanged tolerances: endpointM=0.15000000000000002, heightM=0.0309765625. No fallback height is admitted.

The consumer probe checks 10/180 ports against its own RSURF triangles, preserving edgeId, point, side direction and reverse obligations. Max own-side height delta=0.000497919278 m; max planar endpoint delta=0.000470588000 m. Values and reverse records are in seam-check.json. The other 170 consumer surfaces and R2b/R2c/10 km obligations are unmeasured. This is not RING_B_SEAM6K PASS 180/180.

Cost rows: 5/1310, one cell only. gzip LITE=206810 bytes; FULL including its sidecar=209896 bytes. CPU gunzip/JSON/pack decode timings for both are in costs.json; no renderer/device inference is made. The following p95 values are only the one-sample probe. Ratios are calls / tris / geometryBytes against docs/gfx/ring_options.json perCell.

| Profile | Calls | Tris | Geometry bytes | Ratios |
| --- | --- | --- | --- | --- |
| T3 | 6 | 6386 | 1148661 | 1.200 / 0.792800 / 0.384377 |
| T2 | 6 | 6386 | 1148661 | 1.200 / 0.792800 / 0.384377 |
| T2M | 6 | 6386 | 1148661 | 1.500 / 0.804485 / 0.392204 |
| T1 | 6 | 6386 | 1148661 | 1.500 / 0.804485 / 0.392204 |
| T0 | 4 | 6364 | 1142263 | 4.000 / 0.807307 / 0.398400 |

Recorded diagnostic log (one cell only):

```text
RING_B_COST_P95: T3 calls=6 tris=6386 bytes=1148661 ratio={"calls":1.2,"tris":0.7927995034140286,"geometryBytes":0.38437710189835933} samples=1/262
RING_B_COST_P95: T2 calls=6 tris=6386 bytes=1148661 ratio={"calls":1.2,"tris":0.7927995034140286,"geometryBytes":0.38437710189835933} samples=1/262
RING_B_COST_P95: T2M calls=6 tris=6386 bytes=1148661 ratio={"calls":1.5,"tris":0.8044847568657092,"geometryBytes":0.39220420304759873} samples=1/262
RING_B_COST_P95: T1 calls=6 tris=6386 bytes=1148661 ratio={"calls":1.5,"tris":0.8044847568657092,"geometryBytes":0.39220420304759873} samples=1/262
RING_B_COST_P95: T0 calls=4 tris=6364 bytes=1142263 ratio={"calls":4,"tris":0.807306862869466,"geometryBytes":0.39840027846720266} samples=1/262
RING_B_SEAM6K: PARTIAL 10/180; RSEAM input coverage 180/180
RING_B_DET: NOT-RUN RSURF unsupported layer > 1 way 1008852109 in 16,4
```

Far-cell over in this sample: T1=1/1, T0=1/1, driven by calls (1.5x and 4x). Whole-sector p95 and far-cell-over counts remain unknown. RING_B_* evidence is in ring-b-lines.log; no determinism PASS is emitted.

XB1R: probe cellMix has n=197, overCap=false, waived=false, no HOST item. Whole-OWN cellMix/waived-key strictAudit is not run: G1/G2/W1/W2SS are null/unmeasured, never asserted zero. No Variant space exhausted error was observed. See mix.json.

## Validation and regressions

| Check | Actual command (full argv in commands.jsonl) | Exit / result |
| --- | --- | --- |
| P1 initial | timeout -k 5 900 node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv /work/attach/overture/ov_ring.csv --out /work/evidence/scratch/pre --keys 13,4 | 0 |
| P1 resource retry | same command with --resume during concurrent Pages checks | 1, resource guard; retained |
| P1 canonical | same command with --resume after Pages exited | 0 |
| Resume | timeout -k 5 180 node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv /work/attach/overture/ov_ring.csv --out /work/evidence/scratch/pre --keys 13,4 --resume | 0; reused=1 rebuild=0 |
| RSURF exact/minimal fixture | timeout -k 5 180 node --max-old-space-size=768 /work/evidence/rsurf-unsupported.mjs | 1, expected capability failure |
| Driver fixture | timeout -k 5 180 node --max-old-space-size=768 /work/evidence/driver-unsupported.mjs | 1, RSURF layer > 1 |
| Red, new test on M0 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_b_se.test.mjs | 1; 5 pass / 5 assertion failures / 0 skip |
| A9 explicit regression | timeout -k 5 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 [30 files named in task] | 1; 222 pass / 5 fail / 2 skip |
| BASE paired regression | timeout -k 5 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cityx_data.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs | 1; same four old failures |
| Water | timeout -k 5 600 node tools/waterbfs.mjs | 0; 5 successes, 0 blocked/no-water |
| Brands | timeout -k 5 300 node tools/ci_brand_grep.mjs | 0 |
| Budget BASE/candidate | timeout -k 5 300 node tools/gfx/ring_budget.mjs --check | 1 / 1; stdout byte-equal |
| Pages BASE/candidate | timeout -k 5 300 node tools/build_pages.mjs [--commit BASE] --out <external-dir> --json | 1 / 1; logs byte-equal |
| Selection | timeout -k 5 180 node /work/attach/primer/test_select.mjs --base BASE --json --no-cache | 0; 61/1732 files; full=false |
| Selector original | timeout -k 5 2400 node /work/attach/primer/test_select.mjs --base BASE --run --no-cache | -15; stopped when a selected fixture launched Chromium |
| Selector Node rerun | same selector, via env -u CHROME_PATH -u PW_PATH | 1; two native browser cases explicitly unavailable |
| Selector BASE replay | timeout -k 5 1800 env -u CHROME_PATH -u PW_PATH node /work/evidence/replay-base.mjs | 1; 42 pass / 57 fail, all inherited failures matched |


New tests are hermetic and use repo inputs only. The first test is exactly the required ownership test. On M0 plus the rewritten tests: `R2d missing 262 of 262 owned keys`; 5 pass/5 assertion failures/0 skip (four failures additionally identify absent new adapter helpers). There is no SyntaxError or ERR_MODULE_NOT_FOUND. On the final source, the helper/geometry/CSV/provenance/checkpoint tests pass: 9 pass/1 fail/0 skip. The remaining OWN failure is retained; no blocker assertions are substituted for generation.

The explicit regression's four pre-existing failures match BASE by file, test name and normalized error body (regression-comparison.json): CITYX count 148707 versus 148693; E10 pinned-input contracts; NX225's E10 and NX20 child assertions. The only new explicit failure is the missing R2d sector. No inherited test or runtime source is edited.

TEST_SELECT pass=811 fail=58 files=61 ms=836242 skip=28

Paired BASE replay: 57 inherited failures; unmatched=0. BASE replay of 14 failing files reports 42 pass / 57 fail. File, test title and meaningful error bodies agree after normalizing repository/temp paths, timings, child-process PIDs and stack frames (selector-comparison.json). The only new failure is the required missing-262 ownership assertion. The selector has 28 skips: 6 missing image-library cases, 2 R0 input guards, 2 native-browser guards, 4 storage-input guards, 8 image-interpreter guards and 6 generic guarded skips (selector-skips.json). Only failing files were replayed; skip parity is unverified.

The original selector unexpectedly ran tests/v2/fixtures/nxjc/rendered.test.mjs with the box's native browser variables. Its Chromium tree was stopped immediately on discovery; no-browser-cleanup.json and browser-incident/ retain the incident. This violates the requested no-browser lane for that attempt and is not hidden as a passing functional/GPU check. The Node rerun unsets only CHROME_PATH/PW_PATH for its child environment, so its two explicitly guarded native cases are unmeasured/skipped. No browser result or performance number is used in this report. No installs, paid project APIs, push or deploy were performed; no sub-agent was called.

Budget comparison: BASE and candidate both exit 1; stdout SHA-256 `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`, byte-equal. Pages comparison: both exit 1 with identical logs (pages-comparison.json). Their pre-existing failures are not changed to force a pass.

## Inertness, admission and remaining work

A4 partial probe validates deeply; changed text plus every decompressed probe JSON have brandHits=0. Full OWN validation is unavailable. A8 fenced diff exits 0, js/mapdata.js is unchanged, all 133 pre-existing content/cityx files retain their hashes (aggregate `82b1516ec77810bed38f2a2bd139cc5396cc9e8bb31db2c4ad27088939657b5f`). compileRules/selectFiles select 2020 identical files on BASE/candidate: added=[], removed=[], refused unchanged; a hypothetical nested ring_b/se/sector.json is excluded. Ring O0, runtime and shipped payload remain inert.

A10 scope passes. Provides: ringSurfaceCell in the driver and hp.ring-b.sector/1 in R2_SE.md pass; content/cityx/ring_b/se/sector.json is absent and therefore FAIL. Full A2/A3/A4/A5/A6/A7/A9 admission is not achieved. self_review.md records each PASS/FAIL, command and exit. Any of those required failures forbids GO.

Owner handoff: RSURF must supply the unsupported listed layer-2 bridge decks without weakening tolerances or omitting cells. Then this work needs complete sector/payload generation and index finalization, two independent inventories, 262x5 costs, all-OWN strict audits and all consumer/border port checks before R2e can aggregate or stream it.

## R2dR (2026-11-13)

All 180 RSEAM ports can have valid two-sided road heights while independent layer-2 bridge ways elsewhere in OWN remain unsupported. A healthy bridge probe and sidecar coverage cannot certify the full bridge inventory. Run the documented RSURF capability census and exact bridge fixtures before generation; keep heavyweight packaging checks separate from partition resource gates. KNOWLEDGE.md remains read-only under this task's fence.

STATUS: NO-GO: RSURF unsupported bridge way 1008852109 in OWN 16,4 (layer > 1)
