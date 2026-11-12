# NX176 — QUALITY-5: jobs, port and quest rate limits

Source commit: `26ca8346bcce7dce0d207894e2e2f2490280ef19` on `mac/NX176`. Captured BASE / pinned diff target: `4c58e16e17da549110219462b060181ced63661f`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX176`. Native arm64 Mac; server-only work, no browser/GPU/diag certification applies.

## Result and implementation

Twelve app-scoped keyed buckets protect all 30 owned routes (37 mode/route census rows). Reads reuse `LIMITS.platformRead [8,40]`; writes reuse `LIMITS.platformWrite [2,12]`, except ordinary jobs4 writes, which reuse the next larger existing entry `LIMITS.platformRead [8,40]`. That family has a real 14-request replay flow. Each bucket uses the verified account ID after identity. Refusals throw HTTP 429 `rate_limited` before business engines, lazy repair/settlement, or durable writes. Group writes keep a separate [2,12] account bucket for their 10-request retry envelope.

Port HTTP identity now checks authority canPlay, dailyLimitReached, banned, and finite/nonnegative under-18 playtime against the economy cap. The engine also rejects an authority ban and requires explicit eligibility. Existing persisted-playtime rechecks remain. Public GET construction, venues/hasVenue, ranks, rewards and all frozen dependencies are unchanged. Port's pure wire-shape/query validation precedes its write bucket, so malformed metadata keeps the existing 400/413 response without consuming a well-formed command's burst; every census control body still reaches the bucket.

The regression uses real in-process servers, real token verification and gateway/session fixtures, a post-auth GET barrier, sequential real-clock POST delivery, full row snapshots (including money, XP, contracts/tasks, mixed shifts/members, quest progress and catches), SQL-mutation observations and bus observations. Separate accounts and independent registrations prove bucket isolation. It retains all 37 cases and six minor cases after NX211 updates the ratchet. Baseline artifact comparison is explicitly gated by `NX176_PHASE=final` so another job's OUT cannot be consumed.

## Caller measurements and proposed NX211 adapters

The shipped schedules and test retry envelopes were measured before finalizing sizes. `caller-measurements.json` also records 100 real generated port-task seeds and the smoke's sliding 1 s action counts: all sampled roles peak at one scheduled action/s; minimum sampled role gaps are 7,000 ms (truck: 64,590 ms). Musician work is 31 taps/60 s, at least 2 s apart; cafe stages require 3 s. Port polls are 1,000/3,000 ms; bot catalogs are at least 15,000 ms apart. UI buttons do not impose a finite input maximum; these figures describe useful game cadence, automated schedules and replay bursts, not a throughput benchmark.

The I1b test at `server/test/i1b_http.test.js:87` sends 14 legitimate commands across four paid jobs, receipt replays and a final far-transport refusal. The pinned-base exact case passes; the default [2,12] produced 429 instead of 200; [8,40] passes the same exact case. Evidence: `base-i1b-four.tap`, `final-i1b-four-before.tap`, `final-i1b-four-after.tap`. This is the sole larger-size exception; no new LIMITS name or numeric pair was invented.

Apply only these proposed `limiter` objects in NX211. Both census fixture files and route_census.mjs remain untouched. Sources below point at the actual inline declarations.

| Route | Modes | Chosen size/key | Measured caller envelope | Proposed adapters.json limiter |
| --- | --- | --- | --- | --- |
| GET `/v1/jobs3` | off+on | 8/s, 40; account | UI offers: 1 per refresh; no automatic loop | `{"kind":"inline","binding":"jobs3ReadLimiter","bucket":"account","source":"server/src/api/jobs3.js:18"}` |
| GET `/v1/jobs4` | on | 8/s, 40; account | Bot catalog: 1/15 s; smoke peak 1/s | `{"kind":"inline","binding":"jobs4ReadLimiter","bucket":"account","source":"server/src/api/jobs4.js:12"}` |
| GET `/v1/jobs4/port/state` | on | 8/s, 40; account | Running poll 1/s; lobby 1/3 s, plus stale retry reads | `{"kind":"inline","binding":"portReadLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:451"}` |
| GET `/v1/jobs4/service/state` | on | 8/s, 40; account | Bot discovery 1/actor/run; smoke peak 1/s | `{"kind":"inline","binding":"serviceReadLimiter","bucket":"account","source":"server/src/game/jobs4/service.js:167"}` |
| GET `/v1/jobs4/service/tour/state` | on | 8/s, 40; account | Bot discovery 1/actor/run; smoke peak 1/s | `{"kind":"inline","binding":"tourReadLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:362"}` |
| GET `/v1/quest3/catalog` | off+on | 8/s, 40; account | UI state+catalog: burst 2; smoke discovery 1/actor/run | `{"kind":"inline","binding":"quest3ReadLimiter","bucket":"account","source":"server/src/api/quest3.js:9"}` |
| GET `/v1/quest3/state` | off+on | 8/s, 40; account | UI state+catalog: burst 2; smoke discovery 1/actor/run | `{"kind":"inline","binding":"quest3ReadLimiter","bucket":"account","source":"server/src/api/quest3.js:9"}` |
| POST `/v1/jobs3/accept` | off+on | 2/s, 12; account | UI lifecycle; shared work cadence 0.5/s | `{"kind":"inline","binding":"jobs3WriteLimiter","bucket":"account","source":"server/src/api/jobs3.js:19"}` |
| POST `/v1/jobs3/finish` | off+on | 2/s, 12; account | UI lifecycle; shared work cadence 0.5/s | `{"kind":"inline","binding":"jobs3WriteLimiter","bucket":"account","source":"server/src/api/jobs3.js:19"}` |
| POST `/v1/jobs3/work` | off+on | 2/s, 12; account | 0.5/s useful musician cadence (31/60 s); 3 s cafe stages | `{"kind":"inline","binding":"jobs3WriteLimiter","bucket":"account","source":"server/src/api/jobs3.js:19"}` |
| POST `/v1/jobs4/accept` | on | 8/s, 40; account | Four-family flow: 14/account; ordinary retry burst 9 | `{"kind":"inline","binding":"jobs4WriteLimiter","bucket":"account","source":"server/src/api/jobs4.js:13"}` |
| POST `/v1/jobs4/finish` | on | 8/s, 40; account | Four-family flow: 14/account; ordinary retry burst 9 | `{"kind":"inline","binding":"jobs4WriteLimiter","bucket":"account","source":"server/src/api/jobs4.js:13"}` |
| POST `/v1/jobs4/group/create` | on | 2/s, 12; account | Group retry envelope: 10/account, including 8 concurrent retries | `{"kind":"inline","binding":"jobs4GroupWriteLimiter","bucket":"account","source":"server/src/api/jobs4.js:14"}` |
| POST `/v1/jobs4/group/join` | on | 2/s, 12; account | Group retry envelope: 10/account, including 8 concurrent retries | `{"kind":"inline","binding":"jobs4GroupWriteLimiter","bucket":"account","source":"server/src/api/jobs4.js:14"}` |
| POST `/v1/jobs4/group/leave` | on | 2/s, 12; account | Group retry envelope: 10/account, including 8 concurrent retries | `{"kind":"inline","binding":"jobs4GroupWriteLimiter","bucket":"account","source":"server/src/api/jobs4.js:14"}` |
| POST `/v1/jobs4/group/start` | on | 2/s, 12; account | Group retry envelope: 10/account, including 8 concurrent retries | `{"kind":"inline","binding":"jobs4GroupWriteLimiter","bucket":"account","source":"server/src/api/jobs4.js:14"}` |
| POST `/v1/jobs4/port/action` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/port/cancel` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/port/create` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/port/join` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/port/leave` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/port/start` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/port/submit` | on | 2/s, 12; account | Sampled role schedules <=1/s; wire-test burst 10 well-formed commands | `{"kind":"inline","binding":"portWriteLimiter","bucket":"account","source":"server/src/game/jobs4/port.js:452"}` |
| POST `/v1/jobs4/service/tour/cancel` | on | 2/s, 12; account | Tour wire-test burst 9; lifecycle commands, no per-frame uploads | `{"kind":"inline","binding":"tourWriteLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:363"}` |
| POST `/v1/jobs4/service/tour/create` | on | 2/s, 12; account | Tour wire-test burst 9; lifecycle commands, no per-frame uploads | `{"kind":"inline","binding":"tourWriteLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:363"}` |
| POST `/v1/jobs4/service/tour/join` | on | 2/s, 12; account | Tour wire-test burst 9; lifecycle commands, no per-frame uploads | `{"kind":"inline","binding":"tourWriteLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:363"}` |
| POST `/v1/jobs4/service/tour/leave` | on | 2/s, 12; account | Tour wire-test burst 9; lifecycle commands, no per-frame uploads | `{"kind":"inline","binding":"tourWriteLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:363"}` |
| POST `/v1/jobs4/service/tour/start` | on | 2/s, 12; account | Tour wire-test burst 9; lifecycle commands, no per-frame uploads | `{"kind":"inline","binding":"tourWriteLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:363"}` |
| POST `/v1/jobs4/service/tour/submit` | on | 2/s, 12; account | Tour wire-test burst 9; lifecycle commands, no per-frame uploads | `{"kind":"inline","binding":"tourWriteLimiter","bucket":"account","source":"server/src/game/jobs4/service_tour.js:363"}` |
| POST `/v1/quest3/ride` | off+on | 2/s, 12; account | Lifecycle burst 2; finish >=75 s after start | `{"kind":"inline","binding":"quest3RideLimiter","bucket":"account","source":"server/src/api/quest3.js:10"}` |

Machine-readable handoff: `proposed-adapters.json` (30 routes / 37 mode rows).

## Validation and exact evidence

All commands ran in the assigned worktree with the supplied `dl` deadline helper and `set -o pipefail`; OUT is the evidence directory above. No full suite ran.

| Gate / command | Exit / result | Evidence |
| --- | --- | --- |
| Capture `git rev-parse HEAD` before edits | 4c58e16e17da549110219462b060181ced63661f; clean `mac/NX176` | base-sha.txt |
| `dl 1550 node "$OUT/run_base_regression.mjs"` | Helper 0; unchanged pinned source test exits 1, 53 expected failures; no setup failure, skip, TODO or cancellation | base-red.tap, base-red.json, base-red-meta.json, base-replay.log |
| `NX176_PHASE=final dl 1500 node --test --test-concurrency=1 server/test/nx176_jobs_limits.test.js` | 0; 53/53 | final-exact.log, final-exact.exit |
| Same A1 with `--test-reporter=tap` | 0; 53/53, 0 skip/TODO/cancelled | final.tap, final.json, regression-summary.json |
| `dl 1800 node --test --test-concurrency=1 server/test/nx102_route_census.test.js` | 0; 11/11; 0 coverage errors, 0 new gaps, 190 current gaps, 20 resolved warnings | census-clean.log, census-clean/*.json |
| `dl 600 node server/bots/v2_scenarios.mjs --smoke --actors 4 --seconds 15 --warmup-seconds 2 --v2 1 --seed 1760 --run-id nx176_smoke --out "$OUT/smoke.jsonl"` | 0; 4 connected actors, 31 HTTP requests, no rate_limited rows or server/bot/decode/connect errors | smoke.log, smoke.jsonl |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache` | 0; full=false, 300/1413 files | selection.json |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache --concurrency 2` | 1; same full=false selection, failures assessed below | selector.log, selector.exit, TEST_SELECT.txt |
| Same pinned-base selector JSON after adding this report | 0; full=false, 301/1413 files; one additional selected test | selection-final.json |
| `dl 180 node --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` | 0; 54/54; completes the one-file difference from the final selector plan | doc-extra.tap, doc-extra.exit |
| Clean pinned-base checkout and bounded exact-test replays: `dl 2200 node "$OUT/run_pinned_base_checks.mjs"` | Actual HEAD=4c58e16e17da549110219462b060181ced63661f; first NX140 run reproduces 2/3 cases, so helper exits 1; source restored byte-for-byte | base-checkout-state.json, base-checks.json, base-env.json, base-env-*.tap, base-core-auth.json, base-core-auth-*.tap |
| `dl 800 node "$OUT/probe_fuzz_async.mjs"` | 0; remaining asynchronous replay assertion fails identically on exact final and pinned base; source restored | fuzz-async-probe.json, final-fuzz-async-retry.tap, base-fuzz-async-1.tap |
| `git diff --stat "$BASE"`, untracked allowlist, `git diff --check`, protected-file diff | Only WRITE_SET; no whitespace errors or protected changes | scope.stat, scope.json, readonly-check.txt |
| `dl 300 node tools/ci_brand_grep.mjs --json` | 0; no hits in changed files (global hits=0) | brand.json |
| Source REQUIRES / Provides checks | All 7 source REQUIRES and all 7 Provides expressions pass; all 12 inline policies match an existing LIMITS pair | contract-gates.json, final.tap |

Literal selector summary:

```text
TEST_SELECT pass=2935 fail=15 files=300 ms=1493864 skip=9
```

A1 uses exactly 854 burst requests on base and 854 on final across the 37 rows. Base has zero 429s; final has 72 named 429s and every row refuses within burst+2. Earlier non-429 status/code responses match base, and every peer stays unaffected. Refused SQL mutations: 0; bus events: 0. Isolated refused-read snapshots and all refused-write snapshots preserve durable rows. All six over-cap port rows return 403 not_eligible without writes/events. Additional checks cover canPlay/daily flags, authority bans, exact cap/invalid playtime, durable cap vs cached playtime, and a real eligible adult create/join/start flow.

The ride engine already has a separate 10/s session window on base. Its test primes that real window, waits 600 ms, then sends the sequential burst in two groups of seven separated by 500 ms. This avoids attributing the old session rejection to the new account bucket, preserves the real limiter clock/refill, and yields zero base 429s. The new account bucket still refuses within the same burst+2 budget.

## Inherited selector failures and limits

- **base/env:** I1e detached-grandchild cleanup reads missing Linux `/proc`; exact pinned-base case fails with the same ENOENT.
- **base/env:** both NX07 migration targets require Linux `/proc` and `prctl(PR_SET_CHILD_SUBREAPER)`; exact base cases fail with the same unsupported-darwin message.
- **base/env:** both Pages plan / deployment-refusal assertions encounter the same pinned-base missing public assets and shipped-text guard failures. No publish occurred; the deployment-refusal test uses its own stub.
- **base/env:** the I1a durable-reopen case requires the absent Linux `/work` path; the server I1e timeout-cleanup case reads `/proc/self/task`. Both exact base cases reproduce those path failures.
- **base/env:** all three NX140 cases reproduce the existing child-RSS ceiling / unverified replay failure on the pinned base, with unchanged flags and thresholds. Two fail in the first full-file control; the remaining asynchronous case fails in its separate exact pinned-base replay.
- **base/env:** NX91's provider-list assertion expects only eat/fleet_rental/ride, while the admitted base already registers photo/repair/tour as well.
- The interrupted initial run had a transient native V8 authentication crash. That file passed the final complete selector, and 3 bounded exact base runs also passed. It is not an unresolved final failure.

The I1e failure leaves two idle fixture descendants on this Mac. Only matching descendants of this owned selector process were identity-checked and terminated after the failure and final case were already recorded; evidence is `selector-fixture-cleanup.json`. The base replay preserves the same failure before its own cleanup. No assertion, fixture or test threshold was changed. The build group completed naturally; its process sample was diagnostic only.

The prescribed default-concurrency selector invocation was initially run and retained as `selector-initial.log`. It was stopped after the genuine I1b quota regression was isolated, before adjusting the size. The complete final selection was restarted with two CPU test workers to fit the Mac command deadline; selection and assertions are unchanged, full=false. The initial stop/exit is retained separately and is not counted as a completed final check.

Adding this report expands the final plan from 300 to 301 files. The sole addition, `tests/v2/nx48_asset_manifest.test.mjs`, passes all 54 checks in its bounded exact run. The original 300-file summary above is retained literally; the supplemental result is recorded separately. No full suite ran.

Of the final selector's 15 failures, 11 reproduce on the clean pinned base. Four pass after their fixture prerequisites are satisfied: both NX112 cases require server/src to equal tracked HEAD and pass after committing the code; both census failures were global temporary-directory assertions caused by an empty directory left by the interrupted initial validation. The directory was created at 01:20:16 UTC in this job, had zero entries and no open process, and was removed before the required serial census rerun passed all 11 tests. Evidence: serial-followups.json, nx112-committed.log, stale-census-cleanup.json, census-clean.log. No assertion was edited or skipped.

Smoke is a short functional check, not a performance or completed-shift certificate. Port/tour discovery without a shift may return existing bad_request; quest discovery can be unsupported when that feature is disabled by the smoke configuration. Adult port flow is covered separately by the regression.

The dispatch assigns the NXYb log-marker admission check to trusted depsd. No `final_gate.log` exists in this worktree; NX176 neither synthesizes nor claims to emit a NOIBO_MERGED marker. The seven source preconditions remain present.

## Scope, remaining census work and review

Product scope: six owned server modules, `server/test/nx176_jobs_limits.test.js`, and this report. No shared module, migration, router/ratelimit/offers/transport edit, client change, public flag change, or census fixture change. No push, release, deployment, credentials/auth-home access or child agent work. Completed code is committed on the assigned branch with the requested Vietnamese message and co-author trailer.

The census still reports the 37 owned missing_limiter rows because the read-only adapters retain kind:none. NX211 must apply the per-route handoff above before that ratchet can observe their resolution. The six owned port u18 gaps are resolved. Other current gaps remain outside this task. Mandatory task/A1-A5 review and evidence mapping: `self_review.md` in OUT.

## NX176 (2026-11-12)

- Limiter theo account phải tạo trong register(app), lấy khóa sau xác thực và chặn trước engine; GET state cũng có thể sửa/chốt dữ liệu lười. Dùng literal rate/burst và chú thích tên LIMITS để census đọc được.
- Burst GET cần hàng rào sau xác thực thật; POST giữ tuần tự và clock thật. Ride có cửa sổ session cũ 10/s, nên cần pha request qua biên thật để chứng minh limiter account mới, không nhận nhầm 429 cũ.
- Giữ đủ route và ca U18 khi owner sau dọn gaps/adapters. Chỉ đọc baseline OUT khi có NX176_PHASE rõ ràng; các job khác cũng dùng tên base-red.json.

STATUS: GO
