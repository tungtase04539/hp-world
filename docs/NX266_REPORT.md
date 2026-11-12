# NX266 — Refresh unaccepted solo job offers when rank changes

Base recorded before edits: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd` (`BASE`). Branch: `mac/NX266`.
Code commit: `47aa57ca1ddcfb69c61329047187044bbec298db`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX266/`.
Host: native `darwin/arm64`, Node `v24.22.2`. No GPU or performance claim.

## Implementation and TASK

1. `offers()` compares the stored rank of an offered task with current `jobRankState`. A mismatch expires that task and increments its revision, then uses the existing RNG, offer policy and `host.makeOffer` path for one replacement. The old task retains its ID, seed, rank, task and terms.
2. Stable rank reuses the task without a generation hook or another RNG draw. Accepted tasks retain their stored rank in the response as well as their original task, seed, modifiers, deadlines and terms. Earned XP/progress remain current; `state()` is unchanged.
3. Retirement, generation and save remain inside the existing synchronous `store.tx`. Normal refusals save the retirement and expose the existing reason. Throwing/async policy and invalid RNG retain rollback of the account, pending wages, wallet receipts and persisted document. Expired IDs cannot be accepted.
4. The new hermetic tests invoke the real solo authority with authored tables, a valid registered plugin, actual memory/local stores and seeded RNG. They cover worker/foreman promotion, venue gain/loss at level ten, capped/stable ranks, repeated calls, accepted shifts, completed history, unavailable jobs, refusals, rollback and saved reload. Accepted-shift settlement is checked against the unchanged shared settlement function.

No shared rule, API, store key/schema, route, event, content key, wage/XP/cap formula or online module changed. There is no dependency on NX234.

## Admission and Provides

`contracts.json` / `contracts.tap` (exit 0) checks all six source REQUIRES against the pinned base using `RegExp(pattern, 'm')`, and the final `export const createSoloJobs4\\b` Provides expression. All pass.

The three REQUIRES_LOG expressions match the merged evidence supplied by the owner in the dispatch. These are recorded with that provenance, not emitted as new merge markers. All three supplied commit IDs are ancestors of the pinned base (exit 0 each); no unmerged dependency/FU branch matches. Local Git merge history was also checked. No stale local noibo ref was used.

## A1–A4 validation

`deadline` means `node "$OUT/deadline.mjs"`, using the supplied macOS wrapper. Each `*.command.json` retains the exact argv, directory, timestamps and exit; `*.tap` retains stdout/stderr plus exit, and `*.exit` retains the raw exit.

| Gate | Exact command / evidence | Exit and result |
| --- | --- | --- |
| A1, tests first | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx266_solo_offer_refresh.test.mjs` → `base-red.tap` | 1; 3 pass / 13 behavioral failures; 0 skip/TODO/cancel. Production was unchanged. The worker-threshold assertion sees the same old task ID. No setup/export/ENOENT/timeout witness. |
| A2 | Same command → `final.tap` | 0; 16/16 pass, 0 skip/TODO/cancel. |
| Base confirmation | Same command on the pinned source → `base-red-confirm.tap` | 1; tests 16; pass 3; fail 13; cancelled 0; skipped 0; todo 0. |
| Restored final check | Same command → `final-recheck.tap` | 0; tests 16; pass 16; fail 0; cancelled 0; skipped 0; todo 0. |
| A3 focused | `deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g2_solo.test.mjs tests/v2/g2d_solo.test.mjs tests/v2/i1c_solo.test.mjs tests/e10_hermetic_census.test.mjs` → `regressions.tap` | 0; 25/25 pass, 0 skip/TODO/cancel. |
| Selector plan | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --json --no-cache` → `selection.json` | 0; valid JSON, `full === false`, 505/1506 files. Strict JSON/selection guard exits 0 (`selection-check.*`). |
| Selector attempt 1 | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --run --no-cache --concurrency 1` → `selected.tap` | 124; retained. |
| Selector attempt 2 | Same selected set, deadline 3600 → `selected-complete.tap` | 124; retained. |
| Selector final | `deadline 3000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --run --no-cache --serial "$OUT/selector-serial.json"` → `selected-final.tap` | Incomplete selected execution; raw bounded exits retained. |
| A4 localization | `deadline 180 node tools/check_i18n_js.mjs --ci --json` → `i18n.tap`; pinned-base repeat → `base-i18n.tap` | 1 on candidate / 1 on clean base; identical ratchet=true; owned fingerprints identical=true. |
| A4 scope | `deadline 60 git diff --check "$BASE"`; `git diff --stat "$BASE"`; `git diff --name-only "$BASE"`; `git ls-files --others --exclude-standard` | Whitespace, stat, name and untracked commands retained in diff-check/diff-stat/diff-names/untracked artifacts; audit=true; deliverable paths=3. |

Final selector line, copied verbatim from tool output:

```text
TEST_SELECT_INFO base=5013c60c029de58926e0dfeca14b17b6d8cbb3dd changed=3 selected=505/1506 full=no graph_ms=2962 parsed=4586 reparsed=4586
```

The initial global serialization made the CPU-only pages group exceed the selected-run deadlines. The final run restores the selector default for pages; root/v2/server stay at their defaults, and the temporary output-only override keeps the other group serial because it includes browser tests. No selected file was removed, no full suite ran, and repeated/focused files count once in the 505 unique selected files.

The selected bulk run ended with exit 124. Its root/v2/pages/other groups and 126 server files had completed. The owned process cursor verifies the original ordered server argv and concurrency one. The official selector runTests function then attempts every unfinished file and repeats 2 earlier server failures. Continuation exit: 124. Coverage completion: false; no test-body/name filtering. The continuation also reached its deadline, so selected execution remains incomplete and no final pass/fail TEST_SELECT summary exists. Exact continuation argv and results: selected-continuation.command.json / .tap.

## Baseline comparisons and retained failures

Base replay uses the assigned checkout with the owned changes backed up and removed. Clean HEAD: 5013c60c029de58926e0dfeca14b17b6d8cbb3dd; Git status/diff: ""/"". Candidate bytes restored: true. Each exact-file command, raw exit and full log is retained as base-selected-NN.command.json / .exit / .tap. The two CPU-only pages files run concurrently, as supported by the selector default; other replays are sequential.

| Selected file | Candidate/base cases | Classification / evidence |
| --- | --- | --- |
| server/test/i1a_economy.test.js | 0 / 1 | unresolved comparison; base-selected-01 |
| server/test/i1e_internal.test.js | 0 / 1 | unresolved comparison; base-selected-02 |
| server/test/nx140_gateway_seq_fuzz.test.js | 0 / 3 | unresolved comparison; base-selected-03 |
| tests/i18n/nx131_js_scan.test.mjs | 1 / 1 | base/env; base-selected-04 |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 / 4 | base/env; base-selected-05 |
| tests/pages/build_pages.test.mjs | 3 / 2 | unresolved comparison; base-selected-06 |
| tests/pages/glb_parts.test.mjs | 1 / 1 | base/env; base-selected-07 |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 / 3 | unresolved comparison; base-selected-08 |
| tests/v2/g16a_ingestion.test.mjs | 1 / 1 | base/env; base-selected-09 |
| tests/v2/i1e_activation.test.mjs | 1 / 1 | base/env; base-selected-10 |
| tests/v2/nx07_migration_scope.test.mjs | 2 / 2 | base/env; base-selected-11 |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 / 1 | base/env; base-selected-12 |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 / 4 | base/env; base-selected-13 |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 / 8 | base/env; base-selected-14 |

All raw nonzero exits remain in evidence. The MAC TEST RULE applies only to failures confirmed identically on the pinned base; they are labelled `base/env`, not owned NX266 failures. The new NX266 suite passes all 16 cases with zero skip/TODO/cancel.

The Linux-only I1e process cleanup reads `/proc` and leaves timer fixture children alive on this Mac. The evidence runner terminates only verified descendants of the owned test process after the failure, retaining that failure. Process audit files retain the ownership checks and final remaining-process counts: selected: remaining=0; selected-complete: remaining=0; selected-final: remaining=0.

## Scope, brands and localization

The only deliverable paths are `js/v2/solo/jobs4.js`, `tests/v2/nx266_solo_offer_refresh.test.mjs`, and `docs/NX266_REPORT.md`. No fixture files or incidental source edits were needed.

`planning-refs.json` retains all 124 supplied references across 39 read-only files and verifies their base hashes are unchanged. `scope-grep.txt` / `scope-grep-classified.json` retain every refreshed grep hit: 227 lines across 68 files, each classified as owned regression or read-only regression, with zero unclassified hits.

The changed-file brand audit calls `scanBrandText(rel, text, validateAllowlist(currentAllowlist))`, which uses `brandHits`. Latest audit: 3/3 files pass, 0 unallowed hits. The first draft report had an unmatched apostrophe under the scanner lexer; the wording was corrected and that failed scan remains retained.

The shared localization baseline and checkers are unchanged. The CLI retains 14 inherited findings outside the NX266 source (js/lm/index.js, js/phone/house.js). The owned source retains 3 baseline findings versus 3 on base; no new owned finding or growth was introduced. The new test contains no pinned Git reads, host paths, environment-gated skips or browser dependency; the existing E10 census passes without adding a row. All source/fixture enumerators and pins remain strict.

## Limits

This changes authority modules only. No world/render geometry or player UI copy changes; functional module/DOM tests apply. Standalone diag, waterbfs, screenshots and GPU/performance evidence are inapplicable. No push, publication, deployment, release, main-host edit, dependency install or child agent was used.

## NX266 (2026-11-12)

Rank belongs to the terms of a generated task. Refresh an unaccepted task by retiring its identity and running the existing generator again; accepted shifts keep their original terms. Keep retirement, generation and save inside one store transaction so policy errors and invalid RNG roll back together.

STATUS: NO-GO: required selected-test execution remains incomplete after bounded runs
