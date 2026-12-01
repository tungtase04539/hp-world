# NX230 — offer families, real groups and lock reasons

Source base: `63c99f94be8d0209180896a85a77643c1929d9b9` (captured HEAD before edits; branch `mac/NX230`). Final production Git blob: `8d34243e1d6580bed2189328445a3647cc749e5b`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX230`.

The implementation and all 14 new mounted-app cases pass. All 51 cases in the five required existing files also pass in normal mode. The final status accounts for the selected checks separately from the new deliverable.

## Changes

- Added All / Port / Food / Transport / Service / Group native chip buttons with `aria-pressed` and retained `.onclick` handlers. Families come from `tables.jobs.rows`; Group requires a nonblank producer `groupId`.
- Filter state belongs to one mount and survives refresh and result paint. Only the board repaints. The running HUD, input and finish action retain their source task outside the selected filter.
- Finite producer distances sort ascending with explicit original-index ties. Missing or nonnumeric distances follow in producer order. Each model retains its original row through filtering and sorting, including acceptance. Refreshed or locked stale handlers cannot accept.
- Known lock codes use the existing bilingual board catalogue. Unknown codes keep the old generic sentence. Locked cards retain one tier and no action or invented facts. Empty filters have a distinct paired message and a Show all control.
- Existing group actions, runner and result behavior remain. No runtime file, registry, CSS, art, route, wire, entitlement or shared content row was added.

## Regression evidence

All commands below use the supplied Node deadline wrapper in the evidence directory.

| Check | Exit / result | Evidence |
| --- | --- | --- |
| A1, unchanged production | 1; 14 fail, zero skip/TODO/cancel | `base-red.tap`, `base-red.exit` |
| First final attempt | 1; 13 pass / 1 incorrect pay-format expectation | `final-attempt1.tap` |
| A2 final | 0; 14 pass / 0 fail / 0 skip/TODO/cancel | `final.tap`, `final.exit` |
| G2 client + I1d swap | 0; 18 pass | `regressions-unselected.tap` |
| I1d apps + followup + NX60 | 33 pass in the selected v2 group | `test-select-attempt1.log` |
| Scope / source Provides / paired copy / changed-file brands | 0; source audit passed | `audit.json`, `brands.json` |
| Hermetic checks | 27 pass / 2 fail; same G5b floating-point error on base | `hermetic.tap`, `base-hermetic.tap`, `base-parity-initial.json` |
| Global JS i18n CI | 1 on final and base; unchanged landmark ratchet finding | `i18n.json`, `base-i18n.json` |

The A1 witness mounts the actual app, real G2 runner and G14 kit with controlled port, food and genuinely grouped offers. Initialization and three cards succeed; base fails the UI assertion that the board has a Food button. The same test clicks Food on final and retains exactly the food task. No missing export, setup failure, timeout, skip or TODO is used as red evidence.

The initial final-attempt failure was a test oracle error: G14 displays the producer range rounded to thousands. Its expected value was corrected to `≈ 1.000–6.000 đ`; the original Food witness was unchanged. The sparse-facts test was also tightened to omit duration.

The 14 cases cover both languages and all six chips, same-family and unknown IDs, real group membership versus multiple roles, stable equal/missing distance order, exact accepted task and snapshot, all three known lock codes and unknown/null/prototype codes, stale accept handlers, empty producer versus empty filter and All recovery, refresh/result preservation, active work outside the filter, disposal/account remount, producer-only facts, and all four existing group request bodies. Filter clicks produce no transport calls.

Exact core commands:

```sh
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx230_jobs_browse.test.mjs
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g2_client.test.mjs tests/v2/i1d_swap.test.mjs
deadline 180 node tools/check_i18n_js.mjs --ci --json
deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs
```

The other three required regression files were already recorded passing in the selector; the standalone regression command therefore runs only the two unselected files. The five required existing files total 51 passing cases.

## Selected verification

The selection was inspected before running: `full=false`, 363 of 1,474 files. No full suite was authorized or run. The first three complete groups contain 119 files. The remaining groups contain 24 other files and 220 server files; `test-select-resume-*.plan.json` verifies their exact union against the original selection.

```sh
deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 63c99f94be8d0209180896a85a77643c1929d9b9 --json --no-cache
deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 63c99f94be8d0209180896a85a77643c1929d9b9 --run --no-cache --concurrency 1
```

The first run reached its 30-minute limit (exit 124) after root (373 pass / 4 fail / 2 skip), v2 (715 pass / 19 fail / 2 skip), and Pages (70 pass / 25 fail) completed. A complete retry with four workers also reached its limit. Both raw logs are retained. The existing I1e `/proc` fixture was identified through its own stdout file and captured descendants and closed after its failed case; signals and process identities are recorded. No assertions were changed.

The remaining groups use the unchanged selector's published `runTests` API and the exact retained selection. A transient `ps` sampling timeout aborted the first resumption monitor; those exits and logs are retained. The final resumption uses Node's native `--test-force-exit`, after tests and hooks finish, through an executable adapter because the published runner has no Node-flag passthrough. A bounded negative probe proves the after hook runs and a real assertion still yields exit 1 (`force-exit-probe.tap`, `force-exit-probe.after`). The new and changed app tests passed in normal mode. Two groups run with two workers each, at most four test workers total.

Literal completed selector summary:

```text
TEST_SELECT pass=412 fail=4 files=24 ms=993538 skip=8
TEST_SELECT pass=1773 fail=8 files=220 ms=1731758 skip=4
```

The remaining groups completed: other 412 pass / 4 fail / 8 skip; server 1,773 pass / 7 fail / 1 cancelled / 4 skip. Together with the first 119 complete files, all 363 selected files were executed. No aggregate selector summary was invented. A fresh selection including this report still contains the same 363 files with `full=false` (`test-select-final.json`, `selection-final-parity.json`). Dependency-path explanations may differ; the selected file set is identical.

## Base/environment findings

`base-overlay.json` captures the exact Git blobs of the only two modified pre-existing files. Read-only diagnostic overlays supply those bytes to module loading and file reads; all other pre-existing source remains the pinned base. The targeted comparisons retain their exits and original assertions. `base-parity-initial.json` and `base-parity-v2.json` record source identity and failing-case identity.

- `base/env`: NX86 cannot use Linux `prctl` on macOS; four matching failures on base.
- `base/env`: I1e cleanup reads absent `/proc`; the same named case fails with `ENOENT` on base. Its two owned fixture descendants were closed and recorded.
- `base/env`: NX07/NX75 require Linux process supervision. NX08/NX76 shared session startup returns the same code 1 on base. Temporary scratch suffixes differ; error categories and failing cases match.
- `base/env`: NX20's unchanged G5b fixture has identical native floating-point differences, including `-0.7253087079993067` versus `-0.7253087079993069`. E10 itself reports zero missing contracts after the new files were staged.
- The global i18n ratchet reports the same existing `js/lm/index.js:85` literal on base and final. The changed app has no new findings and decreases from four to three. All 24 local catalogue entries have valid VI/EN partners and matching placeholders. No shared baseline or allowlist was edited.
- Initial exact-file Pages base controls reproduced the configured fixture-tree failure seen on final. Raw evidence: `base-build-pages.tap`, `base-nx165.tap`, `base-nx17.tap`. Later controls observed recovered fixture state; those cases were replayed on restored final source rather than treating a changed failure as identical.

These findings are recorded separately from the deliverable's new/changed tests. Base/environment failures alone do not determine NO-GO.

## Physical base verification and final replay

For the final comparison, both modified pre-existing files were temporarily replaced with their exact BASE Git blobs while HEAD remained BASE. The original final bytes were retained and restored in `finally`; `physical-base-source.json` and `physical-base-results.json` prove both identities and restoration. Every existing diagnostic test source was checked against BASE. No shared fixture or baseline was edited. The final production blob is again `8d34243e1d6580bed2189328445a3647cc749e5b`.

```sh
deadline 1050 node "$OUT/actual-base-checks.mjs"
```

That script records every exact command, working directory and exit in `physical-base-results.json`. It uses only the failing cases in named files for diagnosis, with original assertions and hooks. The complete selected runs above have no name-pattern exclusions.

| Physical base group | Cases / pass / fail | Evidence |
| --- | --- | --- |
| Final-version new regression | 14 / 0 / 14 | `base-red-final-version.log`, same Food UI witness |
| Root | 4 / 0 / 4 | `physical-base-root.jsonl` |
| v2 | 19 / 0 / 19 | `physical-base-v2.jsonl` |
| Pages | 25 / 19 / 6 | `physical-base-pages.jsonl` |
| Other | 4 / 3 / 1 | `physical-base-other.jsonl` |
| Server | 8 / 0 / 8 | `physical-base-server.jsonl` |

The physical base repeats the absent `/work` and `/proc` failures, native process-supervision failures, existing inventory-ratchet failure, source-scan/release-fixture failures, gateway child-resource failures, and unchanged port-cap assertion. The server route-census timeout in the selected run changed to a leftover-fixture assertion on base; restored final now repeats the same assertion in both cases. The physical hermetic and i18n controls also retain exit 1 with the inherited findings (`physical-base-hermetic.*`, `physical-base-i18n.*`).

After restoring final bytes, the exact normal new-test command passed again: 14/14 (`final-restored.tap`, exit 0). The 19 Pages and three voice cases that passed on the later base are replayed with unchanged assertions; their exact commands and names are in `final-replay-*.plan.json`. These use native test-runner exit only after tests/hooks. The final replays pass all 19 Pages cases and all three voice cases, with zero skips or cancellations (`final-replay-results.json`, `final-replay-pages.jsonl`, `final-replay-other.jsonl`). The recovered fixture failures are therefore cleared on both base and final. The route-census replay repeats both exact base leftover-fixture assertions (`final-replay-nx102.jsonl`); the earlier timeout is retained as an environment symptom, not claimed as an identical error. No selected failure remains attributable to the deliverable.

## Scope and contract audit

The 7 required source regexes were checked against captured BASE (`base-contract.json`); dependency log admission was trusted as instructed. Both Provides regexes match final source: `export function mount\(` and `data-job-filter`. Actual mounted behavior covers the six attributes. Existing exports remain `TEXT` and `mount`.

Only these repository files are authorized and changed:

1. `js/phone/jobs4.js` — sole production edit.
2. `tests/v2/nx230_jobs_browse.test.mjs` — regression.
3. `tests/v2/fixtures/nx230/phone.mjs` — self-made 4,380-byte transport/plugin fixture.
4. `tests/v2/i1d_followup.test.mjs` — only the two permitted literals on lines 43–44 now derive the producer reason from board TEXT, with the old generic fallback. Every other byte and assertion is retained.
5. `docs/NX230_REPORT.md` — this report.

The fixture is below 64 KiB and the aggregate is below 256 KiB. New tests import no test module and contain no pinned SHA or host input path. The source audit includes staged, unstaged and untracked paths. Brand checks call `scanBrandText`/`brandHits` on changed file text using `validateAllowlist`; the validated existing allowlist has 60 entries and the changed code has zero hits. `data-job-filter` adds no coaching attribute or persistent storage. Functional checks use CPU DOM/input; no GPU or performance certification is claimed. The first report-inclusive brand audit caught an ordinary number word matching a protected-name pattern; the wording was corrected, with no allowlist change (`audit-before-report-word.stderr`).

Final diff/brand/scope evidence is `audit-final.json`, `diff-check.log`, and `diff-stat.txt`. The commit receipt is retained in `commit.txt`; the required item-by-item final review is `self_review.md`. No push, deployment, release, production restart, install, paid API, credential access or child agent is part of this job.

## NX230 (2026-11-12)

Append-ready lesson: derive job families from the supplied job table and group membership from the producer's `groupId`. Keep each original offer beside its board model through filtering and sorting; acceptance must retain that source snapshot. Keep mount-local filter state and repaint the board without touching the active HUD, minigame or result. Map producer lock codes through the existing bilingual board catalogue and use the existing generic sentence for unknown codes. A paint inside `view.run` sees a transient busy flag; copying that flag into new card buttons can leave them disabled after the action completes. The existing action guard can retain request exclusion while freshly painted available cards remain usable.

STATUS: GO
