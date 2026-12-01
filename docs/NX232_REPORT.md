# NX232 — Tiến độ thật và khung ảnh đã có trong Sổ

The journal index displays the supplied confirmed/total values in its text, page headings, native progress maxima and ARIA. Missing or invalid progress displays paired VI/EN loading text. The existing milestones section includes owned frame names, once per catalogue ID, with Album guidance and the existing navigation action. Titles and print counts survive absent sibling reward arrays.

Base before edits: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX232`.
Source commit: `29355dfa2a7814c34943ee488225a43de80e38f3`. Source SHA-256: `ede56771ec974e9d7d1027d60f1cab26c2e5d67c5d3086e2573d8c69ec3af635`.
Native host: darwin/arm64, Node v24.22.2. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX232`. No attachments, installs, push, deployment, release, or agents were used. New functional DOM checks are CPU-only; no renderer, GPU or performance acceptance is claimed.

## Behavior and regression evidence

- A1 was written and executed before production edits. `base-red.tap` has 14 tests: 2 pass, 12 fail, 0 skip/TODO, exit 1. The first assertion captured actual `13 / 281 entries` and no frame names against supplied `13 / 317 entries` and five owned frame names. It is an assertion failure, with successful mount/import and no timeout.
- A2 `final.tap`: 14 pass, 0 fail/cancel/skip/TODO, exit 0. The presentation fixtures use totals 317 and 293; these fixtures do not call the canonical reward evaluator with a changed denominator.
- Real-catalogue state still reports 281. Shared-authority alias/locked-region/six-extra-kite output is displayed verbatim: confirmed 3, total 281; landmarks/photos/kites each confirmed 1. Pending sightings remain a separate line and do not increase the numerator.
- Coverage includes page text/maxima/heading consistency, absent and invalid progress, duplicate/unknown/prototype frame IDs, frames-only state, missing titles/prints, free owned choices, upcoming exclusions, VI/EN names and guidance, HTML text safety, Album navigation, no storage/claim mutation, refresh, late readiness and idempotent disposal.
- The real phone adapter runs with active MutationObservers; frame UI survives tile upgrades and refresh, and observers/subscriptions are released. Existing G16d core/view files are unchanged and passed 41/41 and 9/9 in the selector. All 64 required NX232/G16d cases passed; `required-selected.json` records every name.

## Commands, bounds and results

Commands ran from `/Users/macstudio/hp-world-work/macq/wt/NX232`. `deadline` means `node "$OUT/deadline.mjs"` using the supplied process-group timeout implementation. `OUT` is the evidence directory above; `BASE` is the captured pinned SHA. A job-local `$OUT/bin/git` is prepended to PATH for Git-dependent selector/comparison commands.

| Command | Exit / evidence |
| --- | --- |
| `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx232_so_rewards.test.mjs` | A1 exit 1, 2/12; A2 exit 0, 14/0; `base-red.tap`, `final.tap` |
| `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` | Exit 0; 478/1474 selected, `full=false`; `test-selection.json` and pinned rechecks |
| `deadline 1800 node --import "$OUT/refuse_full.mjs" /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --serial "$OUT/selector-serial.json" --test-timeout 120000` | Exit 124; completed root 75 files (623 pass/4 fail/2 skip) and V2 148 files (2467 pass/18 fail/2 skip); `selected-tests.log` |
| `deadline 1800 node "$OUT/resume_selected.mjs"` | Exit 1; remaining 255 selected files completed or failed with a recorded file deadline; `selected-resume.log` |
| `deadline 900 node "$OUT/compare_selected.mjs" selected-base "$OUT/selected-failures.json" base` | Exit 1; 22 exact files, base source overlay, automatic restoration; `selected-base.json` |
| `deadline 900 node "$OUT/compare_selected.mjs" selected-candidate "$OUT/selected-failures.json" candidate` | Exit 1; same exact files and arguments; `selected-candidate.json` |
| `deadline 180 node "$OUT/compare_selected.mjs" selected-base-nx07 "$OUT/nx07-replay-files.json" base` | Exit 1; focused base retry gives the same 1 pass/2 Linux-supervisor failures as candidate; `selected-base-nx07.json` |
| `deadline 180 node tools/check_i18n_js.mjs --ci --json` | Exit 1 on both base and candidate; same 9657 findings and ratchet, view owner 32/32 with identical fingerprints; `i18n-comparison.json` |
| `deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` | Exit 1 on both; 27 pass/2 fail/0 skip/TODO, same NX20 g5b floating-point fixture mismatch; E10 passes; `hermetic-comparison.json` |
| `deadline 60 node "$OUT/check_scope.mjs"` | Scope, fixture limits, validated allowlist, changed-file brands, readonly identity and Provides checks; `scope-brands-provides.json` |
| `deadline 60 git -C "$ROOT" --work-tree="$ROOT" diff --check "$BASE"` and `deadline 60 git -C "$ROOT" --work-tree="$ROOT" diff --stat "$BASE"` | `diff-check.log`, `diff-stat.log`; no whitespace findings |

Literal selector footer from the supplied published `runTests` API for the resumed 255 files:

```text
TEST_SELECT pass=2224 fail=18 files=255 ms=1601791 skip=12
```

Coverage is 478/478 distinct selected files: 223 completed in the CLI groups and 255 in the bounded resume; zero omitted files. `selected-results.json` and `selected-coverage.json` retain the complete file accounting. The resume preserves Node flags, assertions, imports and the supplied reporter, launches at most four isolated file processes, retains every raw log and nonzero exit, and counts a file timeout as failure. It does not change any repository runner or test.

## Host issues and exact-file comparisons

A shared Git `core.worktree` setting was changed outside this job and pointed outside NX232. The NX232 files remained intact. The job-local native Git wrapper pins only calls targeting this worktree and preserves explicit/fixture repositories. An unexpected full-selection fallback was stopped with exit 124 and excluded from acceptance; `selected-tests-refused.log` retains it. The later refusal guard exits before tests on any truthy full field. No shared Git configuration was edited.

The first run stalled after I1e had reported all 11 assertions but left owned descendants. Job-scoped cleanup retained the failure and closed only recorded descendants after all assertions had reported. A later CLI run reached its 1800-second bound in the build group. Native build-file probes, including force-exit and the compiler worker option, also timed out before completion. Individual file process bounds allowed every remaining selected file to be attempted. All timeouts remain failures and were compared on the base.

An early evidence wrapper affected fixture `git init` and produced one storage-check failure; it was corrected and the exact `tests/gfx_ktx2.test.mjs` file passed 14/14. A scope helper initially hit its default capture-buffer limit on KNOWLEDGE.md; only the output helper buffer was raised, then the same readonly checks passed. Raw attempts remain in the evidence directory.

| Exact file | Base p/f | Candidate p/f | Classification |
| --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | 6/1 | 6/1 | base/env |
| `server/test/i1e_internal.test.js` | 6/1 | 6/1 | base/env |
| `server/test/nx102_route_census.test.js` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `server/test/nx110_ownership.test.js` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3 | 0/3 | base/env |
| `server/test/nx170_actor_gate.test.js` | 8/0 | 8/0 | resolved |
| `server/test/nx203_safety_routes.test.js` | 18/0 | 18/0 | resolved |
| `server/test/nxzcap_port_room.test.js` | 0/1 | 0/1 | base/env |
| `tests/ai/ds_fanout.test.mjs` | 7/0 | 7/0 | resolved |
| `tests/i18n/nx131_js_scan.test.mjs` | 12/1 | 12/1 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 | base/env |
| `tests/pages/build_pages.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `tests/pages/glb_parts.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `tests/pages/nx165_publication_recovery.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `tests/pages/rel2_release_blockers.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 96/0 | 96/0 | resolved |
| `tests/v2/i1e_activation.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 | base/env |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8 | 0/8 | base/env |
| `tests/voice_qa/host.test.mjs` | 0/1 (timeout) | 0/1 (timeout) | base/env |

Each row links to its original log/summary paths in `selected-comparison.json`. Signature comparison preserves assertion values and normalizes only elapsed times, temporary paths/ports and ephemeral thread IDs in /proc paths. `base/env` means matched exact-file failures, including Linux-only process/fixture behavior, existing ratchet findings, or the same startup deadline. Resolved rows passed the candidate replay. Any unmatched candidate failure remains unresolved and prevents GO.

## Scope, APIs and remaining work

- REQUIRES: 7/7 source regex checks against the captured base. Dependency log admission was trusted as instructed; no live admission/log/queue state was changed. Provides: 2/2 final source checks for `mountJournal` and `frameChoices`, plus the behavior above.
- Exact changed paths: `docs/NX232_REPORT.md`, `js/v2/so_view.js`, `tests/v2/fixtures/nx232/journal.mjs`, `tests/v2/nx232_so_rewards.test.mjs`. The only production edit is `js/v2/so_view.js`. No incidental files or catalogue rows were changed.
- Fixture: one self-made JS factory, 1447 bytes; below 64 KiB/file and 256 KiB total. It imports shared helpers/authority and no `*.test.*` module; test inputs contain no pinned-SHA or host-path literals.
- Changed-file `scanBrandText`/`brandHits` checks use `validateAllowlist` from the repository root: zero hits, with no shared allowlist/baseline edits. Phone adapter, Album, shared progress/rewards, frames catalogue, G16d regressions and KNOWLEDGE.md remain identical to base.
- Canonical collection rules, total 281, reward IDs/thresholds, DTOs, art, existing open/locked states, grid/leases and detail generations are preserved. Source changes are confined to index presentation and the matching page heading.
- Remaining required issues: none. Existing failures above are retained as base/env or resolved on exact-file replay. No new or changed test has a failure..

## NX232 (2026-11-12)

Journal progress is a presentation snapshot supplied by shared authority. Render its confirmed/total values consistently in text, native bars and ARIA, and keep missing progress unknown. Catalogue row counts cannot recover progress because aliases, locked regions and supplemental kites have distinct collection semantics. Resolve owned frame names with frameChoices, deduplicate IDs in the index consumer and render names as text. Guard each reward list independently so frames, titles and prints survive absent sibling arrays; preserve the phone adapter observer contract.

STATUS: GO
