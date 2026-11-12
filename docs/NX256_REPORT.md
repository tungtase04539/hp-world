# NX256 — single-thread HTTP body lifecycle

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`.
Implementation commit: `978864499d00b5b9f0846cda631e638845d114df`, branch `mac/NX256`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX256` (`$OUT` below).

## Change

The single-thread adapters settle each body once and release retained chunks on completion, overflow or abort. An unfinished aborted upload rejects with an Error whose code is `http_body_aborted`. A terminal body ignores late data, end and abort callbacks. Repeated body calls return the same promise, and GET, HEAD and OPTIONS retain their empty-body behavior. Ignored body rejections are handled synchronously.

Abort registrations run once per registration; a registration after abort runs immediately, and a throwing callback cannot prevent the remaining callbacks. Sending after abort returns false. uWS copies each borrowed chunk before returning. The ws fallback removes its body and lifecycle listeners and uses writableFinished to distinguish a completed response from an interrupted response. Closing an early completed response releases an unfinished body without reporting a response abort.

Existing 16 KiB and feedback-image 2 MiB limits, 413 JSON/CORS behavior, routing, transport selection and backpressure policy remain unchanged. The exported uWS factory accepts an optional read-only ownership observer for deterministic tests. The normal createTransport call contract and existing exports retain their consumers; worker code is unchanged.

## Native admission and regression

Admission passed before edits and again after implementation: Node v24.22.2, darwin, arm64, non-null loadUws and a native App function. The real server/node_modules path is `/Users/macstudio/hp-world/server/node_modules`. Both the checkout lock and `/Users/macstudio/hp-world/server/package-lock.json` have SHA-256 `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. Evidence: native-admission-initial.json, native-admission.json and native-admission.exit. No installation, native skip or fallback was used.

Commands ran from the implementation worktree unless a base control is stated. All long commands used the supplied deadline wrapper; child-spawning validation also used an owned-process supervisor with cleanup in finally.

```sh
deadline 60 node "$OUT/native-admission.mjs"
deadline 360 node --test --test-concurrency=1 server/test/nx256_http_abort.test.js
deadline 600 node --test --test-concurrency=1 server/test/boot.test.js server/test/i1b_http.test.js
```

| Control | Exit | Result | Evidence |
| --- | --- | --- | --- |
| Regression first, unchanged production | 1, expected | 0 pass, 1 fail, 0 skip/TODO | base-red.tap, base-red-proof.json |
| Identical regression command after implementation | 0 | 38 pass, 0 fail, 0 skip/TODO | final.tap |
| Required boot and i1b HTTP files, no name filter | 0 | 14 pass, 0 fail, 0 skip/TODO | related.tap |
| Final regression source against detached pinned base | 1, expected | Same named assertion, 0 skip/TODO | base-final-regression.tap |

The red assertion was exactly: partial-chunk abort must settle the already-observed body promise. After abort and a microtask drain, the base produced pending instead of rejected. It failed without waiting for a deadline, setup error or native failure. The recorded production hash matches the pinned base. The supplementary base control used the exact name pattern `^uWS partial-chunk abort settles the observed body promise$` before the test filename.

The 38 new cases include 21 deterministic adapter cases, the real loader contract, and 16 actual loopback cases. They cover copied-chunk release before microtasks, overflow then abort, completion then abort, early/ignored bodies, throwing and duplicate registrations, duplicate events, reused and detached uWS buffers, listener cleanup, normal response close, and sending after abort. The fake response drives the real adapter; it contains no copied adapter implementation.

Both ws and native uws ran with workers=0 on ephemeral loopback ports. Exact-limit successes validate body length and SHA-256 at 16,384 and 2,097,152 bytes; limit+1 returns JSON 413 with the existing CORS headers. Every client and transport closes in finally; a refused-connection probe verifies listener release. The required native cases have zero skips.

## Affected selection

The staged selector was `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`. Every inspected plan used the immutable base above, reported full=false, and selected 199 of 1,474 files, including the new regression and exactly the four changed paths.

```sh
deadline 180 node "$SELECTOR" --base "$BASE" --json --no-cache
deadline 1800 node "$SELECTOR" --base "$BASE" --run --no-cache
```

Two exact sequential runs reached the 1,800-second deadline in the unchanged release-builder group and emitted no final aggregate. Both logs and exit 124 are retained as test-select-attempt1 and test-select-attempt2. A diagnostic run with concurrency 2 and test-timeout 300000 was stopped after a self-made probe confirmed that Node cannot interrupt synchronous work with that timeout. Its partial output is retained as test-select-attempt3. No test, assertion, skip, numeric policy or CI allowance was changed.

The same inspected selection then completed by group using the staged selector module exported runTests function through selected-group.mjs. This preserves its real test commands and reporter. The completed root and V2 prefix accounts for 10 and 26 files; the remaining groups account for 149 server, 2 release-builder and 12 tool files. No full suite was run and no aggregate marker was synthesized.

```sh
deadline 1800 node "$OUT/selected-group.mjs" server 2
deadline 3300 node "$OUT/selected-group.mjs" pages
deadline 900 node "$OUT/selected-group.mjs" other
```

Literal staged-selector summaries:

```text
TEST_SELECT pass=1065 fail=8 files=149 ms=1203877 skip=4
TEST_SELECT pass=50 fail=2 files=2 ms=838154
TEST_SELECT pass=261 fail=0 files=12 ms=563872
```

The completed diagnostic prefix reported root 46 pass/1 fail/1 skip and V2 300 pass/1 fail/3 skip. All new HTTP cases also passed inside the server group. Existing optional skips remain in the retained logs.

| Selected failure/control | Classification and outcome | Evidence |
| --- | --- | --- |
| I1e smoke timeout, tests/v2/i1e_activation.test.mjs | base/env: identical ENOENT scanning /proc on base; owned interval descendants reaped after the failure | base-i1e.tap, i1e-selector-cleanup.json, base-i1e-cleanup.json |
| NX80 interrupted frontage fixture | base/env: identical extra telemetry failed entry on base and final; the first base control passed, so this is intermittent | base-frontage.tap, base-frontage-repeat.tap, final-frontage.tap |
| I1e internal rejected-options/startup case | base/env: identical missing /proc/self/task/PID/children on base | base-i1e-internal.tap |
| Two release-builder cases | base/env: the plan control has 2,180 identical difference lines; the deployment-refusal control exits 1 instead of expected 2 because the same source-context findings refuse the build | base-pages-plan.tap, pages-plan-comparison.json, base-pages-deploy-gate.tap |
| Three NX140 cases | base/env: same false/true assertions and child-rss-ceiling failure on base | base-nx112-nx140.tap |
| NXZCAP near-cap receipt | base/env: identical groupRealPlayers 2 versus expected 0 on base | base-nxzcap.tap |
| Two NX112 source-fingerprint checks | Resolved after committing the completed implementation; all six cases pass on the committed source. The initial base control also exposed a Git timeout | final-nx112-committed.tap, base-nx112-nx140.tap |
| chat_gate native crash | Transient, not claimed as a proven base failure: V8 Wasm CHECK(end > addr) in the grouped run; full-file final control and two full-file base controls each pass all 9 tests | server-selected.log, final-chat-gate.tap, base-chat-gate.tap, base-chat-gate-repeat.tap |

Focused legacy patterns were placed before filenames and retained unchanged: `^I1e smoke timeout cleans a real detached grandchild before returning$`, `^frontage consumer cleans interrupted lease setup and runs a fresh fixture$`, `^I1e rejected options and startup timeout leave no generated fixture or child$`, the exact release-plan and deployment-refusal names in base-pages logs, and `^NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once$`. NX112, NX140 and chat_gate controls ran their complete files. Commands, exits and selected names are mapped in self_review.md.

Shared-host Git configuration initially reported another job directory as the worktree. The first full=true plan was rejected before any run. A command-local Git wrapper corrects only read commands for this checkout and the owned detached base; temporary repository and environment-isolation controls pass. Shared configuration is untouched. An interrupted attempt with an inherited Git override is retained and excluded from validation results.

## Contracts, scope and limits

All six REQUIRES match the pinned base; all three Provides match final source and have behavior coverage through the real loader, transport and abort tests. DEFAULT_LIMITS and both worker files match the base. The changed/untracked census is exactly the permitted adapter, new test, new fixture and report. Router, worker, route census, packages, locks, configuration, world, renderer, assets and policies are unchanged. Existing consumer interfaces were checked and no caller or census edit is required.

The current scanBrandText changed-file API reports zero hits. E10 passes 3/3 on both base and final with identical empty missing lists. Selected script_hygiene passes, including the tracked-script scan, with zero new findings. Evidence: gates.json, brand-check.json, e10-comparison.json and other-selected.log. Final bounded static verification uses gates.mjs with a 120-second cap; E10 controls each use 30 seconds, within a declared 300-second scan budget. No renderer/world edit requires diag or GPU work.

Failed development controls remain: loopback-first.tap exposed Node unread-request cleanup after an early response; early-close-wire-failure.tap exposed an incorrect fixture assumption about chunked framing. Declaring the two-byte fixture response length preserved the success assertion. No assertion was weakened. A native V8 crash remains an unreproduced runtime observation, with successful identical full-file controls retained.

The verdict concerns this adapter change and its new tests. The selected corpus is not entirely green; baseline failures and runtime limits above are explicit. These fixtures do not establish production capacity, historical CI causation, GPU performance or owner approval. No install, push, actual deployment or child agent was used. The detached base and owned processes are removed after controls; evidence remains in $OUT.

## NX256 (2026-11-12)

Keep body settlement separate from response abort state. Clear owned chunks before rejecting or resolving, guard all terminal callbacks, and handle an ignored body rejection eagerly. For node:http, writableFinished distinguishes a completed response from an interrupted response. An unread request may never emit close after an early completed response, so response close must also release its listeners. Test borrowed uWS bytes by reusing and detaching buffers, and inspect actual retained ownership without relying on garbage-collection timing.

STATUS: GO
