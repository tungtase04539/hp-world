# LTSTADEXTFUFU — predecessor precondition audit

Pinned base: `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b`.
Branch: `mac/LTSTADEXTFUFU`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTFUFU`.

The required LTSTADEXTFU predecessor content is absent from the supplied pinned checkout. No exterior, material, camera, collision, descriptor, fixture or runtime changes were made. The remaining photo-match work cannot be reviewed against the stated predecessor on this checkout. This report replaces the prior report in place; its original bytes are retained in E/dispatch-report.md.

## Preconditions

| Required file content | Checkout | Pinned base |
|---|---|---|
| `tools/qa/ltstadext/run.mjs`: `export function checkGateSignRatio` | FAIL: absent | FAIL: absent |
| `js/lm/lachtray_materials.js`: `0xe8e2d8` | FAIL: absent | FAIL: absent |
| `docs/LTSTADEXT_REPORT.md`: last line begins `STATUS: NO-GO` | PASS at dispatch | PASS |
| `tools/lm_check.mjs`: `svd_lachtray:81` | PASS | PASS |

All four files were byte-identical to the pinned base at dispatch. E/preconditions.json records their hashes, exact required strings and comparison results. The current branch started at the exact pinned base. `E/protected-source-parity.json` additionally verifies all 13 checked runtime/protected files are byte-identical to that base. This is a supplied-input mismatch, not a macOS test failure.

## Requested items

| Item | Result | Disposition |
|---|---|---|
| 1. A5 photo match, four visible ties per view, V1/V3/V4/V6–V10 | FAIL / blocked by preconditions | No camera re-freeze or modelling performed. The review's 20 failing view/tier totals were not remeasured. |
| 2. Walkability and route-clear corridor | FAIL / blocked by preconditions | No geometry or suppression changes. The review's 39 body / 55 clearance failures are supplied review results, not new measurements. No route-clear corridor acceptance claimed. |
| 3. T1 foot contact | FAIL / blocked by preconditions | No new foot measurement or waiver issued. The review's 2,352 misses / a106aa14 signature were not independently remeasured. Raw triangle and terrace-descriptor sources remain unchanged. |
| 4. Visible V1 sign gate | FAIL / blocked by preconditions | The stipulated ratio checker is absent; no sign-visibility implementation or acceptance is claimed. |
| 5. Preserve KNOWLEDGE.md test-oracle lesson | PASS | KNOWLEDGE.md was read and remains unchanged. |

Real-GPU before/after frames: 0. No new geometry was built, so no before/after or photo acceptance is claimed. The frame requirement remains unmet. No GLB or photo texture was added.

## Validation

The new `E/precondition-regression.test.mjs` reproduces the missing-predecessor failure against current sources and `git show` of the exact pinned base. Both runs: 4 tests, 2 pass, 2 fail, 0 skip; both exit 1 at the gate-checker and facade-colour assertions. See `precondition-current.tap`, `precondition-base.tap` and `precondition-test-results.json` in E. These are intentional input-diagnostic failures, not loader/environment failures. This evidence-only diagnostic does not satisfy a passing feature regression and is not added to CI.

Commands (each diagnostic bounded by 120 seconds):

- `timeout 120s node --test --test-reporter=tap E/precondition-regression.test.mjs`
- `LTSTADEXTFUFU_SUBJECT=base timeout 120s node --test --test-reporter=tap E/precondition-regression.test.mjs`

The required selector ran with a 5,400-second timeout: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --run`. It selected 41/1,814 files, `full=no`, and ran 40 after the Darwin exclusion. The full suite was not run. The Mac-wide slot wait was 329,063 ms and completed normally. Exit code: 1. Exact result:

```text
TEST_SELECT pass=702 fail=2 files=40 ms=523593 skip=8
```

Full output and machine-readable result: `E/test-select-run.log`, `E/test-select-result.json`. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env under the host rule; the Linux /proc fixture remains excluded on Mac and is rerun by laptop CI.

The two selected failures are also **base/env**, reproduced on the exact pinned base with an empty tracked diff:

- `tests/pages/build_pages.test.mjs:178` (test declared at line 175): build plan expects no errors; current and base both report the identical 44 errors (43 existing source-text findings plus missing `docs/gfx/sampler_budget.json` in the build).
- `tests/pages/build_pages.test.mjs:472` (test declared at line 449): the mocked dry-run check expects exit 2; current and base both return 1 due to those build refusals. This test uses `tests/pages/stub_wrangler.mjs`; no real deployment or Cloudflare login was performed.

The base control ran only those two subtests, with a 600-second command timeout and a 660-second outer timeout: 0 pass, 2 fail, 0 skip, exit 1, duration 134,914 ms. Before it ran, the original report was temporarily restored; `git rev-parse HEAD` equalled the pinned base and `git diff --name-only <pinned base>` was empty. The candidate report was restored in `finally`. Evidence: `E/base_control.py`, `E/base-control-preflight.json`, `E/base-control-result.json`, `E/selector-failures-base.tap`, `E/selector-failure-comparison.json`. The 44-entry error vectors match exactly. These existing failures do not determine this job's NO-GO.

Final checks: `git diff --check` passes; the repository diff contains only this report; protected sources remain unchanged; the two final report copies have identical bytes. No passing implementation regression, fresh foot-contact/route measurement or GPU acceptance is claimed.

## Test oracles updated

None. No assertions, suppression census or 3/10 fixtures were changed.

## Incidental

None. Only this owned report is changed in the repository. No registry, index, world, NX142, kit.js or KNOWLEDGE.md changes; no push, deployment, install, network fetch or child agent work.

To resume: supply or authorize the missing LTSTADEXTFU predecessor content while preserving an explicit pinned base. This job does not silently substitute another branch or stale noibo ref.

STATUS: NO-GO: required LTSTADEXTFU predecessor content is absent from pinned base ba67c3e6 (gate ratio export and facade colour).
