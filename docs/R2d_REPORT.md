# R2dR2: southeast ring B through RSURFB and RSEAM

Date: 2026-11-14. Tag R2dR2; package names remain R2d. This is an offline index/data handoff. O0 keeps ring OFF. R2e retains aggregation, streaming and active rows.

## Source pins and import

| Input | SHA / commit |
| --- | --- |
| BASE, before START | `207a534737999175f8e2c0726d602a2d11990d95` |
| M0, required `import R2dR` commit | `08a926aed764c566bc3d1505e4404c080d1b31c7` |
| CSV | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| Final driver | `f7f394dc384bf6025105bb79b6bbcfa191a7ed2feef8c802e0bbf797954a1a77` |
| BASE `tools/gfx/ring_lib/surface.mjs` | `fb0802f0b0f5310233599ecadda069b0fe5beb325341b542c7ba315aa0827bdb` |
| BASE `content/cityx/ring_seam/se.json` | `4ee37a17a5373058389ef7c3bbe4ef14f401c81412a6696d6beb35c63fa11a88` |
| BASE R1d `seams.json` | `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` |
| OWN, LF-terminated (z,x) order | `84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a` |

START checksum verification and `git apply --index /work/attach/R2dR2-in/import.patch` both exited 0. BASE..M0 contains exactly four authorized files; `import.json` records them. The primer and required project/CITYX/R0/8e guidance were read. All 16 file contract/absence checks and the original CSV/source pin passed against BASE blobs (`requires.json`). Host log markers were not read or written.

API authority: [RSURF](ring/RSURF.md), [RSURFBF report](RSURF_REPORT.md), [RSEAM](ring/RSEAM.md), and [R2d contract](ring/R2_SE.md). Elevated heights follow the upstream `RING_DECK_RULE`; they are procedural source-derived surfaces, not surveyed bridge elevations.

## Preconditions and schedule

Start was 02:38:12.842 UTC. P1 passed with host=[], 180 FACING ports, finite both-side heights, and all source/cell surface pins matching BASE. Exact key ownership is 262, all WORLD-in, disjoint from every ring-A owned set. Twenty OWN squares share an edge with R1d; the 180 FACING ports occupy 17 of those squares.

P2 checked all 62 bridge cells with four surface workers: non-null surfaces, unsupported=[], every listed bridge deck, 81 distinct ways; 13 elevated ways in 20 cells retain layer and finite heights above `ringTerrain`. Clearance-short diagnostics contain only the 21 crossing pairs listed in the upstream report and never a smaller clearance than its recorded minimum (`bridges-preflight.json`). The initial evidence harness incorrectly compared every sample to a table minimum as an equality; that harness was corrected and its first failed output retained.

The four-key CSV probe used `13,4,16,4,13,18,16,13`, four workers and a 2048 MiB main heap. It exited 0, was deep-valid, and contained finite ground/roads/decks. Deck 240892516 sampled 8/8. Every elevated way in 16,4 had its own deck-level hit within heightM; 1008852110 also had 18 topmost-overlap samples, with 21 own-height hits retained (`deck-samples.json`).

The primary P2 probe completed T+20.238 and P3 T+21.486, before T+25. In `timegate.json`, p=85834.078 ms, c=12165.182 ms, m=max(c,18003)=18003 ms. D=1.25*(2p+m*262*2/6)=36.331878 minutes, projecting T+57.818208: full mode. A subsequent correction measured gzip after catalogue namespacing; the first partial full attempt was terminated after 17 cells and its stale checkpoint discarded. Geometry/deck sources did not change. An optional final-source probe completed T+25.397, with revised D=36.711836 minutes and projected T+62.836582 (`timegate-final.json`). This later recheck does not replace or hide the primary pre-25 gate.

The earlier complete pair finished near T+53. Expanded testing then found a source-locality display label rejected by the existing SENS1 census. The driver now uniformly omits `near`, preserving all candidate IDs, coordinates, categories and source references; bridge names/layers are unchanged. That selected attempt and the prior source-pinned manifests/index/logs are preserved under `prior-label-driver/`. The changed driver invalidated those checkpoints.

The final replacement pair below ran independently and sequentially, six workers each, with zero cell reuse. Nothing heavy ran beside partition/generation; spill was deleted before the next partition. Final generation completed T+98.138, before T+130. The second timeout cap was shortened from 4500 to 2554 seconds to enforce the absolute generation deadline; it exited normally.

| Run | Exit | Total ms | Partition ms | Cell ms median / p95 / max | Native peak RSS KiB | Cgroup peak B |
| --- | --- | --- | --- | --- | --- | --- |
| first | 0 | 556294.093 | 95341.983 | 3923.142 / 26964.576 / 44590.395 | 4496208 | 6122614784 |
| again | 0 | 642270.647 | 104410.506 | 4413.377 / 34026.228 / 58169.941 | 4585652 | 6368153600 |

These are Linux CPU generation/decode measurements, not rendering performance. The 8.5 GiB downgrade threshold was not reached. Checkpoints now live under `/work/evidence/checkpoints/{first,again}`. Their manifest SHA is `0a09204fa8a9279ba5ca24514b7dfe0ead296b3e0600b95bc2d1813bd9ae2042` in both runs.

## Output and geometry

The driver keeps shared `partitionRing`, global 60 m halo/context, XB1 typing/assignment, XB2 LOD/cards/token fallback, `ringTerrain`, `ringSurfaceCell`, `measureRingCell` and the frozen packer/schema. No generator, terrain, roadnet, surface or kit implementation was copied. Heights for building bases are queried through `ringTerrain`. Full squares retain 740 dry, non-sliver source footprints beyond the 10 km circle; quadrant edges do not truncate the halo. A partition-row source census verifies 22578 footprint records. Thirty-five cells explicitly have zero building records and still retain ground squares.

The committed content index has three whole documents: sector.json 253029 B, seams.json 295923 B, rows.proposed.json 83559 B; total 632511 B, below 4 MiB. The index carries `hp.ring-b.sector/1`, exact ownership/world/source maps, source pins, manifest digest, every external payload file's LF/decompressed hash and compressed byte count, cell audits, recorded costs and status. Only index documents are committed.

External payload `/work/evidence/ring_b/se/`: 755 regular files, 37903326 B. It includes frozen `hp.gfx.cityx/1`, all 262 cells and 227 nonempty-cell FULL sidecars, shared cards, surface diagnostics, whole source graph edges with endpoint nodes, and water polygons with holes plus bridge records. Largest file: cards.json.gz, 2628828 B. Deep validation has zero errors and all OWN keys. No water mesh is added over roads; every ordinary-water overlap diagnostic is zero. All 81 bridge names/layers are retained. An independent retained-triangle/barycentric audit passes all 113 way-cell obligations across 62 cells, including all 13 elevated ways (`bridge-geometry.json`).

`--check` independently reread both complete checkpoints and payload/index inventories, schemas, ownership, building/source census, finite geometry, bridges, graph/water, seams, candidates, ports and costs. It exited 0 in 144455.794 ms:

```text
RING_B_DET: PASS 4125387753ff201a4f73f920368a495759c35931a051b415e20a8bd3f185e423
RING_B_SEAM6K: PASS 180/180
```

The deterministic digest covers the complete identical payload inventories. Checkpoints fingerprint the final driver, CSV, OWN, surface blob, sidecar blob, R1 seams and upstream sources; a pre-RSURFB resume cannot match.

## Seams and R2e handoff

All 180 immutable IDs/edgeIds and planar endpoints agree with RSEAM. Own retained road/alley/deck samples agree with sidecar y; terrain fallback cannot satisfy this gate. Tolerance remains endpointM=0.15000000000000002 and heightM=0.0309765625 metres. Maximum consumer height delta=0.000499921798705838 m; maximum source endpoint delta=0.0004938269999001932 m; maximum sampled surface distance=0 m (`seam-check.json`). All 180 reverse obligations are emitted.

There are 516 additional source-grounded boundary records: R1d 180, R2b 4, R2c 52 and R2e 280. The R2e group includes 108 outer-10-km records. They are obligations for later aggregation; peer heights are not claimed before measurement. There are 208 inactive source-grounded candidates with `active:false` and `candidatesOnly:true`. No runtime rows or streamer were enabled.

## Recorded costs and XB1R

`costs.json` contains 1310 finite rows (262 by T3/T2/T2M/T1/T0), including calls, tris, geometryBytes, actual emitted gzip LITE/FULL and local gunzip/parse/shared-decoder ms. Gzip LITE range is 3063..547693 B; FULL total 3063..560008 B. Decode ranges are 1.843..167.589 ms for FULL and 1.857..168.456 ms for LITE. Ratios use `docs/gfx/ring_options.json` perCell; this is a record-only interim result.

```text
RING_B_COST_P95: T3 calls=7 tris=12295 bytes=2289992 ratio={"calls":1.4,"tris":1.5263811297330852,"geometryBytes":0.7663013616118486}
RING_B_COST_P95: T2 calls=7 tris=12295 bytes=2289992 ratio={"calls":1.4,"tris":1.5263811297330852,"geometryBytes":0.7663013616118486}
RING_B_COST_P95: T2M calls=7 tris=12295 bytes=2289992 ratio={"calls":1.75,"tris":1.5488788107835727,"geometryBytes":0.7819056164920518}
RING_B_COST_P95: T1 calls=7 tris=12295 bytes=2289992 ratio={"calls":1.75,"tris":1.5488788107835727,"geometryBytes":0.7819056164920518}
RING_B_COST_P95: T0 calls=4 tris=12208 bytes=2276256 ratio={"calls":4,"tris":1.5486489915006978,"geometryBytes":0.7939161333796515}
```

Far-cell over means any per-cell metric ratio >1: T1 has 159 cells, T0 has 240. O0 remains OFF; no budget-fit claim is made. `ring_budget --check` exits 1 on both BASE and candidate, with identical stdout SHA `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d` (`budget-comparison.json`).

Full-halo `assign` and `cellMix` cover every OWN cell. Required `strictAudit` runs on waived OWN members with their global halo neighbours. There are zero waived cells; G1=G2=W1=W2SS=0 on that required scope. This does not claim an all-building strict waiver audit. Seventy unwaived over-cap cells are explicitly listed as HOST entries in `mix.json`. No variant-space exhaustion occurred.

## Acceptance and limitations

The final package tests pass 13/13, with 0 fail/skip/todo. On the required M0 worktree the final test file has 11 passes, two expected assertion failures and no skips: the first test is exactly `R2d owns all 262 SE ring-B keys`, reporting `R2d missing 262 of 262 owned keys`. There is no SyntaxError or missing-module startup failure. The temporary M0 worktree was removed.

A4 uses the unmodified project `scanBrandText`/`contextHits` rule for encoded literals. Semantic brandHits=0 across changed text and decompressed JSON. A raw regex pass found 35 accidental short tokens, all proven inside schema typed-buffer base64 fields, with exact pointers, binary sizes and hashes. The original raw matches are retained in `brand-hits-raw.json`; no geometry or serialization was changed to remove them. The final scan reuses only 754 payload files with identical decompressed SHA to the completed canonical scan, and freshly scans the changed manifest and every changed text file (`brand-hits.json`, `brand-cache-final.json`). Final report text is checked separately after writing.

The explicit required regression command exits 1: 236 pass, 8 fail, 2 existing input-gated skips and 3 existing stale-data todos. Every one of the 8 failure records matches BASE by test name and normalized error body (`regression-comparison.json`); this includes repeated CITYX traffic tests through the fixture consumer. Causes are existing source/LF hash mismatches and the pre-existing external-input census declaration. Out-of-scope tests/data were preserved.

The final selected run exits 1, full=false, 111/1771 files:

```text
TEST_SELECT pass=1305 fail=63 files=111 ms=1092038 skip=33
```

All 63 selected failure records match BASE by name and normalized error body, with zero new/unmatched failures (`selector-comparison.json`). Normalization removes repository roots, generated temporary fixture paths, timings, process IDs and stack frames only; assertions, error messages/codes and actual/expected values are retained. Missing-tooling startup failures also have their actual dependency error/code/require-stack compared separately (`startup-comparison.json`). The source-candidate SENS1 check passes on the final data. Existing source pin, census, fixture and optional dependency failures remain visible in the raw logs; they are not claimed green.

`waterbfs` exits 0 with five successes and zero blocked/no-water lines. The brand CLI exits 0. The initial selector-plan wrapper encountered a JSON parse error because stdout/stderr were merged; it was corrected to separate the INFO prefix from the JSON object. The final plan is valid full=false; no full suite was run.

A8 fenced diff exits 0. All 139 pre-existing CITYX file SHAs and raw js/mapdata.js SHA are unchanged. Final `compileRules`/`selectFiles` inventories are 2079/2079, added=[], removed=[], refused=0, SHA `61ce5a10a0e94cdfb0d0187c0e923cd698a041569157db8a15b5282d3c841402`; nested ring-B indices are excluded. The extra Pages CLI comparison exits 1 on both trees with identical output SHA `3650a683645bc5d35f62a22fe4d07337d71255ff337bc6db90fa4fd1ddb9826b` (existing unavailable asset object/inputs and source-context errors). Final metadata changes affect no selected Pages file. No fetch/install was attempted.

Commands used GNU `timeout -k 5` (the task's `dl`) and serial test concurrency. Exact argv, exits, elapsed ms and resource samples are in `commands.jsonl` and each result/log pair:

| Gate | Command / evidence | Exit / outcome |
| --- | --- | --- |
| START | `sha256sum -c SHA256SUMS`; `git apply --index`; `git commit -m "import R2dR"` | 0 each |
| A0/P1/P2 | `scripts/preconditions.mjs`; four-worker surface census; CSV pin; `requires.json`, `p1.json`, `bridges-preflight.json` | 0 final harness |
| P2 CSV | `timeout -k 5 1200 node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv /work/attach/overture/ov_ring.csv --out /work/evidence/scratch/pre --keys 13,4,16,4,13,18,16,13 --workers 4` | 0 |
| P3 | `timegate.json`; `timegate-final.json` | full, primary before T+25 |
| A1 | BASE `git grep` census; exact OWN/hash/disjoint check | PASS |
| A2 | `node --test --test-concurrency=1 tests/ring_b_se.test.mjs`, final tree and M0 | 0; 1 expected on M0 |
| A3 first | `timeout -k 5 4500 node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv /work/attach/overture/ov_ring.csv --out /work/evidence/scratch/first --resume --workers 6` | 0 |
| A3 again | Same independent command to `scratch/again`, timeout capped at 2554 s by T+130 | 0 |
| A3 check | Driver `--out /work/evidence/checkpoints/first --check /work/evidence/checkpoints/again` | 0 |
| A4/A5/A7 | Deep schema, canonical brand scan, retained-triangle audit, 180 seam measurements, full-halo XB1R | PASS |
| A6 | `timeout -k 5 300 node tools/gfx/ring_budget.mjs --check` | 1 on both; exact stdout match |
| A8 | Task fenced `git diff --exit-code BASE -- ...`; file SHA census; Pages selection | 0; no added Pages files |
| A9 explicit | Task's 32-file expanded regression command, timeout 1800 s | 1, all 8 failures inherited |
| A9 water/brands | `timeout -k 5 600 node tools/waterbfs.mjs`; `timeout -k 5 300 node tools/ci_brand_grep.mjs` | 0 / 0 |
| A9 selector plan | `timeout -k 5 180 node /work/attach/primer/test_select.mjs --base BASE --json --no-cache` | 0, full=false |
| A9 selected | `env -u CHROME_PATH -u PW_PATH timeout -k 5 2400 node /work/attach/primer/test_select.mjs --base BASE --run --no-cache` | 1, zero new failures after BASE comparison |
| A10 | Changed/untracked path allowlist and all three Provides regexes | PASS |

All changes are confined to the WRITE_SET. No browser/GPU, network, installs, sub-agents, runtime activation, push or deployment was used. `self_review.md` records each gate. Scratch and temporary worktrees are removed; complete checkpoints and the external payload remain. The post-commit primer guard command is `env -u CHROME_PATH -u PW_PATH node /work/attach/primer/accept_check.mjs --tag R2dR2 --spec /in/task.md --report docs/R2d_REPORT.md`; its result is retained with the evidence.


## R2dR2 (2026-11-14)

Keep surface and RSEAM blobs in checkpoint fingerprints. Validate every source bridge way-cell obligation before mass generation, preserving elevated layer and upstream clearance-short evidence. OWN is a square inventory, so disc eligibility must not drop its dry outer fringe or neighbouring-quadrant halo. Measure gzip after final catalogue addressing. Keep partition/generation isolated from heavy release checks and remove raw spill before repeating. Raw regular-expression matches in packed base64 require the project's existing encoded-literal context rule and exact binary-field proof; never alter geometry or hide a semantic name to satisfy a scan. KNOWLEDGE.md remains unchanged under the fence.

STATUS: GO
