# SESS1 - Session continuity and the online funnel

Pinned base: `168f87c1f039cb636d25ac9610764a0e0a279aed` (live hotfix line).
Branch: `mac/SESS1`. No push, deployment, release, production access, or child agents.

## Delivery

- Client web tree: `SHIPPABLE e346e3ca2fc1dcf6c9ae17df2a1b15e847e78708`. The web uses the pinned server API unchanged. Client change commits are `ae70e23e4cf74a23a466c2c93aa08dc0b614c6a6` and `e346e3ca2fc1dcf6c9ae17df2a1b15e847e78708`; transplant both, in order, when cherry-picking only client changes.
- Pool mitigation: `00f82af295d6f645ca26b4c4128dcc55317f0b96`, NOT deployed.
- Deletion-alert deduplication: `80fa4388ec9de483655c853a165495ae40557f8d`, NOT deployed.
- QA ownership/base-loader follow-up: `fab43dea1c073e104b42f34b2ab0ad8b00d25568`; no shipped runtime changes.
- Exact online-count HUD: skipped under the task's no-count exception; details below.
- Evidence: `/Users/macstudio/hp-world-work/jobs-out/SESS1/`. This report is mirrored byte-for-byte to `E/SESS1_REPORT.md` and the job's report path. No `E/` file is committed.

## Refresh reuse: cause and client fix

`server/src/api/auth.js:394` atomically consumes a refresh token during rotation. A reused rotated token gets `refresh_race` during the existing 30-second grace period (`AUTH.REFRESH_RACE_S`, line 62); after that, `server/src/api/auth.js:363` revokes every active refresh token for the account. This policy was not changed. The supplied 19 warnings establish that revocation happened, but do not identify which browser path caused each occurrence.

The old client attempted Web Locks, but a rejected lock request could fall through to an unlocked refresh. A reload could also discard a successful rotation response before saving the new token. The persisted old token then looked reusable to the next page. Update-notice reload did not wait for in-flight rotation. Retrying the same old token after the server grace window reproduced account-wide revocation locally. The service worker (`sw.js:18`) only intercepts selected GET assets; it does not cache or replay auth POSTs.

Slow database admission can amplify this failure: client HTTP calls time out after 10 seconds (`js/net/session.js:20`), while the pg connection-acquisition timeout is also 10 seconds (`server/src/db/db.js:124`). A committed rotation whose reply arrives after the client leaves has the same uncertainty as the delayed-response reproduction. This is a possible connection between the two symptoms, not a measured production correlation.

`js/net/session.js` now:

- Serializes rotation with a cross-tab Web Lock and never falls back to an unlocked POST when lock acquisition fails (`js/net/session.js:49`). Non-browser callers have a local serial queue. Concurrent tabs share the successful result through BroadcastChannel; access tokens stay in RAM.
- Persists `refreshPending` in the existing `hp3d.mp.v1[origin]` entry before the POST (`js/net/session.js:375`). If that write fails, no token is sent. An uncertain response, malformed success, lost navigation, or unresolvable `refresh_race` never authorizes resending that token.
- Recovers uncertain rotation through the existing identity-session exchange only when the verified `phocang.identity.v1` SDK session matches the saved account. It does not create a replacement anonymous identity. Explicit pre-rotation refusals such as 429 leave the token retryable; offline detection sends nothing.
- Keeps a newly rotated token in RAM if storage fails, protects it from stale profile writes, and prevents a late result or failed local forget from overwriting another tab's account.
- Exposes `persistBeforeSessionReload()` (`js/net/session.js:34`). The update-notice button (`js/ui3/update_notice.js:105`) waits for rotation, obtains the lock, and flushes dirty session state before marking intentional navigation and reloading. A failed persistence blocks that reload. A page with no session can still reload without Web Locks.

`js/entry.js:95` preserves the pending marker when restoring a recovery entry. `js/net/net.js` maps internal failures to existing bilingual copy and opens recovery for an uncertain legacy session, including during early refresh.

Limits: forced navigation cannot be delayed reliably; the durable marker makes it safe instead. A legacy account without a matching identity requires its recovery code after an uncertain response. A browser without Web Locks fails closed for rotation; current supported Chrome/Safari provide the API in secure contexts. A storage write failure can keep the update page open until storage is writable. Already-open old clients retain their old behavior until refreshed; this patch cannot retrofit their in-memory JavaScript. No server grace/security change is needed for this client release.

## Local before/after proof

`tools/qa/sess1/browser.mjs` starts the actual local server with an in-memory PGlite DB and an ephemeral-port HTTP proxy. Before mode serves the four client source files from the pinned Git object. Browser requests outside the local origin are blocked. Evidence contains scenario results, not credentials or player data.

| Scenario | Pinned client | Fixed client |
| --- | --- | --- |
| Two tabs refreshing together | 3 POSTs including race/retry | 1 POST; both obtain access |
| Reload after server rotation but before response delivery | 1 account-wide revocation; `refresh_reused` | 0 revocations; old token not resent |
| Update button during delayed refresh | 1 navigation before response | 0 before response; rotated token persisted |
| Offline then online | Recovers | Recovers; 1 actual POST |
| Initial join returns 503 | Solo fallback without shared toast | Shared solo/reconnecting toast visible |

The lost-response scenario advances the revoked row's local DB timestamp by 61 seconds to exercise the real grace-window boundary without waiting. The legacy fixture correctly reports `refresh_uncertain` after the fix; same-identity automatic recovery has its own regression test.

Artifacts: `browser/before-browser.json`, `browser/after-browser.json`, and `{before,after}-fallback-{desktop,mobile}.png`. Both browser runs reported zero page errors. The final rerun on committed code also exits 0 (`browser-final-committed.log`). Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, launched through `tools/qa/gpulock.mjs`. The screenshots show the real net/notice modules in a small local fixture, not a full-world performance or visual certification.

## Pool saturation

The collector (`server/src/operational-alerts.js:44`) emits `db_pool_saturated` when a PostgreSQL pool has waiting callers and total connections have reached its configured maximum. The supplied ten warnings do not measure queue duration or prove a slow-query root cause.

Code and prior documented limits:

- `server/src/config.js:246`: game-schema foreground default 12, configurable ceiling 24. `server/src/db/db.js:164`: separate background pool of 2.
- `docs/multiplayer/SUPABASE_DB.md:11`: previously measured Supavisor session limit 15, PostgreSQL max_connections 60; pool 20 encountered `EMAXCONNSESSION`. These are repository observations, not a new read of live configuration. Increasing the foreground pool blindly can make connection admission worse.
- `js/life2.js:353` polls every 3.5 seconds for online players. `createLife2.state()` previously launched 3 to 5 concurrent database calls per poll. Three synchronized five-query polls can submit 15 operations against 12 foreground slots. At 100 players the upper-bound submission rate is about 143/s, before other gameplay/auth work.
- Existing primary keys cover account lookups, and migration148 indexes kite expiry. This job has no live query plan or statement timings establishing a missing-index problem.

The separate server commit combines the state projections into one SQL statement, preserving account privacy, purchased zero-stock bait markers, nearby filters, 40-kite/20-cast caps, and Date-valued service output. The eight-caller regression measures 40 submitted calls on base versus 8 after the change, with a branch peak of 8 pending calls: an 80% reduction in checkouts for that fixture. It does not claim 80% lower database CPU or measured PostgreSQL pool wait latency: PGlite has no pg connection pool. The five logical subqueries still execute, now with one statement snapshot and round trip. Pool sizes and schema remain unchanged.

Risk: JSON aggregation and a changed query plan should be monitored with existing `db_query_ms`, `db_pool_waiting`, total/idle gauges and pooler limits when the owner chooses to deploy. No concurrent PostgreSQL row-lock or production load claim is made.

## Why deletion alerts repeat

The request route emits once for a newly inserted request (`server/src/api/auth.js:538`). Independently, the operational collector runs every minute and previously emitted `delete_request` whenever the pending count was nonzero. `createAlerts.send()` journals before applying external-channel throttling, so even a disabled/throttled notification channel still produced repeated "saved to admin journal" lines. One outstanding request can therefore explain dozens of journal alerts without dozens of deletion requests. The exact supplied 56:1 interval cannot be reconstructed without live event correlation, which this job did not access.

The server commit derives a stable event ID from the deletion-request ID. The HTTP route, collector, durable spool and restart import share it. The collector finds the oldest pending request not yet journalled; duplicate journal inserts return false before a duplicate saved-log line. A lost route alert is recovered by the next sample. Existing migrations and retention are unchanged, and historical audit rows are not rewritten. An already-pending legacy request can receive one identified alert after upgrade. Only one missed request is recovered per minute, preserving bounded work.

Regression exercises 56 samples, duplicate delivery, restart/spool import, a second missed request, and the actual local HTTP deletion route. No notification is sent to a person or external service.

## Online funnel

| Visitor path | What the player sees / recovery | Relevant code |
| --- | --- | --- |
| Public solo build, absent server, declined trust, deliberate solo | Intentional local play; no automatic online claim | `js/net/config.js`, `js/net/net.js:682`, `js/entry.js:73` |
| Registration closed, maintenance, invite/rate/name/consent refusal | Entry form error; can retry or deliberately explore where allowed | `js/entry.js`, `js/entry_v2.js`, `server/src/api/operations.js` |
| Turnstile load, verification or expiry failure | Visible verification slot/error; token wait bounded at 120 s, re-arm on retry | `js/net/supabase.js:24`, `js/entry_v2.js` |
| OAuth in an embedded browser, cancelled login, character-choice conflict | Existing open-in-browser advice or sign-in/character-choice UI; no implicit character merge | `js/entry.js:23`, `js/entry.js:51`, `js/net/supabase.js:65` |
| Under-age declaration or playtime limit | Explicit age/playtime block; no automatic bypass | `js/net/net.js:1012`, `server/src/api/auth.js:291` |
| Missing/expired/mismatched identity, identity provider outage | Preserve the same character; retry outage or show lost-session/recovery UI | `js/entry.js:82`, `js/net/session.js:339` |
| Lost game-refresh response | Pending token is not resent; matching identity exchange or legacy recovery form | `js/net/session.js:355`, `js/net/net.js:837` |
| Initial HTTP join fails / 429 / 503 | Shared bilingual `mpLost` notice and solo/reconnecting pill; 2/4/8/15 s backoff plus jitter and Retry-After | `js/net/net.js:1026`, `js/i18n.js:109`, `js/i18n.js:344` |
| Admission queue | Queue position/ETA and explicit local-explore choice; respects retry interval | `js/net/net.js:950` |
| No WELCOME or worker-load error | At 15 s, solo notice and retry; worker boot capped at 5 consecutive failures | `js/net/net.js:65`, `js/net/net.js:850`, `js/net/net.js:1063` |
| Established socket loss / mobile suspension | Existing 3 s grace then solo notice; worker resume backoff 1-8 s, later fresh join ticket | `js/net/net.js:1088`, `js/net/net_worker.js` |
| BFCache / page lifecycle | Retire old worker on pagehide; persisted pageshow rejoins when previously online | `js/net/net.js:913` |
| Ban, duplicate session, incompatible protocol, origin policy | Explicit terminal notice/recovery/reload; no endless automatic retry | `js/net/net.js:998`, `js/net/net.js:1240` |
| Main/module boot failure or worker cap exhausted | Existing boot/reload path; worker cap can require user reload | Existing boot flow; `js/net/net.js:934` |
| World still building, entry not armed, visitor never presses Start | Loading/disabled Start or title screen; no WELCOME yet | `js/entry_v2.js`, `js/boot.js` |

The initial HTTP fallback notice is the new visible fix. It reuses existing Vietnamese/English `mpLost` content through `ui.toast` and the shared notice queue; no second banner/queue or content-text bypass was added. Other funnel paths are audited here and retain their existing policy.

No exact global online count is sent by WELCOME or worker messages. `js/net/remote_avatars.js:897` counts nearby AOI avatars, not all players. `server/src/api/operations.js:136` has an existing HTTP `onlineApprox`, rounded to the nearest ten (1-4 players can appear as zero). The requested exact "N people" HUD is NOT DONE under the explicit skip allowance. No misleading nearby/rounded value is labelled as exact CCU.

The supplied 11 badge imports / 438 visits (~2.5%) is not a measured online conversion rate: visits need not be unique and returning accounts need not import badges again. Stage-level counts from landing -> identity -> join -> WELCOME are still needed for a measured funnel.

## Validation

The required initial selector completed with:

```text
TEST_SELECT_INFO base=168f87c1f039cb636d25ac9610764a0e0a279aed changed=19 selected=758/2265 full=no graph_ms=1838 parsed=6241 reparsed=6241
TEST_SELECT pass=8455 fail=61 files=757 ms=3980552 skip=25
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the supplied Mac exclusion for the Linux `/proc` watchdog. The 61 failures cover 31 files; they are not presented as 61 new regressions. Three failing client fixtures (`account_ui`, `join_error_title`, `match4v4/a_client`) returned non-rotating fake tokens; their focused reruns pass after the documented fixture updates. The revised lifecycle assertions also pass; its unchanged plain-mode Three import failure is identical on base. The source-provenance guard in `server/test/nx112_u18_cohort.test.js` requires committed runtime bytes; all six cases pass in both modes after the code commits.

Final selection after the fixture/tool/report additions: `changed=26 selected=763/2265 full=no`. The five additional selected files (`e9_xq_labels`, `g2_places_browser`, `gfx_gbrhffu_handoff`, `solo_public`, `ui3_fonts`) are included in the final individual-file gate list.

The four new test files contain 19 cases, all passing in both modes (38 case executions). All four files fail against the pinned base in both modes, as required (`new-base/results-base.json`). Their slowest branch file is under three seconds. `tests/playdata1_default.test.mjs`, `tests/update1_notice.test.mjs`, `tests/nq/nqhud2_notices.test.mjs`, `tests/e10_hermetic_census.test.mjs`, and `tests/gfx_patch_audit.test.mjs` also pass in both modes. ESM stdin syntax checks pass for all 23 changed JS/MJS files; `git diff --check` against the pinned base passes. `js/main.js` remains unchanged at 1798 lines.

| New regression | Cases | Branch plain / preload | Pinned base plain / preload |
| --- | --- | --- | --- |
| `tests/net/sess1_refresh.test.mjs` | 15 | PASS / PASS | FAIL / FAIL |
| `tests/net/sess1_fallback.test.mjs` | 1 | PASS / PASS | FAIL / FAIL |
| `server/test/sess1_pool.test.js` | 1 | PASS / PASS | FAIL / FAIL |
| `server/test/sess1_deletion_alerts.test.js` | 2 | PASS / PASS | FAIL / FAIL |

The first language scan had one additional unresolved-translator occurrence from duplicating `t('mpErr_network')`. The client follow-up combines the conditions into the existing network-error branch. Per-file comparisons now add zero findings: net 136 -> 136, session 0 -> 0, entry 28 -> 28, update notice 0 -> 0 (`i18n-delta.json`). No scanner or baseline was changed. The whole-repository baseline failure is compared separately.

The focused list includes all 154 `tests/net/*.test.mjs` files, all ten `tests/entry1_*.test.mjs` files, named regression gates, references to changed modules, and additional selector/base-classification files. There are 317 files with complete individual plain/preload results, plus the bounded `build_pages` runs described below. `validation-final.json` reconciles 655 recorded branch executions (including reruns), 635 distinct file/mode records, and their base comparisons. There is no unexplained candidate-only failure. The five extra selected files pass both modes except the unchanged plain-mode Three import in `e9_xq_labels`, reproduced on base; its preload run passes.

`tests/pages/build_pages.test.mjs` exceeds the focused runner's 235-second aggregate deadline on both branch and base. The original watchdog stopped its verified owned esbuild child, then refused to signal a remaining fixture outside the permitted cwd. The preload run finished naturally at 269.6 seconds with 32 passes and two failures: the pre-existing portrait-size pin and an induced "service is no longer running" in NX106. The runner now preflights the entire process tree before any signal and retains the parent while an ineligible fixture exits naturally. The portrait assertion was rerun independently in both modes on branch and base (all four have the same 10650-versus-42648 failure, `build-pin/results.json`). NX106 was rerun independently and passes both modes in about 30 seconds (`catalog-case/results.json`); it also passed the original selector. The aggregate focused build file is not claimed green.

Original selector failures are accounted for as follows. The first three client fixtures and the committed-source guard are resolved; residual issues are retained as base/env, with per-file logs in the evidence directory.

| File(s) | Diagnosis / final disposition |
| --- | --- |
| `tests/net/account_ui.test.mjs`, `tests/net/join_error_title.test.mjs`, `tests/match4v4/a_client.test.mjs` | Non-rotating fabricated tokens; corrected fixtures, green in both modes |
| `server/test/nx112_u18_cohort.test.js` | Required committed runtime bytes; all six cases pass in both modes after commits |
| `server/test/i1a_economy.test.js` | Base/env: absent Linux `/work` fixture root |
| `server/test/i1e_internal.test.js` | Base/env: `/proc/self/task/.../children` unavailable on Mac |
| `server/test/m4_settle.test.js` | Base/env: existing reward assertion, 12000 versus 10000 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Base/env: native child RSS ceiling and intermittent minimization/probe failures; same failing cases observed on base |
| `server/test/nx316c_prefame_gate.test.js` | Base/env: existing preFrame extraction returns an empty string |
| `server/test/srvimg_image.test.js` | Base/env: image inventory lacks the same three HVT turnaround files |
| `tests/entry1_name_layout.test.mjs` | Base/env: captcha-placeholder locator times out at line 91 |
| `tests/entry1_release.test.mjs`, `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/cifix116_cultural_sign_manifest.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs` | Base/env: unchanged `tools/build_pages.mjs` hash is 18909a43..., oracle expects 8ddb4c53... |
| `tests/i18n/nx131_js_scan.test.mjs` | Existing whole-repository baseline failure remains; SESS1's additional finding was fixed, and all four changed client modules add zero findings |
| `tests/lm/m2l2_baodai.test.mjs` | Base/env: disposable overlay lacks `content/lm/thptnq_signs.json` |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | Base/env: Darwin process sampler sometimes observes only the parent; latest preload rerun is green, plain reproduces the same base failure |
| `tests/nq/nqoe_cert.test.mjs` | Base/env: unchanged `nq_hs_female.glb` hash pin mismatch |
| `tests/nqo/nqoc_build.test.mjs` | Base/env: `remoteSoleMatrices` is undefined in the existing extracted fixture |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Base/env: Linux supervisor assumptions |
| `tests/pages/build_pages.test.mjs` | Base/env: unchanged portrait is 10650 bytes, oracle expects 42648; exact failing assertion reproduced in both modes on branch and base |
| `tests/pages/cifix127_entry_manifest.test.mjs` | Base/env: manifest oracle predates existing LANDING2/TEACHER1/OG1 includes |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | Base/env: unchanged `js/bridges.js` inventory hash mismatch |
| `tests/v2/g5b_integration.test.mjs` | Base/env: identical native float mismatch (-0.7253087079993067 versus -0.7253087079993069) with preload; identical missing-Three import in plain mode |
| `tests/v2/i1e_activation.test.mjs` | Base/env: detached-child cleanup assumes `/proc`; both runs report that same ENOENT |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Base/env: Linux supervisor or `/opt/box/game-shot.mjs` fixture unavailable |

Additional focused-mode failures include missing Three/loader setup in old plain-mode tests, the same floating-point G5b fixture through `nx20_hermetic_inputs`, and the same build-tools pin through `rgclean3dfu_oracles`. They are compared per file and mode, not inferred from the selector exit code.

Commands are bounded; new and directly relevant test files run individually, plain and with `--import ./tests/net/register.mjs`. The required external selector uses a 90-minute outer timeout, the pinned base, and a 240000 ms Node test timeout. The full suite is never invoked. Headless browser tests selected by the selector are allowed and recorded, even though new nonvisual gates are Node tests.

Base comparisons use `tools/qa/sess1/base-register.mjs`: changed runtime modules and original changed fixtures come from `git show` at the pinned SHA; the rest of the tree is unchanged. The loader also overlays source reads and is inherited by child Node processes through `NODE_OPTIONS`. New tests keep their new assertions against the base implementation. No checkout, stash, shared Git configuration change, or production connection is needed.

## Test oracles updated

Authority: SESS1 item 1 explicitly mandates single-flight rotation, never replaying a possibly consumed token, and persistence before reload. Existing fixtures that returned the same successful refresh token or expected concurrent identical POSTs pinned the behavior being changed.

| File:line | Before -> after | Preserved intent |
| --- | --- | --- |
| `tests/net/nx34a_session_lifecycle.test.mjs:15` | Fixed fabricated refresh value -> unique rotated value | All lifecycle/disposal assertions |
| `tests/net/nx34a_session_lifecycle.test.mjs:314` | Two independent same-token POSTs -> one serialized POST, cancellation blocks replay, later recovered token succeeds | Own-controller abort, late-result isolation, zero timers |
| `tests/net/session_stale_store_logout.test.mjs:86` | Block all writes before send -> block response persistence after durable pending marker | Stale storage must not replace newer RAM token; 401 must not revive old token |
| `tests/net/account_ui.test.mjs:93` | Successful fixture can return input token -> rotate it | Existing Google/badge API error/body assertions |
| `tests/net/join_error_title.test.mjs:162` | Repeated successful `rt1` -> incrementing rotation | Intended terminal join error reaches title/recovery UI; new uncertain-session case added |
| `tests/match4v4/a_client.test.mjs:19` | Successful refresh returns its input `fixture` -> unique rotated token | All match CAPS/ACK, clock, listener and reconnect assertions |
| `server/test/alert_admin.test.js:132` | Inject `deletions: 1` backlog count -> `deletion_id: 1` unjournalled event | Every collector probe category still emits; SESS1 item 3 mandates deduplication |

## Incidental

None. `KNOWLEDGE.md` changes are append-only. `js/main.js` remains exactly 1798 lines and unchanged. No hash-pinned runtime file was modified.

## Not done / handoff limits

- No server deployment or refresh security-policy change. Pool and alert commits require the orchestrator/owner's server decision.
- Exact global online count skipped for the data limitation above.
- Legacy lost-response recovery still needs a recovery code; it no longer risks revoking every device by resending the token.
- No production attribution of the 19 revocations, ten saturation samples, or exact visit-to-online conversion; supplied logs plus local reproduction establish plausible mechanisms, not per-visitor causality.
- No full-world GPU performance or iOS/Safari device certification. Local Chromium/Metal evidence covers the changed notice and session-navigation behavior.

STATUS: GO
