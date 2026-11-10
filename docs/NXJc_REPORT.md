# NXJc — admission blocked (2026-11-11, Mac)

The origin CSS fix and rendered NX43 acceptance are **not delivered**. `MAC_ATTACH` is unset. The approved `NXJc-in.tar`, its checksum, and an extracted `NXJc-in` directory are absent from the named attachment location, `/Users/macstudio/hp-world-work/box-attach`. A request for their approved local path is pending. No replacement input, historical source override, or speculative CSS change was made.

## Dispatch and pre-edit evidence

- Current branch: `mac/NXJc`.
- BASE was saved before any edit: `bf76e17ad00eb2411d6d00e93b8c6cd5c5c2f2b8`, the dispatch NXJa merge (`merge(NXJa): origin giữ trạng thái khi đổi bố cục vào noibo`).
- `css/v2/origin.css` SHA-256, both checkout and `git show "$BASE":css/v2/origin.css`: `4cb4bf23aa4174f31042ed7a8ff3eed87f9702a96c101b8d352d3b37a3dd4629`.
- Production diff was empty when that proof was saved. CSS and origin JS remain byte-identical to BASE; notebook styles, pickerLayout, state handling, choices, copy, authorities and other production files are unchanged.
- `CLAUDE.md`, relevant KNOWLEDGE sections (G18b, I1d, QA/GPU and native Mac notes), and the NXJa handoff were read. The NXJa report was read before input admission; admission could not subsequently be completed.

Raw evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NXJc/`. See `BASE.txt`, `pre-edit-hash-proof.json` and `admission-blocker.json`. Source export presence recorded in the latter is informational; it does not satisfy the contract gate or the `NOIBO_MERGED NXJa` log requirement.

## Admission and rendered acceptance

Item 1 / C1 is unmet: there is no supplied archive/checksum to verify or list, no approved package to extract into private scratch, and no `INPUT/check.mjs` or staged `INPUT/deadline.mjs`. `evidence.tar.gz` was not extracted. No `baseline/` override was created.

Items 2–4 / C2 are not run. No native browser was launched, no real-page red was measured, and no CSS cause was proven. The automatic body grid rows and fixed choice rows remain an untested hypothesis. The requested probe and `evaluateReachability` export were not added without admission. There is no new fails-on-base rendered regression, native screenshot, renderer/tier record, calibrated state harness, or after measurement.

Item 5 is entirely unmet:

| Real-page viewport / browser zoom | VI | EN |
| --- | --- | --- |
| 640×360 / 100% | Not run | Not run |
| 390×844 / 100% | Not run | Not run |
| 1280×800 / 100% | Not run | Not run |
| 1280×800 / 200%, CSS viewport 640×400 | Not run | Not run |

Zoom and nonzero safe-area simulation were not applied. Six-choice/detail reachability, hit testing, target sizes, confirmation/retry, native keyboard/focus, resize, deferred save, rejection, conflict, Continue and close-before-result have no new rendered evidence. No images exist to inspect. There is no visual, performance, aesthetic, Safari, or release approval claim.

## Read-only regression checks

The following dispatch-only check passed, with a 240-second Python subprocess deadline because the required staged deadline script is unavailable:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx43_origin_viewports.test.mjs tests/v2/g18b_picker.test.mjs
```

Result: **38 pass, 0 fail, 0 skip**. Raw TAP and argv/timeout/exit metadata are `dispatch-origin-tests.tap` and `dispatch-origin-tests.command.json`. These existing DOM/model tests do not establish viewport reachability or acceptance of a new fix.

The required primer path was used with BASE, first `--json --no-cache` (180-second deadline), then `--run --no-cache` (1800-second deadline):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bf76e17ad00eb2411d6d00e93b8c6cd5c5c2f2b8 --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bf76e17ad00eb2411d6d00e93b8c6cd5c5c2f2b8 --run --no-cache
```

Plan: `full=false`, 0 selected of 1273 test files on the unchanged dispatch. Literal result:

```text
TEST_SELECT pass=0 fail=0 files=0 ms=0
```

See `test-select-plan.json`, `test-select-plan.stderr.log`, `test-select-run.log` and corresponding `.command.json` files. Zero selected files do not constitute candidate validation.

After adding this report, the same primer commands selected **12/1273 files, full=false**. The report-only run completed with exit 1, within its 1800-second deadline. Literal final result:

```text
TEST_SELECT pass=139 fail=16 files=12 ms=287354 skip=1
```

Evidence: `test-select-final-plan.json`, `test-select-final-run.log` and corresponding `.command.json` files. The one skip is `attached inputs and recorded CSV hash, when explicitly enabled` (`R0_OV not set`). No full suite ran. The exact `$INPUT/deadline.mjs` / `$INPUT/test_select.mjs` commands remain unavailable; these are independently bounded runs of the expressly requested primer.

All 16 failures (14 distinct names) were compared on this Mac against a **clean BASE worktree**. Only the new report was temporarily unstaged and removed; HEAD stayed at BASE, every tracked file matched dispatch, and status was empty before and after replay. The report was restored and staged afterwards. No production source was substituted. See `clean-base-replay.json`.

| Classification | Files / failure | Base comparison |
| --- | --- | --- |
| base/env | `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`: current port integration boundary | Same `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage` |
| base/env | `tests/v2/nx21_port_isolation.test.mjs`: ordinary consumers, six positive-control children and their aggregate parent, source export, proof matrix | Same failed names and assertions; aggregate parent has the same six individually matched failing children |
| base/env | `tests/pages/build_pages.test.mjs`: HEAD build plan and deploy dry-run fixture | Same planner refusals and dry-run exit-code assertion (1 versus expected 2); fixture uses the local stub, no actual publication |

Replay commands, each with an independent process-group deadline:

```sh
# 240 seconds
node --import ./tests/net/register.mjs --test --test-reporter=spec --test-concurrency=1 tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/nx21_port_isolation.test.mjs
# 600 seconds
node --test --test-reporter=spec tests/pages/build_pages.test.mjs
```

Raw base logs and exact argv/exit metadata: `base-v2-failures.*`, `base-pages-failures.*`. `failure-name-comparison.json` retains every name, assertion text/hash and classification. Thirteen explicit assertions match after normalizing only ANSI, whitespace at the outer edge, checkout/random fixture path prefixes and TAP elapsed durations; the remaining row is the aggregate parent described above. There are zero unmatched names or assertions. These failures are not the NO-GO reason; their follow-ups belong to port isolation and the public-build fixtures. No assertions, pins or other-owner files were changed.

## Scope, limits and handoff

Only this report is changed in the repository. The requested C4 checker, Provides gate and changed-file brand checker cannot run without the input package; they are not reported as passed. The independent scope/hash review is in the external `self_review.md` and `scope-review.json`.

No push, deploy, release, server restart, child agent, new dependency, asset change, credential access or history rewrite occurred. A local input path/checksum is the required handoff; then restart at C1, preserve the dispatch CSS bytes, record a genuine rendered red, and only then implement and measure the fix. Append-ready handbook note: this run adds no proven layout finding; the existing fake-DOM tests alone cannot close rendered acceptance. `KNOWLEDGE.md` remains read-only.

STATUS: NO-GO: approved NXJc input archive and checksum are unavailable; admission and rendered deliverable are incomplete.
