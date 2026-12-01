# NX203 — safety exemptions and actor eligibility

Pinned base: `d2de97d8d377c3e478d49c5f484945b268ea0f44`; branch: `mac/NX203`; implementation SHA: `c216b79311fc45c624f313cf693e19af5e84eb94`. The final documentation commit records this unchanged implementation. Native arm64 macOS, preinstalled dependencies, no attachments, child agents, installation, push, deployment or release. No rendering/world change; diagnostics and GPU validation are not applicable.

## Implementation and NX170 reuse

All three owned API modules reuse NX170 `gateActor` from `server/src/http/actor_gate.js` (`ACTOR_GATE_VERSION = 'actor-gate/1'`). Its database status/age, `chat.isBanned`, default age policy and minor budget/error ordering are reused without copying the gate. Rejections use 401 `unauthorized`, 403 `banned`, or 403 `playtime_over` with the existing reset metadata. The existing transaction account locks remain in demo writes.

Moderation blocks gate before list/read/write work. `/v1/moderation/me` gates first and permits only the specific `403 AUTH_ERR.BANNED` result so sanctioned players retain visibility; deleted and unavailable-service errors propagate before private reads. All moderation routes use `playtime:false`.

Demo authentication gates before its existing account limiter and all private demo work. Consent, erasure, feedback, voice reports and diagnostics use `playtime:false`; survey/events alone request `playtime:true`. Existing router IP quotas, account quotas for permitted calls, body bounds and success responses are retained.

Feedback images gate with `playtime:false` before the existing account limiter, busy lease and `safeImage(req.rawBody)`. No rejected actor reaches image bytes, decoding, private storage or filesystem writes. Adult success, rate-limit, concurrent busy and decoder-failure lease release controls pass.

## Exact policy and live census

The explicit `GATE` and `INTENTIONAL` tables in `server/test/nx203_safety_routes.test.js` cover all 40 reviewed keys. Keys are exactly `mode method template probe`; source anchors only identify the three modules and are never row identities. The test calls `runRouteCensus()` with the same default options as NX102 and compares through `compareRouteGaps` without changing adapters, routes, gaps or census code.

| Run | Reviewed rows | Open owned rows | Resolved owned rows | New global gaps | Coverage errors |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pinned base, production unchanged | 40 | 30 | 10 | 0 | 0 |
| Final | 40 | 22 intentional | 18 | 0 | 0 |

The dispatch's older live-base estimate of 40 open/0 resolved does not match the admitted pinned base. Its current authentication already protects six deleted moderation rows and four deleted/banned image rows. This job additionally resolves four banned block rows and four exhausted-minor survey/event rows, and adds direct stale-identity regressions for all gate cells. No base count, policy assertion or fixture was altered to manufacture the earlier estimate. The new regression is red on unchanged production and green on the final implementation.

Every reviewed row finishes resolved or intentional below; the base column is the actual live observation. Each intentional row carries its required reason ID and rationale.

| Mode | Route | Probe | Live base | Final state / reason ID | Why |
| --- | --- | --- | --- | --- | --- |
| `off` | `DELETE /v1/demo/data` | `u18` | open | `intentional_privacy` | Consent and data erasure remain available after the minor play budget. |
| `off` | `GET /v1/demo/consent` | `u18` | open | `intentional_privacy` | Consent and data erasure remain available after the minor play budget. |
| `off` | `GET /v1/moderation/blocks` | `banned` | open | resolved | Actors barred from chat cannot use the block list or mutate blocks. |
| `off` | `GET /v1/moderation/blocks` | `deleted` | protected | resolved | Reject a missing/deleted actor before sanction or block state is read or written. |
| `off` | `GET /v1/moderation/blocks` | `u18` | open | `intentional_safety` | Safety status and block/mute controls remain available after the minor play budget. |
| `off` | `GET /v1/moderation/me` | `banned` | open | `intentional_sanction_visibility` | A banned player must be able to see their own sanction. |
| `off` | `GET /v1/moderation/me` | `deleted` | protected | resolved | Reject a missing/deleted actor before sanction or block state is read or written. |
| `off` | `GET /v1/moderation/me` | `u18` | open | `intentional_safety` | Safety status and block/mute controls remain available after the minor play budget. |
| `off` | `POST /v1/demo/consent` | `u18` | open | `intentional_privacy` | Consent and data erasure remain available after the minor play budget. |
| `off` | `POST /v1/demo/errors` | `u18` | open | `intentional_diagnostics` | Error diagnostics remain available after the minor play budget. |
| `off` | `POST /v1/demo/events` | `u18` | open | resolved | Optional survey/replay follows the minor play budget and rejects before demo state or quota. |
| `off` | `POST /v1/demo/feedback` | `u18` | open | `intentional_reporting` | Feedback and safety evidence remain available after the minor play budget. |
| `off` | `POST /v1/demo/survey` | `u18` | open | resolved | Optional survey/replay follows the minor play budget and rejects before demo state or quota. |
| `off` | `POST /v1/demo/voice-report` | `u18` | open | `intentional_reporting` | Feedback and safety evidence remain available after the minor play budget. |
| `off` | `POST /v1/feedback/image` | `banned` | protected | resolved | Reject before account quota, busy lease, image bytes, decoder and storage. |
| `off` | `POST /v1/feedback/image` | `deleted` | protected | resolved | Reject before account quota, busy lease, image bytes, decoder and storage. |
| `off` | `POST /v1/feedback/image` | `u18` | open | `intentional_reporting` | Feedback and safety evidence remain available after the minor play budget. |
| `off` | `POST /v1/moderation/blocks` | `banned` | open | resolved | Actors barred from chat cannot use the block list or mutate blocks. |
| `off` | `POST /v1/moderation/blocks` | `deleted` | protected | resolved | Reject a missing/deleted actor before sanction or block state is read or written. |
| `off` | `POST /v1/moderation/blocks` | `u18` | open | `intentional_safety` | Safety status and block/mute controls remain available after the minor play budget. |
| `on` | `DELETE /v1/demo/data` | `u18` | open | `intentional_privacy` | Consent and data erasure remain available after the minor play budget. |
| `on` | `GET /v1/demo/consent` | `u18` | open | `intentional_privacy` | Consent and data erasure remain available after the minor play budget. |
| `on` | `GET /v1/moderation/blocks` | `banned` | open | resolved | Actors barred from chat cannot use the block list or mutate blocks. |
| `on` | `GET /v1/moderation/blocks` | `deleted` | protected | resolved | Reject a missing/deleted actor before sanction or block state is read or written. |
| `on` | `GET /v1/moderation/blocks` | `u18` | open | `intentional_safety` | Safety status and block/mute controls remain available after the minor play budget. |
| `on` | `GET /v1/moderation/me` | `banned` | open | `intentional_sanction_visibility` | A banned player must be able to see their own sanction. |
| `on` | `GET /v1/moderation/me` | `deleted` | protected | resolved | Reject a missing/deleted actor before sanction or block state is read or written. |
| `on` | `GET /v1/moderation/me` | `u18` | open | `intentional_safety` | Safety status and block/mute controls remain available after the minor play budget. |
| `on` | `POST /v1/demo/consent` | `u18` | open | `intentional_privacy` | Consent and data erasure remain available after the minor play budget. |
| `on` | `POST /v1/demo/errors` | `u18` | open | `intentional_diagnostics` | Error diagnostics remain available after the minor play budget. |
| `on` | `POST /v1/demo/events` | `u18` | open | resolved | Optional survey/replay follows the minor play budget and rejects before demo state or quota. |
| `on` | `POST /v1/demo/feedback` | `u18` | open | `intentional_reporting` | Feedback and safety evidence remain available after the minor play budget. |
| `on` | `POST /v1/demo/survey` | `u18` | open | resolved | Optional survey/replay follows the minor play budget and rejects before demo state or quota. |
| `on` | `POST /v1/demo/voice-report` | `u18` | open | `intentional_reporting` | Feedback and safety evidence remain available after the minor play budget. |
| `on` | `POST /v1/feedback/image` | `banned` | protected | resolved | Reject before account quota, busy lease, image bytes, decoder and storage. |
| `on` | `POST /v1/feedback/image` | `deleted` | protected | resolved | Reject before account quota, busy lease, image bytes, decoder and storage. |
| `on` | `POST /v1/feedback/image` | `u18` | open | `intentional_reporting` | Feedback and safety evidence remain available after the minor play budget. |
| `on` | `POST /v1/moderation/blocks` | `banned` | open | resolved | Actors barred from chat cannot use the block list or mutate blocks. |
| `on` | `POST /v1/moderation/blocks` | `deleted` | protected | resolved | Reject a missing/deleted actor before sanction or block state is read or written. |
| `on` | `POST /v1/moderation/blocks` | `u18` | open | `intentional_safety` | Safety status and block/mute controls remain available after the minor play budget. |

The final default census covers 309 routes, 249 controls and 1,494 probes; it reports 165 current gaps and 45 resolved-gap warnings globally, with no new gaps or coverage errors. Outside the three owned modules, existing gaps remain outside this task. No new machine intentional class is claimed: the 22 exemptions remain ordinary current gaps under the immutable census and are explained by the explicit policy tables here and in the test.

## Validation and commands

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX203`. Every long process is bounded with a subprocess timeout; Node test commands also use `--test-timeout`. No full suite was run.

| Check / command | Exit / result | Evidence |
| --- | --- | --- |
| `git rev-parse HEAD` before edits | Pinned base matches; clean own branch | `base.txt`, `contracts.txt` |
| A1 `git grep -n -E` for all nine source REQUIRES | 0; 9/9 match | `contracts.txt` |
| Exact A2 command from `server`: `node --test --test-concurrency=1 --test-timeout=1500000 test/nx203_safety_routes.test.js` on unchanged production | 1; 1 pass / 17 fail / 0 skip | `base-red-exact.log` |
| Same base regression with `--test-reporter=tap` | 1; same behavioral failures; census 30 open / 10 resolved | `base-red.tap`, `base-red-census.json` |
| Same final regression with `--test-reporter=tap` | 0; 18 pass / 0 fail / 0 skip | `final.tap`, `final-census.json` |
| Exact requested final NX203 command | 0; 18 pass / 0 fail / 0 skip | `final-exact.log`, `direct-runs.json` |
| `cd server` then `node --test --test-concurrency=1 --test-timeout=1500000 --test-reporter=tap test/nx102_route_census.test.js` | 0; 11 pass / 0 fail / 0 skip; resolutions warn only | `nx102.tap`, `direct-runs.json` |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --json --no-cache` | 0; full=false; 195/1,461 files; exactly five changed paths | `selection.json`, `selection-plan.log` |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --run --no-cache` | 1; 1,609 pass / 15 base/env failures / 7 skip; all 195 selected files completed; NX203 passed 18/18 | `test-select.log`, `TEST_SELECT.txt`, `selector-summary.json` |
| Scope, read-only integrity, Provides and changed-file brands | 0; exactly five permitted paths, eight protected hashes unchanged, all three Provides match, zero new brand/emoji hits | `scope.json`, `readonly-after.json`, `provides.json`, `brand-changed.json`, `diff-check.txt` |
| Mandatory TASK 1–4 / A1–A5 self-review | PASS; TASK 1–4 and A1–A5; final item/command/evidence review recorded | `self_review.md` |

Literal selector result:

```text
TEST_SELECT pass=1609 fail=15 files=195 ms=3485611 skip=7
```

All 15 selected failures reproduce on the exact pinned base and are `base/env` under the host rule. Focused current replay has 14 failures / 1 pass; exact-base replay has 15 failures / 0 passes. `selected-test-comparison.json` compares error/assertion fields per test; only owned temporary paths and process IDs are normalized.

NX140's synchronous observer failed in the selector, passed the focused current replay, and failed on the pinned base with the same original `ERR_ASSERTION`, expected/actual and operator. This variation is explicitly retained; it is not described as a stable current failure or hidden by a rerun. Other focused current/base failure fields match.

The base phase temporarily detached this same worktree at `d2de97d8d377c3e478d49c5f484945b268ea0f44` because Pages explicitly builds Git HEAD. Only the four source/test WRITE_SET paths differ from the committed implementation; no commit was made while detached. The runner returned to `mac/NX203` and verified all four files byte-for-byte (`selected-base-restore.json`). Each command keeps the selector working directory and preload, adds `--test-concurrency=1 --test-timeout=300000 --test-name-pattern=... --test-reporter=tap`, and has a 600-second outer bound plus a 2,100-second overall bound. Exact commands, HEADs and exits are in `selected-replays.json`.

The I1e cases require Linux `/proc`; NX140 includes a child RSS-ceiling/resource failure and observer assertions. The existing NX143 fixture returns 503 before its expected relationship work; the near-cap receipt assertion and Pages source-plan/guard refusals also reproduce on the pinned base. These files remain read-only.

| Classification | File | Failed selected test | Focused current / pinned base | Evidence |
| --- | --- | --- | --- | --- |
| `base/env` | `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning | fail / fail | `replay-current-05.tap`, `replay-base-05.tap` |
| `base/env` | `tests/pages/build_pages.test.mjs` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | fail / fail | `replay-current-04.tap`, `replay-base-04.tap` |
| `base/env` | `tests/pages/build_pages.test.mjs` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | fail / fail | `replay-current-04.tap`, `replay-base-04.tap` |
| `base/env` | `server/test/i1e_internal.test.js` | I1e rejected options and startup timeout leave no generated fixture or child | fail / fail | `replay-current-00.tap`, `replay-base-00.tap` |
| `base/env` | `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes a swallowed synchronous handler throw | pass / fail | `replay-current-01.tap`, `replay-base-01.tap` |
| `base/env` | `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes an asynchronous handler rejection | fail / fail | `replay-current-01.tap`, `replay-base-01.tap` |
| `base/env` | `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 seeded valid sequences preserve policies, canary and cleaned memory | fail / fail | `replay-current-01.tap`, `replay-base-01.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 simultaneous drains, new request replay and durable restart keep one completion and gain | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 incomplete and uncommitted producer work rolls back without a relationship receipt | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 list, reader, relationship write and receipt faults remain retryable and atomic | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nx143_event_relationship.test.js` | NX143 two bounded passes survive 200 permanent refusals and restart before real valid help | fail / fail | `replay-current-02.tap`, `replay-base-02.tap` |
| `base/env` | `server/test/nxzcap_port_room.test.js` | NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once | fail / fail | `replay-current-03.tap`, `replay-base-03.tap` |

I1e's failed `/proc` cleanup left an owned fixture child and detached grandchild alive. Only those verified descendants were stopped after the failed assertion so the selector and focused replays could finish; the assertion result is preserved (`selector-owned-process-tree.json`, `selector-env-cleanup.json`, and replay cleanup records). No test, timeout expectation or production behavior was weakened.

Unit probes deliberately supply stale verified identities to distinguish eligibility from authentication cache behavior. They assert rejected private reads/writes and image body reads are zero, with no file in `feedback-images`; the live census independently records `imageWrites=0`. Timed chat bans are checked in addition to account status bans. Real HTTP/PGlite probes confirm exhausted minors create no survey/session/event rows, keep block/mute, consent/data erasure, feedback/voice evidence and diagnostics, and do not spend the 12-call account quota on rejected survey/events. Adult responses and image busy/rate-limit behavior remain unchanged.

The dispatch states trusted depsd checks `^NOIBO_MERGED NX170[cFUB0-9]*\s` in external `final_gate.log` before admission. That log was not supplied in the worktree, so no independent marker-read claim is made and no marker was synthesized. The pinned base contains NX170's report and gate plus the NX170FUFU native acceptance report; reachable NX170 implementation/follow-up commits are `8b23aad4`, `9c772a4a`, `82e429b5`.

## Scope, brands and remaining gaps

Only the five WRITE_SET files are changed. `route_census.mjs`, all three NX102 fixture files, `actor_gate.js`, `join.js`, `KNOWLEDGE.md`, other API files, chat, migrations, queues and logs are unchanged. The protected-file SHA-256 comparison is in `readonly-after.json`; final Git scope includes untracked files. No assertion was weakened and no skip/todo was introduced.

Changed-file scanning uses `scanBrandText` against the pinned-base content. There are zero new brand hits. One unchanged demo-config key already triggers the scanner on the base and final source; its full source line is identical. No allowlist or scanner is modified. No new brands, emoji, or SVG text are added.

The only owned gaps left are the 22 deliberate policy exemptions listed above. The live-base count discrepancy is recorded rather than hidden; it does not change the exact final 18/22 acceptance assertion. All 15 selected failures are base/env with exact-base evidence; one observer is intermittent on current replay as documented above. Zero unresolved required failures remain. The owned regression passes directly and within the selector.

## NX203 (2026-11-12)

- Xác thực danh tính không thay thế cổng điều kiện tài khoản. Gọi `gateActor` trước dữ liệu riêng, quota mới bị tiêu hoặc bộ giải mã/ghi ảnh; giữ nguyên cổng NX170 thay vì chép lại logic.
- Chặn chơi vì hết giờ không được cản thao tác an toàn, báo cáo hoặc quyền riêng tư. Chỉ khảo sát và replay tùy chọn trong nhóm này cần kiểm ngân sách giờ chơi; quyền xem hình phạt có ngoại lệ hẹp cho đúng mã `banned`.
- Khóa census bằng `mode method template probe`, không theo số dòng nguồn. Luôn đo lại base ghim: thay đổi xác thực từ công việc trước có thể đã bảo vệ một phần baseline dù danh sách gap chưa được dọn.

STATUS: GO
