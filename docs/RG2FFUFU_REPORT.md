# RG2FFUFU — reviewed world pin and historical oracle conflict

**NO-GO:** the requested current-world re-pin is supported by the source review, but conflicts with the CIFIX69 historical M1c byte proof now used by `doson_flagoff`. The requested patch is committed for review; the existing gate remains unchanged.

Base: `b366e10e6e59749dd3686c74f128ad46e1b6105e`. Branch: `mac/RG2FFUFU`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/RG2FFUFU`.
Native Darwin arm64, Node v24.22.2. No local noibo ref or Git log/ancestry precondition was used.

## Preconditions and F1 source review

Both content preconditions hold: the fixture main hash starts `1f5deea099df622c`, and `sign_generic.mjs` contains `RG2FFU: public street/bridge wayfinding names`. Read CLAUDE.md, relevant KNOWLEDGE.md sections, RG2FFU/CIFIX69/M1c/SC07R reports, and the supplied build-error attachment.

Direct blob recovery from the reported pin source `4291d89df:js/world.js` succeeds and matches the complete original hash. The immutable M1c merge has the same world bytes. Compared those recovered bytes with the pinned dispatch tree and reviewed **all 27 diff hunks**, comprising 367 added and 116 removed lines:

| Hunks | Changes reviewed | Do Son flag-off result |
| --- | --- | --- |
| 1–2 | Existing foot-surface import and shared theatre plaza containment | No Do Son import, loader, fetch or guard change |
| 3, 5–13, 17–23, 26 | Finite authored lightbox, shop, street and house-number text tables and their call sites | No Do Son import, loader, fetch or guard change |
| 4, 25, 27 | Theatre paving, fountain geometry/materials/heights and shadow exclusion | No Do Son import, loader, fetch or guard change |
| 14–16 | Remove obsolete decorative traffic-light props and calls | No Do Son import, loader, fetch or guard change |
| 24 | 100-line legacy school cleanup inside `if (SCHOOLS_ON)`, plus lightbox text projection | No Do Son import, loader, fetch or guard change |

The only changed static import adds the existing theatre plaza helpers from `foot_surface.js`. All five dynamic imports and the one fetch remain identical. Every Do Son-related line and the complete legacy Do Son section, including its guards and placement logic, remain byte-identical. No `doson.js` or `doson_loader.js` edge exists in world.js. **No hunk breaks the specified neutrality condition.**

Accordingly, changed only the `js/world.js` entry in `tests/fixtures/doson_m1c/boot_hashes.json`:

```text
acba4d989889d9467b4ad68ef359272bda9c4f544617ecb8948be28c4b42b04a
→ d338469d26de084a7e9c6d47c980b684299f977219b7e65a4e0c72609ed23a17
```

All four other entries remain unchanged. Added one line under KNOWLEDGE.md §8e and one isolated Node regression for the reviewed current-world pin and absent module edge. Its first statement self-loads the repo register; subsequent imports are dynamic.

Evidence: `pin-source-recovery.json`, `world-since-pin.diff`, `world-review.diff`, `world-review.json`, `oracle-scope-audit.json`, `final-scope-audit.json`.

## Why F1 cannot receive GO in this dispatch

The supplied snapshot includes CIFIX69's later change to `tests/doson_flagoff.test.mjs`. Its first test now reads boot bytes at immutable M1c merge `1b03aa732954b515303fb628df0e794620528f0a` and its first parent. Historical objects are available. The fixture is therefore serving two incompatible purposes:

| File | Historical M1c bytes | Requested current fixture |
| --- | --- | --- |
| main.js | `c70b78ad…` | `1f5deea0…`, already present on base |
| world.js | `acba4d98…` | `d338469d…`, this requested re-pin |

The unchanged first test fails on historical main.js on both base and candidate: actual `c70b78ad7e3afaa4993c4cb0007ffc30f72cc29ab3c2b34a805bbaac21f07618`, expected `1f5deea099df622cf8e1993fffffdd42accfbf55b1ae4f77bab0d6ad1911c9bf`.

To expose the world consequence independently, `oracle-control.mjs` executes the existing guard body with the historical main hash supplied **only in memory**. The base world fixture passes the full guard, including the current module-boundary scan. The candidate then fails specifically on historical world.js: actual `acba4d98…`, expected `d338469d…`. Neither the gate nor the on-disk main pin is changed by that control.

Thus the identical first main failure cannot clear the patch: this re-pin adds another historical mismatch behind it. The current-pin regression passes, but the required whole `doson_flagoff` suite remains **1/1/0**. Historical and current snapshots need separate fixture scopes, or an explicitly revised oracle contract, before this patch can receive GO. Gate tools and existing gate tests were left unchanged.

Evidence: `base-doson-plain.tap`, `candidate-doson-preload.tap`, `historical-world-control.json`, `oracle-control.mjs`.

## F2 and required validation

`node --import ./tests/net/register.mjs --test --test-reporter=tap tests/gfx_xb10b_look.test.mjs` passes **9/0/0** on native Mac, including “empty runtime overrides…” and “nested runtime branch…”. No package installation or XB10b code change was needed.

Counts below are pass/fail/skip:

| Check | Result |
| --- | --- |
| New regression on pinned base, plain / preloaded | **0/1/0 each**, intended world-hash assertion |
| New regression on candidate, plain / preloaded | **1/0/0 each** |
| doson_flagoff, all tests | **1/1/0**, historical main mismatch above |
| Existing CIFIX69 behavioral regressions | **4/0/0** |
| gfx_xb10b_look, preloaded | **9/0/0** |
| rg2_release_policy | **14/0/0** |
| rel2_release_blockers | **17/0/0** |
| czp2_release_refs | **4/0/0** |
| Protected-source, fixture-scope and whitespace audits | PASS |

The new regression was run before the pin change while all existing tracked files matched the pinned base. Both red runs fail by the intended hash assertion, with no import error or skip. Required release suites passed in the candidate selector run as well as the initial baseline cohort. The existing E9 real-font browser check ran headless as selected and passed; new tests and audits are Node-only. No GPU performance or visual acceptance claim is made.

Evidence: `base-new-regression-{plain,preload}.tap`, `candidate-new-regression-{plain,preload}.tap`, `gfx-xb10b-preload.tap`, `base-required.tap`, `test-select.log`.

## Selector and base controls

**SELECTOR_FULL_SKIPPED:** the unchanged selector's pinned-base preflight requests FULL because the boot fixture reaches 58 tests, exceeding its helper limit of 40. The task forbids the full suite. No full suite was run.

`select-focused.mjs` uses the selector's public graph/mode/name APIs to recover the selections for every changed file. Their union has 63 files, exactly matching `selectedBeforeFull`; adding the missing named regressions produces 66 required files. Thirteen test seeds reproduce exactly those 66 through the normal CLI, with zero missing or extra files. All four final changed files were included in the analysis.

The normal CLI ran through `run-selector.py` with a 10,800-second outer timeout:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b366e10e6e59749dd3686c74f128ad46e1b6105e --files-from /Users/macstudio/hp-world-work/jobs-out/RG2FFUFU/focused-seeds.txt --run --no-cache --test-timeout 300000
```

Explicit inputs make the CLI report `base=files`; those inputs were derived from the pinned base. Its shared test slot wait was 2 ms. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is recorded as **base/env**, for Linux CI replay. The remaining 65 unique files executed.

```text
TEST_SELECT pass=885 fail=19 files=65 ms=756792 skip=10
```

Replayed exactly the ten failed files at the detached pinned base in this same owned worktree, retaining its installed dependencies and ignored inputs; then restored `mac/RG2FFUFU`. The bounded base launcher also acquired the Mac-wide test lease. The replay completed **75/19/0**. All 19 failure messages match: **18 exactly**, and one after normalizing timestamps, PIDs and wait/hold durations only.

| Existing failed tests | Cases | Base classification |
| --- | ---: | --- |
| doson_flagoff | 1 | Inherited historical main pin mismatch; additional world conflict isolated above |
| e10_hermetic_census | 1 | Same two undeclared pinned inputs: txp2c_modules and test_select_core |
| net/nx79_road_scope_lifetime | 1 | Same original named-test inventory: actual 14 / expected 42 |
| nx86_mackit_negative_fixture | 4 | base/env: unavailable Python prctl on Darwin |
| v2/i1e_activation | 1 | base/env: ENOENT reading /proc |
| v2/nx07_migration_scope and nx75_migration_fixture_lifetime | 6 | base/env: Linux supervisor admission |
| pages/build_pages and rg4e_ui_text | 3 | Same inherited plan/dry-run refusals and residual expectations |
| tools/tsport_test_select | 2 | base/env: expected `job=-`, observed owned Mac job identifier |

The I1e fixture leaves two timer descendants alive after its /proc failure on each tree. Stopped only those four fixture PIDs, child before parent, after rechecking their recorded ancestry to this job's command, start times and cwd inside this worktree. Every verification and SIGTERM is preserved in `owned-signals.jsonl`; the base grandchild PID was also captured from its own fixture PID file. No shared process or unrelated temporary file was touched.

These inherited and environment findings are not the reason for NO-GO. The independently demonstrated incompatibility introduced by the requested world re-pin is the reason.

Evidence: `final-selection.json`, `focused-selection.json`, `focused-seeds.txt`, `selector-process.json`, `base-process.json`, `base-control-*.tap`, `base-comparison.json`, `base-fixture-pids.json`, `owned-signals.jsonl`.

## Release plan and final scope

| Measure | Pinned base | Candidate code |
| --- | ---: | ---: |
| Planned paths | 4,386 | 4,386 |
| Existing errors | 81 | 81 |
| Added errors | — | **0** |

Paths and all error strings remain identical in order. Their joined SHA-256 is `1eeced4b2466790305aec245313682b605e4e0c90e7a0f0d2c2a525a43472d60`. Planning uses `planBuild` only. The committed code checkpoint is recorded in `candidate-plan.json`; the final report amend adds only an unshipped document. The unchanged manifest excludes all four changed files, verified in `final-unshipped-files.json`.

Runtime main/world/Do Son modules, all gate tools, existing flag-off/XB10b tests, sign approvals, content and generated gfx bytes remain unchanged. The only fixture entry edited is world.js. Final repository scope: that fixture, the new regression, one KNOWLEDGE.md §8e line, and this report. **Incidental: none.**

Evidence: `base-plan.json`, `candidate-plan.json`, `plan-comparison.json`, `final-scope-audit.json`, `final-unshipped-files.json`.

Committed locally on this job's own branch; final commit is recorded in E/`commit.json`. Repository `docs/RG2FFUFU_REPORT.md`, E/`RG2FFUFU_REPORT.md` and E/`docs/RG2FFUFU_REPORT.md` have identical content. No child agents, installs, external network fetches, credential access, push, deployment or server restart. The existing deployment regression uses its local Wrangler stub and temporary dry-run output.

STATUS: NO-GO: current world pin conflicts with CIFIX69 historical M1c byte proof
