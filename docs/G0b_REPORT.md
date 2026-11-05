# G0bFFU — G0b Part 2, 2026-11-05

All nine integration items have implementation or documentation in this delivery. Targeted verification is green: 90/90 v2 tests, including g0c_bindings and six new client tests, plus 5/5 new server hook tests. Both new files fail completely on the supplied base. Full-suite comparison is complete: the latest complete paired runs have zero new client or server failures. This is **not an acceptance GO**: the branch-default browser load timed out, live diag is unverified, live K1–K8 membership has no authority provider in this snapshot, and host real-GPU review remains open.

## Base, scope and contracts

The isolated Linux box supplies snapshot `d06b832d2bd0f97f291c240baf1fc90ae5085765`, containing Part 1/G0c. Local `noibo` names that immutable snapshot; `/work/base` is its detached untouched comparison worktree. The original Windows paths and npm-install permission do not apply to this box. No dependency install, external fetch, other worktree mutation, sub-agent, push or deployment was used. Tests use the supplied dependencies; the temporary base worktree shares the ignored server node_modules without modifying dependency contents. All evidence is under `/work/evidence/g0b/`, below the 20 MB limit (final audit in evidence_audit.json).

Read CLAUDE/KNOWLEDGE, the full shared contracts, G0a/G0a2 and G0bF reports, required registry/bus/push/shared APIs, phone list, economy table and harness. `contracts_used.txt` inventories 69 exact source anchors, including:

| Symbol | Supplied definition |
|---|---|
| register / parseBool / precedence | server/src/game/v2/registry.js:5 / :3 / :6 |
| Stable v2bus / emit / size lifecycle | server/src/game/v2/bus.js:31 / :32 / :34 |
| createAppV2Send | server/src/game/v2/push.js:17 |
| V2_PUSH_EVENT / V2_PUSH_CODES / toV2Push | js/shared/v2/push_wire.js:5 / :32 / :36 |
| Six legacy fact names and shapes | js/shared/v2/bus_events.js:8–13 |
| ledgerLimit / validId | js/shared/v2/econ.js:68 / js/shared/v2/ids.js:116 |
| Per-kind limits | content/v2/economy.json:88 onward |
| init / getV2Enabled | js/v2/registry.js:36 / :37 |
| V2_APPS | js/phone/v2_apps.js:2 |
| Photo schema / durable reference | docs/v2/CONTRACTS.md:325 / :345 |
| Accepted photo identity | js/ui/tour-photos.js:4 |

No protected G0a/G0a2/Part 1 file is patched. Existing EVENT/CAPS allocations already supplied by Part 1 are reused. The documented `params.get('v2') === '1'` bootstrap is necessary to avoid fetching the accessor module while disabled. After init, phone and photo use its saved `getV2Enabled()` decision through gameCtx.v2. Gateway uses the documented config/env expression once at registration. The app-less ledger follows the singleton's installed push-listener lifetime (`size()>0`), which is established only by enabled registry binding and removed on stop; this preserves config overrides without adding another env reader or core accessor.

The integration surface does not yet define a live service assigning K1–K8 membership. The gateway checks authority-assigned `session.area` and fails closed when absent. `content/v2/places.json` has null placement coordinates; legacy SPAWNS numbering is different and is not substituted. G15/R1 must provide authoritative membership before area notifications can reach ordinary live sessions. Account notifications already work. This limitation is separate from the implemented and tested area filter.

Part 1's exact photo schema requires the accepted local PNG Blob and frozen camera/avatar metadata, with no pose-id field. That specific contract takes precedence over the earlier illustrative “pose/no image data” wording. No image is uploaded by the added event.

## Hook inventory and flag-off proof

Server tests below are referred to as S1 ledger edges, S2 durable refunds, S3 disabled full FEATURES, S4 enabled gateway/resume, S5 six committed facts. Client tests are C1 protocol/routes snapshots, C2 guarded/static imports, C3 phone declarations, C4 CAPS/reconnect, C5 lazy mount lifecycle, C6 capture snapshots. Exact names and raw output are preserved in the corresponding TAP logs.

| Item | File:line | Diff + / - | Enabled behavior and disabled proof |
|---|---|---:|---|
| 1 | server/src/main.js:71, :122 | 2 / 0 | One import and last `['game/v2',v2registry]` row. S3 compares complete route lists, per-event subscription counts and timers with that row filtered, both env unset and `0`. |
| 2 | server/src/game/gateway.js:59, :819, :1304 | 17 / 1 | One enabled-only v2push subscriber, CAPS negotiation, exact account/area selection; S3/S4 prove no disabled subscriber/bit/bytes and exact enabled bytes. Existing attach clears caps; S4 genuinely reconnects and opts in again. |
| 3 | server/src/game/quest3_store.js:39 | 25 / 2 | Optional eighth reference argument, lazy table and directional limits; S1/S2 prove old amount/wallet behavior, lazy first enabled read, refund validation/replay. Original CTE, aggregate and defer body are byte-identical. |
| 4 | server/src/game/life.js:168 | 5 / 1 | One drink fact after committed receipt; S5 covers success, forced rollback, replay, disabled run and return equality. |
| 4 | server/src/game/life2.js:85 | 6 / 2 | One stamp/checkin fact; same S5 proof. Fishing/kite hold logic unchanged. |
| 4 | server/src/game/quan.js:119 | 5 / 1 | One player-sale fact for seller after buyer/seller transaction; same S5 proof. |
| 4 | server/src/game/interiors.js:124 | 5 / 1 | One new-enter fact after presence transaction; same S5 proof. Repeated join emits none. |
| 4 | server/src/game/jobs3.js:161 | 2 / 0 | One shift-paid fact at existing post-commit point before onFinished; same S5 proof. |
| 4 | server/src/game/economy.js:111 | 5 / 1 | One purchase fact after committed receipt; same S5 proof. |
| 5 | js/shared/protocol.js:226 | 2 / 0 | STATS reuse comment only; hidden EVENT/CAPS reservations already exist. C1 and wire fixture comparison preserve legacy enumerables/bytes/version. |
| 6 | js/main.js:903 | 3 / 0 | One three-line block and its own commit c3a31b5. Dynamically init, install enabled phone list and advertise CAPS.V2 on initial/already-connected/reconnected social channel. C2/C4 execute the bootstrap. |
| 7 | js/phone/apps.js:124 | 22 / 1 | Optional explicit enabled second install; list and future module mounts stay lazy. Missing module uses the exact localized pending screen; stale imports/unmount cleanup are tested. C2/C3/C5 prove original off registrations, snapshots, icons and solo flags. routes.js stays untouched. |
| 8 | js/ui/photo4.js:107, :109 | 4 / 1 | One dispatch line and pre-toBlob frozen snapshot, using rememberPhoto's photoId. C2/C6 cover disabled/null/hidden/stale/aborted paths and group retry. Existing save/download/upload/signatures are preserved. |
| 9 | docs/v2/CONTRACTS.md end; KNOWLEDGE.md end; this report | append only | `Hooks (G0b)` and `G0b (2026-11-05)` sections. Binary prefix proof preserves all original bytes, including CRLF; existing tests remain unchanged. |

The gateway validates reserved integer type 64–80, exact CAPS.V2, exactly one own target field, K1–K8 syntax and zero to eight actual signed int32 args (including sparse arrays). Invalid frames are dropped; logger/subscriber failures cannot escape. No string IDs are hashed or packed into the wire. The account test checks one complete encodeEvent byte array, no delivery to the other account or old client, and CAPS reset across attach/RESUME.

## EVENT reservation and legacy facts

Part 1's hidden codes remain: SHIFT_DONE 64, SHOP_SALE 65, TILL_FILLED 66, LOT_CHANGED 67, QUEUE_OFFER 68, SO_SEEN 69, SO_CONFIRMED 70, RELATIONSHIP_GAIN 71, STREET_START 72, STREET_END 73, REP_UPDATED 74, CUP_UPDATED 75, NEEDS_BUFF 76, SERVICE_DONE 77, FLEET_CHANGED 78, HOME_CHANGED 79, STORY_PROGRESS 80 (all `EVENT.V2_*`). They are unique u16 values disjoint from legacy own values 1–20, including hidden QUEST_CAPS/QUEST_DELTA/JOB_DELTA 17–19. CAPS.V2 is hidden value 32. PROTO_VERSION remains 1; S2C.EVENT=0x84 and STATS=0x85 are unchanged, with no codec/new opcode.

| Module / success path | Catalog fact | After-commit evidence |
|---|---|---|
| life / drink | v2.legacy.life.drink | Capture IDs/price locally, await db.tx, then emit; failed receipt/commit never reaches emit. |
| life2 / stamp | v2.legacy.life2.checkin | Capture after successful operation/receipt; emit after db.tx resolves. |
| quan / player buy | v2.legacy.quan.sale | Both wallets and receipt commit before seller fact. |
| interiors / new join | v2.legacy.interiors.enter | Presence/room/snapshot transaction resolves before emit. |
| jobs3 / finish | v2.legacy.jobs3.shift_paid | Existing paid transaction resolves before emit with account/offer/job/wage/xp. Done-contract replay returns earlier. |
| economy / buy | v2.legacy.economy.purchase | Receipt and wallet commit before purchase fact; replay returns without captured fact. |

Each module has one import and one emit, below the maximum of three sites. Five factories need a local fact/result scaffold to move emission outside transactions. S5 uses real PGlite, instruments the actual transaction boundary, throws in beforeCommit to force rollback, asserts exactly one success event and no replay/rollback/off event, and compares on/off returned objects. Payloads contain catalog IDs and integers only. No defined legacy site was skipped. The catalog provides no fishing, kite, meal, arcade or spin fact name; these extra intended paths do not invent one.

## Ledger policy and refund proof

| Source | Flag off | Flag on |
|---|---|---|
| house_buy, front_buy, shop_upgrade, fleet_buy | Nonzero safe integer ±1,500,000 | Debit down to -50,000,000; credit at most +1,500,000 |
| front_refund | Legacy ±1,500,000 | Positive credit at most +50,000,000, exact durable original purchase and canonical reference/key only |
| Every other existing source | Nonzero safe integer ±1,500,000 | Same legacy rule |

The unchanged SQL keeps balances in 0..2,000,000,000. The caller already holds the account lock; no caller is edited. `fs.readFileSync(new URL(...),'utf8')` reads the table on the first enabled v2-kind call only, not on import, not for legacy calls and not while disabled. S1 counts exactly that lazy read and tests ±1,500,000, rejected ±1,500,001/zero/fraction/NaN, four large debit kinds, accepted -50M, rejected -50,000,001, other excessive credits, insufficient funds and both wallet limits.

S2 persists `purchase:lot.k1.a:42` as the same account's -30M front_buy, then requires flow refund, exact `{lotId,purchaseKey}`, canonical positive safe serial and `refund:<purchaseKey>`. It tests exact refund once, `already:true` same-key replay, alternate key, changed amount, missing purchase/reference, other account/lot/source, extra fields, malformed serial, >50M and wrong flow. A colliding persisted refund row must have the same account/source/amount. Small refunds below 1.5M receive the same checks. A capped wallet rejects the full refund without writing a row; after capacity is available, the same canonical refund succeeds. The original durable debit and absent refund preserve the retry entitlement; G8 must keep its ownership pending settlement transactionally.

## Targeted tests, base failures and preservation evidence

`node --test tests/v2/*.test.mjs`: 90 pass, 0 fail (84 existing plus 6 new), including g0c_bindings. `node --test server/test/v2_g0b_hooks.test.js`: 5 pass, 0 fail. `client_hooks.txt`, `v2_final.txt` and `server_hooks_final_targeted.txt` retain full TAP. The exact final new files/fixtures were copied temporarily into `/work/base`, run there, then removed; its tracked tree stays clean. Base failure excerpts:

```text
not ok 1 - G0b legacy EVENT enumerables/wire, protocol version, launcher routes and STATS remain identical
not ok 2 - G0b default boot has no static v2 import and opt-in uses resolved init/accessors in one three-line main block
not ok 3 - G0b phone default registrations are unchanged; enabled apps are lazy, solo flags/icons exact, missing mounts stay pending
not ok 4 - G0b client advertises CAPS.V2 only after resolved init and reannounces after each enabled connection
not ok 5 - G0b phone imports only on mount, drops obsolete mounts, disposes once and catches missing modules
not ok 6 - G0b hp-photo-shot carries one frozen capture snapshot and accepted identity/blob; off/null/hidden/stale/retry emit none
# pass 0
# fail 6
not ok 1 - G0b ledger keeps legacy amount edges, SQL wallet bounds and disabled large-kind behaviour
not ok 2 - G0b front_refund validates durable canonical same-account lot purchase, once, with strict replay and pending cap retry
not ok 3 - G0b feature is last and disabled full FEATURES preserve routes/subscribers/timers/bytes (unset and 0)
not ok 4 - G0b enabled v2push targets one capable account or exact area; malformed frames are inert; attach resets caps
not ok 5 - G0b six legacy modules emit exactly once AFTER commit, never on replay/rollback/off; return values agree
# pass 0
# fail 5
```

Raw failure diagnostics: `client_red_base.txt`, `server_red_base.txt`; both exit 1. Static grep requested in the spec produces no matches (`static_import_grep.txt`), while `static_imports.json` compares every original static import in main/apps/photo with base. C2 additionally validates dynamic guards. C1 hard-codes the base enumerable EVENT list and PHONE_APPS/PHONE_REDIRECTS/PHONE_GROUPS snapshot. C3 runs the actual phone install against a fixture DOM; C5 resolves delayed feature imports and disposers. C6 runs the actual rendered/toBlob callback with changed avatar/camera state to prove the frozen earlier snapshot and accepted identity.

Additional exact proofs: `wire_base.json` equals `wire_final.json` for 80 legacy event fixtures and enum snapshots (SHA256 595f9b9aaae56c5e1d1d162d98c930f39efdaea2dcbe101db6bcc9623ffd4dde). `legacy_ledger_source_proof.json` hashes the original CTE/aggregate/defer body identically (7e1188da1285a3aeb633914768f654f5c83db96a6756ff158f88ae449735eb48). `preserved_ui_hold.json` proves 42 Activities/Board/chess/fishing/kite/hold/routes/registry files unchanged. Activities tabs remain “Đời sống phố / Câu cá & diều / Bàn cờ”.

## Full suites — complete comparison by test name

BASE server and FINAL server/client suites started in background during implementation. The specified npm test command ran on both trees; Node treated appended reporter flags after its test glob as test arguments, so those first server logs use the default spec format. The equivalent full final server retry puts reporter flags before the files and records TAP plus structured events. Full client commands use the required net register and concurrency=1, with a documented per-test 120s timeout to bound inherited fixture failures. Commands and exit codes are retained beside all logs. One aggregate blocking shell command waited for the complete final/retry exits and ran the comparison (`wait_all.txt`).

| Complete run | Pass | Fail | Skip | TODO | Exit |
|---|---:|---:|---:|---:|---:|
| Base server, npm test | 1426 | 2 | 16 | 0 | 1 |
| Final server, full reliable retry | 1432 | 1 | 16 | 0 | 1 |
| Base client, complete retry | 1875 | 88 | 19 | 1 | 1 |
| Final client, complete reliable retry | 1884 | 88 | 16 | 1 | 1 |

**No new failing test names and no missing old tests in either latest complete comparison.** Server adds all five new tests; client adds all six. The three other client passes correspond to base skips in N1 hold and male/female kite pose tests: supplied ignored lite assets are available in the branch but absent from the tracked base worktree. The unchanged source files are hashed in preserved_ui_hold.json. This input difference is disclosed and is not attributed to hooks.

Server retains exactly one inherited failure: `/probe answers PING, closes on anything else, enforces the per-socket limits`. Base also fails `speed: < 1 ms per message (p99), deterministic`; it passes both final runs. No production change or performance claim is based on this CPU timing difference.

Client's 88 inherited failures are listed individually in suite_diff.txt/json, grouped here: A12 clothing inputs 15; A13 originals/history/provenance fixtures 59; A3 design inputs 4; one each in act1_chess_look, d9_identity, j5_fidelity, ld_invite, ld_queue_frontage, ld_queue_server, preship_fixset and tour_overlay_policy; two in v2/migration_220. The two migration failures under the net preload are identical PGlite initialization `substring` errors on base/final. The independent required `node --test tests/v2/*.test.mjs` run still passes 90/90; these different commands are reported separately.

The first complete final server attempt reported 1414 pass, 2 fail, 16 skip: the probe failure and a native V8 abort in `test/fix1_regress.test.js` (`jit_page_->allocations_.erase(addr) == 1`). Eighteen tests in that file did not report. That initial native error is retained in server_final.txt and classified as new in the first-run comparison; it is not mislabeled inherited. The entire final server suite was then rerun unchanged and completed with all eighteen recovered tests passing, no missing tests and only the inherited probe failure (`server_final_retry.txt/jsonl`).

The first base client attempt was interrupted by the evidence watchdog incorrectly matching the top-level runner while cleaning an already-failed PGlite fixture. Both signals are retained in watchdog.jsonl and baseline_client_interruption.txt. The corrected watchdog requires exactly one child test-file argument and excludes --test runners. A complete base client retry captured exit 1; tests_base_first.* retains the interrupted attempt and is not used for acceptance. The two inherited queue fixtures report `Cannot read properties of undefined (reading 'substring')` during PGlite initialization and retain their child after failure. The corrected watchdog terminates only those already-failed children after at least 180s on both trees; every signal is recorded. These are complete test-result comparisons with fixture cleanup, not uninterrupted suite passes. Existing tests are not patched.

The original Python suite supervisors also crashed parsing the ps header (`ValueError: ELAPSED`); their tracebacks remain in base-supervisor.txt/final-supervisor.txt. The first final client suite nevertheless completed all 1989 tests and wrote a full summary, but its OS exit was not captured. That entire final client suite was repeated with a reliable supervisor: the same 1884 pass / 88 fail / 16 skip / 1 TODO, exit 1. Original complete output remains tests_final_first.* and agrees by name with the retry. No output is overwritten or claimed as an unavailable exit code.

`compare-suites.py` compares exact test name, nesting and occurrence, plus file for client structured events; skip/TODO, added/missing tests and first/retry results stay separate. Final suite_diff.txt/json contains server_first, server_retry, client and client_first comparisons. Raw logs, commands, summaries, cleanup signals and exit files are all retained. Full suites have inherited failures; they are not described as all green.

## Browser smoke and diagnostics

Exactly one Chromium 156 CPU SwiftShader session and three world navigations were used, at 640×360 with service workers blocked and local TCP ports 18260/18261/18279. No fourth load is attempted. `tools/qa/g0b_boot_smoke.mjs` reuses the box launch/entry approach, records requests, errors, phone IDs, failed assets and screenshots. These are functional observations, with no GPU/performance conclusion.

| Load | Entered / page errors / console errors | v2 requests | Screenshot |
|---|---|---|---|
| Base default | Yes / 0 / 0, no failed same-origin requests or GLBs | None | base.png |
| Branch default | **No: wait for __hp timed out after 600s** / 0 recorded / 0 recorded | None observed | None: renderer stopped responding |
| Branch ?v2=1 | Yes / 0 / 0, no failed same-origin requests or GLBs | /js/v2/registry.js; /js/phone/v2_apps.js | on.png |

Both captured images were visually inspected and show nonblank gameplay. Enabled phone IDs add exactly jobs4/shop4/fleet/house/so/album/rep/origin/npc-contacts; solo excludes rep. During the stalled default load, overlapping suites/targeted PGlite processes/Chrome hit the 6 GB cgroup limit (three OOM kills recorded in resource-events.txt). That resource incident is a limitation, not proof that the uncompleted default smoke passed. Boot result remains false in boot_smoke.json; boot_context_note.txt retains the context.

`waterbfs`: 5/5 on base and final, byte-identical raw output (`water_base.txt`, `water_final.txt`). `checkHerokit`, the pre-browser part of unchanged tools/diag.mjs, returns the identical sole inherited problem on both trees: missing `audit/herokit_keep_v1.json`; all 718 entries match, hash 7883dcf1 (`diag_base_fixture.json`, `diag_final_fixture.json`). The user explicitly permits excluding that fixture failure; no fixture is invented here. Attempts to reuse the smoke page for full live diag failed first at an adapter import URL and then at the unresponsive default renderer; actual live diag assertions did not complete. The reusable smoke tool's URL handling is corrected, but the three-load cap prevents re-execution. Full live diag is consequently unverified and is not misreported as fixture-only failure.

A host real-GPU screenshot review was requested asynchronously after hooks existed, covering default/?v2=1 launcher and photo behavior. No response has arrived. This is a remaining review handoff, not a reason to block the already-authorized commits.

## Diff, commits and handoff

Only allowlisted runtime/doc files and the six allowed new report/test/fixture/tool paths change. Existing tests, contracts outside the allowed append, API/net/codec/migration/generated/assets/dependency files are untouched. Append-only prefix hashes are in append_only_proof.json; git diff --check passes. main.js has its own commit and exactly three added lines. Per-file final numstat and name/status are recorded in diff_numstat.txt and diff_names.txt; the exact final numstat is included below.

Runtime commits: 5769755 (feature/gateway), c630a41 (ledger), 71e1008 (protocol comment/phone), c3a31b5 (main only), 2530837 (photo), 7ba626c (facts), 0216aca (strict own-area target). Each has its targeted passing validation and the required coauthor trailer. Tests/docs/tool and the draft report are committed in be392b3; this final report update is a separate commit. No squash/amend/history rewrite is used.

REL2/I1 must add `content/v2/*.json` to tools/pages_manifest.json before a public build with v2 enabled; the existing js/**/*.js row already covers JavaScript. PERF1F/X0a/X0b must rebase their main.js lines onto the dedicated three-line commit. G15/R1 must define and populate authoritative session.area membership; G8 must persist claimSerial and pending refund ownership state. Future phone packages export mount/default functions with optional disposer. Host must complete default boot/live diag and real-GPU screenshot review; CPU box timing is not a performance metric. The dedicated /work/base worktree was removed with git worktree remove --force after all comparisons; its tracked tree was clean beforehand (base_cleanup_before.txt/base_cleanup.txt). Test-only watchdogs and the browser/static servers are stopped.

## Final diff audit

`git diff --numstat noibo` (pinned supplied snapshot, only allowlisted M/A paths):

```text
9	0	KNOWLEDGE.md
186	0	docs/G0b_REPORT.md
25	0	docs/v2/CONTRACTS.md
3	0	js/main.js
22	1	js/phone/apps.js
2	0	js/shared/protocol.js
4	1	js/ui/photo4.js
5	1	server/src/game/economy.js
17	1	server/src/game/gateway.js
5	1	server/src/game/interiors.js
2	0	server/src/game/jobs3.js
5	1	server/src/game/life.js
6	2	server/src/game/life2.js
5	1	server/src/game/quan.js
25	2	server/src/game/quest3_store.js
2	0	server/src/main.js
307	0	server/test/v2_g0b_hooks.test.js
1	0	tests/v2/fixtures/g0b_phone_snapshot.mjs
48	0	tests/v2/fixtures/g0b_runtime.mjs
127	0	tests/v2/g0b_client_hooks.test.mjs
111	0	tools/qa/g0b_boot_smoke.mjs
```

The CONTRACTS/KNOWLEDGE original prefixes remain byte-identical. No routes/Activities/chess API/hold/dependency/asset/protected contract file changes are present. The main.js hunk is its own commit. Final git status is clean after the report commit; no push or deploy.

STATUS: PARTIAL: items 1–9 implemented; 90 v2 + 5 server hook tests pass; latest full suites have zero new failures / default boot and live diag incomplete, live area authority absent, real-GPU review open
