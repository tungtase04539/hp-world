# NX303 — Bound and isolate verified provider identity responses

Implementation branch: `mac/NX303`. Pinned base for every comparison: `9690904ede0b9e37408d6cbd0d630b348baa7ded`.
Completed source commit: `fc71719f91d257442fec2ca8e117306ede101283` (the report is finalized in a later commit).
Baseline production SHA-256: `f0c16d1203aaf2abd129e6e2a60b30a364b153822bd96a28b50babe5d1a38b92`.
Final production SHA-256: `ee9214ce616f1b6c1a0a7433f271312c29844cceb628d6ca6fbe21814f67efa0`.
Owned test SHA-256: `d993d3c006c20de8cad5bec1a96dfe34bb69a26d8f893eb0758d99fb78de936b`.
Evidence directory (OUT): `/Users/macstudio/hp-world-work/jobs-out/NX303`.

Only `verifiedGoogleSubject(config, token, expectedId, request = fetch)` changes in production. It keeps the verified Auth user endpoint and bearer/apikey headers, refuses redirects, and applies one 10-second deadline to both the request and body. It counts actual streamed UTF-8 bytes against an inclusive 16 KiB operational cap, independently of Content-Length. Every owned reader is cancelled/released and the timer is cleared, including timeout, overflow, malformed JSON and late-response cleanup.

The JSON-only adapter accepts only an explicitly injected request different from global fetch, with a non-Response object that has no body member (including inherited members) and a json method. Its materialized result must serialize within the same byte cap and meet the same identity shape checks. A real Response with a null body and a function-shaped response cannot select this adapter. Success still follows r.ok; legacy mocks need no numeric status. This fixture adapter supplies no production network-bound evidence and cannot be selected by public request data.

Transport, non-success, timeout, overflow and JSON errors become sanitized 503 identity_unavailable errors. Malformed/conflicting identity evidence becomes sanitized 401 identity_conflict: plain user object, exact expected user, is_anonymous === false, an identities array with well-formed entries, exactly one Google identity, and the existing nonempty string subject limit of 255 characters. Metadata never supplies a subject. Error message, extra/cause, serialized errors and logs are checked for disclosure. googleSubject and syncGoogleIdentity are byte-identical to the base.

## A0 — Inputs, facts and contracts

Archive SHA-256: `b51e0d70554ba6c7bda52b87a1dc9ae95ae7a25b8c61eb82f301253fdaf140f5`. Staging verified the adjacent checksum, inspected all seven members, rejected absolute/traversal/link/special members before extraction, and copied six regular files into OUT only. No evidence archive was extracted. Native Python lacked the extractall filter argument on the first staging attempt (exit 1, no members extracted); the retry used validated exclusive file creation and passed under the 60-second staging deadline.

facts.md and references.json were read before implementation; the archived source hash matches the pinned checkout. The archived historical base metadata is informational; all Git diff/base commands use the pinned base above. CLAUDE.md and relevant KNOWLEDGE.md D9/D14/testing guidance were read. Their files remain unchanged; the append-ready lesson is below.

Input manifest hashes:

| Input | SHA-256 |
| --- | --- |
| deadline.mjs | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| facts.md | `f384e6995b09aa8830468546899fe96fda4fd37e198bfbd847488cc6f77115f1` |
| package.json | `56056e23ce12c12221205535ff38ccd9f61670091c28c31f6b4b8fb3b6cf6b99` |
| references.json | `7179738f8e38f23e1a3b12c314a0c501860b27b6481e29f01ab68777c7a5915b` |
| verify.mjs | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

`dl 60 node "$INPUT/verify.mjs" inputs`: exit 0, INPUTS_OK NX303 5. `dl 120 node "$INPUT/verify.mjs" requires "$BASE"`: exit 0, REQUIRES_OK NX303 5. Current-source checks also pass all five Requires and both Provides (scope-behavior.json). The source witness was not invalidated.

Admission has no dependency inputs: package mergeEvidence is empty and the task declares dependencies []. The named noibo/final_gate.log is absent in this checkout; no DEPS_OK or other trusted mark was synthesized. No owner/Gate B/voice/coast gate is requested. See admission.json.

## A1/A2 — Red witness and owned controls

The first repository edit was the owned existing-API redirect witness. Production was still byte-identical to the pinned base. The injected request returned an actual Response and captured the options supplied to the injected request. The unchanged base reached the assertion and failed because redirect was undefined instead of error: 0 pass, 1 fail, 0 skip/TODO, exit 1. Evidence: base-red.tap, base-red.exit, red-witness.test.js and test-first.json. The exact witness body is unchanged on final source (scope-behavior.json).

`dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx303_verified_identity.test.js`: final exit 0, **82 pass, 0 fail/cancel/skip/TODO**, final.tap. Actual Response/ReadableStream tests prove byte-by-byte rejection at 16,385 bytes and cancellation/release with absent, false-short and false-in-range Content-Length; inclusive exact-cap and split multibyte handling; multibyte byte accounting; default-fetch and stream-adapter bounded reading without json fallback; null-body isolation; sanitized upstream/transport/body/JSON failures; and late-response cleanup.

Controlled local clocks and explicit barriers prove the same deadline across delayed request + stalled body or stalled mock, refusal at expiry even when a result completes in the same turn, timer clearing on all outcomes, and nonblocking cancellation/release when cancellation itself stalls. Additional review witnesses caught and fixed deadline race ordering (deadline-edge-red.log: 0 pass/2 fail) and sparse materialized identity arrays (sparse-edge-red.log: 1 pass/1 fail); all those cases pass in final.tap. No assertion was weakened and the original red witness remains intact.

Both adapters exercise wrong/null/scalar users, anonymous flags, null/non-array/missing/sparse identities, duplicate/conflicting Google identities, missing/empty/oversized/non-string subjects, metadata-only evidence and valid verified users. Mock-only controls also cover serialization failures, oversized UTF-8 objects, a stalling json method and non-plain objects. Tests contain self-made fixtures, no host paths or pinned historical Git commands, no new skips and no real 10-second sleeps. New tests create no child processes, servers or files; streams and controlled gates close in finally/test cleanup.

Production edits froze before T+115; all commands are bounded by the supplied deadline and remaining 170-minute job budget. Identity tests make no provider calls or real-account operations. No browser/GPU/benchmark conclusion is claimed.

## A3 — Unchanged regressions and consumers

`dl 1800 node "$INPUT/verify.mjs" regressions`: exit 0; D9 **3/3**, script hygiene **87/87**, all zero skips/TODO; REGRESSIONS_OK NX303 tests=2 syntax=3. See regressions.log and regressions.exit. D9 uses the original local-JWK signature/claims verifier and its original json-only mock/assertions for link, replay, ownership/takeover and erase/rollback. Existing tests and tools were not edited.

The owned test separately exercises the exact `{ok:true,json:async()=>user}` shapes from D9 and tools/qa/d9_fixture.mjs without a status member. The tool remains read-only and was not booted. Syntax only: tools/qa/d9_fixture.mjs, tools/qa/group_e2e/compose.mjs and tools/qa/online_verify_fixture.mjs, all exit 0 through A3.

Additional bounded shared codec run: `dl 120 node --test --test-concurrency=1 --test-timeout=90000 server/test/shared_codec.test.js`, exit 0, **13/13**, no skips/TODO (shared-codec.log). Census script/helper syntax and all three nx102 JSON fixtures parse successfully. The selected set includes the unchanged real route census. All 15 protected guidance/consumer/regression/census files retain their initial hashes (scope-behavior.json).

## A4 — Selected tests and base/env comparisons

`dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --json --no-cache` and the explicit full === false guard passed. Final selection: **199/1525, full=false**, including the owned regression. No full suite, full fallback or removal of selected tests occurred. Run commands and exits: dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --run --no-cache: exit 124 twice (partial logs retained); additional identical-set dl 3600 run: exit 1 with completed footer.

Both prescribed 1800-second attempts ended with exit 124: the first lost several minutes to the inherited Linux /proc fixture hang, and the second exhausted its serial Mac workflow budget. Their partial results are preserved in selected-initial.log/exit and selected-1800.log/exit and are not presented as completed selector results. The additional same-set run extends only the outer workflow bound to 3600 seconds, still capped by the original 170-minute job deadline. It changes no selected file, assertion, per-test timeout or production identity deadline. See selection-budget.json. Completed final-source evidence: selected.log, selected.exit and final-selection-source.json; source and owned test hashes stayed fixed throughout the completed run.

The second interrupted run also recorded a native V8 fatal in move_busy_mount_acc.test.js and cohort/gateway failures. The complete final run passes the movement file, and three fixed pinned-base movement replays all pass; the fatal remains a disclosed transient intermediate observation, not a base/env claim. All partial failures remain in interrupted-findings.json and the original logs.

Literal tool result:

```
TEST_SELECT pass=1677 fail=11 files=199 ms=2381640 skip=6
```

- ﹣ attached inputs and recorded CSV hash, when explicitly enabled (0.150291ms) # R0_OV not set
- ﹣ G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) (0.108417ms) # ENV: supply G5G_BASE dispatch checkout for source parity
- ﹣ J2F [pg]: a ban committed while the final account lock waits must be observed (0.308334ms) # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- ﹣ D3 ACL script restricts only a disposable synthetic file to its current owner (0.716459ms) # SKIP
- ﹣ ops scripts parse in Windows PowerShell 5.1 (0.082208ms) # SKIP
- ﹣ [pg] boot with DB_URL: migrations, /healthz, PING/PONG (0.27025ms) # TEST_DB_URL not set (run npm run test:pg)

Every selected failure below was reproduced with the production source temporarily restored to the pinned base; all other tracked files were exact base bytes and the owned new test was held in OUT so the checkout also had no untracked files. Only WRITE_SET paths were temporarily changed, and both final source and owned test were restored in finally and retested. The base comparator runs bounded exact test files, not a full suite. See base-comparisons.json, base-restore.json and base-match.json.

| Read-only selected file | Identical failing controls | Base result | Evidence |
| --- | --- | --- | --- |
| tests/v2/g16a_ingestion.test.mjs | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | base/env; 2 pass / 1 fail / 0 skip | base-compare-4.tap |
| tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning | base/env; 10 pass / 1 fail / 0 skip | base-compare-5.tap |
| tests/v2/nx46_so_release_metadata.test.mjs | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | base/env; 6 pass / 1 fail / 0 skip | base-compare-6.tap |
| tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD; deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env; 32 pass / 2 fail / 0 skip | base-compare-3.tap |
| server/test/i1e_internal.test.js | I1e rejected options and startup timeout leave no generated fixture or child | base/env; 6 pass / 1 fail / 0 skip | base-compare-0.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | NX140 observes a swallowed synchronous handler throw; NX140 observes an asynchronous handler rejection; NX140 seeded valid sequences preserve policies, canary and cleaned memory | base/env; 0 pass / 3 fail / 0 skip | base-compare-2.tap |

The two NX112 failures were the unchanged committed-source guard at server/test/nx112_u18_cohort.test.js:32: the uncommitted API path produced a 34-byte git diff result where zero was required. The clean pinned-base file passed all 6 tests. After committing the completed code as fc71719f91d257442fec2ca8e117306ede101283, the exact unchanged file passed **6/6**, exit 0, zero skips/TODO, on the final source. Evidence: postcommit-nx112.tap/exit and commit-code.log. No source bytes, assertions, fixture, capture or timeout was altered to satisfy this guard; the later report-only commit does not change the hashed source folders.

The table contains only inherited base/env findings. The two NX112 source-provenance checks are classified separately above; they are not mislabelled as base/env. The detached fixture processes from the /proc tests were closed only after verifying current PID ancestry to the shell started in this session and cwd containment. No PID was selected for signalling by name, command line, port or base SHA. Evidence: selected-owned-cleanup.json, selected-final-owned-cleanup.json and base-comparisons.json. Assertions and selected files were unchanged.

## References and fixture classifications

No export or consumer symbol was renamed. Re-grep covers all attachment patterns plus the new redirect option; references-final.json records full text and validation for every hit. The additional NX261 cache-copy fixtures and NX08 bootstrap redirect literal are incidental and unchanged. Owned test hits are incidental to the read-only reference census and validated by the owned suite. No incidental file was edited.

| Exact hit | Classification | Validation |
| --- | --- | --- |
| server/test/d9_supabase.test.js:6 | Read-only regression | regression command |
| server/test/d9_supabase.test.js:40 | Read-only regression | regression command |
| server/test/d9_supabase.test.js:41 | Read-only regression | regression command |
| server/test/d9_supabase.test.js:75 | Read-only regression | regression command |
| server/test/nx261_identity_cache.test.js:169 | Incidental | Unrelated cache-copy fixture; no import of verified identity helper; unchanged |
| server/test/nx261_identity_cache.test.js:175 | Incidental | Unrelated cache-copy fixture; no import of verified identity helper; unchanged |
| server/test/nx303_verified_identity.test.js:4 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:13 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:22 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:122 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:131 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:136 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:145 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:157 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:158 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:169 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:178 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:193 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:201 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:202 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:209 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:217 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:228 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:239 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:242 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:252 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:276 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:298 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:313 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:326 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:347 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:348 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:349 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:350 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:351 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:352 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:362 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:371 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:375 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:377 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:379 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:380 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:386 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:389 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:396 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:398 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:402 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:412 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:421 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:440 | Incidental | Owned self-made regression; final.tap and selected.log |
| server/test/nx303_verified_identity.test.js:464 | Incidental | Owned self-made regression; final.tap and selected.log |
| tests/v2/fixtures/nx08/bootstrap.mjs:43 | Incidental | Unrelated bootstrap fetch redirect policy; unchanged |
| tools/qa/d9_fixture.mjs:10 | Read-only regression | syntax only; no operator/network execution |
| tools/qa/group_e2e/compose.mjs:29 | Read-only regression | syntax only; no operator/network execution |
| tools/qa/online_verify_fixture.mjs:17 | Read-only regression | syntax only; no operator/network execution |

## A5 — Provides, scope and final review

The initial report audit encountered an unpaired ASCII apostrophe in Markdown prose. The prose was rephrased and the existing scanner/allowlist stayed unchanged; all final audit results below refer to the corrected report.

Only server/src/api/linked-identity.js, server/test/nx303_verified_identity.test.js and docs/NX303_REPORT.md change. The current export and redirect Provides match their regexes and their named behavior passes the owned tests. The supabase injection/source-parser anchors and every original regression assertion are preserved. googleSubject and syncGoogleIdentity byte-span hashes are recorded in scope-behavior.json.

No route, JWT claim, provider key, trust entitlement, opcode, event, content key, table or census row was added. Game/social/shared/migration/client/render/assets/config/CI files, owner numbers and flags remain unchanged. Existing place names, Activities tabs, Board API v1, fishing/kite hold split, trust chat, core 12+, public-demo gates, U18 60-minute daily limit and no-player-trade policy remain unchanged.

Requires and final audits pass: REQUIRES_OK NX303 5; FINAL_OK NX303 changed=3 provides=2 new_brand_hits=0. The current scanBrandText and validated allowlist were applied against the pinned base, with zero NEW findings. Route surface is unchanged; changed/untracked allowlist, git diff --check and git diff --stat pass. See requires-final.log, final-audit.log and final-scope.log.

Both report copies are identical and their last line is the verdict. The commit is limited to WRITE_SET on the assigned branch, with a Vietnamese subject and the required co-author trailer. Final per-requirement evidence is delivered in OUT/self_review.md. No push, deployment, release, server restart, installation, account operation or credential-home access is part of this job.

Limitations: these are deterministic local interface/stream and local-JWK checks, not a live provider or production-network certification. Legitimate responses over 16 KiB or past the shared deadline now fail closed. Inherited selected base/env failures remain visible for Linux CI; no outside-scope repair or fixture/assertion change was made.

## NX303 (2026-11-12)

Treat verified identity admission as a bounded operation: refuse redirects, count actual streamed bytes, and share one cancellable deadline across request and body. Prioritize expiry and check abort after awaiting results, since an already-resolved result can otherwise win a settled Promise race. Cleanup must not await an uncooperative cancel promise; release the reader and observe cancellation rejections without leaking payload details.

Keep legacy materialized JSON mocks behind the explicit injected-request/no-body/non-Response seam and judge them by ok, without adding a status requirement. Apply identical identity validation to both adapters, including sparse/malformed arrays and exactly one Google identity; metadata supplies no subject. Preserve caller/consumer assertions and distinguish fixture compatibility from network evidence.

STATUS: GO
