# NX264 — Dismiss the resident coach before tour captures

Date: 2026-11-12. Base and initial HEAD: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX264`.

External evidence root (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NX264`. The implementation commit is recorded in `OUT/commit.txt` and `OUT/self_review.md`.

The tour now calls the Page-only `dismissTourCoach(page)` immediately before every screenshot, including aerial. It clicks the existing `[data-coach="resident.later"]` control and waits for `#resident-coach` to hide, sharing one 2500 ms click/hide deadline. Absent or hidden banners return an explicit no-op without a wait. Missing, disabled or ineffective controls fail the capture with a shot-specific diagnostic. Each attempted shot persists its identity, observed state, click attempt, outcome and capture status to `--out/tour-ui-cleanup.json`, including failures. The existing browser closes in `finally`.

Only the four authorized files changed: `tools/tour.mjs`, `tools/qa/tour_cleanup.mjs`, `tests/qa/nx264_tour_cleanup.test.mjs`, and this report. Cleanup uses the UI action; it performs no banner CSS/node mutation, storage/progress write, origin choice or game/coach call. The existing HUD/origin-layer cleanup, filenames, dimensions and summary stay compatible. Shared launch, runtime, camera, world, renderer, flags, routes, census, assets and other screenshot callers are unchanged.

## Regression and admission

Native admission passed: Node 24.22.2, darwin/arm64; the supplied browser executable and Playwright import both exited 0 (`browser-admission.log`, `admission-required.log`). Dependencies were resolved from the checkout/preinstalled modules; nothing was installed or downloaded. An optional Acorn package probe failed, and the repository's existing bundled-parser fallback passed.

The regression was written and failed before production edits. After adding bounded browser steps and abort cleanup, the identical final test source was also run against an owned detached checkout of the pinned base. Its five real PNGs still show the banner, with zero Later clicks and paused events. Both red runs fail specifically at `NX264_TOUR_LATER_BEFORE_CAPTURE`, before importing the new helper. The final test source hash is unchanged between final red and green.

With `deadline(){ node "$OUT/deadline.cjs" "$@"; }` and `NX264_EVIDENCE_DIR="$OUT/ui-evidence"`, the identical command was:

```sh
deadline 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/qa/nx264_tour_cleanup.test.mjs
```

| Run | Exit | Counts | Evidence |
| --- | --- | --- | --- |
| Pinned-base red | 1 | 0 pass, 1 named failure, 0 skips | `base-red.tap`, `red-source-sha256.txt` |
| Final green | 0 | 15 pass, 0 fail, 0 skips/cancellations | `final.tap` |

One headless software Chromium session per invocation covers absent, hidden, CSS-hidden, visible Later, delayed hiding, late mounting, missing/disabled controls and refusal to hide. Assertions check trusted clicks, paused events, actual visibility, each capture's JSON row, closure after dismissal/screenshot failures, and the already-clean shared-launch adapter. Before/after PNGs and traces remain in `ui-evidence/run-DCwaW1` (final red), `run-OqOOSk` (green), and `run-sHnInY` (selector). Each session records one launch and successful closure. The retained base/green PNGs were inspected.

## Affected selector and controls

The native selector is `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`. Planning used `deadline 180 node "$SELECTOR" --base "$BASE" --json --no-cache`: exit 0, `full:false`, 64/1474 files. `BASE` is the pinned SHA above; the stale local noibo ref was never a diff target.

The final focused legacy name pattern was:

```text
NX264|NX125|NX126|NX142|E10|QA |hygiene|sh_syntax|[Tt]our
```

An owned external preload adds this supported `--test-name-pattern` argument before the test filenames, without editing the native selector or assertions. A 3-pass exclusion/inclusion control verifies that native origin tests and unrelated titles do not run while parent/child NX264 cases do (`filter-control-focused.tap`). Exact child commands and all 134 selected names are in `cpu-selector-invocations.jsonl` and `selector-selected-test-names.txt`.

```sh
export PATH="$OUT/bin:$PATH"
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=$OUT/selector-cpu-pattern.mjs"
deadline 1800 node "$SELECTOR" --base "$BASE" --run --no-cache
```

Exit 0; all 15 NX264 cases ran, with zero skips. The literal native result is:

```text
TEST_SELECT pass=134 fail=0 files=64 ms=120939
```

The broader attempt was stopped in an unrelated pages-build group; its finished groups had 11 failures reproduced on the pinned base on this Mac. These are **base/env**, not deliverable failures (`base-env-comparison-broad.json`, all 11 names/diagnostics match):

| Exact-file baseline control | Base counts | Matching cause |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 pass / 4 fail | Linux `prctl` unavailable |
| `tests/v2/i1e_activation.test.mjs` | 10 pass / 1 fail | `/proc` unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | 0 pass / 2 fail | Linux supervisor admission |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 pass / 4 fail | Same startup/admission failures |

Controls used `deadline 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 <file>`; NX75 used 180 seconds. NX07 used 120 seconds and the exact pattern `NX07 migration scope: (migration 220 target|G9r migration 240 target)` before its filename. Logs are `base-nx86.tap`, `base-i1e.tap`, `base-nx07.tap`, and `base-nx75.tap`. Existing dependency directories were linked into the owned baseline for matching admission; the baseline worktree was removed afterward.

The I1e fixture left synthetic children after its `/proc` error. Only descendants verified to belong to this checkout/baseline were terminated; the final owned-fixture check reports no remaining matches (`i1e-owned-fixture-cleanup.jsonl`). A shared Git `core.worktree` value temporarily pointed Git's read-only status checks at another job. Command-local worktree isolation fixed the context without changing shared configuration; the actual NX264 files were intact (`git-context-admission.log`).

Earlier selector controls are retained: an unsupported Node environment option, ineffective name filters, and interrupted broader NX07/selector runs. The initial ineffective filter also entered an unrelated native origin acceptance test. That output is excluded from NX264 acceptance. No full suite, push, deploy or release was performed.

## Contracts and final scope

Baseline REQUIRES: 6/6. Final Provides: 2/2, with actual UI/capture behavior exercised. Both AST shapes pass: one `stops = await` assignment with an arrow, and only supported shared-launch imports; the helper imports no launch module. The selector arrow remains byte-identical, SHA256 `a64b90c502d16620ecd8df6f1cdf4b14add678d9014b8244dce90a9c3d36c036`.

`a4-checks.mjs` runs under 120 seconds and records contracts, source shapes, syntax, whitespace, changed/untracked scope and rule scans. Changed-file brand scanning uses the current `scanBrandText`/`validateAllowlist` API: zero new or total hits. The new test has zero E10 findings; changed helpers have zero hygiene findings. Selected E10 passes 3/3; selected hygiene scans 1764 tracked scripts in 18.1 seconds with zero hits/stale rows. No asserts, thresholds, allowances or repository skip gates were weakened.

| Final source | SHA256 |
| --- | --- |
| `tools/tour.mjs` | `743cd7fdb24759160cea8158176c0611b0fb76f9b6aceb3659524ec89056875c` |
| `tools/qa/tour_cleanup.mjs` | `8f75ebc009830862f70f024faa2cb7a5c0d8511f5dd1da60a7849904831f6632` |
| `tests/qa/nx264_tour_cleanup.test.mjs` | `c5b912cd45e86f76a617ba431cd3796d314df86551b8643cf42b9081246629d6` |

The required evidence is synthetic UI evidence, not a real game tour, GPU performance measurement, visual-parity result or proof of historical CI causation/production capacity. The JSON is an output sidecar, never a shipped content/route key.

## NX264 (2026-11-12)

Append-ready lesson: check transient coach UI immediately before every screenshot because it can mount after HUD cleanup. Use the existing Later action, return explicit no-ops, record every attempt, and close the existing browser in `finally`. Protect the exact tour selector arrow and the shared-launch adapter surface with source assertions plus a real-Page integration regression. Retained software DOM PNGs establish the UI/capture behavior only.

STATUS: GO
