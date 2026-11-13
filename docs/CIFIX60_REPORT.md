# CIFIX60 — historical actor policy after NX211 pruning

Pinned base and diff target: `1aa0c2629f1b0c727f3f810a8ad5045aa57296ac`. Branch: `mac/CIFIX60`. Native arm64 macOS, Node 24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX60` (E).

## Cause and authorized test migration

All four reported files reproduce on the pinned base; none was already green. Merge `68a64a1c6281361cc10f8b5d96b53d89cf637d4e` includes the prerequisite NX211 changes, not just NX211F's one assertion fix. NX211 intentionally removes 99 resolved allowances from `gaps.json`, classifies retained exemptions, and rejects stale resolutions for five reviewed owner tags. The four upstream tests incorrectly continue treating that current allowance file as their original policy history.

The supplied `orig_spec.md`, Fix paragraph, expressly says: "do NOT change gaps.json pruning, route_census.mjs ratchet or any server/src file". Its Precondition describes NX211's prune and strict ratchet. `docs/NX211_REPORT.md:14` documents the exact per-owner subtraction; `docs/NX211_REPORT.md:314` explicitly identifies these four failures and calls for authorized test-fixture migrations. Reintroducing resolved production allowances or relaxing actor gates would contradict that intent. This job uses the task's exception for incorrect test fixture assumptions.

| Test | Historical reviewed rows → active allowances after NX211 | Historical behavior still required | Evidence for the expectation |
| --- | --- | --- | --- |
| NX170 census | 25 → 8 (17 pruned) | All 25 historical cases; 23 resolved with the existing named-limiter adapter hook, exactly 2 privacy-unlink rows open; one historical rejected-write defect remains in the input cases | NX211 per-owner table and 17-key prune list; `docs/NX170_REPORT.md:27` distinguishes default adapters (8 open/17 resolved) from the hook (2 open/23 resolved). |
| NX196 census | 50 → 22 (28 pruned) | All 50 historical U18 cases; exactly 28 resolved and 22 own-data/privacy/safety exceptions | NX211 per-owner table and 28-key prune list; `docs/NX196_REPORT.md:13` lists gate and self-service modes. |
| NX197 census | 44 → 14 (30 pruned) | All 44 historical cases; 30 resolved, 12 safety exceptions, 2 static limiter rows | NX211 per-owner table and 30-key prune list; `docs/NX197_REPORT.md:29` records the same 44/30/12/2 policy. |
| NX203 exact policy | 40 → 22 (18 pruned) | All 40 explicit policy keys; 18 gate refusals and 22 intentional responses, including exact status/code and side effects | NX211 per-owner table and 18-key prune list; `docs/NX203_REPORT.md:16` defines the complete GATE/INTENTIONAL contract. |

No numerical expectation, rejection status/code, threshold, skip condition, gate policy or side-effect expectation is relaxed. The historical counts above remain unchanged in the tests; only their source and the historical resolution comparison change. NX211's reviewed allowance reasons (for example `intentional_self_service`) describe policy; the census's live observations still use `accepted_past_auth`. NX197's original live-reason assertion is preserved.

NX170 retains its original adapter hook, which resolves six static limiter declarations still present in the default ratchet. Those six exact keys must therefore appear as strict stale resolutions in that experimental result; the new assertion requires that exact set. The unchanged default NX102 census passes with 111 current gaps, zero new/resolved gaps and 1,494 probes. Historical rows are not restored as production allowances.

## Changes

- `server/test/fixtures/nx102/actor_gate_history.json:1`: freezes exactly the 159 original rows belonging to the four packages. Every row, including its original metadata, equals the corresponding row reconstructed from the supplied `culprit.diff`; an independent Git comparison verifies source commit `e092100d21650587f5c579c56f63705391dc8421` (the culprit's first parent). This is historical test input, never passed as `runRouteCensus`'s production baseline. `E/history-audit.json` records provenance, hashes, exact pruned keys and metadata changes.
- `server/test/nx170_actor_gate.test.js:53`: compares owned observations against that history separately, preserving all 25/23 assertions and the existing limiter hook. The hook's strict stale resolutions must be exactly the six historical burst rows. The NPC no-write test continues using the same cached production result.
- `server/test/nx196_platform_gate.test.js:36` and `server/test/nx197_social_gate.test.js:38`: use historical cases for cumulative resolutions while retaining the default live ratchet; additionally require both comparisons to be OK.
- `server/test/nx203_safety_routes.test.js:59`: changes only the source of the historical 40-row input; all policy, refusal and image-write assertions remain intact.
- `server/test/cifix60_actor_census.test.js:1`: new integration regression runs each actual census assertion in its normal server test process, with exactly one pass and zero failures/skips required. Child processes have bounded timeouts and use existing ephemeral-port fixtures.
- `KNOWLEDGE.md:1`: records the distinction between current allowances, historical policies and raw observation reasons.

Runtime code, `gaps.json`, adapters, routes, assets, ASSETS_SHA and `tools/ai` are unchanged. Incidental edits: none.

## Verification

Each command below runs from the repository root, inside a bounded `gtimeout --foreground` wrapper. Counts are pass/fail/skip; no tests were skipped by this change.

| Exact inner command | Pinned base | Final |
| --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx170_actor_gate.test.js` | 7/1/0; `8 !== 25` | 8/0/0; exit 0 |
| `cd server && node --test --test-concurrency=1 test/nx196_platform_gate.test.js` | 7/1/0; `22 !== 50` | 8/0/0; exit 0 |
| `cd server && node --test --test-concurrency=1 test/nx197_social_gate.test.js` | 17/1/0; `14 !== 44` | 18/0/0; exit 0 |
| `cd server && node --test --test-concurrency=1 test/nx203_safety_routes.test.js` | 17/1/0; 22 active keys differ from the historical 40-key policy | 18/0/0; exit 0 |
| `cd server && node --test --test-concurrency=1 test/cifix60_actor_census.test.js` | New regression only: 0/4/0, all four fail at the reported baseline assertions | 4/0/0; exit 0 |
| `cd server && node --test --test-concurrency=1 test/nx102_route_census.test.js` | Not rerun before migration; file unchanged | 16/0/0; exit 0 |

Evidence: `E/base-*.tap`, `E/new-regression-base.tap`, `E/final-*.tap`. The red regression was run before modifying any existing test; its child output identifies the four original assertion failures. No production module was changed to make it red. Initial development runs and subsequent corrections are retained separately when superseded.

The standalone negative-control command, `gtimeout --foreground 30s node /Users/macstudio/hp-world-work/jobs-out/CIFIX60/verify-pruned.mjs`, reintroduces each of the 93 pruned owned keys individually into the live observation. All 93 are rejected as exact `newGaps`, while the live baseline compared with itself passes. `E/pruned-negative-controls.json` records 159 historical cases, 93 pruned cases and 93 refusals. The other six of NX211's 99 pruned rows belong to NX176, outside this task.

`SELECTOR_FULL_SKIPPED`: the pinned-base plan asks for all 1,634 files because the new fixture is reached by 48 tests, above the helper limit of 40. The full suite was not run. `E/plan-affected.mjs` uses the selector's unchanged dependency, execution-mode and name rules for each of the eight changed files; their union is exactly 52 tests, including every fixture dependent. The explicit source list adds unchanged NX102 so the CLI executes exactly that union without triggering FULL. `E/per-file-test-selection.json` and `E/selection-coverage.json` prove that no affected test was omitted or added.

```text
gtimeout --foreground 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1aa0c2629f1b0c727f3f810a8ad5045aa57296ac --run --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX60/selector-source-files.txt --no-cache
TEST_SELECT pass=751 fail=6 files=52 ms=1540011 skip=1
```

The explicit-file CLI reports `base=files`; the actual changed-file plan and all Git comparisons use the pinned SHA above. The run uses `HPW_NO_DEPLOY=1`, its own `TMPDIR=E/tmp`, and an environment-only cleanup preload. The preload preserves natural `/proc` errors, verifies ancestry and cwd before signalling only owned child fixtures, and clears their failed-harness timers. The first completed watchdog worker retained interval handles and was terminated by exact PID after those checks. `E/owned-fixture-cleanup.jsonl` records every such signal and its ownership proof. No test, skip rule or runtime harness is edited for Mac compatibility.

The selector exits 1 solely for six **base/env** failures in three unchanged files. All six have identical error payloads on the exact pinned base, including the complete Pages finding array. The reporter omits stack frames and timing; no payload values are normalized.

| Classification / file | Fixed and pinned-base replay | Identical cause |
| --- | --- | --- |
| base/env: `tests/fix2fu_watchdog.test.mjs` | 0 pass / 3 fail / 0 skip | All three watchdog cases: `ENOENT`, `scandir /proc`. |
| base/env: `tests/v2/i1e_activation.test.mjs` | Targeted case: 0 pass / 1 fail / 0 skip | Detached-grandchild cleanup: `ENOENT`, `scandir /proc`. |
| base/env: `tests/pages/build_pages.test.mjs` | Targeted prefix: 1 pass / 2 fail / 0 skip | The unchanged source-context gate reports exactly 1,036 findings; dry-run consequently returns 1 rather than expected 2. |

The replays use the same preload, registered/plain modes and reporters. `gtimeout --foreground 900s python3 E/replay-base.py` runs the `/proc` cases with `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='^FIX2FU|^I1e smoke timeout' tests/fix2fu_watchdog.test.mjs tests/v2/i1e_activation.test.mjs`; it runs Pages plain with `node --test --test-concurrency=1 --test-name-pattern='^(kế hoạch dựng từ HEAD:|deploy_pages: giữ cổng cấm phát hành;)' tests/pages/build_pages.test.mjs`. Each command also uses TAP and `E/failure-reporter.mjs` destinations, with inner limits of 120/600 seconds. Fixed-side runs use the same commands. `gtimeout --foreground 30s python3 E/compare-base.py` passes all six exact comparisons.

Evidence: `E/fixed-proc-*`, `E/base-proc-*`, `E/fixed-pages-*`, `E/base-pages-*` and `E/base-env-comparison.json`. `E/base-tree-audit.json` proves HEAD and every tracked worktree byte match the pinned SHA, with the new history/runner/report absent during replay; `E/base-restore-audit.json` verifies all eight deliverables were restored byte-for-byte. One existing selector skip is `R0_OV not set`. All selected server cases pass, including the new four-case regression and the four original gate files; the full suite was never run.

Final scope and report identity are verified in `E/scope-audit.json`; commit and clean-branch evidence are in `E/final-state.json`. The report is identical in `docs/CIFIX60_REPORT.md` and `E/CIFIX60_REPORT.md`.

No installation, network fetch, child agent, credential access, push, deployment, release or production restart was performed. The selector's existing E9 font raster regression ran headless and passed; the new regression and direct gates use Node. No GPU/performance acceptance claim is made. Deployment-command tests use their existing local stub with `HPW_NO_DEPLOY=1`.

STATUS: GO
