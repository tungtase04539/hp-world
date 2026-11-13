# RSEAM — 6 km seam heights (2026-11-13)

NO-GO: the four-port surface precondition fails at two ports owned by RSURF.
No files under content/ are committed. Full generation and the 558-height
acceptance are blocked; this report does not certify the unmeasured ports.
The tool, regression and consumption documentation are retained for review.

## Base, scope and source pins

Pinned BASE: `0dcbe4eba8c5437df5b1f8762116e0346b3d2d0c`; branch `mac/RSEAM`.
Initial HEAD matched BASE before work. No local noibo ref was used.
The surface dependency was checked by symbol on BASE (13 positive checks and
one absence check, all PASS). Dispatch supplies the RSURF merged-log gate;
queue/deps/log markers were never accessed.

- RSURF surface.mjs at BASE/current: `259dadbeff28237542de2ddeddcca9a160ed7ad81bbc2d436f4f17737e5d54ff`.
- R0 sectors: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- nw seams: `2465403621b57488b17c2720b1cfbb841512512e60e8c314e22ea5d011ca19ca` (equals R1 inventory).
- ne seams: `2692d4b5976af041b708ef2d7c1802058a2eba2b63287ca3160613469d846583` (equals R1 inventory).
- sw seams: `77e1c5a5aba34893f601af6fc6401a63f0a9a098ca9def8a8ecacf10fc179ef5` (equals R1 inventory).
- se seams: `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` (equals R1 inventory).

No seams SHA drift: each raw SHA equals its sector.json inventory.
RSURF.md describes a committed-R0 surface API without CSV input, so the
Overture attachment was ignored as instructed. Both supplied selector copies
are byte-identical, SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

Only four NEW WRITE_SET files are committed: the tool, its test,
docs/ring/RSEAM.md and this report. Incidental: none. KNOWLEDGE.md is unchanged;
the lesson is recorded below. No installs, external network, fetch, push, deploy, server
restart, paid API, credentials access, or child agents were used.

Final code/document raw SHAs (the report's own hash is omitted):

- tools/data/ring_seam_heights.mjs: `cf71f403fec622c1cb19a07fd2388b56951f82650d0ca85e5b55ee4b5c58f6ca`.
- tests/ring_seam_heights.test.mjs: `04f7fe96f6e308832bcde1567db81eb10dd7c315e180aa5fa8d0b2752ccbe3cf`.
- docs/ring/RSEAM.md: `774821d3e4d3f88b4dd9dad898b8668e73d3eae99208133f26d56c3516825a90`.

## Census and precondition

OWN is ring B, world not out, rMin > 6000. FACING checks either side of a port,
including SW's reversed side. Every toQuadrant=ringB port is preserved by
ringBPorts, including the 392 non-FACING radial/R1-pair ports.

| Quadrant | OWN cells | ringB ports | FACING | Probe passes |
|---|---:|---:|---:|---:|
| nw | 104 | 252 | 142 | 0/1 |
| ne | 183 | 208 | 120 | 1/1 |
| sw | 183 | 166 | 116 | 0/1 |
| se | 262 | 324 | 180 | 1/1 |
| Total | 732 | 950 | 558 | 2/4 |

Distinct referenced cells: 152; sorted key-list SHA-256
`4b31bbdada103ab214fd10b1c8910a82225353dc62f34d9ba2feccd0aea178f2`.
Sorted FACING-ID list SHA-256 values (LF after every ID):

- nw: `3ef6e5e34dde1993ce79dfd6637ab920f5e6897d7579ec513629f574a109e7a1`.
- ne: `60b1e4f3e458014acda2d7f01db3c1c71cd15bd9d5f6f985b25f09278664f2de`.
- sw: `8c274a0094c8ef11fcf7f002791dfb4cecaafbcc16fdd2c49ede63f5d8ec8724`.
- se: `bdff1d6378055f312a0b2ee3fbcecdcea5999f3e33e287f870bf90451f6f48da`.

Base census grep returned 1 (no matches); runtime importer checks remain
empty. Base red used a detached checkout and the first new test, with no
SyntaxError, MODULE_NOT_FOUND or skip reason:

`RSEAM missing 558 of 558 ring-B port heights`.

The CLI probe uses the first FACING ID in each quadrant (complete IDs in
ports.json). It successfully builds eight supported cells, but returns only
two genuine surface pairs. Finite fallback heights do not satisfy A2.

| Quadrant | fromKey / toKey | ySource A / B | Diagnostic dy m | dxz A / B m | Gate |
|---|---|---|---:|---|---|
| nw | -3,-14 / -3,-15 | terrain-fallback / terrain-fallback | 0 | null / 483.716 | FAIL: RSURF |
| ne | 12,-4 / 13,-4 | alley / alley | 0 | 0 / 0 | PASS |
| sw | -13,7 / -12,7 | terrain-fallback / road | 0.357 | 3.612 / 0 | FAIL: RSURF |
| se | 11,7 / 12,7 | alley / alley | 0 | 0 / 0 | PASS |

Both failures are RSURF hosts. The NW port is
`seam:00087504a170b1f6ac264595`, point [-1331.4370968,-6300],
cells -3,-14 and -3,-15. The former cell has only ground; neither side has a
road ray hit at the exact point or 0.02 m inward. The SW port is
`01301338ef24aedfbafb628b`, point [-5400,3295.3875], cells -13,7 and
-12,7. The R2 cell has no road hit, nearest road 3.612 m away; the R1 side
does hit at 2.119499921798706 m. Its 0.357 m diagnostic dy compares a terrain
fallback with a real road hit and is not a measured two-road height gap.

OUT/rsurf-minimal.mjs calls only RSURF exports and asserts the road hit. It
fails with `RSURF missing road surface at nw ... cell -3,-14` on both
candidate and BASE; its JSON evidence is byte-identical. The committed
RSEAM.md also includes a minimal standalone RSURF assertion.

The unmodified tolerance comes from
`tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE`:
endpointM=0.15000000000000002 m and heightM=0.0309765625 m. The exact exported
numbers are used; no snapping, local terrain/generator fork or relaxed gate
was introduced. Sources and diagnostic values remain explicit in host.json.

`RING_SEAM_GATE: FAIL 2/4 host=2`

Precondition-only statistics, rounded to 0.001: max/p95 diagnostic dy=0.357 /
0.357 m (4 pairs, including fallbacks); max/p95 dxz=483.716 / 483.716 m
(7 finite values; one absent class is null). ySource histogram:
terrain-fallback=3, alley=4, road=1, deck=0, none=0. No non-FACING port was
sampled: all 392 are census-only. All 558 admitted FACING dy remain absent
because no sidecar is accepted. No full-ring statistics or sidecar SHA is
claimed.

## Timing, cache and determinism scope

RSEAM_MS_PER_CELL precondition mean=77.985 median=55.597 p95=222.190 max=222.190 n=8 workers=1

Measured setup=937.806 ms; peak native process RSS
572.391 MiB. Per-cell ms/RSS and
fingerprint are in pre.json; exact cell hashes are in pre-surface-shas.json.
Projection = setup + 2 × 152 × p95 / 2 workers =
0.578511 minutes, below 100. Performance is not the blocker.

The same four-port/eight-cell subset is byte-identical with workers 1 and 2;
resume validates and reuses 8/8 cells. Partial --check rejects the subset as
`Sidecar incomplete nw` and prints no false full determinism PASS.

`RSEAM_SUBSET: PASS workers=1,2 resume=8/8 partial-check=rejected (4 ports only)`

RING_SEAM_DET: NOT RUN — A2 failed; neither required 152-cell generation run
was started. det.json explicitly records this limit. Scratch is removed only
after retaining probe/host/determinism/metrics evidence. No timeout checkpoint
claim is needed; this is a precondition NO-GO, not a time-budget stop.

## Commands, regression and inherited failures

All long commands run through OUT/deadline.mjs. It starts a detached group,
verifies descendants and job cwd before any timeout signal, and bounds runs
with SIGTERM/SIGKILL escalation. The dl form is
`dl(){ node "$OUT/deadline.mjs" "$@"; }`.

| Command/check | Exit | Result/evidence |
|---|---:|---|
| dl 120 node OUT/audit.mjs | 0 | requires.json, census.txt, ports.json |
| Detached BASE: node --test --test-reporter=tap tests/ring_seam_heights.test.mjs | 1 | red.tap: first missing-558 assertion; original file 1 pass/4 fail/0 skip |
| dl 900 node tools/data/ring_seam_heights.mjs --out OUT/scratch/pre --ports four-complete-IDs | 1 | pre.json: 2/4 real surface pairs, 2 hosts |
| dl 120 node OUT/rsurf-minimal.mjs, candidate and BASE | 1 each | rsurf-minimal.log, rsurf-base.log; JSON byte compare 0 |
| dl 300 node OUT/subset_checks.mjs | 0 | child gates 1 as expected; det.json; resume verified |
| New test plain and --import ./tests/net/register.mjs | 1 each | 7 pass/3 missing-content integration fail/0 skip in each mode |
| Named A7 regression list with register, concurrency=1 | 1 | regression.tap: 133 pass/5 fail/2 existing attach skips |
| Same relevant legacy regressions on BASE | 1 | base-regression.tap: 66 pass/2 fail/2 identical attach skips |
| dl 300 node tools/ci_brand_grep.mjs | 0 | brand.log; 0 content hits |
| MAC_ATTACH selector --base pinned --json --no-cache | 0 | selection.json: full=false, 56/1699 files |
| Original primer selector --base pinned --run --no-cache --concurrency 1 --test-timeout 120000 | 1 | test-select.log; same bytes as MAC_ATTACH |
| MAC_ATTACH selector --base pinned --run --no-cache --concurrency 1 --test-timeout 120000 | 1 | test-select-attach.log; exact second entry point requested |
| Full suite; two full surface generations | not run | forbidden suite / A2 fail-fast |
| Inert diff and pre-existing SHA snapshot | 0 | 130 hashes unchanged; fences.json |
| After-commit Pages CLI/plan comparison | 1 CLI / 0 comparison | 4318 vs 4318 file entries, byte-identical; inherited errors 838/838 |
| Syntax checks and staged diff whitespace | 0 | tool/test parse; no whitespace errors |

TEST_SELECT pass=822 fail=19 files=56 ms=1003966 skip=10

MAC_ATTACH exact-path repeat: TEST_SELECT pass=820 fail=21 files=56 ms=952116 skip=10

Selector full=false throughout; no SELECTOR_FULL_SKIPPED was needed. The
original run's selected NXJc/NXJcc existing native headless tests passed 2/2,
using the existing gpulock/Metal implementation under the host regression
exception. The MAC_ATTACH repeat's same two cases failed before Chromium
launch with GPU lock timeout (three shared slots busy). Those two repeat-only
resource errors are not labeled base/env without an identical BASE run; they
do not change the independent RSURF precondition failure. No shared lock/owner
file was inspected or reset, and no foreign process was signalled. No new
browser/GPU gate or GPU performance claim was added. browser-runs.json keeps
the small public outcome summary before scratch cleanup.

The named list's two legacy failures reproduce identically on BASE by name
and first error: `real deck-aware core, Float32 round trip and ordered extension
retain upstream semantics` differs by the same ARM floating-point values
26.710436557693374 vs 26.71043655769337; NX78 fails with the same
`spawn /usr/bin/prlimit ENOENT`. Both are base/env, not RSEAM regressions.
The two existing attachment skips are R0_OV/R0_ATTACH unset; new tests have no
skips. The remaining three named-list failures are the intentionally blocked
RSEAM coverage/provenance/gate integrations.

Selector comparison: 16 failing test names matched BASE; 3 RSEAM missing-content failures; 0 unmatched. Full names and first errors are in base-env.json.

MAC_ATTACH comparison: 16 BASE-matched failures, 3 blocked RSEAM integrations, 2 repeat-only GPU resource failures; see base-env-attach.json.

The initial detached BASE batch lacked the ignored preinstalled server
dependency directory, adding one BASE-only PGlite import failure. A symlink to
the worktree's existing server/node_modules (no install) removed that setup
noise. Targeted NX07/NX75 BASE replay then recorded 3 pass/6 identical native
Darwin failures/0 skip (base-deps-corrected.tap). The corrected negative
mutation test passes. NX86 full traces match the same missing prctl symbol.

Darwin /proc fixture failures are left visible. OUT/test_cleanup.mjs only
cleans descendants of the exact two affected test processes after assertions
finish, verifies current ancestry and cwd before each signal, and lets their
failure reporters flush. No assertion/source changes, process-name/port kill,
foreign temp deletion or GPU lock reset is used. fixture-cleanup.jsonl records
every signal. Self-review keeps required FAIL items as FAIL.

## Inertness, Provides and handoff

The A6 code/content fence diff is empty. js/mapdata.js and every pre-existing
content/cityx file retain their raw SHA (130 total paths). No R1 source,
tools/gfx, js/server, runtime flag, existing test, or KNOWLEDGE.md was edited.
After the local commit, read-only Pages plans contain 4318 identical path/blob/size entries and no ring_seam. Both CLI builds refuse their 838 inherited errors before writing; no site was published.

Provides for buildSeamHeights, SEAM_HEIGHTS_SCHEMA and documentation match.
The four content Provides are absent by the explicit no-content-on-failure
rule. Accordingly A2/A3-final/A4/A5/A7/A8-content cannot be certified; see
self_review.md. No sidecar or full data hash is offered for R2xR/R1e use.
RSURF must first emit road coverage at the exact supplied NW/SW seams. The
owning task can then update the shared surface/base pin and rerun all 950
ports with the unmodified tolerance. Do not substitute terrain height or
locally fork/filter the generator to make these seams pass.

## RSEAM (2026-11-13)

A finite y is not evidence of a road surface: terrain fallback can make dy
look nearly continuous even when one cell has no roads mesh. Make the
precondition check ySource and endpoint distance as well as finiteness, and
keep a direct RSURF-only assertion. A cost-only cell measurement or an
identical terrain function cannot certify continuous road triangle coverage.

STATUS: NO-GO: seam mismatch 2 sampled ports (owner RSURF); A2 failed
