# NX249 - Seasonal litter spatial queries

Base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Branch: `mac/NX249`. Native macOS arm64, Node v24.22.2. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX249`.

## Change and source identity

Every 8 m camera-cell or season rebuild previously scanned tree records from index zero. The factory now builds a 32 m two-dimensional index once, queries only cells intersecting the existing radius-plus-six circle, sorts candidate original indices, and retains the exact original distance and leaf-generation code. Original indices still drive every leaf hash and cap truncation.

Suffix growth is indexed before the next query and length changes bypass a same-cell early return. Shrink and explicit `invalidateRecords()` rebuild once on the next update. Season changes dirty the mesh while reusing the index. Disposal unsubscribes once, clears index storage, disposes owned geometry/material/original map once, and makes later update and invalidation calls inert. Existing update returns, profile budgets and stats fields remain compatible; index counts are optional diagnostics.

The scoped position-writer audit confirms that planting corrections and collider moves occur before `js/trees.js:2439` appends the record. Later tree/veg code reads x/z; shader movement and collider writes do not edit record positions. `install.js:11` retains `trees.recs`, and line 34 passes the same array to the litter factory. Both callers remain byte-identical to base. Evidence: `census.txt`, `focused-context.log` and `audit.json`.

Original source hashes captured before runtime edits:

| File | SHA256 |
| --- | --- |
| js/gfx/veg/litter.js | d8ac48a37dc42d378472f15adb281aafe545f0fbf3f3814ddb2dc20a4df96de8 |
| js/gfx/veg/install.js | d46189883faa21e01d955c78cc56d7175a416f78f72ea708c701c291307b216b |
| js/trees.js | 2045d5b278b9f9e03ba3b5ea67001a99c92c4f86244a4b1da138750c0f986cbb |
| js/gfx/veg/season.js | 4c71e6818c4894a8042bef36943024fe05562d5792f8c42e236a82183b35f859 |
| js/gfx/veg/tree_season.js | 346dc9066cb07d8432d2d80aa615be62a7250ebb6c387aa81e0d2f018d7df9c6 |

Final litter source SHA256: `61190dd995c4261a102e569d405b7f2a1fa9367bf21fd9b78e13f061373984f3`.
Fixture SHA256: `adc570593a7e52df4015381042b4cec1092cf6bfb00d882c78f3e240d0e6c4fb` (31782 bytes, limit 65,536).

## Deterministic evidence

The new test was written before production changes. The original module generated 65 committed cases at positive, negative and cell-edge poses for T3/T2/T2M on January 12 and June 10. Recipes include actual seasonal channels, park/kerb/ground-height variation, both radius boundaries, empty areas, a permuted 1,500-record/9,000-leaf dense fixture, and mutation stages. The sparse 200-by-100 grid uses 10 m spacing and an explicit one-leaf channel recipe, giving the required original 40,556 reads. No source copy is stored in the fixture. Generation code/logs remain outside the checkout in `capture-fixtures.mjs`, `fixture-generation.log`, and `fixture-capture.json`.

| Gate | Original | Final |
| --- | --- | --- |
| FIRST warm (100,100) to (108,100), T3 | 40,556 coordinate reads, FAIL at 4,000 | 1,012 reads, 139 identical leaves |
| Warm T2, both dates | Full-scan reference | 1,012 reads, 139 identical leaves |
| Warm T2M, both dates | Full-scan reference | 520 reads, 67 identical leaves |
| Construction | No spatial index | Exactly 40,000 initial coordinate reads once |
| Empty-area warm move | Whole-array scan | Zero coordinate reads |
| Far-record suffix append | Same-cell stale mesh | Two suffix coordinate reads; zero existing reads |
| Shrink / repeated invalidation | No refresh API | One 20,000-read rebuild for 10,000 remaining records |
| Dense cap/order | First 6,000 leaves | Exact same 6,000 leaves and first-1,000-record prefix |

All 65 original used-range hashes and bounds match: 4,340,736 matrix bytes, 542,592 aLitter bytes, 2,080 bound bytes and 67,824 aggregate live instances. Equality uses SHA256 of raw used typed-array ranges and raw Float64 bounds, with exact count/visibility checks; no tolerance or rounding is applied. Geometry, texture bytes/settings, material properties and shader callback outputs also match original hashes. Frozen test inputs verify that factory execution does not mutate records.

The source audit additionally verifies byte-identical sections: hash/texture/budget (955 bytes), geometry/material/shader/initial bounds (1643), exact distance/leaf generation/cap/y offsets/final bounds (1147), and sweep policy (123). CPU durations are advisory. No GPU, screenshot, photometric or FPS claim is made.

## TASK and A0-A6

| Item | Result | Evidence |
| --- | --- | --- |
| TASK 1: indexed query, original order/hash/cap, rendering bytes | PASS | `final.tap`, `audit.json`, `virtual-evidence.json` |
| TASK 2: suffix/shrink/deferred invalidation, static caller positions | PASS | Regression tests 6-7; scoped writer grep in `census.txt` |
| TASK 3: stationary seasons, inert idempotent owned disposal, compatible API | PASS | Regression lifecycle/sweep/profile tests, including replacement-map ownership |
| TASK 4: original fixtures and test first | PASS | `fixture-capture.json`, pre-edit `base-red.tap`, pinned-base `base-red-current.tap` |
| TASK 5 / failing-first: deterministic sublinear reads and exact output | PASS | 40,556 baseline vs 1,012/520 final; 65 exact cases; cap/empty/mutation/disposal assertions |
| A0: instructions, pinned base, source contracts/hashes | PASS | `requires.json`: 6/6 source regexes with flag m; `source-hashes.json` |
| A1: census, enumerations and caller plumbing | PASS | `census.txt`; only existing litter consumer test is gfx_veg_grass; no new enumeration row |
| A2: red then green, no required skip | PASS | Pre-edit 10 tests: 4 pass/6 expected feature failures; final test on pinned base: 4 pass/7 expected feature failures; final: 11 pass/0 fail/0 skip/0 TODO |
| A3: unchanged focused neighbours | PASS | `neighbours-tracked.log`: 6 pass/0 fail/0 skip, with the new test tracked by E10 |
| A4: required Node water test and advisory software diagnostic | PASS with base/env diagnostic | Water 5/5 reachable, exit 0; both diagnostics exit 1 with the same 7 404 errors |
| A5: selector plus new regression | PASS with classified inherited failures and flakes | Same 465/1479 files, full=false; raw results and per-file comparisons below |
| A6: regexes, syntax, scope, brands, literals | PASS | `audit.json`, syntax and diff-check logs; 6 Requires and 3 Provides regexes pass |

The dependency admission log marker was checked upstream as specified. This job rechecked source contracts on the pinned base and did not read or synthesize final_gate.log. No applicable APPROACH_NX249.md or AGENTS.md was found in the worktree. CLAUDE.md and relevant KNOWLEDGE sections were read; both stay unchanged.

The second named census was also run directly: `nx225-census.log` records 5/5 passing outer assertions, zero failures and zero skips. Its intentionally failing/skipping private child controls remain asserted as designed.

## Commands and exits

Every long command used the supplied local `deadline.mjs` helper through `run.mjs`. Full commands, working directories, UTC times, exits and durations are retained in `commands.jsonl`; complete stdout/stderr is retained in labelled logs. Main commands:

- `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx249_litter_index.test.mjs`: baseline exit 1 on the required 40,556-read assertion; implementation exit 0. TAP captures add only `--test-reporter=tap`.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/e10_hermetic_census.test.mjs tests/gfx_veg_grass.test.mjs`: exit 0, 6/6.
- `node tools/diag.mjs --port <owned-port> --quality lite --software`, 600-second bound: base and final exit 1 with identical 7 resource-404 messages. Final port/PID 59800/181; base 62798/71780; both closed in finally. Both reached tier 1; full renderer strings, resolved preinstalled executable/module paths and source hashes are in `diag-resolver.json`, `diag-base.json`, `diag-final.json`, and `diag-comparison.json`.
- `node --import ./tests/net/register.mjs tools/waterbfs.mjs`, 180-second bound: exit 0; all five destinations reachable. Debug output was directed outside the checkout.
- Required selector inspect `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache`: exit 0, full=false. The exact required `--run --no-cache` command hit its 3,600-second limit during Pages, exit 124, after recorded fixture cleanup stalls. Its complete log is `selector.log`.
- The same verified selection was run again with `--concurrency 2 --test-timeout 300000`; no selected file was removed. The outer bound remained 3,600 seconds. A watcher permits 30 seconds after Node's file timeout before stopping only an identified owned worker. All interventions are retained in `selector-second-meta.json`; source assertions remain unchanged.
- `node --check js/gfx/veg/litter.js`, `node --check tests/gfx_nx249_litter_index.test.mjs`, and `git diff --check 97e97eaf5433f7f7cdb9e4aac082621014baf31d`: exit 0. Source/scope/brand audit exits 0. Targeted `scanJsLiterals` returns zero findings for both changed JS files; its initial evidence helper used the wrong return shape and was corrected without changing the scanner or assertions.

Literal completed selector line:

```text
TEST_SELECT pass=5265 fail=41 files=465 ms=3405538 skip=23
```

## Selected failures and host limits

The complete run has 41 failures across 18 unchanged test files. Stable errors are reproduced on the pinned base; host-specific process supervision/publication stalls are retained as base/env. NX87 timing observations vary between repetitions, so no claim is made that every child name or original 10-second timeout repeats byte-for-byte. Queue telemetry and voice-host timeouts are classified as flakes only after bounded base comparisons and three isolated final passes, following the existing E10 knowledge guidance. The earlier voice probes used a shorter 60-second bound; they also passed all 25 assertions, and were repeated at the selector's 300-second bound. No assertion, fixture expectation, skip, or selected filename was changed. The required new test has zero failure, skip, cancellation or TODO.

| Selected file | Classification | Bounded comparison evidence |
| --- | --- | --- |
| server/test/i1a_economy.test.js | base/env | remaining-server-base.jsonl: identical missing /work restart directory |
| server/test/i1e_internal.test.js | base/env | remaining-server-base.jsonl: identical missing /proc task/children invariant (PID differs) |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env | remaining-server-base.jsonl: same swallowed-handler false/true assertion and child-rss-ceiling/resource-baseline failure |
| server/test/nxzcap_port_room.test.js | base/env | remaining-server-base.jsonl: same near-cap receipt assertion, actual 2 versus expected 0 |
| tests/gfx_xb5bsl_slices.test.mjs | base/env | known-comparisons.json: exact dispatch bytes 206449, actual c665cb47... versus expected 8344fb6b... on both revisions |
| tests/i18n/nx131_js_scan.test.mjs | base/env | additional-plain-base.jsonl: same existing complete-inventory baseline false/true assertion; changed-source literal scan is separately zero |
| tests/j12b_spots.test.mjs | base/env | known-comparisons.json: identical e6838525... versus cf047380... checked-in generator hash |
| tests/nx80_queue_fixture_isolation.test.mjs | FLAKE; no source/assertion change | nx80-base.jsonl: 8/8; two base expiry passes; nx80-final-expiry-1/2/3.jsonl: three isolated passes; selected telemetry failure retained |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | known-comparisons.json: four exact Linux prctl symbol-not-found failures |
| tests/nx87_overlap_fixture_contract.test.mjs | base/env; variable supervisor timing | nx87-base.jsonl and nx87-final.jsonl: ps probe timeout and interrupted-consumer invariants recur; exact child names vary. BASE cleanup repetitions 3/4/6 fail the ps observation invariant; original 10-second timeout/hang and forced worker stop remain explicitly recorded |
| tests/pages/build_pages.test.mjs | base/env | pages-base.jsonl and pages-base-meta.json: same file shutdown stall under identical 300-second timeout plus 30-second grace |
| tests/pages/glb_parts.test.mjs | base/env | pages-base.jsonl: same source-context unresolved-member-vi refusal in the committed public build |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | pages-base.jsonl and pages-base-meta.json: same append-barrier/lifecycle failures and shutdown stall |
| tests/v2/i1e_activation.test.mjs | base/env | i1e-base-repro.jsonl and i1e-final-exact.jsonl: same ENOENT scandir /proc; combined-run shutdown failure and cleanup interventions retained |
| tests/v2/nx07_migration_scope.test.mjs | base/env | known-comparisons.json: both exact unsupported-Darwin Linux supervisor errors |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | v2-remaining-base.jsonl: same held-startup assertion and unsupported-Darwin supervisor errors |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | v2-remaining-base.jsonl: all eight borrowed-session startup errors recur, with only temporary paths varying |
| tests/voice_qa/host.test.mjs | FLAKE; no source/assertion change | additional-plain-base.jsonl: all 25 host assertions pass; voice-final-matched-1/2/3.jsonl: three complete 25/25 isolated passes under the original 300-second bound; selected file timeout retained |

The initial NX87 worker was still alive after its final timed-out test, with no children; its identity and cwd were checked, then its ignored TERM was escalated to KILL. I1e's owned interval fixture processes also remained alive after its /proc failure and were stopped by verified PID/cwd identity. These interventions are explicit in `selector-worker-timeout.json` and `selector-i1e-cleanup.json`. NX87 host-load failures can vary in child name or manifest as a one-second process-probe error, interrupted consumer, or shutdown timeout; raw baseline and final results are retained rather than rewritten. Exact stable errors are checked in `known-comparisons.json`. Linux CI remains responsible for the post-merge host run.

## Provides, census and scope

All three Provides regexes are tested in the new test and rechecked by A6: `export function createLitter\(`, `invalidateRecords\(`, and `export const litterBudget`. Behaviour covers enabled and disabled profiles, original budgets/returns/stats, same-cell edits/reorder, deferred coalesced rebuilding, automatic growth/shrink, season refresh, exact bytes/order, and disposal ownership/inertness.

The test reads only repo-relative production modules and its committed fixture. It has no pinned-Git command, host path input, host-env input or CENSUS_ALLOW row. The tracked E10 census passes. Both named census files, the i18n baseline, install.js, trees.js, CLAUDE.md and KNOWLEDGE.md remain byte-identical to base. The changed-file scan uses scanBrandText/brandHits with the validated existing allowlist and reports zero hits; both changed JS files contain only ASCII. No registration, species, content key, package/lock file or caller edit was added.

Exactly four owned paths are committed: `js/gfx/veg/litter.js`, `tests/gfx_nx249_litter_index.test.mjs`, `tests/fixtures/nx249/litter_parity.json`, and this report. Final diff statistics, scope audits and source hashes are retained outside the checkout. Temporary detached comparison worktrees are removed after their bounded comparisons. No push, deployment, release, install/download, paid API, credential access or child-agent work was performed.

## NX249 (2026-11-12)

Spatial candidates must retain the original array indices: those indices seed each leaf and determine which leaves survive a global cap. Gather nearby cells, keep the exact original point-distance check, and restore original index order before generation. Check persistent-array length before a camera-cell early return; use suffix indexing for growth, one rebuild for shrink, and an explicit deferred invalidation for same-length position edits or reorder. Separate index dirtiness from seasonal mesh dirtiness. Raw used-range hashes plus coordinate-getter counts give a deterministic parity and scaling gate without a wall-time threshold.

STATUS: GO
