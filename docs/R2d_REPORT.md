# R2d — SE ring B (2026-11-13)

TASK 1 upstream capability stop: **0/262 complete sector cells**. The pinned
shared path accepts B ownership and deep-valid building buffers but emits no
ground/road/water/bridge square surfaces. The committed driver is a minimal
failing reproducer, not the completed generator. No content files are added.

Base: `fcfceecdf2ff6e93d58dfa6e1137716461986da7`; branch `mac/R2d`.
CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
OWN: 262 in / 0 partial; key SHA
`84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a`.
Disjoint from all four ring-A indices; union with R1d's 13 source-B keys is
275 SE B keys. Twenty OWN cells touch R1d.

## Blocker and reproducer

The direct R1d one-cell call with `{ownedKeys:['13,4'],ring:'B',out}` rejects
`input, out and scratch are required`. Fallback through
`resolveRingRegion({ring:'B'})`, an owned-key extension and `measureCell`
succeeds for a typed synthetic building. Deep validation returns 0 errors,
but decoded `meshes` is empty. Bridge `240892516`, layer 1, `bridge:yes`,
`inPieces:false`, belongs to that real R0 cell and has no rendered deck.

Owner **XB8c1** must expose the shared full-square surface path. R1d's
`docs/ring/R1_SE.md` also explicitly records this missing capability.
The fixed CITYX generator's 5100 m emission and CITYX bounds cannot provide
the ring B adapter. No generator, classifier, roadnet, terrain or kit code
is forked or edited. TASK 1 requires stopping on this condition.

Owner **R1d** additionally needs recorded seam endpoint heights and matching
tolerances. Its committed ports contain 2D points and IDs only. No seam PASS
or fabricated tolerance is asserted.

See [R2_SE.md](ring/R2_SE.md) for the executable fixture and contract limits.
All raw evidence is in `/Users/macstudio/hp-world-work/jobs-out/R2d`.

## Verification

The first test is the prescribed ownership coverage assertion. On a detached
pinned BASE it exits 1 for `R2d missing 262 of 262 owned keys`, with no module,
syntax, skip or timeout reason. A0 source requirements pass 14/14; required
absence and CSV pin pass. Host log markers are not read or synthesized.

The coverage test remains red on the final tree: **7 pass / 1 fail / 0 skip**
both plain and with `--import ./tests/net/register.mjs`. The passing tests
cover the key fingerprint, all ring-A exclusions, 275-key union, callable
reproducer, key-sha/foreign/duplicate/order rejection, malformed CSV geometry,
refusal to check/resume an absent sector and absence of ring-B payload runtime
references. This is not the complete TASK 7 acceptance suite: complete payload
geometry, stable source IDs and seam equivalence remain blocked.

## Commands, exits and regression

`OUT=/Users/macstudio/hp-world-work/jobs-out/R2d`.
`CSV=/Users/macstudio/hp-world-work/macq/jobs/R2d/incoming/inputs/box-attach/R1a-in/overture/ov_ring.csv`.
`SEL=/Users/macstudio/hp-world-work/macq/jobs/R2d/incoming/inputs/box-attach/primer/test_select.mjs`.
The selector uses the supplied MAC_ATTACH mapping. All long commands use
`node "$OUT/deadline.mjs" <seconds> <command> ...`; the native timeout wrapper
verifies descendant ancestry and cwd before signals. `run.mjs` records exact
argv, cwd, timeout, exit, wall time and combined log SHA for the table commands.
`TMPDIR` is under this job's scratch directory for the regression runs.

| Command / gate | Exit / result | Evidence under OUT |
|---|---|---|
| `git show "$BASE":<required-path>` + regex(m), frozen CSV SHA | 14/14, required absence and CSV PASS | `requires.json` |
| `git grep -n -e ring_b -e ring-b "$BASE" -- js server tests tools index.html` | 0; census captured before edits | `census.txt` |
| Detached BASE: `node --test --test-reporter=tap --test-name-pattern='^R2d owns all 262 SE ring-B keys$' tests/ring_b_se.test.mjs` | 1; correct coverage reason, 0 skip | `red.tap`, `base-red.json`, `base-red-tap.json` |
| `dl 4500 node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv "$CSV" --out "$OUT/scratch/first"` | 1; owner XB8c1 precondition | `generation-first.log`, `generation-first.exit`, `capability-cli.json` |
| Plain `node --test --test-reporter=tap tests/ring_b_se.test.mjs` | 1; 7/1/0 | `final-plain.log`, `.json` |
| Same test with `--import ./tests/net/register.mjs` | 1; 7/1/0 | `final.tap`, `final-preload.json` |
| A9 named regression, exact 27-file argv in metadata, concurrency 1 | 1; 179 pass, 4 fail, 2 existing skip | `regression.log`, `.json` |
| Same 26 existing files on detached BASE | 1; 172 pass, 3 fail, 2 skip | `regression-base.log`, `.json`, `regression-comparison.json` |
| `dl 600 node tools/waterbfs.mjs` | 0; 5 successes, 0 blocked/no-water | `waterbfs.log`, `.json`, `water_debug.png` |
| `dl 300 node tools/ci_brand_grep.mjs` | 0 | `brand.log`, `.json` |
| `dl 300 node tools/gfx/ring_budget.mjs --check`, candidate and BASE | both 1, byte-identical; base/env | `budget-comparison.json`, `budget-{base,final}.log` |
| `dl 300 node tools/build_pages.mjs --commit HEAD --json --out "$OUT/scratch/pages-final"`, pinned BASE equivalent | both 1, byte-identical inherited findings | `pages-{base,final}.log`, `.json` |
| Shared `compileRules` + `selectFiles` on BASE tree plus all four new paths | 1506 files, same list/hash, no ring_b | `pages-comparison.json`, `pages-files.txt` |
| `dl 180 node "$SEL" --base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --json --no-cache` | 0; full=false, 56/1686 files | `selection.json`, `selection-final.json` |
| `dl 2400 node "$SEL" --base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --run --no-cache` | 1; 820 pass, 19 fail, 10 skip | `selected.log`, `.json` |
| Exact 55 existing selected files on detached BASE, via selector's exported `runTests`, concurrency 1 | 1; 780 pass, 22 fail, 16 skip | `selected-base.log`, `.json`, `selected-base-files.json` |

No full suite was run. `selection-final.json` selects the same 56 paths as the
initial selection; `full=false`, so SELECTOR_FULL_SKIPPED is not applicable.
Existing selected browser regressions ran headless under the host's regression
exception, including the NXJC rendered fixture. The new tests and the ring
precondition probe use Node only. No rendering or GPU performance is certified.

The three named-regression inherited failures match BASE by exact test name and
assertion/error: `real deck-aware core, Float32 round trip and ordered extension
retain upstream semantics` occurs twice with the same final-bit float mismatch;
`NX78 shipped consumer survives descriptor contention, partial initialization
and cleanup faults before clean validation` fails for missing
`/usr/bin/prlimit`. Classification: **base/env**. The sole new named-regression
failure is `R2d missing 262 of 262 owned keys`.

```text
TEST_SELECT pass=820 fail=19 files=56 ms=1246267 skip=10
TEST_SELECT pass=780 fail=22 files=55 ms=1250512 skip=16
```

Sixteen selected failures repeat on BASE with matching error signatures after
normalising only the worktree root. Their full test names and both error
excerpts are in `selected-comparison.json` and `selected*-common-errors.json`.
They cover Linux-only FIX2FU/NX86/NX07/NX75/I1e supervision and the existing
Pages refusal/stub-login assertions: **base/env**. The Pages test uses
`stub_wrangler.mjs` and dry-run fixtures; no live account or deployment is used.
BASE also has six failures absent from the candidate: three ignored-module-link
import failures, two G7 schema tests and one NX07 forward-DDL fixture.

The two remaining existing selected failure entries are the NX265 parent test
and its nested `call misses` case, from one 20,000 ms child spawn timeout.
They do not reproduce in focused follow-ups: **64/64 pass, 0 skip** on BASE
with preload and on the candidate plain. They remain recorded as a transient
selected-run timeout; the original 19-failure selector result is preserved.
Follow-up commands/exits: `nx265-base-preload.json` and
`nx265-final-plain.json` (both exit 0). The deliverable failure is the missing
262-cell R2d coverage. No rerun is substituted for the selector result.

Both selected runs encountered Linux-only FIX2FU and I1e `/proc` supervision
failures which left their own fixtures running. Only PIDs descended from this
job's recorded exec shell PIDs, with freshly verified cwd inside this worktree
or OUT, were signalled. Verified detached leaves were reaped before parent workers;
SIGKILL was used only after SIGTERM grace when FIX2FU retained its handler.
The selectors continued through the remaining files. Proof and each signal
are recorded in `owned-process-audit*.json` and `owned-process-cleanup.json`.

## Data, seams, costs and resources

CSV size: **91,889,960 bytes**. Source JSON SHA (LF-normalised):
`5e60094fb88b28413e81ef802b92bd6f0df2a5f7f186b42c631f74421a072e5f`. Sector source SHA:
`51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
Reproducer SHA: `2fbbacde0f7a2e6faf956bb2a2df264778a2ed721c671e553bdd44f3379a35f5`.
Test SHA: `3271c59d2602410b198e65d14a83d7ca6b313a6577f7301d8e29178f75db7236`.
All inspected shared/tool/contract source hashes are in `requires.json` and
`source-shas.json`. Payload/index manifest SHA is unavailable because neither
is generated. Generated sector payload files/bytes: **0 / 0**; largest: none.
Committed content bytes: **0**. No inventory equality or 262-cell schema claim.

The failing synthetic fixture contains 6 files / 19,583 bytes; its largest
file is `cell/manifest.json`, 12,323 bytes. Its decoded LF-normalised SHA is
`175f8537cc992650ef26a3555ddbd0a6158cce67c5cf99d7c8d0c6f6b0866989`.
`brandHits` is 0 on changed text and all decompressed synthetic JSON. The fixture
is not counted as a complete OWN cell. Fixture deep validation has 0 errors.
Its own costs are not extrapolated to any of the 262 cells.

`seam.json` retains all **180 R1d ports facing OWN**, source IDs, 2D endpoints,
and reverse obligations marked unmatched. All 180 lack recorded endpoint
heights and tolerances. One port is
`alley:1125569281:5b0e3f4badc3b270:cell::135.299388501`; the remaining exact
IDs are in that evidence file. R2b/R2c and the 10 km edge remain pending for
R2e; no generated ports or compatibility claim exist.

```text
RING_B_DET: NOT_RUN upstream capability stop; 0/262 complete cells
RING_B_SEAM6K: BLOCKED 0/180; owner R1d heights/tolerances absent
RING_B_COST_P95: T3 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T2 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T2M calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T1 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T0 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
```

`costs.json`: 0/1310 finite measured rows. Far-cell over at T1/T0 is
**UNMEASURED**, not an empty passing list. `cellmix.json`: audit NOT_RUN,
0/262 cells audited, hard counters and HOST list unknown. No variant-space
exhaustion was observed in the one-building probe; the full-halo XB1R gate
was not run. No budget/LOD/density values change. Budget stdout SHA matches
BASE exactly: `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`.

Partial WORLD cells: **0**. No sector heights or outside-WORLD samples are
generated; fallback measurements are unavailable. Independent generation,
determinism comparison and bulk partition/halo/assignment were not admitted
after the TASK 1 stop. No completed-cell resume checkpoint exists.

Failing CLI probe peak RSS: **421312 KiB** (single Node process;
no full-generation RSS claim). Observed scratch maximum: **715350145 bytes**,
904 one-second samples during the remaining regressions; this is a sampled
logical-byte maximum, not an unsampled whole-run peak. The largest observed
scratch file is a headless-browser fixture model (36778224 bytes),
not ring data. Earlier fixture scratch allocation was observed at 100 KiB.
`resources.json` records the sample basis; `artifact-audit.json` records each
synthetic output size and decompressed LF-normalised hash.

## Isolation, Provides and review

The protected-path diff against the pinned BASE exits 0. All **129** pre-existing
CITYX files plus `js/mapdata.js` retain their SHA-256 (**130/130**). Runtime,
server, ring A, tools/gfx, gfx2, v2, budgets and KNOWLEDGE.md are unchanged.
Pages CLI refusal is identical to BASE (SHA
`140b8e7c67c65fc4cd615deb11084a9e5bde0d67fd4bcc00f77a481ad3119187`);
the shared selection file-list SHA is
`f785ec8595b55995da8b54f89547bbf16111ae18ee71d0a1c512ab9d21331da8`.

Only four new WRITE_SET files are committed: the failing precondition driver,
test, contract note and this report. Incidental: **none**. No content is
committed. `buildRingBSector` and the documentation schema symbol exist;
`content/cityx/ring_b/se/sector.json` does not, so Provides and the full feature
acceptance are **FAIL**. The report is copied byte-for-byte to OUT.

`self_review.md` explicitly rechecks TASK 1–7 and A0–A10 with PASS/FAIL,
commands, exits and evidence. Required data/cost/seam/XB1R failures remain
unresolved and forbid GO. No push, deploy, install, fetch, paid API, child
agent or credential access was used. Scratch is removed. The final cwd audit found two remaining Node processes
with PPID 1: `11674` in `OUT/base` and `70226` in this worktree. Their current
ancestry cannot be verified against this session, so the binding host rule
forbids signalling them. Neither is signalled. The detached BASE worktree is
retained to preserve its live cwd; base-worktree cleanup is an additional
required **FAIL**, recorded in `remaining-process-audit.json`,
`remaining-worktree-processes.txt` and `cleanup.json`. Host cleanup is needed;
these environment observations are not the reason the 262-cell deliverable fails.

## R2d (2026-11-13)

Deep schema validity of a cost fixture does not certify a full ground square
or rendered bridge. Establish that upstream capability before partitioning
the full CSV or treating measured building costs as a complete ring payload.
KNOWLEDGE.md remains unchanged.

STATUS: NO-GO: XB8c1 shared full-square ring surfaces unavailable; 0/262 cells
