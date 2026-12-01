# NXOa / NX59 — keep origin choice across late replies

Dispatch SHA: `01fd161dfe8a5a272bcb9d5a369b71ca93060f0c`. Branch: `mac/NXOa`.
Reference facts were inspected on `4f22ee02d0958ba811df963efac24cf5301adaed`; that reference was not substituted for dispatch testing.
Evidence root (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NXOa`.
Input root (`INPUT`): `/Users/macstudio/hp-world-work/jobs-out/NXOa/input/NXOa-in`.
Runtime: native arm64, Node v24.22.2. Implementation and regression were completed before the feature stop.

## Defect, cause and fix

An old GET could finish after `choose('tho_cang')` and overwrite the cached origin with null, reopening the first-hour picker. Every successful reply and every 404 previously assigned the cache without an intent order.

Each public refresh/choose now allocates `gen = ++issued` synchronously before access is requested. The private request receives that generation; a 409 recovery GET retains its choose generation. Cache acceptance follows the binding algorithm:

- A 404 unavailable state needs `gen > committed`.
- A null-origin success needs `gen > committed` and cannot replace an existing origin.
- A non-null success needs `gen > committed`, or a cache with no origin that is not unavailable.
- An accepted commit sets `committed = Math.max(committed, gen)`. An older choice can fill a newer empty read while retaining that newer generation.

All four `current()` guards and warn-once remain. Discarding a cache commit does not change a reply: successful callers receive their own `{ok:true,data}`, errors keep their existing envelopes, and successful 409 recovery includes `conflict:true`. Newer 404s after choice/recovery still set `{origin:null,available:false}` and warn once. No `stale` result code was added.

The six approved choices, firstHourStep/startFirstHour, exports, request IDs, request options, authority and save format are preserved. `compatibility-source-review.json` verifies unchanged first-hour/online wrappers, exports, four ownership guards and the warning line. No UI, content, assets, shared fixtures, CI policy or owner numbers were edited.

## Dependencies and contracts

Dependency proposal remains `["G18c"]`; there is no sibling NXO dependency. The task assigns merge-log and DEPS_OK verification to trusted precheck/depsd. This dispatched host gate is relied on for `^NOIBO_MERGED G18c\s`; no host log or control file was opened or changed to manufacture a marker. Local commit messages do not contain that host marker and were not used as its substitute. `dependency-proposal.json` records this boundary.

A1 independently rechecked all four source contracts on the captured dispatch SHA: createOriginClient, firstHourStep, scanBrandText and validateAllowlist. Final A5 checks the same exports and the owned report Provides expression. This report is the only producer outcome; it adds no API or release gate.

## A1 — input and dispatch verification

The attachment SHA-256 is `b4816bd1128bafbcc2f60f2375695e71d1f7ce7f9728fb1573ba64d7f35b9e90`, matching the supplied checksum. Entries were listed and checked for absolute paths, traversal, links and unsupported types before extracting only this input tar into `OUT/input`, with a 60-second subprocess deadline. No evidence archive was unpacked. The input manifest validates all six files.

```sh
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c
```

Both exit 0. Evidence: `input-sha256.json`, `input-entries.txt`, `input-extract.json`, `dispatch-base.txt`, `a1-inputs.stdout`, `a1-requires.stdout` and their stderr/exit-code/metadata companions. CLAUDE.md, relevant KNOWLEDGE.md sections and the supplied facts were read; handbook changes are intentionally confined to the lessons below.

## A2 — behavioral red before production edit, same regression green

```sh
node "$INPUT/deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx59_origin_reply_order.test.mjs
```

The owned test was written and run before production changed. Base result: **23 pass / 19 fail / 0 cancelled / 0 skip / 0 TODO**, exit 1. The named first failure is `null !== 'tho_cang'`, a behavioral failure of the real client. Candidate result: **42 pass / 0 fail / 0 cancelled / 0 skip / 0 TODO**, exit 0, with the identical test source and command.

Base production SHA-256: `afba34b74df1bd25a28adf80c5b5c34a59f998d07328c98a6009614523138a5c`.
Regression SHA-256 for both runs: `ec91ff007807e8ca244ae9727e7aa678e457e2ead86baa7270675467ff1fc7cd`.
Evidence: `base-red.tap`, `base-red-first-assertion.txt`, `base-red-source.json`, `base-origin.js`, `final.tap`, `regression-summary.json`; command metadata and stderr/exit codes are retained alongside each run.

| TASK coverage | Passing named-regression cases |
| --- | --- |
| Old GET after choose; firstHourStep stays none | 1 |
| Refresh during choose, null completes first | 2 |
| Reverse refresh order and own response DTOs | 3–6 |
| Rejected null does not advance committed; accepted older fill retains maximum | 7–8 |
| Issue at entry before token/fetch/JSON completion | 9–14 |
| Stale/newer 404, unavailable barrier, later recovery, warning once | 15–20 |
| Normal 409, old recovery before/after newer choice, newer unavailable barrier, recovery errors | 21–27 |
| Account changes at token/fetch/JSON for refresh, choose and recovery; entry check | 28–37 |
| Network failure at every await then retry; failed newer read; missing access | 38–42 |

The fixture uses the real createOriginClient and independently deferred token, fetch and JSON promises, without timing sleeps or replacing production logic. No regression cases are skipped or TODO.

## A3 — bounded selection and compatibility

```sh
node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --json --no-cache
node "$INPUT/deadline.mjs" 1800 node "$INPUT/test_select.mjs" --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --run --no-cache --concurrency 1
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --run --no-cache --concurrency 1
```

The inspected plan is `full=false`, **171/1291 files**. `--concurrency 1` keeps each selector within the host worker limit. No full suite, broad test glob or policy entry was used. The staged and primer selectors are byte-identical (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`); both requested entry points were executed. Both runs exit 1 due to the inherited failures below.

Staged literal summary:

```text
TEST_SELECT pass=2441 fail=17 files=171 ms=737893 skip=11
```

Primer literal summary:

```text
TEST_SELECT pass=2441 fail=17 files=171 ms=687986 skip=11
```

Both `tests/v2/g18b_flow.test.mjs` and `tests/v2/g18b_picker.test.mjs` are selected and green, retaining their DTO/409/404/first-hour assertions. They were not manually rerun. Selected paths and reasons are retained in `selected-plan.json` and `selected-list.txt`; raw logs are `selected-run.stdout` and `primer-selected-run.stdout`, with stderr, exit codes and exact command metadata. Every new NX59 case passes in both selectors. `case-coverage.json` matches all 42 new case names and all eight required G18b assertions in both raw logs.

## Inherited failures and limits

All seven failing files were rerun at the captured base in a new external scratch checkout at `OUT/base-scratch`, reusing installed dependencies. The active checkout was never reset and no existing worktree was altered. Exact base commands, TAP, stdout/stderr and exit codes are retained in the `inherited-base-*.tap.meta.json` companions.

| Failing selected file | Classification and base observation | Base evidence |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | base/inherited: same ungated `tests/npc5/nk1b.test.mjs` host-path census input | inherited-base-root.tap |
| tests/sensitive_sites.test.mjs | base/inherited: same unchanged crane source hash mismatch | inherited-base-root.tap |
| tests/v2/g17b_cups_tab_dom.test.mjs | base/env: same flag-off DOM parity assertion. Staged rows: 1280 day/night; primer rows: 390 night/1280 day. Base runs cover all those failing rows; row variation is retained, not counted as green | inherited-base-v2.tap; inherited-base-dom-confirm.tap |
| tests/v2/i1e_activation.test.mjs | base/env: identical `ENOENT ... scandir '/proc'` | inherited-base-v2.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env: all eight identical NX08 startup hook failures (`code:1, signal:null`), apart from generated temporary paths | inherited-base-nx76.tap |
| tests/pages/build_pages.test.mjs | base/inherited: same build-plan and release-guard fixture failures, existing source-context/missing-payload diagnostics | inherited-base-pages.tap |
| tests/pages/glb_parts.test.mjs | base/inherited: same GLB-plan failure and existing 2033 plan diagnostics | inherited-base-glb-parts.tap |

Base run totals: root 10 pass/2 fail; combined DOM+I1e 103/4; NX76 0/8; build checks 30/2; GLB checks 8/1; additional DOM comparison 93/3. DOM child-test counts depend on the failing viewport row; no repeated run was used to replace a failure with a pass. `failure-comparison.json` and `selected-failure-details.json` retain exact names and diagnostics. Existing assertions, pins and thresholds remain unchanged. There are **no owned/new failures**.

The Linux-only process check leaves its synthetic detached fixture running after its recorded failure. Only the fixture parent/child owned by this job were stopped after checking PID, start time, command and parent ownership. `owned-i1e-cleanup*.json` retains each cleanup with zero remaining owned processes. This cleanup did not convert the failed test to a pass. Selected build checks use stub release tools; no deployment or service restart was performed.

## A4 / A5 — scope, brands, contracts and final review

A4: no world/render changes or new art; no separate browser/rendering/GPU evidence is required or claimed.

```sh
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c
```

PASS: preflight final checker exits 0; the report is finalized and A5 is repeated on the exact staged files before commit, then again after commit. Brand hits: 0; all four REQUIRES and the report Provides pass. The first full-report scan rejected an unpaired prose apostrophe; that owned report line was rephrased and the unchanged checker was rerun. Original failure evidence is retained in a5-report-format-failure.stdout and its stderr.

The complete change set is `js/v2/origin.js`, `tests/v2/nx59_origin_reply_order.test.mjs`, `docs/NX59_REPORT.md`. No optional fixtures were needed. Final changed/untracked scope, validated brand allowlist scan, four REQUIRES, report Provides and diff stat are retained in `a5-final.stdout` and the post-commit check. The literal status line is an outcome, not evidence by itself. `OUT/self_review.md` maps every TASK and A1–A5 item to its command and evidence. The complete final report is copied to `OUT/NXOa_REPORT.md`; commit evidence is retained in `OUT/commit-check.stdout`.

The commit contains only allowed files on `mac/NXOa`, with a Vietnamese message and the required co-author. No push, deployment, release, dependency installation, child agent, credential access or auth-home read was performed. Remaining limits are the listed inherited/host failures and the delegated host marker gate; this job certifies the origin-client deliverable and its new tests.

## Append-ready lessons

- Issue generations at public intent entry before access awaits. Recovery requests retain the originating intent; network completion order is not intent order.
- Empty reads must not erase a permanent origin. Permit an older successful choice to fill a newer empty read while keeping the highest accepted generation.
- Cache acceptance and response envelopes are separate contracts. Test both response identity and retained state with deterministic deferred promises.
- Reproduce host failures on the captured base in isolated scratch, retain exact diagnostics and keep environment repairs outside a narrow production change.

STATUS: GO
