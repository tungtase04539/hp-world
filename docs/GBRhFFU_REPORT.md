# GBRhFFU — GBRhF follow-up (2026-11-13)

Branch: `mac/GBRhFFU`. Pinned base: `ebcdd956672dae381a268defa276eca877e71f47`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/GBRhFFU`.

T1 is already delivered by merge `437e76aec` and passes 12/0 unchanged.
T2 adds the explicit GBRhM handoff in the existing GBRhF section of KNOWLEDGE.md.

## Scope and findings

- Read CLAUDE.md, the relevant KNOWLEDGE.md sections and docs/GBRhF_REPORT.md. Inspected the two supplied MAC_ATTACH harnesses as read-only inputs. No new first-ready run or real-GPU measurement was performed.
- Preconditions pass: `createStreetResidency` occurs once and `tests/fixtures/gfx_gbrh/gbrhf_diagnostics.test.mjs` exists. `evidence/preconditions.json` records the initial HEAD and byte comparisons.
- T1's camera covers all tested sign cells; the existing assertions include one retained warm texture and its four-byte RGBA backing. The file matches merge `437e76aec` and the pinned base byte-for-byte. It was verified, not reapplied.
- The GBRhF note retains the historical T1 SwiftShader first-ready observation: 181,368.6 ms (approximately 181 s) from navigation; the historical pre-GBRhF comparison never reached ready. These are prior CPU-only observations, not a new measurement or a claim about the current pinned base. Admission/prefetch margin is 0 m and eviction hysteresis is 15 m. GBRhM must measure T1 `firstReady` on real GPU/Metal and decide any prefetch margin from those results.
- Task T3 remains a publication prerequisite: T2M has 4,320 decal descriptors without the required published albedo full/lite rows. No asset work was performed. The inherited budget-CLI case remains out of scope and passes in the focused run on this Mac.
- No runtime JavaScript, street budget/planner/wires, asset pins, existing fixture/test files or Activities tabs were changed.

## Validation

Commands run from the worktree with the supplied Mac compatibility NODE_OPTIONS preserved. All commands have finite outer timeouts; test processes also have Node test timeouts.

| Gate | Pass | Fail | Evidence |
| --- | ---: | ---: | --- |
| T1: `gfx_xb5b8ffu.test.mjs` | 12 | 0 | `evidence/t1.tap` |
| Both residency files, four GBRhF files, diagnostics regression | 74 | 0 | `evidence/focused.tap` |
| New handoff regression on pinned-base documentation, before T2 | 0 | 1 expected | `evidence/regression-base.tap` |
| New handoff regression overlaid on an isolated pinned-base checkout | 0 | 1 expected | `evidence/isolated-regression-base.tap` |
| New handoff regression after T2, plain Node | 1 | 0 | `evidence/regression-plain.tap` |
| New handoff regression after T2, explicit register | 1 | 0 | `evidence/regression-registered.tap` |

The focused files are `gfx_gbrh_residency.test.mjs`, `gfx_gbrh_residency_lifecycle.test.mjs`, `gfx_gbrg_resources.test.mjs`, `gfx_xb5b6_contract.test.mjs`, `gfx_xb5b8_contract.test.mjs`, `gfx_xb5b9_contract.test.mjs` and `fixtures/gfx_gbrh/gbrhf_diagnostics.test.mjs`, under tests/. All eight inherited files, including T1, match the pinned base and merge `437e76aec`.

The new Node-only `tests/gfx_gbrhffu_handoff.test.mjs` checks that GBRhF assigns the real-GPU/Metal T1 firstReady measurement and prefetch decision to GBRhM while preserving the documented 0 m/15 m margins. Its first statement loads the register and its imports are dynamic. With HEAD at the pinned base and KNOWLEDGE.md unmodified, it fails at the specific missing-handoff assertion; after the single documentation addition it passes in both execution modes. The isolated pinned-base replay reproduces the same assertion, with only this new test overlaid; `evidence/isolated-base.json` records that control. T1 already passes on the pinned base, so the requested new fails-on-base test covers the missing T2 handoff.

## Required selector

Executed from the worktree, preserving the supplied NODE_OPTIONS:

```text
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/GBRhFFU/tmp timeout --foreground 900s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ebcdd956672dae381a268defa276eca877e71f47 --run --no-cache --test-timeout 120000
```

Exact selector lines from `evidence/selector.log`:

```text
TEST_SELECT_INFO base=ebcdd956672dae381a268defa276eca877e71f47 changed=3 selected=46/1651 full=no graph_ms=1325 parsed=4857 reparsed=4857
TEST_SELECT pass=695 fail=16 files=46 ms=679458 skip=10
```

All 46 selected files ran across the selector's four normal groups. Exit code is 1 because of the inherited failures below. No full suite was run. The selected existing E9 font-raster browser test passed headless using its SwiftShader launcher; this is functional regression coverage, not GPU performance evidence. The new handoff test and this job's focused gates are Node-only.

Every failed case was replayed on detached pinned base `ebcdd956672dae381a268defa276eca877e71f47` under E, using the same execution mode. All 16 case names and primary errors match; `evidence/base-comparison.json` verifies this.

| Failed selected file | Branch pass/fail | Base pass/fail | Classification / evidence |
| --- | ---: | ---: | --- |
| `tests/fix2fu_watchdog.test.mjs` | 0/3 | 0/3 | base/env: missing `/proc`; `base-watchdog.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 | base/env: Linux supervisor; `base-env-1.log` |
| `tests/v2/i1e_activation.test.mjs` | 10/1 | 10/1 | base/env: missing `/proc`; `base-env-1.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 | base/env: Linux supervisor; `base-env-3.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 | base/env: Linux supervisor/startup cancellation; `base-env-3.log` |
| `tests/pages/build_pages.test.mjs` | 32/2 | 32/2 | base/env: identical source-context findings; `base-env-2.log` |

The two Pages assertions contain exactly the same 726 distinct source-context findings on both sides, with no branch-only finding. `evidence/source-context-findings.json` retains the set. No text checker, build tool or assertion was edited. Base v2 comparisons use `base-env-3.log`, replayed after mirroring the checkout's supplied server/QA dependency links; the earlier extra missing-PGlite setup failure in `base-env-2.log` is excluded. No dependency was installed.

The failed watchdog and I1e fixtures retained processes on both sides after their `/proc` errors. Before each manual signal, fresh PID ancestry had to reach this session's recorded owning shell and lsof had to confirm cwd inside this worktree or E. Cleanup was by exact owned PID, children first. The watchdog workers also needed termination after their three original failures were recorded. `evidence/owned-fixture-cleanup.jsonl` records every signal and audit; the original failures remain red.

## Incidental and delivery

No incidental census/registry/count/snapshot edits were needed. The only changed files are KNOWLEDGE.md, the new handoff test and this report. `evidence/scope-audit.json` verifies scope, inherited file equality, required test results and report parity. The final selector plan retains the same 46-file selection. Commit details are recorded in `evidence/delivery.json`; delivery is on `mac/GBRhFFU` only. No install, network fetch, push, deployment, release, server restart or child agent was used.

T1 is done and unchanged-green; T2 is documented and its new regression passes. The 16 selected failures are reproduced base/env cases, outside this deliverable.

STATUS: GO
