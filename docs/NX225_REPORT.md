# NX225 report

Date: 2026-11-12. Branch: `mac/NX225`. Host: native arm64, Node v24.22.2; GPU=0.
Pinned base / initial HEAD: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`.
Code commit: `8489144de89be846e4c9fd968057aba7c0f9b636`.
The subsequent report commit is recorded in `final-commit.txt` under the evidence root.
Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX225`.

The NK1b input gate, new regression tests, E10 and the NX20 census check pass. NO-GO is solely the unresolved literal TASK 2 / Provides requirement: the requested script_hygiene allowance is already obsolete on the pinned base and would introduce a stale-allow failure. Clarification was requested; no waiver was received. The selected inherited failures are classified as `base/env`, and do not determine this NO-GO.

## TASK 1–3

- TASK 1 PASS: import `envSkip`, `pathHas`, `cmdHas`; preserve the exact NPC5_HOST opt-in; resolve E and Blender once; name both manifests, both source GLBs and the executable; skip only in non-strict mode; reuse the resolved executable. The diff is 10 added / 2 removed lines (12 total, limit 20). Reversing only the import, gate and executable substitution reproduces the base file byte for byte; all NPC logic and assertions remain unchanged.
- TASK 2 FAIL / base drift: CIFIX41 commit `fef5c0391712de066b1ba24bb0373e027399ddde` already constructs the script_hygiene fixture paths. Both base and candidate have zero census hits for that file. Adding exactly the requested row produces `stale allow: tests/tools/script_hygiene.test.mjs` (exit 1; `stale-allow-e10.tap`, `requested-allow-row.diff`). The trial row was removed. E10 is byte-identical to the pinned base; no rules, traversal, matching or assertions changed and no NK1b allow row was added.
- TASK 3 PASS: `tests/nx225_hermetic_census.test.mjs` was written first. Its five tests use actual child test runners and temporary structured reporters, remove NODE_TEST_CONTEXT, check exact target names, and contain no census hits or pinned Git input. The base run fails exactly (a) E10 and (c/non-strict) the missing-input skip; the final run passes all five. The test was included in the index before the final census scan.

## A1: observed base drift and final census

Base E10 literal missing list:

```json
["tests/npc5/nk1b.test.mjs: host path"]
```

Final E10 literal missing list: `[]`. No other inherited census gap exists on this pinned base. Base E10: 2 pass / 1 fail; final: 3 pass / 0 fail. The selected NX20 census test already passes on base (1/0), and still passes with an empty missing list (1/0). NX20 and nx142 were left unchanged.

## A2–A3: failing-first and host evidence

| Run | Exit | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: |
| New test before gate | 1 | 3 | 2 | 0 |
| New test after gate | 0 | 5 | 0 | 0 |
| Base NK1b, NPC5_HOST unset | 0 | 16 | 0 | 1 |
| Final NK1b, NPC5_HOST unset | 0 | 16 | 0 | 1 |

| NPC5_HOST | HP_TEST_STRICT | Input | Base target result | Final target result |
| --- | --- | --- | --- | --- |
| 1 | 0 | Empty temp E, absent executable | Exit 1, ENOENT, no skip | Exit 0, ENV NK1b host evidence skip naming all five inputs |
| 1 | 1 | Empty temp E, absent executable | Exit 1, ENOENT, no skip | Exit 1, ENOENT on out/MANIFEST.json, no skip |
| unset | 1 | Empty temp E, absent executable | Exit 0, original opt-in skip | Exit 0, NPC5_HOST unset: host-only evidence |

Nine additional bounded controls pass (`gate-controls.json`): each file missing alone, existing executable path, existing bare command, absent executable path alone, absent bare command alone, and all inputs present reaching the original assertions. No real evidence or Blender run was performed.

The detached base worktree used the captured BASE and a node_modules symlink to the job worktree. That target is absent on this checkout; the NK1b test uses Node builtins and checkout code and ran successfully without installs (`base-dependencies.json`). The base worktree is removed and unregistered (`base-worktree-cleanup.json`).

## A4: selector and inherited comparisons

The selector JSON reports `full=false`, 38 selected files of 1,461; exit 0. The run completed, exit 1, with the literal line:

```text
TEST_SELECT pass=556 fail=14 files=38 ms=819746 skip=11
```

All 13 failing leaf cases have identical error text on the pinned base after normalizing only the worktree root (`base-env-comparison.json`). The 14 reported failures include the NX20 parent plus its g5b subtest. No selected failure belongs to the NX225 deliverable. Exact failing-test base comparisons were bounded; no full suite ran.

| File/group | Classification | Evidence and cause |
| --- | --- | --- |
| NX20 defaults / g5b (2 reported failures) | base/env | base-env-nx20.tap; identical serialized floating-point geometry mismatch |
| NX86 (4) | base/env | base-env-nx86.tap; missing prctl symbol on macOS |
| NX07 (2) | base/env | base-env-nx07.tap; Linux /proc and subreaper supervisor requirement |
| NX75 (4) | base/env | base-env-nx75.tap; same Linux supervisor requirement and same held-startup assertion |
| Build guards (2) | base/env | base-env-pages.tap; identical inherited source-context findings and resulting mocked guard-test exit mismatch |

## A5: contract, scope and brands

All five REQUIRES plus REQUIRES_NOT pass against both the pinned base and the candidate (`static-checks.json`). Provides checks:

| Provides | Result | Behaviour evidence |
| --- | --- | --- |
| NK1b env_gate import | PASS | final-e10.tap, final.tap |
| envSkip(NK1b host evidence) | PASS | final.tap, gate-controls.json; strict and non-strict results above |
| script_hygiene CENSUS_ALLOW row | FAIL | Requested row is absent; retaining it fails stale-allow-e10.tap |
| NX225 HP_TEST_STRICT | PASS | final.tap; strict fails on the real missing manifest and never skips |

The standalone static verifier exits 1 solely for the missing requested allowance Provides marker. Exactly-one-added-allow-row acceptance also fails (zero added rows). All other structural checks pass: 12-line NK1b diff, original opt-in, single resolution of both defaults, unchanged NPC assertions, no NK1b allowance, new test a census non-hit, read-only files unchanged, and all changes within WRITE_SET. The first verifier attempt exceeded the default output buffer reading KNOWLEDGE; its evidence is retained as `static-checks-attempt1.*`; increasing the verifier buffer fixed that harness issue without changing repository code.

Final changed files are `tests/npc5/nk1b.test.mjs`, `tests/nx225_hermetic_census.test.mjs`, and `docs/NX225_REPORT.md`. `diff-stat.txt`, `scope-final.json` and `diff-check.log` record the final scope, untracked files and whitespace check. The original tool export `scanBrandText` from `tools/ci_brand_grep.mjs` scans all four named files including E10 and the report: zero hits (`brand-final.json`). No installs, external assets, push, deployment or child agents were used.

## Commands and exits

Exact commands, working directories and evidence files are retained in `commands.json`. Commands below ran in the job worktree except the base NK1b and base/env comparisons, which ran in the detached base worktree. Outputs and exit files are retained under the evidence root.

| Item | Exact command | Exit | Output |
| --- | --- | ---: | --- |
| A1 base E10 | `timeout 300 node --test tests/e10_hermetic_census.test.mjs` | 1 | `base-e10.tap` |
| A1 base NX20 | `timeout 300 node --test --test-name-pattern "NX20 real E10 census" tests/nx20_hermetic_inputs.test.mjs` | 0 | `base-nx20.tap` |
| A2 failing-first | `timeout 900 node --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs` | 1 | `base-red.tap` |
| TASK2 requested-row counterexample | `timeout 300 node --test tests/e10_hermetic_census.test.mjs` | 1 | `stale-allow-e10.tap` |
| A2 final | `timeout 900 node --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs` | 0 | `final.tap` |
| A1 final E10 | `timeout 300 node --test tests/e10_hermetic_census.test.mjs` | 0 | `final-e10.tap` |
| A1 final NX20 | `timeout 300 node --test --test-name-pattern "NX20 real E10 census" tests/nx20_hermetic_inputs.test.mjs` | 0 | `final-nx20.tap` |
| A3 base NK1b | `timeout 600 env -u NPC5_HOST node --test tests/npc5/nk1b.test.mjs` | 0 | `base-nk1b.tap` |
| A3 final NK1b | `timeout 600 env -u NPC5_HOST node --test tests/npc5/nk1b.test.mjs` | 0 | `final-nk1b.tap` |
| A4 selector JSON | `timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --json --no-cache` | 0 | `test-select.json` |
| A4 selector run | `timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache` | 1 | `test-select-run.log` |
| A5 literal contracts | `timeout 60 node /Users/macstudio/hp-world-work/jobs-out/NX225/verify-static.mjs` | 1 | `static-checks.json` |
| TASK1 bounded input controls | `timeout 300 node /Users/macstudio/hp-world-work/jobs-out/NX225/gate-controls.mjs` | 0 | `gate-controls.json` |
| A4 exact base comparison NX20 | `timeout 300 node --import ./tests/net/register.mjs --test --test-name-pattern "NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes" tests/nx20_hermetic_inputs.test.mjs` | 1 | `base-env-nx20.tap` |
| A4 exact base comparison NX86 | `timeout 300 node --import ./tests/net/register.mjs --test --test-name-pattern "NX86 actual original consumer\|NX86 supervisor reaps" tests/nx86_mackit_negative_fixture.test.mjs` | 1 | `base-env-nx86.tap` |
| A4 exact base comparison NX07 | `timeout 300 node --test --test-name-pattern "NX07 migration scope: migration 220 target accepts current catch-up\|NX07 migration scope: G9r migration 240 target accepts current catch-up" tests/v2/nx07_migration_scope.test.mjs` | 1 | `base-env-nx07.tap` |
| A4 exact base comparison NX75 | `timeout 300 node --test --test-name-pattern "NX75 lifetime: actual NX07 target cancellation\|NX75 lifetime: actual G7 startup cancellation\|NX75 lifetime: acquisition, assertion and cleanup faults\|NX75 lifetime: parent exit and deadline" tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | `base-env-nx75.tap` |
| A4 exact base comparison pages | `timeout 600 node --test --test-name-pattern "kế hoạch dựng từ HEAD\|deploy_pages: giữ cổng cấm phát hành" tests/pages/build_pages.test.mjs` | 1 | `base-env-pages.tap` |
| A4 error comparison | `timeout 30 python3 /Users/macstudio/hp-world-work/jobs-out/NX225/compare-base-env.py` | 0 | `base-env-comparison.json` |
| A5 brands | `timeout 60 node /Users/macstudio/hp-world-work/jobs-out/NX225/check-brands.mjs` | 0 | `brand-final.json` |
| A5 whitespace | `timeout 30 git diff --check a807a291feef7ab7ad8fcaeb5617678f0f9531a1` | 0 | `diff-check.log` |
| A5 scope/stat | `timeout 30 git diff --stat a807a291feef7ab7ad8fcaeb5617678f0f9531a1` | 0 | `diff-stat.txt` |

## Gaps and handoff

The sole unresolved required item is the obsolete script_hygiene allowance and its Provides marker. The task requires a row that the pinned-base stale-allow assertion rejects, while forbidding changes to that assertion or synthesizing a source hit. The row requirement needs owner adjustment before GO. The inherited selector failures remain outside the write set and are listed as base/env above.

CIFIX hold nx20_hermetic_inputs (log:12632) covered by NX225

The final item-by-item audit is `self_review.md`; it includes commit scope and confirmation that the base worktree is removed.

## NX225 (2026-11-12)

Recheck census findings on the pinned base before adding an allowance. Constructed fixture strings may have removed a source-text hit already; an allowance then becomes stale. Real external evidence inputs still need a gate after the original opt-in guard. Resolve defaults once, name every absent file and executable, and let strict mode execute the unchanged assertion body. Check nested test results by exact test name with a temporary structured reporter and remove NODE_TEST_CONTEXT from each child environment.

STATUS: NO-GO: required script_hygiene allow row is stale on the pinned base; TASK 2 / Provides remains unresolved
