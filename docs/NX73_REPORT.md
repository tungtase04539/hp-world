NXQe implements NX73: avoid transit DOM replacements for invisible clock deltas.

Source snapshot SHA: `4086f6d160fbf68dad3c782334b84e17abaf2f8b`. Unchanged target revalidation SHA: `a4e24dac265285d2ceb3507b4b8fc94fd50a1465`.
Dispatch/base SHA: `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`.
Result implementation/test commit SHA: `d813f87fb89ee14a8ae991ce9109b47daf0dd421` on `mac/NXQe`. The report is committed afterward; `final-identity.json` in the external evidence records the final branch/report SHA without a self-referential report hash.
Reviewed at 2026-11-11T02:54:33.553Z. Native runtime: darwin arm64, Node v24.22.2. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NXQe`.

`createTransitUI` now computes an internal display projection and signs `JSON.stringify(projection)`. DOM construction consumes that same projection. Visible changes keep the existing complete replacement and polite status card; invisible changes retain all nodes. Every active render assigns the latest input to `current` before checking the signature, including null. No alternate update algorithm was introduced.

The projection contains language, title, ordered rows, capsule text and conditional resolved style, route/wait/clock labels, formatted fare and ordered messages. It also contains onboard next-stop text, stop names/classes/order, preview text and the resolved queued/cancel button and aria-pressed state. Insufficient funds takes precedence over closed/blocked, and closed takes precedence over blocked. Only an unblocked card displays fare and the bus any-stop line. Raw times, occurrence, bus index, dwelling, canBuy and unused IDs/policy values are absent. Inputs are not mutated; the alight callback still fires once per click and preview adds no boarding action.

Owned writes are limited to `js/v2/transit_ui.js`, `tests/v2/nx73_transit_dom_stability.test.mjs` and `docs/NX73_REPORT.md`. No fixture files were needed. Transit authority, boardingPrompt, fare intents, schedules, route A, fares, bus counts, CSS, shared QA and existing tests are unchanged. KNOWLEDGE.md stays read-only; lessons are below.

The real consumer tests load exactly transit/transit_geo/world_v2/objects, without importing an existing test. Bus time is 1793552460000; the waits are 94468.986328125 and 93468.986328125 ms with identical “2 phút thật” and “00:31”. Ferry time is 1793553904792; a real crossing waits 76999.66674804688 and 75999.66674804688 ms with identical “2 phút thật” and “05:17”. Both pairs stay above 61 seconds and away from minute/arrival boundaries. Each of the 7 excluded fields is also changed independently at row and top level.

The first saved complete red ran before any production edit: `base-red.log`, exit 1, 42 pass / 36 fail of 78. `base-red-identity.json` proves the production bytes equal the dispatch base. The final 80-case file was subsequently replayed with every existing tracked file matching base: `base-red-final.log`, exit 1, 44 pass / 36 fail. Restored production passes 80/80 in `regression-restored.log`, exit 0. `base-repro-identity.json` records exact source/test hashes, the all-tracked-files base check and successful restoration.

| Acceptance | Verdict | Evidence and meaning |
| --- | --- | --- |
| A1 | PASS | Real stopBoard and crossing ferryBoard regressions fail at replaceChildren (1 versus 0) on untouched production; the final 80 cases are 44 pass / 36 fail on base and 80 pass / 0 fail on the fix. |
| A2 | PASS | Lifecycle, frozen inputs, localization, compatibility and action tests pass; selected existing G15d movement/receipt/boarding checks remain unchanged and pass. Owned tests have zero cancellations, skips or unhandled failures. |
| A3 | PASS | Identity of every node, explicit card/row identity, rendered text and a root replaceChildren spy prove zero invisible replacements and one replacement for visible output. No FPS threshold. |
| A4 | PASS | Only the selector set and focused reproductions ran. full=false; 171/1294 files. Nonzero selected results are retained and matched by exact test name and cause on base. |
| A5 | PASS | Requirement mapping, exact commands/exits, scope, brand, contracts, provides, timing, limits and lessons are recorded in self_review.md and both reports. |

Literal host-primer result (exit 1):

```text
TEST_SELECT pass=2476 fail=18 files=171 ms=959932 skip=11
```

Literal staged-selector result (exit 1; all failing names have base evidence):

```text
TEST_SELECT pass=2479 fail=17 files=171 ms=684146 skip=11
```

The staged selector is byte-identical to the mandatory host primer (SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43). JSON selection was inspected and checked before run; no full suite was run. Concurrency was capped at one. The second run verifies the committed implementation, including tests that read HEAD. First-run skips were 11 inherited guarded cases; none is counted as owned-test coverage.

All failures below are classified base/env under the dispatch Mac rule. The root pair reproduces the ungated nk1b host-path census and the pre-existing crane.js approved hash mismatch. The v2 pair reproduces cups flag-off SVG-use geometry differences, Linux /proc cleanup and eight NX08 session-startup failures. Cups viewport failures vary by run; two additional bounded base replays cover all four viewport/theme names. Pages reproduces identical source-context findings beginning in unchanged act3d/textures.js; the deployment check uses its existing stub and performs no real deployment. The changed transit UI has zero source-context errors/unknown signs both before and after.

| Classification | Exact test name | Bounded base evidence |
| --- | --- | --- |
| base/env | E10 every pinned Git, host or box input declares its environment contract | inherited-root-base.log |
| base/env | SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | inherited-root-base.log |
| base/env | 390 px day | inherited-v2-base.log |
| base/env | 1280 px day | g17b-base-repeat-1.log, g17b-base-repeat-2.log |
| base/env | 1280 px night | g17b-base-repeat-2.log |
| base/env | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | inherited-v2-base.log, g17b-base-repeat-1.log, g17b-base-repeat-2.log |
| base/env | I1e smoke timeout cleans a real detached grandchild before returning | inherited-v2-base.log |
| base/env | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | inherited-v2-base.log |
| base/env | NX76 runChild timeout reaps a TERM-resistant detached descendant | inherited-v2-base.log |
| base/env | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | inherited-v2-base.log |
| base/env | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | inherited-v2-base.log |
| base/env | NX76 real authority setup fault is asserted and all owned disposers run | inherited-v2-base.log |
| base/env | NX76 real authority dispose fault is asserted and all owned disposers run | inherited-v2-base.log |
| base/env | NX76 runChild cancellation awaits the resistant detached descendant without timing out | inherited-v2-base.log |
| base/env | NX76 runChild spawn error is bounded and leaves the borrowed owner available | inherited-v2-base.log |
| base/env | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | inherited-pages-base.log |
| base/env | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | inherited-pages-base.log |
| base/env | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | inherited-pages-base.log |
| base/env | 390 px night | g17b-base-repeat-1.log, g17b-base-repeat-2.log |

The root, v2 and Pages base/fixed reproductions use identical bounded argv; all six commands exit 1 with the same underlying causes. Their fixed logs are `inherited-root-final.log`, `inherited-v2-final.log` and `inherited-pages-final.log`. See `inheritance-verdict.json` for the command pairs and each failing name. The unchanged I1e /proc fixture cannot clean its detached children on this Mac: only its two identified descendant processes were reaped after the failure was recorded, preserving the failure. `owned-process-cleanup.json` and the per-run cleanup/lifecycle files retain process identity and actions. The owned UI regression creates no process, timer, browser or GPU resource.

Input SHA-256 and sidecar match d264423103f838718e8ae9b0b10c76943caf78f2ff6f1f00f32daf24b73c44c9; safe archive entries and all six manifest digests pass. Six REQUIRES exports pass in `contracts-before.log`. G15dF dependency admission is supplied as host-verified by the attached validator/task, independently of source presence. Local Git merge-marker searches produced no match; no independent reconstruction of that admission history is claimed. Provides checks cover both existing exports and this outcome report.

Changed-code brand review has zero hits/new hits and uses the unchanged allowlist. Report/data matches are reviewed as diagnostic prose, not product copy. The draft count wording was replaced with 7; brand-manual-review.json records the review, and final raw report matches are empty. The final full changed-file brand, provides and scope checks and the cumulative diff are retained externally. Two capture issues were resolved without changing repository tools or assertions: the first JSON capture combined stderr information with JSON (retained as selection-first-combined.log), and the first source audit hit the default child-output buffer limit on KNOWLEDGE.md (retained as source-review.log). Corrected checks pass. All significant command exit codes and exact argv are in commands.jsonl.

| Command | Check | Exit | Raw evidence |
| --- | --- | --- | --- |
| C1 | inputs-audit | 0 | inputs.log |
| C2 | regression-restored | 0 | regression-restored.log |
| C3 | test-select-primer | 1 | primer-test-select.log |
| C4 | inherited-root-base | 1 | inherited-root-base.log |
| C5 | inherited-v2-base | 1 | inherited-v2-base.log |
| C6 | inherited-pages-base | 1 | inherited-pages-base.log |
| C7 | base-red-final | 1 | base-red-final.log |
| C8 | inheritance-audit | 0 | inheritance-audit-final.log |
| C9 | source-review-final | 0 | source-review-final.log |
| C10 | selection-final-check | 0 | selection-final-check.log |
| C11 | test-select-staged | 1 | test-select.log |
| C12 | brand-final | 0 | brand-final.json |
| C13 | scope-final | 0 | allowlist-final.json |
| C14 | provides-final | 0 | provides.log |
| C15 | diff-check-final | 0 | diff-check-final.log |

Exact command definitions, run from the assigned worktree:

```sh
C1: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 30 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/check.mjs inputs
C2: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 300 node --import ./tests/net/register.mjs --test tests/v2/nx73_transit_dom_stability.test.mjs
C3: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --run --concurrency 1
C4: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/sensitive_sites.test.mjs
C5: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs
C6: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 360 node --test --test-concurrency=1 '--test-name-pattern=^(kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng cấm phát hành|kế hoạch dựng từ HEAD: bản gốc OVERSIZE)' tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs
C7: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 300 node --import ./tests/net/register.mjs --test tests/v2/nx73_transit_dom_stability.test.mjs
C8: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inheritance-audit.mjs
C9: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXQe/verify-source.mjs
C10: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 30 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/check.mjs selection /Users/macstudio/hp-world-work/jobs-out/NXQe/selection-final.json
C11: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 1800 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/test_select.mjs --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --run --concurrency 1
C12: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/check.mjs brand ecdbef7d36c5d8f77ef90c174ec63075f58a217f
C13: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/check.mjs scope ecdbef7d36c5d8f77ef90c174ec63075f58a217f
C14: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/check.mjs provides
C15: /opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NXQe/inputs/deadline.mjs 30 git diff --check ecdbef7d36c5d8f77ef90c174ec63075f58a217f
```

Timing: work began 2026-11-11 01:53:18 UTC; production implementation was complete at 02:01:46; the final added test cases were complete at 02:14:17. Feature work stopped well before minute 150; remaining work was focused verification, review and reports, within the 180-minute limit.

tools/diag.mjs is N/A: this is a DOM-only change with no world/geometry/movement/asset/rendering changes. No GPU/FPS claim, new dependency/download, child agent, push, merge, release or deployment was used. Native selected DOM browser checks disable GPU/WebGL; they provide no GPU evidence.

Lessons: sign resolved display output, including formatted/localized strings and conditional style assignment; keeping raw policy fields out of that signature still requires storing the newest model on every render. Real schedule consumers expose the defect without clock-boundary ambiguity. Independent aria-pressed and closure cases prevent a neighboring text change from hiding a missing projected field.

STATUS: GO
