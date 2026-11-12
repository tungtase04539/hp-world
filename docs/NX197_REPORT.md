# NX197 — social actor gates and pin-read quota

Source SHA and pinned diff target: `d2de97d8d377c3e478d49c5f484945b268ea0f44`; branch `mac/NX197`. Native macOS arm64, existing dependencies only. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX197/`. No child agents, installs, push, deployment or release.

Eight authenticated contact/data routes call the NX170 `gateActor(app, accountId, { playtime: true })` API after token verification, before contact reads or writes. Existing friends/meet account quotas retain their ordering. Map pin GET also takes its own `readLimiter` after the gate, using the existing POST rate/burst/max values and sweep timer. Remove, block and revoke retain verified ownership and deleted-tombstone rejection as safety self-service. Public meet access retains its switch, per-IP quota and limited response shape.

## Contract and guidance

Read `CLAUDE.md`, relevant census/auth/playtime/social entries in `KNOWLEDGE.md`, NX170's report and exemption policy, and the shared gate implementation. All eight source/content REQUIRES pass; all four Provides expressions pass after implementation (`audit_base.json`, `audit_final.json`). NX170's report ends in `STATUS: GO`. The external admission log is owned and checked by trusted depsd; no `final_gate.log` was supplied in this worktree, so its literal marker is not independently asserted or synthesized here.

## Route modes

| Route | Gate / safety policy |
| --- | --- |
| GET `/v1/friends` | `gateActor`, `playtime: true` before friend data |
| POST `/v1/friends/code` | `gateActor`, `playtime: true` before contact creation |
| POST `/v1/friends/redeem` | `gateActor`, `playtime: true` before code lookup or consumption |
| POST `/v1/friends/prefs` | `gateActor`, `playtime: true` before preference changes and presence broadcasts |
| POST `/v1/map/pins` | `gateActor`, `playtime: true`, then existing POST account bucket |
| GET `/v1/map/pins` | `gateActor`, `playtime: true`, then independent read account bucket, before inbox access/deletion |
| POST `/v1/meet` | Existing switch/auth/account quota, then `gateActor`, `playtime: true` |
| GET `/v1/meet/mine` | Existing switch/auth/account quota, then `gateActor`, `playtime: true` |
| POST `/v1/friends/remove` | `intentional_self_service`: let the owner end contact while banned or over budget; deleted accounts remain 401 |
| POST `/v1/friends/block` | `intentional_self_service`: let the owner stop unwanted contact while banned or over budget; deleted accounts remain 401 |
| POST `/v1/meet/revoke` | `intentional_self_service`: let the owner withdraw an invitation while banned or over budget; switch, quota and 401 tombstone rules remain |
| GET `/v1/meet/:code` | Public; existing switch, public IP limiter and response privacy |

## A1–A3 behavior and census

`BASE` was captured before edits. `base-production.diff` is empty with exit 0. The new test was written first and executed against unchanged production: exit 1, 9 pass / 9 fail / 0 skip (`base-red.tap`). Failures demonstrate unresolved eligibility rows, the eleventh read returning 200, an actual pin stored by a timed-banned sender, exposed banned reads, and durable-budget code/meet writes. Redeem rejection, safety routes, adult controls and pin policy controls pass on base. The same test after implementation passes 18/18, exit 0, no skips (`final.tap`).

The reviewed fixture has 44 owned rows; A1's live base snapshot instead has **40 open / 4 already resolved**, zero new gaps and zero coverage errors. The already-resolved keys are deleted-account map GET/POST in both modes, reflecting the pinned auth implementation. Final default-adapter census has 14 open / 30 cumulative resolved, zero new gaps and zero coverage errors (`census_base.json`, `census_final.json`, their `_owned.json` summaries). This patch newly resolves 26 live rows.

| Owned source | Fixture rows | Live base open | Final resolved from fixture | Final intentional safety | Final static limiter | New |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `friends.js` | 20 | 20 | 12 | 8 | 0 | 0 |
| `map_pins.js` | 14 | 10 | 12 | 0 | 2 | 0 |
| `meet.js` | 10 | 10 | 6 | 4 | 0 | 0 |
| Total | 44 | 40 | 30 | 12 | 2 | 0 |

The direct burst proves ten GET successes then 429 `rate_limited` on request eleven before any token can refill, a second account still succeeds, and the first account can still POST a pin. Real HTTP/PGlite tests cover timed chat bans and persistent banned status, no rejected pin storage or inbox draining, durable minor-budget refusal before code/meet writes, same-account remove/block/revoke, adult success in each file, invalid/missing tokens and soft-deleted 401s. Pin friendship in both directions, both block directions, current age matrix, delivery-time age check and `account:age_band` purge are exercised.

## Follow-up for NX211 / orchestrator

The fixture files and census script are read-only and unchanged. GET `/v1/map/pins` still has `limiter.kind: none`, so the default census deliberately keeps both `missing_limiter` keys. Change only that adapter's limiter object to:

```json
{"kind":"inline","binding":"readLimiter","bucket":"account","source":"server/src/social/map_pins.js:12"}
```

The self-service rows remain `accepted_past_auth` in census output because their immutable adapters have neither banned policy metadata nor a minor exemption. NX211 should add a `bannedPolicy` and `exceptions.u18` object to each of those three adapters, using the documented source/reason shape; all exact keys and metadata objects follow below. No reason is relabeled in production or the fixtures.

## Exact census keys

| Resolved key | Attribution |
| --- | --- |
| `off GET /v1/friends banned` | Resolved by NX197 |
| `off GET /v1/friends u18` | Resolved by NX197 |
| `off GET /v1/map/pins banned` | Resolved by NX197 |
| `off GET /v1/map/pins deleted` | Already resolved on pinned base |
| `off GET /v1/map/pins u18` | Resolved by NX197 |
| `off GET /v1/meet/mine banned` | Resolved by NX197 |
| `off GET /v1/meet/mine u18` | Resolved by NX197 |
| `off POST /v1/friends/code u18` | Resolved by NX197 |
| `off POST /v1/friends/prefs banned` | Resolved by NX197 |
| `off POST /v1/friends/prefs u18` | Resolved by NX197 |
| `off POST /v1/friends/redeem u18` | Resolved by NX197 |
| `off POST /v1/map/pins banned` | Resolved by NX197 |
| `off POST /v1/map/pins deleted` | Already resolved on pinned base |
| `off POST /v1/map/pins u18` | Resolved by NX197 |
| `off POST /v1/meet u18` | Resolved by NX197 |
| `on GET /v1/friends banned` | Resolved by NX197 |
| `on GET /v1/friends u18` | Resolved by NX197 |
| `on GET /v1/map/pins banned` | Resolved by NX197 |
| `on GET /v1/map/pins deleted` | Already resolved on pinned base |
| `on GET /v1/map/pins u18` | Resolved by NX197 |
| `on GET /v1/meet/mine banned` | Resolved by NX197 |
| `on GET /v1/meet/mine u18` | Resolved by NX197 |
| `on POST /v1/friends/code u18` | Resolved by NX197 |
| `on POST /v1/friends/prefs banned` | Resolved by NX197 |
| `on POST /v1/friends/prefs u18` | Resolved by NX197 |
| `on POST /v1/friends/redeem u18` | Resolved by NX197 |
| `on POST /v1/map/pins banned` | Resolved by NX197 |
| `on POST /v1/map/pins deleted` | Already resolved on pinned base |
| `on POST /v1/map/pins u18` | Resolved by NX197 |
| `on POST /v1/meet u18` | Resolved by NX197 |

| Remaining key | Report classification and reason |
| --- | --- |
| `off GET /v1/map/pins burst` | `missing_limiter`: immutable adapter still declares `kind: none`; direct burst passes. |
| `off POST /v1/friends/block banned` | `intentional_self_service`: Owner can stop unwanted contact while banned or over budget. |
| `off POST /v1/friends/block u18` | `intentional_self_service`: Owner can stop unwanted contact while banned or over budget. |
| `off POST /v1/friends/remove banned` | `intentional_self_service`: Owner can end contact while banned or over budget. |
| `off POST /v1/friends/remove u18` | `intentional_self_service`: Owner can end contact while banned or over budget. |
| `off POST /v1/meet/revoke banned` | `intentional_self_service`: Owner can withdraw an invitation while banned or over budget. |
| `off POST /v1/meet/revoke u18` | `intentional_self_service`: Owner can withdraw an invitation while banned or over budget. |
| `on GET /v1/map/pins burst` | `missing_limiter`: immutable adapter still declares `kind: none`; direct burst passes. |
| `on POST /v1/friends/block banned` | `intentional_self_service`: Owner can stop unwanted contact while banned or over budget. |
| `on POST /v1/friends/block u18` | `intentional_self_service`: Owner can stop unwanted contact while banned or over budget. |
| `on POST /v1/friends/remove banned` | `intentional_self_service`: Owner can end contact while banned or over budget. |
| `on POST /v1/friends/remove u18` | `intentional_self_service`: Owner can end contact while banned or over budget. |
| `on POST /v1/meet/revoke banned` | `intentional_self_service`: Owner can withdraw an invitation while banned or over budget. |
| `on POST /v1/meet/revoke u18` | `intentional_self_service`: Owner can withdraw an invitation while banned or over budget. |

For NX211, merge the following fields into the three existing adapters, preserving their other fields. Banned policy metadata records the intentional safety gap; the `u18` exception prevents the over-budget safety probes from being counted as gameplay defects. NX211 can then review/prune baseline entries.

```json
[
  {
    "method": "POST",
    "template": "/v1/friends/remove",
    "merge": {
      "bannedPolicy": {
        "source": "server/src/social/friends.js:958",
        "reason": "Owners may end friendships while banned; verified ownership and deleted-tombstone checks remain."
      },
      "exceptions": {
        "u18": {
          "source": "server/src/social/friends.js:958",
          "reason": "Owners may end friendships after their daily playtime budget is exhausted."
        }
      }
    }
  },
  {
    "method": "POST",
    "template": "/v1/friends/block",
    "merge": {
      "bannedPolicy": {
        "source": "server/src/social/friends.js:968",
        "reason": "Owners may block unwanted contact while banned; verified ownership and deleted-tombstone checks remain."
      },
      "exceptions": {
        "u18": {
          "source": "server/src/social/friends.js:968",
          "reason": "Owners may block unwanted contact after their daily playtime budget is exhausted."
        }
      }
    }
  },
  {
    "method": "POST",
    "template": "/v1/meet/revoke",
    "merge": {
      "bannedPolicy": {
        "source": "server/src/social/meet.js:273",
        "reason": "Owners may withdraw meet invitations while banned; verified ownership and deleted-tombstone checks remain."
      },
      "exceptions": {
        "u18": {
          "source": "server/src/social/meet.js:273",
          "reason": "Owners may withdraw meet invitations after their daily playtime budget is exhausted."
        }
      }
    }
  }
]
```

## A4 selector and A5 scope

The complete selected validation ran **195/1461 files**, `full=false`; the new NX197 file passes within that run. The required 1800-second command reached the server group and timed out with exit 124, without printing a final summary. A larger bounded retry used the identical selected set and completed with selector exit 1 (`complete-selector-command.json`, `complete-selector-result.json`, `test-select-complete.log`). Its literal line is retained in `TEST_SELECT.txt`:

```text
TEST_SELECT pass=1634 fail=17 files=195 ms=2578841 skip=6
```

The retry command was `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --run --no-cache`, invoked by `timeout 5500 python3 "$OUT/complete_selector.py"`. No full suite or concurrency override was used. The six existing skips do not include the new regression, which has zero skips.

All **17 failing names** were replayed with bounded exact-name commands on both implementation and pinned base, using the same cwd, dependencies and loader mode. The pinned checkout had an empty `git diff --exit-code d2de97d8d377c3e478d49c5f484945b268ea0f44 --` before replay (`base-replay-production.diff`, `base-replay-head.txt`). Finally, all five owned files were restored byte-for-byte and the job returned to `mac/NX197` (`base-restore.json`). Full argv, exit, duration and named-execution checks are in `base-replay-results.json`; raw errors and classification are in `selector-base-comparison.json`.

Result: **15 `base/env`, 2 introduced, 0 unattributed**. Only process IDs in `/proc` paths and this job's random `nx140-*` evidence-directory names are normalized for comparison. Assertion values, codes, messages and metrics remain unchanged. The inherited failures are not a reason for NO-GO under the Mac rule.

| Classification | Exact test name | File | Final / base evidence |
| --- | --- | --- | --- |
| `base/env` | I1e smoke timeout cleans a real detached grandchild before returning | `tests/v2/i1e_activation.test.mjs` | `final-replay-00.jsonl` / `base-replay-00.jsonl` |
| `base/env` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | `tests/pages/build_pages.test.mjs` | `final-replay-01.jsonl` / `base-replay-01.jsonl` |
| `base/env` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | `tests/pages/build_pages.test.mjs` | `final-replay-01.jsonl` / `base-replay-01.jsonl` |
| `base/env` | I1e rejected options and startup timeout leave no generated fixture or child | `server/test/i1e_internal.test.js` | `final-replay-02.jsonl` / `base-replay-02.jsonl` |
| `introduced` | ghim chia sẻ chỉ tới bạn 16+, ghi chú không đi qua máy chủ; quyền được kiểm lại khi nhận | `server/test/map_pins.test.js` | `final-replay-03.jsonl` / `base-replay-03.jsonl` |
| `introduced` | máy chủ từ chối tuổi dưới 16, hết tình bạn, chặn, và toạ độ sai | `server/test/map_pins.test.js` | `final-replay-03.jsonl` / `base-replay-03.jsonl` |
| `base/env` | NX140 observes a swallowed synchronous handler throw | `server/test/nx140_gateway_seq_fuzz.test.js` | `final-replay-04.jsonl` / `base-replay-04.jsonl` |
| `base/env` | NX140 observes an asynchronous handler rejection | `server/test/nx140_gateway_seq_fuzz.test.js` | `final-replay-04.jsonl` / `base-replay-04.jsonl` |
| `base/env` | NX140 seeded valid sequences preserve policies, canary and cleaned memory | `server/test/nx140_gateway_seq_fuzz.test.js` | `final-replay-04.jsonl` / `base-replay-04.jsonl` |
| `base/env` | NX143 simultaneous drains, new request replay and durable restart keep one completion and gain | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NX143 incomplete and uncommitted producer work rolls back without a relationship receipt | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NX143 list, reader, relationship write and receipt faults remain retryable and atomic | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NX143 two bounded passes survive 200 permanent refusals and restart before real valid help | `server/test/nx143_event_relationship.test.js` | `final-replay-05.jsonl` / `base-replay-05.jsonl` |
| `base/env` | NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once | `server/test/nxzcap_port_room.test.js` | `final-replay-06.jsonl` / `base-replay-06.jsonl` |

The inherited groups are: Linux `/proc` cleanup assumptions in both I1e tests; unchanged Pages source-context refusals and the associated stubbed dry-run exit assertion; NX140's child resource-baseline ceiling and its two error-observation controls; 7 pre-existing NX143 isolated NPC-fixture failures returning 503 `service_unavailable`; and NXZCAP's pre-existing `groupRealPlayers` assertion (actual 2, expected 0 at line 182). Each listed failure matches its exact base replay. Page checks use their existing stub/dry-run guard; no deployment occurred.

The `/proc` smoke failure leaves two test fixture processes alive on macOS. After the failure was recorded, only the verified fixture parent and detached grandchild belonging to this job were stopped. The test worker then exited naturally. This was repeated on the base and is recorded in `selector-env-cleanup.json`, `complete-selector-env-cleanup.json` and `replay-env-cleanup.json`. No test assertion, bucket, clock, runtime gate or skip was changed.

### Required fixture follow-up and NO-GO

Both `server/test/map_pins.test.js` names pass on the pinned base and fail after the new gate calls. Its hand-built fixture has only `chat.loadAccount`; it supplies neither `chat.isBanned` nor `playtime.blocked`. NX170 requires missing eligibility services to return 503, so the first test now throws `service_unavailable`, and the second receives 503 where its predicate expects 403. These two failures are **introduced**, not `base/env`.

That test file is outside the WRITE_SET and remains unchanged. A separate authorized fixture migration should retain every existing assertion and merge these methods into its services:

```js
chat: { loadAccount: async () => new Set(), isBanned: () => false },
playtime: { blocked: async () => ({ blocked: false }) },
```

The new NX197 regression supplies real authentication, chat and durable playtime through the existing server/PGlite helpers; all 18 tests pass directly and in selected validation. The shared gate remains strict. Required affected-test validation is still red, so readiness is **NO-GO** until the out-of-scope fixture migration is completed.


## Provides and static validation

| Provides expression | Source check | Behavioral evidence |
| --- | --- | --- |
| `friends.js :: gateActor` | PASS | Census friends rows; banned list/redeem rejection, exhausted-minor code refusal and adult code/redeem/list/prefs control |
| `map_pins.js :: gateActor` | PASS | Timed-banned sender stores no pin; banned inbox read neither exposes nor drains; adult delivery and age/block/friendship controls |
| `map_pins.js :: \breadLimiter\s*=\s*createKeyedLimiter\(\{\s*rate\s*:` | PASS | Request eleven returns 429 `rate_limited`; another account and the POST bucket remain usable |
| `meet.js :: gateActor` | PASS | Exhausted-minor creation has zero writes; banned mine read rejected; adult create/mine/public controls |

`audit_final.json` verifies all required source expressions, all Provides, protected file hashes and the five-path write boundary. `invariants.json` compares eight source spans directly with the pinned base: pin authentication, friendship/two-way blocks/current-age policy, age-band purge, friends authentication/quotas/tombstone rules, remove/block implementations, meet switch/auth/quotas, resolve/age cleanup, and revoke/public implementations are byte-identical. New eligibility checks are inserted at HTTP boundaries; existing body limits and other modules have no diff.

All four JavaScript syntax checks pass (`syntax-exits.json`). `node tools/ci_brand_grep.mjs` exits 0 (`brand-cli.log`); the same tool's scanner checks all four changed JavaScript files and the report with zero brand hits (`brand-changed.json`). `git diff --check` exits 0. Final report scans and scope checks are retained alongside their exits. Final self-review is recorded in `self_review.md`.

| Acceptance command | CWD | Exit / evidence |
| --- | --- | --- |
| `timeout 900 node "$OUT/census.mjs" base` | `server/` | 0; `census_base.log`, `census_base.json` |
| `timeout 900 node --test --test-concurrency=1 test/nx197_social_gate.test.js` | `server/` | Base 1 / final 0; `base-red.tap`, `final.tap` |
| `timeout 900 node "$OUT/census.mjs" final` | `server/` | 0; `census_final.log`, `census_final.json` |
| `timeout 900 node --test test/nx102_route_census.test.js` | `server/` | 0, 11/11; `nx102-final.tap` |
| `timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --json --no-cache` | Worktree root | 0; `selection.json`, `selection-plan.log`; 195/1461, `full=false` |
| `timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --run --no-cache` | Worktree root | 124; `test-select.log`, `test-select.exit`; no final summary emitted before timeout |

Every long command has a timeout and retains its output and exit. `OUT` is the evidence directory above; `NX197_EVIDENCE_DIR` directs new-test temporary data and sanitized census output there. Selector temporary files also use that directory. An initial selector plan from `server/` could not find the repository base and selected zero tests; it was never executed. The corrected root plan and repeated root plan select the same 195 files with `full=false` (`selection-server-cwd.json`, `selection-complete.json`).

The implementation was validated at code commit `d39d93960b81f3c2afb21a7e3bdccc0b437ec73e`. The final commit includes this report; its identity and clean-tree verification are recorded outside the repository in `commit-state.json`. Only the five WRITE_SET paths are committed, with a Vietnamese message and the requested co-author trailer.

## NX197 (2026-11-12)

- Xác thực token chỉ xác định chủ tài khoản; đường HTTP đọc liên hệ hoặc tạo liên hệ phải gọi `gateActor` trước truy cập dữ liệu người khác hoặc ghi trạng thái, kể cả khi không có phiên chơi.
- Tự gỡ bạn, chặn bạn và thu hồi link hẹn là quyền an toàn của chủ tài khoản; giữ kiểm sở hữu, bia mộ và quota, cho phép khi bị cấm hoặc hết giờ chơi.
- Khi adapter census khai `kind: none` nhưng thuộc phạm vi chỉ đọc, kiểm limiter thật bằng burst HTTP theo từng tài khoản, báo gap tĩnh còn mở và ghi rõ đối tượng adapter cần sửa cho tác vụ tiếp theo.

- Fixture gọi router thật phải cấp đủ `chat.isBanned` và `playtime.blocked` theo cổng NX170. Nếu fixture nằm ngoài WRITE_SET, giữ 503 khi thiếu dịch vụ, báo lỗi mới và giao bản sửa fixture riêng; không nới cổng để làm xanh test cũ.

STATUS: NO-GO: two legacy map-pins tests require NX170 fixture services outside WRITE_SET
