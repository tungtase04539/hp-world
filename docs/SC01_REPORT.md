# SC01 — schools2011 data compiler

Base: `9127d1fd4f30acc86b6e74d61dd87b2f6567c3fe`. Branch: `mac/SC01`. Implementation: `80876abb8142110d88cf6042938401cc8ebdd595`. The final report-only commit records this implementation SHA without changing product bytes.

The offline compiler produces 40 core schools, bilingual labels and four existing gate anchors. All input files stay byte-identical to base. This change supplies data only; SC07 owns the flag and world hook.

The two binding design/scout inputs became available late in the job. Both were read in full and DESIGN_1311 §0, §1.1, §1.3, §2 plus SCOUT_osm were checked against the implementation. The task's stricter data-contract additions take precedence over the design examples. Evidence: `$E/design-inputs.json`, `$E/design_review.md`.

The runtime module has a GENERATED header, ASCII bytes, no imports and no school names. `SCHOOLS_SRC` carries the first 16 SHA-256 hex digits of raw features gzip, LF-normalized mapdata and curated JSON: `385b1d0f37c5867e`, `d46ee4661d6eda89`, `b0144aae60e767cd`. `SCHOOLS` is sorted by ID, core-only, with FNV-1a seeds, flat CCW 0.1 m rings, real building blocks, gates, flags, the selected road and all road segments within 30 m. Road rows preserve per-way facade widths and rank. `SCHOOL_ANCHORS` contains only `nvt`, `saomai`, `thcsnq`, `thcstp`. Names have exactly the school IDs, NFC text and Vietnamese uppercase in both languages.

| Level | synth 0 | synth 1 | synth 2 | Total |
|---|---:|---:|---:|---:|
| mn | 1 | 0 | 11 | 12 |
| th | 8 | 0 | 3 | 11 |
| thcs | 8 | 0 | 2 | 10 |
| thpt | 2 | 0 | 1 | 3 |
| lc | 0 | 0 | 0 | 0 |
| voc | 4 | 0 | 0 | 4 |
| Total | 23 | 0 | 17 | 40 |

Six curated drops: `n4395632289` (street), `w1106491916` (existing NVT), `w1120513525` (existing THCS TP), `w240463141` (existing THCS NQ), `w241574870` (unverified label), `w242169921` (NQ11). The smaller `r14484151` record (3525.4 m²) merges into its 4820.5 m² record; `w1347604362` (806.4 m²) merges into `w242192608` (1745.8 m²).

Far gates: `w240674455`, edge-to-road 11.9418 m / gate distance 12.709 m; `w241574815`, edge-to-road 15.7 m / gate distance 16.878 m. Every edge is beyond 11.5 m in both cases. Flag grid fallback: `r14484151`, `w240409589`. Full drops, merges and all 17 gate-only fallback IDs are in `$E/table.txt`.

All 17 point schools use gate-only geometry. The three points within 25 m of BUILDINGS (`n2481335128`, `n2481335129`, `n2495921972`) cannot preserve both the building's 0.5 m buffer and every road's facade+0.3 m clearance. Their closest buildings already intrude into those mandatory road envelopes. The compiler refuses those inferred campuses, as allowed by the fallback rule; `$E/geometry-audit.json` records the exact footprints, road widths and blocking segments. A synthetic fixture proves that a feasible OBB envelope does pull its sides inward and excludes a neighbouring centroid. Long edge spans are clipped against the finite road segment's 11.5 m neighbourhood, retaining the OSM campus of `w242019416`. A late numeric audit caught millimetre serialization rounding some 0.3 m insets outward. Placement now reserves 1 mm (still capped at 8 m) and validates the emitted point; the tightened 0.3 m assertion failed before the fix and passes afterward (`gate-precision-red.log`, `final.tap`). Related 11-case, 116-case, brand and generator checks were rerun after this correction.

Owner review list: `brandGeneric` contains `n2495948281`; the emitted label is exactly `TRƯỜNG MẦM NON` / `KINDERGARTEN`. The real trade name is absent from runtime data and names. Nursery/preschool type words and private/gifted/specialized qualifiers remain in real names. All seven required Vietnamese labels match exactly; `brandHits` returns no hits.

Anchor sources: `js/world.js#schoolCompound:thcsnq`, `js/world.js#schoolCompound:thcstp`, `js/world.js#txGate:TX207`, `js/world.js#txGate:TX233`. Current source locations are `js/world.js:21017`, `js/world.js:10930`, `js/world.js:10934`; these line numbers occur only in this report. Generation parses the frame, offset, gate width and inset at source symbols. The independent oracle agrees within 0.05 m / 0.001 rad. Separate controls show that adding lines preserves bytes and changing a frame coordinate changes the anchor. Self-review caught the unrelated TX233 temple gate at s=120; an independent s=42 oracle first failed, then passed after generation was scoped to txSchool. NVT is (-573.732, 571.299). Changing the temple gate now leaves school anchors unchanged (`anchor-review-red.log`).

| Gate | Result / evidence |
|---|---|
| A0 | Source REQUIRES 15/15 pass (`requires.json`). CLAUDE.md and relevant KNOWLEDGE.md read. Binding DESIGN_1311 and SCOUT_osm review PASS after the supplied files became available (`design_review.md`). |
| A1 | Base grep exit 1, zero matches; no outside edit needed (`census.txt`). |
| A2 | Detached-base test: exit 1, 11 assertion failures, zero skips; first error exactly `SC01 core schools 0 < 38` (`base-red.tap`). Final plain and register modes: exit 0, 11/11, zero skips (`final.tap`, `sc01-with-register-complete.log`). |
| A3 | `node tools/gen_schools.mjs --check`: exit 0, 40 core schools (`generator-check.log`). Two independent mkdtemp builds match each other and committed bytes. Stale JS and names each return 1 without writing. Disposable-fixture controls also reject input overwrite and aliased output paths. |
| A4 | Required focused tests: exit 0, 116/116, zero skips (`required-focus-complete.log`); detached base also 116/116. Brand grep and content i18n exit 0. JS i18n / pre-c2c exit 1 on both trees, with identical 9149 findings / 1950 errors and zero added findings (`regression-comparison.json`). Scan tests: 21 pass / 1 fail on both trees; same NX131 baseline assertion. Final selector: exit 1; 366/1579 files, `full=false`, `--concurrency 2`. `TEST_SELECT pass=3514 fail=26 files=366 ms=2026724 skip=18`. All 26 failed test names reproduce on detached base; no unresolved owned failure (`selected-comparison-complete.json`). |
| A5 | Six changed files are inside WRITE_SET; 11 read-only input hashes match base; Provides 5/5 and diff whitespace pass (`scope-provides.json`). |

The initial E10 run caught the test's frame regex as a Windows path literal. The regex was corrected inside the owned test; E10, NX225 and the full 116-case required group are green. No census allowlist or baseline changed.

The selected run required stopping its owned i1e_activation worker after all assertions printed and retained handles prevented progress. Detached base reproduced the same failed cleanup test and retained-handle state. PID ancestry and cwd were verified before each TERM/KILL; evidence is in `$E/*-inherited-worker-*.json`. This is recorded as a failure, never as a passing test or a skip. The initial audit run was restarted after the independent NVT correction. A subsequent sequential run reached its 2700-second bound (exit 124); the same complete selected cohort then finished with two workers within its bound. The footer above is from that completed run, not from the interrupted audit. Source and test files outside WRITE_SET were not changed.

Final regression distinctions: NX111/NX112 initially saw the new names file in the Git index while it was absent from HEAD. Unstaging that file kept its bytes on disk and restored the legacy capture precondition: NX111 4/4 and NX112 6/6 pass. The file was staged for the implementation commit after verification. NX140 RSS controls vary on this Mac: the full detached-base replay reproduced two failures, and the isolated base async-handler replay reproduced the third with the same assertion. Both successful and failed base observations are retained. No legacy test, capture controller, policy or baseline was edited.

All SC01 data requirements, current own tests and unchanged-green scoped checks pass. Existing scanner debt and all 26 selected failures are base/env under the Mac rule. Rendering, flag activation and release acceptance belong to the downstream jobs; this report makes no owner-approval claim.

## SC01 (2026-11-13)

inputs change ⇒ rerun gen_schools in the same commit. Generated anchors must identify symbols, because line-only changes in world.js must not invalidate `--check`. Gate constraints must be validated after coordinate serialization. Shared frames must be scoped to the owning school, because TX233 also serves a temple. A nearby building alone is insufficient evidence for a safe campus: preserve both building and road clearances, and use a gate-only record when those constraints conflict.

## Level x synth table (core 40)

| lv | synth 0 (real building) | synth 1 | synth 2 (gate-only) |
|---|---|---|---|
| mn | 1 | 0 | 11 |
| th | 8 | 0 | 3 |
| thcs | 8 | 0 | 2 |
| thpt | 2 | 0 | 1 |
| voc | 4 | 0 | 0 |

Gate-only total: 17 of 40. Provided by `gen_schools.mjs` audit `table` as [synth0, synth1, synth2].

STATUS: GO
