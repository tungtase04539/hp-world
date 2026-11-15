# RGCLEAN3kFU — follow-up audit

The audit found and repaired a real loss of placement coverage in the migrated RG2 market assertion. Production sources are unchanged. The required plain tests and new regression pass; all 20 selected-suite failures reproduce identically on the pinned base. The caption item is a report-only proposal. The sole NO-GO reason is the unchanged literal sign argument at chosat.js:88, which contradicts the file-content precondition despite passing UiText checks.

## Identity and boundaries

- Branch: `mac/RGCLEAN3kFU`; pinned base: `918a041fe1883460f25d485b257db25a82916046`.
- Pre-RGCLEAN3k comparison: the merge's first parent, `4c8a5c578da5c6661794779e9382d38e36e6b14e`. No stale local noibo ref was used.
- Evidence: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3kFU/evidence`.
- Read CLAUDE.md, relevant KNOWLEDGE.md, the attached TEXT_RULE and primer. No child agents, install, fetch, credential access, push, deployment, release, service restart or shared-process cleanup.
- Only the existing policy test, its new regression, this report and the relevant knowledge note change. Runtime, content, CSS, UiText/checker tools, baselines, Activities tabs `Đời sống phố / Câu cá & diều / Bàn cờ`, chess Board host API v1 and fishing/kite hold split remain unchanged.

## Test-edit audit

`git diff 4c8a5c578da5c6661794779e9382d38e36e6b14e 918a041fe1883460f25d485b257db25a82916046 -- tests/pages/rg2_release_policy.test.mjs tests/e10_hermetic_census.test.mjs` confirms the reported edits: RG2 has six additions/one deletion; census has one added row. The exact diff is `evidence/pre-merge-test-edits.patch`.

The census declaration is intended: it documents the immutable dispatch input used by rgclean3k's bounded Git reads, which fail when missing. Removing precisely that one declaration reconstructs the entire pre-merge census file byte for byte. Every assertion, rule, other allowance and the rgclean3f/rgclean3d rows survived; rgclean3k is present exactly once. This follow-up leaves the census file unchanged (`census-audit.json`).

The RG2 edit intentionally moves the fourteen approved Vietnamese labels from source-line checks into their paired JSON table. The exact counts, generic classifications, review reasons, street-line branch, approval/brand checks and fresh-sign gate were retained. However, pooling both sections checked only that each caption appeared once: swapping `market.chosat_1A` and `market.chosat_1B`, swapping up/down, or exchanging a market/wayfinding row all passed. The old source-line assertion rejected equivalent swaps. The historical callback rejects all 91 pairwise swaps (`historical-placement-controls.json`).

The fix retains every merged assertion and additionally maps each frozen policy line to its reviewed JSON key. This restores placement checks without moving copy back into JS or editing fixtures. The new Node-only regression executes the actual RG2 callback with the real release checker, not a duplicate implementation: 91 swaps, 70 missing/duplicate/blank/unpaired variants, and count/class/reason/fresh-sign controls.

## Test oracles updated

- `tests/pages/rg2_release_policy.test.mjs:200`: before, the only table assertion was `assert.equal(registered.filter(value=>value.vi===row.text&&typeof value.en==='string'&&value.en.trim()).length,1,file+':'+row.line)`; a paired caption could appear anywhere in the pooled market/points values. After, that assertion remains unchanged at line 195, and `assert.equal(entry?.vi,row.text,file+':'+row.line+': reviewed caption key')` additionally checks its reviewed key. Six market rows map historical lines 14/18/22/26/30/34 to chosat_1A–chosat_2C; eight point rows map 39–46 to floor_up/floor_down/1A–2C. Decision: this task's item 1 says “Fix only if a real loss of coverage is found”; RGCLEAN3k Task 1 requires migration to the paired interior table. No expectation, threshold, fixture or unrelated assertion is weakened or removed. No other existing test oracle changes.

## Preconditions

`content/v2/ui/interior_labels.json` exists and is unchanged. The three required plain tests pass. The real whole-source release/classifier checks for Chợ Sắt return no errors and record the registered table reference.

There is a literal-content discrepancy with the task precondition: unchanged base `js/interior/special/chosat.js:88` still calls `kit.sign('CHỢ SẮT', ...)`. The legacy adapter at `js/interior/special/kit.js:15` resolves this exact approved string through `contentText` before `drawUiText`; there are no raw fillText/strokeText calls in chosat.js. Thus the gate passes, but the literal interpretation of “contains no raw sign literals” is false. The clarification request received no answer; no exception to that precondition is assumed. Runtime sources were preserved, and this discrepancy alone determines NO-GO. Full evidence: `preconditions-and-scope.json`.

## Caption legibility proposal

No caption surface/selector accompanies the low-priority note. Searching the existing js/ui caption/subtitle styles found no demonstrated low-contrast target that meets the permitted style-only change. The postcard caption is already dark `#092a2e` on `#fff3db` (WCAG sRGB contrast **13.8145:1**) with a 28px canvas font, but its preview scales a 1200px canvas down to `min(100%,48dvh)`; that is not a guaranteed CSS font size. Other subtitle styling lives outside js/ui. No style, text source or UiText gate was changed.

Proposal for the confirmed caption selector: an opaque `#fff3db` backdrop, `#092a2e` foreground, opacity 1, minimum **18 CSS px** and line-height 1.5. The pair's contrast is **13.8145:1**, above 4.5:1. Apply at the owning caption surface after identifying it; retain contentText/userText and setUiText/drawUiText routing. Check Vietnamese/English wrapping and clipping at narrow portrait, landscape and desktop sizes in both themes. This is a proposal, not a claim that screen legibility has been measured or repaired.

## Verification

| Gate | Pinned base | Candidate |
| --- | --- | --- |
| E10 census, plain | 3 pass / 0 fail | 3 pass / 0 fail |
| RGCLEAN3k slice, plain | 17 pass / 0 fail | 17 pass / 0 fail |
| RG2 release policy, plain | 14 pass / 0 fail | 14 pass / 0 fail |
| New audit regression, plain | 3 pass / 3 fail | 6 pass / 0 fail |
| New audit regression, preload | 3 pass / 3 fail | 6 pass / 0 fail |

All runs have zero skip/todo/cancellation. Required tests run as `node --test <file>` without --import; preinstalled tools/qa/node_modules/esbuild is present. The new test's first statement self-loads `../net/register.mjs`; repository imports follow dynamically. The exact same new test bytes fail on the untouched pinned base at the three expected `Missing expected exception` swap assertions, before the five-line repair. Logs and bounded command receipts are in evidence.

The required selected regression ran with a 6600-second wrapper timeout (over 90 minutes):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 918a041fe1883460f25d485b257db25a82916046 --run --no-cache --concurrency 2 --test-timeout 180000
TEST_SELECT pass=1052 fail=20 files=73 ms=692488 skip=18
```

The final selection was 74 of 1844 files, full=false. The selector ran 73 files and emitted `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` for its existing /proc-dependent macOS quarantine (base/env; laptop CI reruns on Linux). The Mac-wide slot wait was 453224ms; it was allowed to complete. No full suite ran and no SELECTOR_FULL_SKIPPED exception was needed. Evidence: `selector-command.json`, `selector.stdout`, `selector.stderr`, `final-selection-preview.json`.

Existing browser-driven tests ran as selected, including the E9 real-font browser atlas and existing NX125/NX142 headless checks. This job's new regression and own gates are Node-only. No GPU or performance claim is made.

Every selected failure was replayed as a complete file on both the detached pinned base and candidate, preserving selector loader modes and slot/exclusive policy. All nine file comparisons report `identicalCasesAndErrors=true`, with zero differences and exactly 20 failures:

| File | Failures | Classification and matching cause |
| --- | ---: | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: macOS has no prctl symbol |
| tests/pages/build_pages.test.mjs | 2 | base: existing source-context release refusals and dry-run exit assertion |
| tests/pages/rgclean3b_slice.test.mjs | 2 | base: existing census count and missing historical cifix93_baseline.mjs blob |
| tests/pages/rgclean3c_slice.test.mjs | 1 | base: existing census count |
| tests/pages/rgclean3n_slice.test.mjs | 2 | base: existing diagnostic multiset and paint oracle |
| tests/tools/tsport_test_select.test.mjs | 2 | base/env: job-path context and reserved-slot fixture |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: absent /proc |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: Linux supervisor requirement |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: Linux supervisor/startup requirement |

The comparison normalizes only explicit checkout roots, error stack properties, semaphore diagnostic timestamps/labelled PIDs/wait/held durations, and child_process error.pid metadata where status/stdout/stderr are present. Floats, hashes, assertion values and actual/expected payloads are preserved. The failures do not arise from this deliverable and are not NO-GO reasons. Full receipts: `replay-results.json` (18 runs), `replay-comparison.json`, `compare_replays.py`, `case_reporter.mjs`, and paired `replay-*-{base,candidate}` logs. No unrelated test or production fix was made.

## Process ownership and final checks

Both process monitors finished with `remaining=[]` (285 tracked for the selector, 96 for replays). The /proc-dependent I1e fixture leaked two owned interval processes in each of three runs. Only those six exact PIDs were terminated after fresh ancestry, start-time and worktree/jobs-out cwd verification; each cleanup receipt records `remainingPids=[]`. Receipts: `selector-fixture-cleanup.json`, `replay-i1e-base-cleanup.json`, `replay-i1e-candidate-cleanup.json`, and both `*-process-monitor-final.json` files. No other job's process, port or temporary files were touched.

The final staged scope is the four files listed above. Production sources and content are byte-identical to the pinned base; both whitespace checks pass. The committed report and jobs-out report have identical bytes. The final commit SHA, clean-worktree check and report hash are recorded separately in `evidence/final-delivery.json` to avoid a self-referential commit/report hash.

## Incidental

None. The census file and its existing f/d/k declarations are unchanged in this follow-up.

STATUS: NO-GO: pinned base retains a literal sign argument at js/interior/special/chosat.js:88
