# R2cR2 — SW ring B, 2026-11-14

Generated 183/183 full owned squares in two independent runs. Inventories and
indexes are equal; 37/37 bridges and 116/116 six-kilometre ports pass. Only
three index JSON files are committed under content/cityx/ring_b/sw. The payload
is /work/evidence/ring_b/sw; the independent replay copy is
/work/evidence/ring_b_repeat/sw. Ring O0 remains OFF, claim:"none".
R2e alone owns aggregation, streaming and activation of proposed rows.

BASE: `a9076ab679cb6a930ed419fcf99ca88e33dba05c` (captured before edits).
`git am -3 /work/attach/R2cR-in/fix-R2c.patch` exited 0, applied as `c1bdb57`.
Tag R2cR2; R2c file/schema/test names retained. Linux, 4 CPUs, three own worker
threads. No browser/GPU, network, installs, sub-agents, push or deployment.

## Provenance and preconditions

- `tools/data/ring_b_sw.mjs`: `da9a18ff4c223f9acb56728124d1b84317ce4a2199796f9534a5d534641cf568`

- `tools/gfx/ring_lib/surface.mjs`: `fb0802f0b0f5310233599ecadda069b0fe5beb325341b542c7ba315aa0827bdb`

- `content/cityx/ring_seam/sw.json`: `9fa735f0bd45faec1c97235a3117a4e23b05140b8e5957bffbe48c6049a64bfa`

- `content/cityx/ring_a/sw/seams.json`: `77e1c5a5aba34893f601af6fc6401a63f0a9a098ca9def8a8ecacf10fc179ef5`

- `tools/gfx/ring_budget.mjs`: `69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea`

- `docs/gfx/ring_options.json`: `f031eae0458e3c7689cdc98c4b66456bfe608ca5d31a279a42d4bb7ec7a9363a`

- `tools/data/ring/sectors.json`: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`

- `/work/attach/R2cR-in/overture/ov_ring.csv`: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`

- `/work/attach/R2cR-in/overture/ov_ring.source.json`: `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9`

- `/work/attach/R2cR-in/fix-R2c.patch`: `bd62a83d8eaedab8392da39308e90f4934d69f4c4a600661221888949c27ce93`

Sources also retain BASE, the CSV source-sidecar hash, sectors hash and
ringTerrain's logical R0 hashes. Primer, CLAUDE.md, KNOWLEDGE.md CITYX/R0/8e,
[RSURF](ring/RSURF.md), [RSEAM](ring/RSEAM.md) and
[the latest surface report](RSURF_REPORT.md) were read. All local BASE symbol,
negative and CSV checks passed (`requires.json`). Host log prerequisites are
orchestration-owned; queue/deps/log markers were never read or written.

OWN = 183 (166 in, 17 partial), sorted numeric (z,x), SHA-256
`33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b` including final LF. Intersection with every R1 owner is
empty; union with R1c sourceRing-B is 196 (`own.json`, `census.txt`).

P1 PASS: current surface and R1 seam pins, host=[], all 116 facing ports finite
on both sides. P1 wall 61.370 ms.
P2 PASS: independent real-CSV partition/60 m halo builds -14,10, -2,22, -1,22;
ground/roads, deep schema and finite geometry pass. All 37 bridge ways touching
OWN have unsupported=[] (`bridges-preflight.json`).
Cầu Đa Độ ways 894916681/894916682 retain name and layer 2. Their clearances
over DT361 893200190 are 5.000012938 m and 5.000005104 m; maximum approach-end
dy is 0.000085016 m (743223161/743223160/894916679/894916680).
Ordinary-road samples remain available below the decks.

P3 PASS: 1.25 × max(28422.729694,18003) × 183 × 2 / 4 =
54.180828 min < 95 min. The carried 18003 ms is
`RSURF_MS_PER_CELL surface=537 full=18003 max=18003 n=12 workers=1`
in docs/RSURF_REPORT.md. P1–P3 took 125517.640 ms after starting
at 2026-11-14T02:40:06.156Z, finishing about T+5 min, before T+25.
Raw evidence: precondition.json, p2-cells.json, preflight.log/.exit.

## Generated data and deterministic comparison

The driver calls ringSurfaceCell/measureRingCell directly, with the shared
ringTerrain, global partitionRing in withDarwinResourceAdapter, full readHalo
and source contexts. Its region view extends resolveRingRegion({ring:'B'})
by OWN key, including the outer portion of full squares. Shared water/sliver
exclusions remain; the shared radial exclusion is removed for those squares
and halo. No quadrant filter trims context. Each key has its own workDir.
There is no copied geometry, local bridge rule, runtime importer or activation.

Source/footprint audit: 45258 exact stable source IDs, including
2029 footprints beyond 10 km; 553
cross-quadrant halo occurrences and 2673 outer-circle
halo occurrences. Foreign emitted owners=0. Ground is present in all 183 cells;
0 cells have no eligible buildings (the empty flag is explicit).
All 183 FULL files and 372 card chunks pass.
Namespaced card sets, UIDs and pool references preserve the original typed
geometry byte-for-byte in all 183 cell comparisons.

`3137` source graph nodes, `3679` edges,
`11` source water polygons and `299` proposed
rows pass source-grounding, finite geometry, endpoints/ownership and schema
checks. Water geometryEmitted=false: no water plane is added over roads.
Every cell's ordinary-road water audit is zero. Proposed rows are inactive,
candidatesOnly=true. Evidence: square-audit.json, inventory-audit.json,
validation.json, seam.json, source-graph-brand.json.

```text
RING_B_DET: PASS d541ec694429e8822492b7dba40a5f23815a58f38679fee4dbc323d7243fbf56
RING_B_SEAM6K: PASS 116/116 maxDy=0.0020000724792481606 maxEndpoint=0
```

Deep validateCityxGfx: 0 errors, 183 unique tiles. Inventory has
372 files, 51552775 compressed bytes,
716336626 decompressed bytes; largest is
cards.json.gz (3766618 bytes).
Committed three-file index: 765566 bytes <= 4 MiB.
Inventory hashes are decompressed LF SHA-256; the frozen manifest retains
compressed transport SHA semantics. Manifest raw SHA: `b6c9956fec040b44405b3254fcb54fec0b5b2b292c53bbcc88ea5383c7ccf598`.

Text brand hits=0 in changed text and decompressed JSON after the existing
ci_brand_grep.contextHits rule. Raw scanning found 44
coincidences solely in typed /buffers/*/data literals, codec xor-shuffle/1.
Each is pinned by JSON pointer, payload/literal SHA and length in
brand-encoded-proof.json. Raw findings and the raw exit 1 are retained in
validation-raw-brands.json, brands-raw.json and audit-raw.log/.exit. No payload
bytes or allowlist were changed to remove matches; corrected audit exits 0.

## Seams and partial WORLD

All 116 obligations preserve original port IDs and source way IDs, with
reverse obligations to R1c. OWN y is checked against both the recorded OWN
side and the opposite R1 side. Maximum own-side dy=0.000499921798705838 m;
maximum opposite-side dy=0.0020000724792481606 m, endpoint distance=0 m.
Tolerance is imported unchanged: heightM=0.0309765625 m,
endpointM=0.15000000000000002 m; source is
tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE, documented in RSURF/RSEAM.
No terrain-fallback counts as a real seam height.

R2e receives 56 additional finite-y ports, claim:none:
R2a=3, R2d=26, outer 10 km/R2e=27.
Full per-port coordinates, way/layer, y, ySource and destinations are in the
committed seams.json and /work/evidence/seam.json; these future seams are not
claimed connected.

All 17 partial-WORLD cells use ringTerrain only. Each outside-WORLD share is
2/3 (900 grid-centre samples); all have fallbacks=[]. Keys are
`-16,0` through `-16,16`, inclusive. Per-cell values and any RSURF fallbacks
for every other cell remain in sector.cells and partial-world.json.
No invented height, layer lowering or replacement deck was used.

## Counts, timings and XB1R

915 finite per-cell/profile rows, with calls, tris, geometryBytes, LITE/FULL gzip bytes and decodeMs, are in costs.json. FULL download bytes include LITE plus the FULL delta. Times are evidence-only; committed costs contain counts. These are offline counts and box CPU decode measurements, not device performance or budget-fit claims.

```text
RING_B_COST_P95: T3 calls=8 tris=15697 bytes=3815330 ratio=1.9487274984481688
RING_B_COST_P95: T2 calls=8 tris=15697 bytes=3815330 ratio=1.9487274984481688
RING_B_COST_P95: T2M calls=7 tris=15697 bytes=3815330 ratio=1.9774502393550013
RING_B_COST_P95: T1 calls=7 tris=15697 bytes=3815330 ratio=1.9774502393550013
RING_B_COST_P95: T0 calls=4 tris=15568 bytes=3797636 ratio=4
```

Far-cell over T1 (149 keys, any perCell ratio >1):

```text
-16,0 -15,0 -16,1 -15,1 -16,2 -15,2 -16,3 -15,3 -14,3 -16,4 -15,4 -14,4 -16,5 -15,5 -14,5 -16,6 -14,6 -13,6 -16,7 -15,7 -14,7 -13,7 -16,8 -15,8 -14,8 -12,8 -15,9 -14,9 -13,9 -12,9 -11,9 -16,10 -15,10 -14,10 -13,10 -12,10 -15,11 -14,11 -13,11 -10,11 -9,11 -16,12 -15,12 -14,12 -13,12 -12,12 -11,12 -10,12 -8,12 -16,13 -15,13 -14,13 -13,13 -12,13 -11,13 -10,13 -9,13 -8,13 -7,13 -6,13 -5,13 -14,14 -13,14 -12,14 -11,14 -10,14 -9,14 -7,14 -6,14 -5,14 -4,14 -2,14 -15,15 -14,15 -13,15 -12,15 -11,15 -10,15 -9,15 -8,15 -7,15 -6,15 -5,15 -4,15 -3,15 -2,15 -1,15 -16,16 -15,16 -14,16 -13,16 -12,16 -11,16 -10,16 -9,16 -8,16 -7,16 -6,16 -5,16 -4,16 -3,16 -2,16 -1,16 -15,17 -14,17 -13,17 -12,17 -11,17 -10,17 -8,17 -7,17 -6,17 -5,17 -4,17 -3,17 -2,17 -1,17 -14,18 -12,18 -11,18 -10,18 -9,18 -7,18 -6,18 -4,18 -3,18 -2,18 -1,18 -12,19 -9,19 -5,19 -4,19 -3,19 -2,19 -1,19 -5,20 -4,20 -3,20 -2,20 -1,20 -6,21 -5,21 -3,21 -2,21 -1,21 -4,22 -3,22 -2,22 -1,22
```

Far-cell over T0 (183 keys, any perCell ratio >1):

```text
-16,0 -15,0 -16,1 -15,1 -16,2 -15,2 -16,3 -15,3 -14,3 -16,4 -15,4 -14,4 -16,5 -15,5 -14,5 -16,6 -15,6 -14,6 -13,6 -16,7 -15,7 -14,7 -13,7 -16,8 -15,8 -14,8 -13,8 -12,8 -16,9 -15,9 -14,9 -13,9 -12,9 -11,9 -16,10 -15,10 -14,10 -13,10 -12,10 -11,10 -10,10 -16,11 -15,11 -14,11 -13,11 -12,11 -11,11 -10,11 -9,11 -16,12 -15,12 -14,12 -13,12 -12,12 -11,12 -10,12 -9,12 -8,12 -7,12 -16,13 -15,13 -14,13 -13,13 -12,13 -11,13 -10,13 -9,13 -8,13 -7,13 -6,13 -5,13 -4,13 -16,14 -15,14 -14,14 -13,14 -12,14 -11,14 -10,14 -9,14 -8,14 -7,14 -6,14 -5,14 -4,14 -3,14 -2,14 -1,14 -16,15 -15,15 -14,15 -13,15 -12,15 -11,15 -10,15 -9,15 -8,15 -7,15 -6,15 -5,15 -4,15 -3,15 -2,15 -1,15 -16,16 -15,16 -14,16 -13,16 -12,16 -11,16 -10,16 -9,16 -8,16 -7,16 -6,16 -5,16 -4,16 -3,16 -2,16 -1,16 -15,17 -14,17 -13,17 -12,17 -11,17 -10,17 -9,17 -8,17 -7,17 -6,17 -5,17 -4,17 -3,17 -2,17 -1,17 -14,18 -13,18 -12,18 -11,18 -10,18 -9,18 -8,18 -7,18 -6,18 -5,18 -4,18 -3,18 -2,18 -1,18 -12,19 -11,19 -10,19 -9,19 -8,19 -7,19 -6,19 -5,19 -4,19 -3,19 -2,19 -1,19 -10,20 -9,20 -8,20 -7,20 -6,20 -5,20 -4,20 -3,20 -2,20 -1,20 -8,21 -7,21 -6,21 -5,21 -4,21 -3,21 -2,21 -1,21 -4,22 -3,22 -2,22 -1,22
```

XB1R uses the complete halo: waived keys=0;
G1=0, G2=0, W1=0,
W2SS=0. Non-waived over-cap HOST cells=122,
listed individually in cellmix.json and sector.host. No variant-space
exhaustion occurred. Budgets, LOD, density and shared policy were unchanged.
ring_budget --check candidate/BASE both exit 1; stdout
SHA `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d` is identical (`budget-compare.json`).

| Run | Wall ms | ms/cell min / max | Peak RSS KiB | Sampled cgroup / work bytes |
|---|---:|---:|---:|---:|
| first | 1271571.079 | 1407.943 / 48952.175 | 3133232 | 4436152320 / 1319342080 |
| again | 1357712.304 | 1273.540 / 70851.880 | 3116164 | 5252665344 / 1783595008 |

Generation samples stayed below 5.25 GiB cgroup and 2.25 GiB /work. Raw RSS/cgroup/work samples are resources-first.ndjson and resources-again.ndjson; telemetry-first.json, telemetry-again.json and timings.json retain every ms/cell. First spill was deleted only after geometry/source audits; second spill after deterministic validation.

## Acceptance commands and results

`dl` is /work/evidence/deadline.mjs: process-group TERM, KILL after 5 s, timeout exit 124. All QA runs unset CHROME_PATH/PW_PATH; selector uses HPW_TEST_CONC=2. No full suite was run.

| Check | Command / result | Evidence |
|---|---|---|
| A0/P1–P3 | git show BASE:path symbol checks; full preflight; all pass | requires.json, precondition.json, bridges-preflight.json |
| A1 | git grep -n -e ring_b -e ring-b BASE -- js server tests tools index.html; OWN audit passes | census.txt/.exit, own.json |
| A3 first | dl 6000 node --max-old-space-size=2048 tools/data/ring_b_sw.mjs --csv /work/attach/R2cR-in/overture/ov_ring.csv --out /work/evidence/scratch/first; exit 0 | first.log/.exit |
| A3 again | same independent command --out /work/evidence/scratch/again; exit 0 | again.log/.exit |
| A3 check | dl 600 node tools/data/ring_b_sw.mjs --csv CSV --out FIRST --check AGAIN; exit 0 | det.log/.exit/.json |
| A4 | deep/source/geometry/brand audits; corrected exits 0; raw brand exit 1 explained above | audit*.log/.exit, square-audit.json, inventory-audit.json |
| A5 | 116/116 finite real-surface seams; exit 0 | seam.json |
| A6 | 915 finite cost rows; budget check unchanged vs BASE | costs.json, budget-compare.json |
| A7 | full-halo cellMix/strictAudit passes; HOST list retained | cellmix.json |
| A8 | protected git diff exit 0; 140 prior SHA pins unchanged; selectFiles HEAD vs BASE added=[] | inert.json, pages-compare.json |
| A9 new | node --test --test-concurrency=1 tests/ring_b_sw.test.mjs; exit 0, 8 pass / 0 fail / 0 skip | final-plain.tap/.exit |
| A9 explicit | dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 required A9 files; 212 pass / 9 inherited fail / 2 existing ENV skip / 3 existing TODO | regression.tap, regression-exits.json |
| A9 water | dl 600 node tools/waterbfs.mjs; exit 0, 5 successes, 0 blocked/no-water | waterbfs.tap/.exit |
| A9 brands | dl 300 node tools/ci_brand_grep.mjs; exit 0 | brand-grep.tap/.exit |
| A9 selector | dl 180 node /work/attach/primer/test_select.mjs --base BASE --json --no-cache; exit 0; full=false; 111 files | selection.json |
| A9 selected | dl 2400 node /work/attach/primer/test_select.mjs --base BASE --run --no-cache; TEST_SELECT pass=1300 fail=63 files=111 ms=1171216 skip=33 | selected.log, selected.stderr |
| A9 BASE | detached BASE replay, same test names and substantive errors; raw comparison1, metadata-only projection0, unmatched=[] | replay-*.tap/.ndjson, replay-exits.json, regression-comparison*.json, error-metadata-proof.json |
| A10 | changed+untracked subset WRITE_SET; Provides 3/3; no runtime reference | inert.json, provides.json, self_review.md |

Exact expanded commands and exits are retained in regression-exits.json,
after-first-exits.json and replay-exits.json. Initial failing-first test on
detached BASE exits 1 with `R2c missing 183 of 183 owned keys` as its first
assertion, no SyntaxError/module-loading failure/skip (fails-on-base.tap).
Tests 1–2 are unchanged from the applied patch (test-preservation.json).
Final R2c test has 8 pass, 0 fail/skip; its guarded import handles
only its own missing module URL. It covers shared supported/elevated decks,
deep finite geometry, RSEAM pins/116 heights, stable IDs, CSV/key digest
rejection, output-path fence and runtime isolation.

The replay compares 65 candidate failure events
with BASE by file, test name and substantive error fields; unmatched=[].
Sixty match after repository-prefix normalization alone. Five embedded child
diagnostic strings differ only in named temporary fixture paths, child PIDs
and measured milliseconds. A separate projection is restricted to 7
named error-object leaves in those five tests; all actual/expected values,
error names/codes, child statuses, source hashes and missing-input identities
remain exact. The raw comparison exit 1 is retained in replay.exit and
regression-comparison-raw.json; the explicit projection exits 0, with every
before/after string and rule in error-metadata-proof.json, error-metadata.log
and replay-metadata.exit. Existing
environment/input/contract failures are retained, not repaired outside scope.
Browser ENV skips come from existing guards after unsetting browser variables;
no skip/todo was added. Raw selected summary: `TEST_SELECT pass=1300 fail=63 files=111 ms=1171216 skip=33`.

Only the 7 allowed files changed. The three indexes total
765566 bytes; no payload, dependencies, assets or fenced files are
committed. Detached worktrees/scratch are removed after evidence is saved.
Post-commit primer accept_check results are retained in accept.log/json/exit.

## R2cR2 (2026-11-14)

Lesson: extend R0 ownership by full square key, including dry source rows
beyond the nominal circle, and retain the same rule for neighbouring halo.
The source audit recovered 2,029 real outer-square footprints that a radial
filter would omit. Normalize ROOT before checking output-path prefixes.
Combining card catalogues requires set/UID/pool references to change together;
seam way IDs must support both roadId and graph edgeId source shapes. Deep
schema alone does not prove those reference relationships or source coverage.
RSURFB closes the former layer-2 Đa Độ blocker through its shared elevated
deck path. It does not authorize local deck replacements or runtime activation.
KNOWLEDGE.md is read-only for this task, so the lesson is recorded here.

Preliminary namespace/way-ID review attempts and a preguard run were excluded
from acceptance; their logs and source pins remain in namespace-review.*,
wayid-review.* and preguard/. A wrapper attempt found /usr/bin/time absent
(exit 127); Node/Linux RSS evidence was used. The final source SHA is pinned
above and both accepted runs were generated afresh from it. The raw encoded
brand scan exit is retained with its explicit context classification.

STATUS: GO
