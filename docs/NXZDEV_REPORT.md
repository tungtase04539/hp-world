# NXZDEV — session device key at join

Dispatch/base SHA: `035d67210994afca29102a395f91e555deeb83d7`. Code/test source SHA: `813ab4ffddd8b6af774687541c7b5ca0d6595930`. Branch: `mac/NXZDEV`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXZDEV` (called `$OUT` below). The local `noibo` ref was never used as a diff target.

`readDeviceKey` performs one parameterized SELECT of the latest non-revoked refresh token, ordered by `created_at DESC`. Core SQL `convert_to` → `sha256(bytea)` → `encode(...,'hex')` produces the same lowercase SHA-256 key as shop4, without returning the raw device ID to Node. Missing/null/empty device values return null. No expiry filter was added, matching shop4. No schema, input, identifier collection or dependency changed.

The composition owns a WeakMap from Session to its single pending promise. Join, pre-READY readers and the one-time active-session sweep share it. During server registration the sweep waits for the existing start event, preserving lazy host-service access; a composition added to a running app primes immediately. Success assigns the key once; a DB rejection assigns null and emits only `i1_device_key_read_failed`. The async authority waits, then checks that the account still resolves to the same Session. Takeover/RESUME preserve the value; a new Session reads again. Its listeners are removed through `onStop`.

## Reader census and R1–R5 evidence

`readers_base.txt` contains 72 hits; `readers_final.txt` contains 82. `readers_map.tsv` maps every individual hit, including auth producers and schema definitions; `readers_summary.json` supplies counts. The ten additional hits are confined to the new SQL reader (3) and the R1 import/guards/assignment/diagnostic/async reader (net +7). They introduce no additional device source or public consumer.

```bash
git grep -n -E "deviceId|device_id|deviceKey|device_key|deviceIdOf" "$BASE" -- server/src js/shared > "$OUT/readers_base.txt"
git grep -n -E "deviceId|device_id|deviceKey|device_key|deviceIdOf" -- server/src js/shared > "$OUT/readers_final.txt"
```

| Reader | Base evidence | Final evidence |
|---|---|---|
| R1 — integration/jobs.js | Real guest/WS joins leave `session.deviceId` undefined and the synchronous authority returns null (`base-red.tap`). | Real join equals the independently computed SHA-256 key; same-device accounts share it, another device differs. Pre-READY/concurrent reads wait; a departed Session cannot satisfy an old reader (`final.tap`). |
| R2 — jobs4/port.js | R1 null maps to null in the unchanged `deviceOf` and member INSERTs (base source census; this is source-derived, not a separate base-row measurement). | Real HTTP create/join/start commits three non-null keys, each equal to SHA-256 of R1: the same-device pair is equal and the third differs. No additional join reads. |
| R3 — jobs4/service_tour.js | R1 null likewise maps to null in its unchanged reader/writer (base source census). | Real tour create/join commits two distinct, non-null second hashes matching R1. Tour coverage was measured, not deferred. |
| R4 — jobs4/groups.js | `api/jobs4.js` supplies no `deviceIdOf`; the optional read yields null. | A real `/v1/jobs4/group/create` commits a member with null `device_key` even while its live Session has the correct key. This is the explicitly reserved NX176 follow-up. |
| R5 — ship_settle/econ/host | Unknown device evidence cannot contribute a real-device count; this follows from R1 null and the unchanged evidence filters. | Port/tour supply the existing second hash. The required neighbour tests verify distinct/shared/unknown devices, NPC exclusion and actual per-member settlement. The new WS test also verifies the real NPC filler and withdrawn/takenOver role expose null account/device identity. |

Takeover of a role does not erase the former human's live Session key. Public NPC/takenOver roles expose no device key; existing settlement marks/excludes them as NPC evidence. No new payout logic was added.

| Census source / classification | Base hits | Final hits |
|---|---:|---:|
| js/shared/v2/econ.js / R5 | 2 | 2 |
| js/shared/v2/jobs/host.js / R5 | 1 | 1 |
| js/shared/v2/jobs/port/ship_settle.js / R5 | 3 | 3 |
| js/shared/v2/own.js / session-independent (consumer, auth producer or schema) | 4 | 4 |
| server/src/api/auth.js / session-independent (consumer, auth producer or schema) | 18 | 18 |
| server/src/api/google.js / session-independent (consumer, auth producer or schema) | 6 | 6 |
| server/src/api/supabase.js / session-independent (consumer, auth producer or schema) | 2 | 2 |
| server/src/db/migrations/001_base.sql / session-independent (consumer, auth producer or schema) | 1 | 1 |
| server/src/db/migrations/221_jobs4.sql / session-independent (consumer, auth producer or schema) | 1 | 1 |
| server/src/db/migrations/223_shop4.sql / session-independent (consumer, auth producer or schema) | 2 | 2 |
| server/src/db/migrations/238_jobs4_port.sql / session-independent (consumer, auth producer or schema) | 1 | 1 |
| server/src/game/jobs4/groups.js / R4 | 6 | 6 |
| server/src/game/jobs4/port.js / R2 | 8 | 8 |
| server/src/game/jobs4/service_tour.js / R3 | 9 | 9 |
| server/src/game/rep_boards.js / session-independent (consumer, auth producer or schema) | 1 | 1 |
| server/src/game/services.js / session-independent (consumer, auth producer or schema) | 1 | 1 |
| server/src/game/shop4.js / session-independent (consumer, auth producer or schema) | 4 | 4 |
| server/src/game/v2/integration/device_key.js / R1 source | 0 | 3 |
| server/src/game/v2/integration/jobs.js / R1 | 1 | 8 |
| server/src/game/v2/service_tour_g11.js / session-independent (consumer, auth producer or schema) | 1 | 1 |

The session-independent hits remain unchanged: own.js/shop4 ownership, services, service_tour_g11 and rep_boards consumers; auth/google/supabase refresh-token producers; and the existing migration definitions. No reader hit is left unclassified.

R4 follow-up: **After NX176 merges, add the composition's async `deviceIdOf` to the authority in `server/src/api/jobs4.js`.** That file remains unchanged here.

## Join SQL counts and privacy

The test wraps the real DB's `one` method and counts only the latest non-revoked refresh-token SELECT; it never replaces the authority or creates fake Sessions. Ranks, saved spawn, party and a legal job-clock window are seeded before the test body. Normal FEATURES, `bootTestServer`/`testConfig`, `whenI1Ready`, real guest/join HTTP, and core_util `guest`/`connectPlayer` HELLO/READY are used.

| Situation | New SQL statements |
|---|---:|
| First join of each ordinary Session | 1 |
| Same-device second account / distinct-device third account | 1 each |
| Takeover and RESUME of the leader | 0 additional |
| Reader before READY, followed by READY | 1 total |
| Delayed join, concurrent readers and duplicate join announcement | 1 total |
| Three successive Sessions after full leaves | 3 total |
| Only refresh token revoked / injected DB rejection | 1 each, stable null |
| Authority lookup with no live Session / NPC identity | 0 |
| Already-active real Session when a composition is created | 1 |

Separate reader checks cover latest-token ordering, revocation fallback and no token. Raw guest device IDs and their first SHA-256 session keys are absent from all captured WS bytes (including WELCOME/SNAPSHOT), `/healthz`, the exposed `/admin/api/live`, `/metrics`, and the real captured server logs through shutdown. Port/tour retain their existing second-hash writes. No actual device or session key is included in this report or the evidence summaries.

## Commands and results

All long commands used the requested `dl` deadline helper. `BASE` was captured before edits; the fail-on-base runs temporarily restored only jobs.js from the pinned base and restored the delivered source afterward. The new helper is unreferenced by that base implementation. The final regression file is byte-identical in base and final runs: SHA-256 `19bc84c6d1413a2ff1d2d546207bc05c59c4dca6a3d8022feb039a5d2065bfd9`.

| Gate | Command | Exit / evidence |
|---|---|---|
| A0 base census | Base grep command above | 0; `readers_base.txt` |
| A0 final census | Same grep on the staged final tree, without a revision argument | 0; `readers_final.txt`, complete line map |
| A1 exact requested command | `dl 420 node --test --test-concurrency=1 server/test/nxzdev_join_device.test.js` | 0; 13/13, no skip/TODO; `final-default.txt` |
| A1 native TAP format | Same file with `--test-reporter=tap` | Base 1: missing session device key, 2 failing cases; final 0: 13/13, about 4.1 s; `base-red.tap`, `final.tap` |
| A2 | `dl 1200 node --test --test-concurrency=1 server/test/jobs4_port_service.test.js server/test/jobs4_service_tour.test.js server/test/jobs4_groups.test.js server/test/i1b_providers.test.js` | 0; 56/56, no skip/TODO; `neighbours.tap` |
| A3 | `dl 600 node server/bots/v2_scenarios.mjs --smoke --actors 4 --seconds 15 --warmup-seconds 2 --v2 1 --seed 1931 --run-id nxzdev_smoke --out "$OUT/smoke.jsonl"` | 0; 4/4 connected, reconciliationOk=true, zero server/bot/decode/connect errors; `smoke-summary.json`, `smoke.jsonl` |
| A4 selection | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 035d67210994afca29102a395f91e555deeb83d7 --json --no-cache` | 0; `full=false`, 285/1428 files; `selection.json` |
| A4 requested run | `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 035d67210994afca29102a395f91e555deeb83d7 --run --no-cache` | 124 on both attempts before the aggregate; four non-server groups completed. `selector-first.log`, `selector.log` |
| A4 exact server continuation | `dl 1800 node "$OUT/run_selected_server.mjs"` | 1; 75 proven base/env cases in this partition, no candidate failure; `selector-server.log`, `server-continuation.json` |
| A5 brands | `dl 300 node tools/ci_brand_grep.mjs --json` | 0; no changed-file hits; `brand.json`, `brand-summary.json` |
| A5 contracts | `dl 30 node "$OUT/check_contracts.mjs"` | 0; `contracts.json` |
| A5 scope | `git diff --stat "$BASE"`, changed/untracked-path audit, `git diff --check "$BASE"` | 0; `scope-stat.txt`, `scope.json` |

The continuation calls the official selector's unmodified `runTests` export with exactly the 210 server paths from the original `full=false` selection. The other 75 selected paths completed in the four original non-server groups. The CLI file-list variant would have expanded scope and was rejected before execution. No test or selector implementation was changed.

Computed coverage totals from the native group results: 285 / 285 selected files; 2421 pass, 80 base/env failures, 6 skipped. These totals are separate from the literal partition marker below.

Literal selector result for the completed server partition:

```text
TEST_SELECT pass=1582 fail=75 files=210 ms=1714095 skip=4
```

All 285 originally selected paths are covered across the completed groups; `selector-validation.json` checks the union with zero missing or added paths. The full suite was never run. Smoke is functional evidence only; browser/GPU/diag measurements are not applicable to this server change.

## Selected failures on the Mac

The first selector attempt reached its 2400-second wrapper deadline. Its log is preserved as `selector-first.log`. Bounded exact-case comparisons found 81 identical observed base/final failures (80 occur in the completed selected coverage). Source locations, failure types, codes and error text are compared in `base-env.json`; normalization is limited to fresh UUIDs, the Linux task PID and the generated NX140 evidence-directory name. No assertion or actual failure classification is changed.

| Existing selected file | Cases reproduced | Base and final evidence |
|---|---:|---|
| tests/v2/i1e_activation.test.mjs | 1 | i1e-base-exact.tap / i1e-final-clean.tap |
| tests/v2/nx07_migration_scope.test.mjs | 2 | nx07-base-exact.tap / nx07-final-exact.tap |
| tests/pages/build_pages.test.mjs | 2 | pages-base-exact.tap / pages-final-exact.tap |
| server/test/anticheat_review.test.js | 1 | tour-stamp-base-exact.tap / tour-stamp-final-exact.tap |
| server/test/i1a_economy.test.js | 1 | i1a-reopen-base-exact.tap / i1a-reopen-final-exact.tap |
| server/test/i1e_internal.test.js | 1 | i1e-internal-base-exact.tap / i1e-internal-final-exact.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | nx140-base-exact.tap / nx140-final-exact.tap |
| server/test/nx143_event_relationship.test.js | 7 | nx143-base-exact.tap / nx143-final-exact.tap |
| server/test/nx144_gift.test.js | 47 | nx144-base-exact.tap / nx144-final-exact.tap |
| server/test/nx145_world_buy_relationship.test.js | 12 | nx145-base-exact.tap / nx145-final-exact.tap |
| server/test/nx90_claim_relationship.test.js | 4 | nx90-base-exact.tap / nx90-final-exact.tap |

These are classified as **base/env** under the Mac test rule. Causes include Linux-only /proc and /work fixtures, NX140 resource supervision, existing publication/source-context refusals, and unchanged NPC/TOUR service-unavailable fixtures. Their full case names and signatures are retained in the JSON.

One candidate-owned boot-order failure was fixed: the active-session sweep now waits for start during registration; the existing NX94 boot file passes 5/5. Two NX112 fingerprint failures were validation setup: they required committed source bytes. The clean committed retry passes both NX112 cases and the corrected NX94 case; see selector-validation.json. The first-attempt 83 failing names are retained separately; the three resolved cases are not labeled base/env.

The unchanged I1e /proc cleanup test left its synthetic Node parent/grandchild alive after failure. Only those owned fixtures were terminated after the failure was recorded (process-cleanup.json); the retry observer records equivalent bounded cleanup in selector-cleanup.json. No test source, assertion or platform gate was altered.

The final continuation also exposed NX140 asynchronous-handler rejection at the same assertion on base and final. Its two native TAP files are nx140-async-base-exact.tap and nx140-async-final-exact.tap; only duration fields differ. A previously observed synchronous probe passed this continuation, so the combined current failure count remains 80.

The first development attempt waited for V2 readiness with an unsupported config override and timed out before the assertion; it is retained as `setup-invalid.tap` and is excluded from red evidence. Valid base-red runs fail on missing deviceId, not setup, timeout, skip or TODO. No assertion was weakened.

## Contracts, scope and final review

All 15 source REQUIRES match the pinned entry source. Fourteen remain verbatim in the final tree. TASK 3 explicitly replaces the old synchronous R1 shape with the required async reader; TASK 2 intentionally supersedes the admission REQUIRES_NOT for `player:join`. The final reader preserves the specified same-Session check and null semantics. No obsolete-shape comment or dead code was added to imitate an admission gate. Trusted depsd owns the external admission-log gates; no marker was synthesized or edited.

All four Provides regexes pass: exported `readDeviceKey`, join listener, async `deviceIdOf`, and the report STATUS line. Behavior is covered by the real integration regression and the required neighbours. Only the four WRITE_SET files changed. Gateway/session/auth/shop4, api/jobs4 and its port/tour implementations, shared rules, migrations, content, locks, other tests and KNOWLEDGE remain unchanged. No install, download, push, release or deployment occurred. Selected publication guard tests used their existing offline stub/dry-run fixture.

Final checklist: `$OUT/self_review.md`, mapping every TASK and A0–A5 item to commands and evidence. All deliverable checks pass; the proven base/env cases are listed above under the Mac test rule.

## NXZDEV (2026-11-12)

- Refresh tokens are the shared-device source: a second guest with the same device may have no device identity row because provider+subject is unique. Match shop4's latest non-revoked token and SHA-256 semantics; do not introduce another fingerprint source.
- Hydration belongs to a Session's lifetime. A WeakMap promise joins READY, early readers and active-session catch-up; authority readers must await it and recheck the Session identity. Takeover/RESUME reuse it; a full leave starts a new lifetime.
- Keep the first hash server-internal and retain the existing mixed-job second hash. Log only a fixed failure code and verify real WS, health/admin/metrics and shutdown log bytes. Ordinary groups need their own authority wiring after NX176.

STATUS: GO
