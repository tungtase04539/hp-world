# RGCLEAN3bFU

Pinned merged base: `9c2b1ea9f4a2e39230514a96820c42de035f8c1d`. Branch: `mac/RGCLEAN3bFU`.

The two shared-v2 purity assertions now accept any subset of the three reviewed RGCLEAN3b diagnostics, including an empty result. Diagnostic paths, dependency messages and chains normalize separators; exact rules, messages, positions and chains remain checked. `ok` must agree with whether diagnostics remain. The purity checker and production sources are unchanged.

The recording-context buoy golden checks exact strokeText then fillText ordering, stroke width 3, coordinates, font, alignment and colors for null → `N`, 0, 7, -1 and 12.5, on both atlas light variants and the north marker. The oracle regression runs both existing test callbacks with every remaining diagnostic subset, both separators, unexpected impurities and altered positions/chains.

The original RGCLEAN3b TEST_SELECT timed out (exit 124), as recorded in `docs/RGCLEAN3b_REPORT.md:669`; it did not produce a final TEST_SELECT line. This follow-up records a separate bounded rerun on the merged tree.

## Test oracles updated

These are the only existing assertion changes, authorized by follow-up task 1; both files are in WRITE_SET.

| File | Before | After |
| --- | --- | --- |
| `tests/v2/contracts.test.mjs:64` | Exact ordered three-diagnostic array; `ok=false` required. | Each normalized diagnostic must equal one of the same three complete allowed records; empty/partial results accepted; `ok` agrees with emptiness. |
| `tests/v2/nx12_purity.test.mjs:276` | Exact `{ok:false, violations:[three diagnostics]}`. | Same subset check, retaining actual-tree read coverage and all synthetic impurity controls. |

Diagnostic positions and complete dependency chains remain exact. Source-entry paths normalize separators before checker access as well. No assertion outside WRITE_SET was changed.

## Focused validation and fails-on-base evidence

All commands ran from the worktree through [run.py](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/run.py), which applies an external timeout and records argv, exit code and elapsed time beside each raw log. Focused test limits were 900 seconds; selector limits are 5400 seconds, including the shared Mac slot wait. No full suite was run.

Touched-test gate:

```sh
node --test --test-reporter=tap tests/v2/contracts.test.mjs tests/v2/nx12_purity.test.mjs tests/pages/rgclean3b_slice.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap tests/v2/contracts.test.mjs tests/v2/nx12_purity.test.mjs tests/pages/rgclean3b_slice.test.mjs
```

| Run | Pass | Fail | Skip | Exit |
| --- | ---: | ---: | ---: | ---: |
| Final plain touched tests | 144 | 2 existing on base | 0 | 1 |
| Final register-preloaded touched tests | 144 | 2 existing on base | 0 | 1 |
| Pinned-base versions of all three test files | 142 | Same 2 | 0 | 1 |
| New RGCLEAN3bFU tests alone, plain | 2 | 0 | 0 | 0 |

The 135 contracts/NX12 cases and both new cases pass. The two unchanged slice failures reproduce with identical assertion payloads on pinned base:

- `RGCLEAN3b whole shipped family equals dispatch minus exactly FOUR owned occurrences`: actual 24 findings versus frozen 33, after sibling cleanups merged.
- `RGCLEAN3b protection pins, defaults, immutable fixtures and SENS1 nonowned fields stay byte-identical`: the current `*baseline*` inventory includes `tests/lm/cifix93_baseline.mjs`, absent from historical dispatch `c189e81ceb28a6e4f6498526b72524ed6d7530d2`.

These are existing merged-tree assertion problems, not claims of Mac-only behavior. Their assertions are unchanged. This report does not call the whole touched-test command green. Exact comparison: [touched-base-comparison.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/touched-base-comparison.json). Raw runs: [plain](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/touched-plain-final.log), [preloaded](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/touched-preloaded.log), [base](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/touched-base.log).

For the fails-on-base regression, the committed new tests run directly while a Node load/read overlay supplies one unchanged assertion file from pinned base. Both variants fail with `ERR_ASSERTION` on the now-valid empty diagnostic result, while the buoy golden passes. The updated tree passes both new tests. This proves the acceptance change without modifying production or weakening unknown-impurity checks. Evidence: [contracts base counterexample](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/new-regression-base-contracts-direct.log), [NX12 base counterexample](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/new-regression-base-nx12-direct.log), [candidate](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/new-regressions.log), [overlay](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/base-overlay.mjs).

## Census merge preservation

`tests/e10_hermetic_census.test.mjs` is unchanged from pinned base (SHA-256 `4463f91ab34d03a92e6fc6850ec6dc91b30daed696218987d868077bbc2c357b`). Its 28 registry entries equal the union of the two merge parents: 26 entries in `fe3dd0fdcaec8a1cd2603c7f1c5f66628551b282`, 27 in `86901f760000d460cd2a8bec433032d0f81cc26f`. Every key and explanation from both parents is retained, including both RGCLEAN3b rows and the RGCLEAN3a/d/f/g rows. Zero dropped or altered entries. [Executable audit](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/check-census.mjs), [result](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/census-merge-union.log).

## Selector reruns on the merged tree

The diff-based preview selects 67 of 1838 files with `full=false`. The explicit RGCLEAN3b preview selects 89 with `full=false`; its inputs include the five port/service/slice files, contracts/NX12/NX02, the census, and three additional pilot/fishing witnesses. The full input list is [selector-rgclean3b-files.txt](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-rgclean3b-files.txt). Preview evidence: [diff](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-changed-preview.log), [explicit](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-rgclean3b-preview.log).

Diff-based command (5400-second timeout):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9c2b1ea9f4a2e39230514a96820c42de035f8c1d --run --concurrency 2 --test-timeout 180000
```

Literal result, `full=false`, exit 1:

```text
TEST_SELECT pass=1102 fail=15 files=66 ms=500725 skip=18
```

[Raw selector log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-changed-run.log), [command/exit/timing](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-changed-run.json). Its Mac slot wait was 495400 ms; the whole invocation completed in 997.163 seconds.

All 15 failures reproduce on pinned base. Comparisons preserve complete messages and actual/expected assertion payloads, excluding elapsed durations, Node stack frames and standalone child-spawn PID metadata; raw output remains in the logs. Numeric assertion values, including geometry floats, are not normalized.

| Selected file | Failing cases | Classification and evidence |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: Linux `prctl` is unavailable on macOS. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: NX75 supervisor requires Linux `/proc` and `prctl`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: same unsupported supervisor/startup observation. |
| `tests/pages/build_pages.test.mjs` | 2 | Existing base release refusals: the same 24 source-context findings; dry-run/stub login test returns 1 versus expected 2 because the build is refused. |
| `tests/pages/rgclean3b_slice.test.mjs` | 2 | Existing frozen-count and historical-baseline-inventory problems documented above. |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 | Existing frozen count: actual 24 versus expected 36. |

Exact base comparisons: [ten Linux-only cases](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-linux-base-comparison.json), [three other page cases](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-pages-base-comparison.json), [two unchanged RGCLEAN3b cases](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/touched-base-comparison.json). Base logs: [NX86](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-base-linux-root.log), [NX07/NX75](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-base-linux-v2.log), [other pages](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-base-pages.log).

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's existing Mac quarantine for a Linux `/proc` watchdog, classified base/env and rerun on Linux by laptop CI. Thus 66 of the 67 previewed files run. The selector's `skip=18` combines 17 existing skips (R0 attachment gates, Python/Pillow, and NQOC gltfpack) and one existing TODO. No skip or TODO was added here. The three E10 census cases pass. Deployment-related selected tests use `--dry-run` and `stub_wrangler`; they perform no deployment or account access.

Explicit RGCLEAN3b rerun command (5400-second timeout):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9c2b1ea9f4a2e39230514a96820c42de035f8c1d --files-from /Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-rgclean3b-files.txt --run --concurrency 2 --test-timeout 180000
```

The explicit invocation uses the named file list (`base=files` in selector INFO); every Git comparison and replay in this report uses the pinned merged base. Literal result, `full=false`, exit 1:

```text
TEST_SELECT pass=1376 fail=17 files=88 ms=476701 skip=18
```

The selector reports `TEST_SELECT_INFO base=files changed=12 selected=89/1838 full=no`. Its configured Mac slot wait reached `TEST_SELECT_WAIT_OVERFLOW 1200008` and then ran under the selector's existing overflow behavior; it did not acquire a slot. Total invocation time was 1677.567 seconds, within the 5400-second timeout. The same Darwin quarantine accounts for the 89 selected versus 88 executed files. [Raw explicit log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-rgclean3b-run.log), [command/exit/timing](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-rgclean3b-run.json).

All 15 failures shared with the diff-based run have identical assertion payloads under the comparison above: [15/15 comparison](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selector-rerun-common-comparison.json). The two additional events are the NX20 base/env failure below. Both new regression cases, all 135 contracts/NX12 cases, NX02, the five requested RGCLEAN3b files apart from their two unchanged slice assertions, and all three E10 census cases complete as recorded in the log.

The explicit selection additionally reaches `tests/nx20_hermetic_inputs.test.mjs`. Its `g5b` child and aggregate parent fail identically on base because the legacy geometry snapshot pins ARM floating-point values differing by about `2e-16` (for example actual `-0.7253087079993067`, expected `-0.7253087079993069`). This is base/env, with two selector failure events for one underlying snapshot mismatch. No fixture or numeric tolerance changed. [Base replay](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-base-nx20.log), [exact payload comparison](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/selected-nx20-base-comparison.json).

## Scope and final gate

The final diff contains exactly the four WRITE_SET paths: `tests/v2/contracts.test.mjs`, `tests/v2/nx12_purity.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs` and this report. `git diff --check` passes. The required fishing/pilot preconditions hold, and production sources, content, checker tools and the E10 census are byte-identical to pinned base. No test assertion outside WRITE_SET was edited.

Incidental: none.

The deliverable is GO: the new golden and subset regressions pass, each old purity assertion fails the new empty-subset counterexample, and no new selected failure was found. The complete touched-test and selector commands remain red from the explicitly documented existing base failures; they are not represented as fully passing. [Post-commit scope and report audit](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3bFU/final-audit.json) records the commit, clean worktree, four-path scope, diff check and identical repository/evidence report copies.

STATUS: GO
