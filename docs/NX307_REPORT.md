# NX307 verification response lifetime

Implementation and offline controls are complete. A4 is blocked: the unmodified selector includes the explicitly forbidden live consumer. No selected test was removed and the selected run was not started. Clarification was requested while the remaining work continued. The live consumer received syntax checks only.

## Provenance and A0

- Assigned branch: mac/NX307. Pinned base and initial HEAD: `9690904ede0b9e37408d6cbd0d630b348baa7ded`. The stale local noibo reference was never used as a diff target.
- Native macOS arm64; Node v24.22.2. No dependency installation, provider call, real account, browser, GPU, benchmark, deployment, restart, push or child agent.
- Input archive SHA-256: `39726a8a2899a4ada67bf226c6f09713b56ff4c19c497ff45033aa3b2a668d94`. The adjacent checksum matched. All seven archive entries were inspected before extraction; absolute, traversal, link and special members were rejected. Staging was bounded to 60 seconds and occurred only in OUT. No nested evidence archive was extracted.
- Read facts.md and references.json before source reference inspection; all 13 inherited references retained their supplied classification. Package facts cite an earlier historical commit; the source bytes match the dispatched pinned base exactly.
- Initial operations.js SHA-256: `16f568d7e1a6dcb9df2987f971a7b3056e23fe6508e665a765d1ba24a816f34e`. Final source SHA-256: `ffab57afe12255e4fccc321f839a98883bfe786358d17472ca8fe88a6bc415f9`.
- `inputs` exit 0: INPUTS_OK NX307 5. `requires "$BASE"` exit 0: REQUIRES_OK NX307 5. The behavioral witness remains valid.
- Trusted admission belongs to dispatch. Neither the implementation checkout nor the attachment contains noibo/final_gate.log. No DEPS_OK or readiness mark was synthesized; this report does not claim to have independently read that external log. See admission.txt.
- Read CLAUDE.md and relevant KNOWLEDGE.md guidance on testing and public registration. The task limits the lesson to this report, so KNOWLEDGE.md remains unchanged.

| Staged input | SHA-256 |
| --- | --- |
| MANIFEST.json | `1a4da1f0dd6a1ae59ee3b3593262514758f17996107a2e9aefa87af4c3d4a781` |
| deadline.mjs | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| facts.md | `f7a68a3da1d063ae64fb444f64cdfe8da08a19055f11e1599694da6a295dfba2` |
| package.json | `f1f25ae63ba2f4dc5a37cc7f00e0f94f0a5f1354851cb45dcbddad7238433bc0` |
| references.json | `93c41c34bd1026427fd3ba8d9641e70ff265d514d10180e4ff48c3e1e4547de5` |
| verify.mjs | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

## Change and TASK behavior

Only verifyTurnstile changed in production. Every production byte before that export and from register onward matches the pinned base. The direct path still accepts fetchFn and now requests `redirect: 'error'`. The proxy path adds only the in-process `requestFn = https.request` seam. Fixed destination, TLS servername, Host, path, form encoding and hostname equality are preserved.

Each invocation owns one five-second timer from request through body end. Progress never renews it. Direct responses use a reader and proxy responses use data events. Both accumulate at most 16384 accepted bytes, independently of absent or dishonest content-length. Buffer length preserves the declared text.length source anchor while counting bytes; split UTF-8 characters are decoded only after accumulation. No unbounded json() call remains.

A single settlement function clears the timer and returns a boolean. Non-2xx/redirect, malformed or non-object JSON, false/missing/non-boolean success, hostname mismatch, overflow, body abort/error/close, request error/close/timeout and total timeout fail closed. Failed unfinished work is aborted, cancelled or destroyed. Pending reader cancellation is not awaited, so a rejecting or stalled cancellation cannot delay false; the reader lock is released. Late fetch responses are cancelled and late proxy responses are destroyed. Proxy operation listeners are detached on settlement; error guards remain through asynchronous destroy errors and retire on close.

Secret handling and public registration proof policy are unchanged. Tests call the existing registration handler with configured verification and HTTP 204/302/500 failures and require 403 bot_check_failed. Status and registration settings remain identical. Existing ageFromYear, makeProof, settings, quota, status, routes, limiter and maintenance timer code is byte-identical.

## A1 and A2 evidence

The new regression file was written before production or legacy fixture changes. The first test uses an actual Response and records direct fetch options. The second uses the existing https.request API with local EventEmitter controls, overflows, closes without end, and checks settlement at a real event-loop barrier without advancing the deadline.

- Base command: `dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx307_verification_lifetime.test.js`. Exit 1; 0 pass, 2 assertion failures, 0 skip/TODO/cancelled. base-red.tap records redirect undefined versus error, and proxy pending versus false. No setup/import/dependency/timeout failure occurred. red-source-hashes.txt proves unchanged production and legacy fixture bytes at this run.
- The same two test bodies remain byte-identical on final source; a1-witness.test.js and scope-audit.json retain the comparison. witness-green.tap records 2 pass, 0 fail.
- Final exact command: the same bounded command above. Exit 0; 83 pass, 0 fail, 0 skip/TODO/cancelled in final.tap. No long sleep or live transport is used.
- Direct/via controls cover true, hostname mismatch, optional hostname, false/truthy/missing success, HTTP 204/301/302/307/308/500, malformed/empty/null/array/string/number/boolean JSON, exactly 16384 bytes, no/false/exaggerated length, single-chunk and multibyte overflow, and UTF-8 split inside a character.
- Direct controls also cover redirected injected Response, synchronous/rejected requests, late headers, stalled fetch/body, body error/AbortError, cancellation that succeeds/rejects/stalls, abort and reader/timer cleanup.
- Proxy controls cover default https.request compatibility, requestFn injection, fixed TLS/Host/form bytes, request timeout/error/close, response aborted/error/close without end, overflow without end, destroy without an error/close event, delayed headers and continued data through the original deadline, late responses/events, synchronous request/end failures and cleanup through close.
- Fixtures are self-made. No host paths, historical Git commands, skips or TODOs appear in the new test. There are no children, sockets or servers in that test; streams and emitters have teardown hooks. See final.tap and scope-audit.json.

## A3 regressions and incidental fixture

`dl 1800 node "$INPUT/verify.mjs" regressions` exited 0. regressions.log records all exact child commands and counts:

| Read-only regression | Pass | Fail | Skip |
| --- | ---: | ---: | ---: |
| server/test/operations.test.js | 11 | 0 | 0 |
| tests/f3_platform_content.test.mjs | 24 | 0 | 0 |
| tests/tools/script_hygiene.test.mjs | 87 | 0 | 0 |

Total: 122 pass, 0 fail, 0 inherited skips. The live consumer was checked with `node --check server/test/turnstile_live.test.js` only and never executed.

The single incidental edit is operations.test.js:95: its json-only response fixture now returns Response.json with the same payload. Tokens, expected values and every assertion are unchanged; lines 96-98 are byte-identical. scope-audit.json enforces the exact replacement and sole changed line.

## A4 selected-test conflict

`dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --json --no-cache` exited 0. The JSON gate requires full=false and passed. Selection: 202/1525 files, full=false. The list includes server/test/turnstile_live.test.js by direct dependency.

The requested `dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --run --no-cache` cannot satisfy both the syntax-only/never-run restriction and the instruction to remove no selected tests. Its live callback has an opt-in skip, but file discovery would still execute that consumer module. No interpretation was silently substituted. A clarification request proposes explicit CF_TURNSTILE_LIVE_TEST=0 discovery or retaining the syntax-only restriction.

Literal TEST_SELECT result line: unavailable because the selected run was not started. No counts were fabricated. selection.json retains the complete list and reasons. No full suite, filtered replacement, hidden failure or baseline exemption is claimed. No selected test failed, so no base/env diagnosis was invented. This unresolved required command prevents GO.

## Reference classifications

`node "$OUT/reference-audit.mjs"` exits 0 and records 38 hits: 13 inherited and 25 in the new owned regression. It re-greps all supplied patterns plus requestFn and the new regression name across tests, server/test and tools. Every hit is listed individually below; no unclassified path is accepted. New owned test references are executed by A1 and then treated as regression assertions. All inherited reference assertions and parser anchors remain unchanged.

| Reference | Classification | Validation |
| --- | --- | --- |
| server/test/nx307_verification_lifetime.test.js:5 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:21 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:23 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:26 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:32 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:45 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:121 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:128 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:194 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:213 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:222 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:233 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:247 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:262 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:270 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:279 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:296 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:308 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:319 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:331 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:340 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:352 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:354 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:367 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/nx307_verification_lifetime.test.js:368 | Read-only regression (NX307-owned test) | A1 final deterministic regression |
| server/test/operations.test.js:10 | Incidental | regression command |
| server/test/operations.test.js:96 | Incidental | regression command |
| server/test/operations.test.js:97 | Incidental | regression command |
| server/test/operations.test.js:98 | Incidental | regression command |
| server/test/turnstile_live.test.js:3 | Read-only regression | syntax only; never run live |
| server/test/turnstile_live.test.js:6 | Read-only regression | syntax only; never run live |
| server/test/turnstile_live.test.js:7 | Read-only regression | syntax only; never run live |
| server/test/fixtures/nx102/routes.json:9 | Read-only regression | read-only enumeration/hash |
| server/test/fixtures/nx102/routes.json:11 | Read-only regression | read-only enumeration/hash |
| server/test/fixtures/nx102/routes.json:12 | Read-only regression | read-only enumeration/hash |
| server/test/fixtures/nx102/routes.json:64 | Read-only regression | read-only enumeration/hash |
| server/test/fixtures/nx102/routes.json:76 | Read-only regression | read-only enumeration/hash |
| tests/f3_platform_content.test.mjs:81 | Read-only regression | regression command |

## A5 scope, Provides, brands and census

`node "$OUT/scope-audit.mjs"` verifies the exact legacy edit, unchanged original A1 test bodies, no skip/TODO/host-path/historical-Git test content, production bytes outside the function, route keys, changed-file allowlist and the following read-only hashes. Route surface remains get /, get /robots.txt, get /status, get /v1/registration and get /v1/status. No registration, status, entitlement, table, opcode, event, flag or owner-number change exists.

| Read-only file | Hash comparison |
| --- | --- |
| server/test/turnstile_live.test.js | unchanged |
| tests/f3_platform_content.test.mjs | unchanged |
| tests/tools/script_hygiene.test.mjs | unchanged |
| server/test/nx102_route_census.test.js | unchanged |
| server/test/fixtures/nx102/routes.json | unchanged |
| server/test/fixtures/nx102/adapters.json | unchanged |
| server/test/fixtures/nx102/gaps.json | unchanged |
| server/scripts/route_census.mjs | unchanged |
| server/test/shared_codec.test.js | unchanged |
| server/test/helpers/i1_inventory.mjs | unchanged |

Provides retain `export async function verifyTurnstile` and add the named redirect:error behavior, backed by the first witness and transport option assertions. The byte-limit anchor remains executable against Buffer bytes. Source contract validation is against the pinned BASE, with five requires and two final Provides.

The final acceptance audit is `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` followed by `dl 180 node "$INPUT/verify.mjs" final "$BASE"`. Both commands exited 0. final-audit.log records FINAL_OK NX307 changed=4 provides=2 new_brand_hits=0, all changed/untracked paths restricted to WRITE_SET, identical route keys and the report ending. Brand comparisons use the current scanBrandText and validateAllowlist against BASE. brands-code.json already records zero base/final/new hits for all three code/test files. The report is included in the final audit. git diff --check and git diff --stat evidence are retained with the final scope checks.

No shared census, game/social/HTTP helper, migration, package, configuration, CI, client, world, renderer, generated file, asset, audio, NPC, live queue/dependency/log or knowledge file changed. Results remain only in the assigned worktree and OUT. No process was manually signalled or killed; bounded commands used the supplied deadline helper.

## Limits and disposition

The implementation and 205 explicit offline regression test cases pass, with the read-only route/census surface preserved. No provider behavior, production readiness, GPU, browser or performance claim follows. The required selected run remains unresolved because of conflicting task constraints. self_review.md maps every TASK and A0-A5 item to its command and evidence after final checks and commit.

## NX307 (2026-11-12)

- A response deadline must cover the complete body. Request activity and headers must never renew the total budget.
- Bound streamed bytes before JSON parsing; content-length and JavaScript character count cannot enforce a byte ceiling.
- Settle before destroying failed work. Keep request and response error guards until close, release reader locks, and do not await an untrusted cancellation promise.
- A selected test list can include a consumer that the task restricts to parsing. Resolve that conflict explicitly before invoking the list and retain the unmodified selection evidence.

STATUS: NO-GO: A4 selected run includes an explicitly forbidden live consumer; constraint clarification is pending.
