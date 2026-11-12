# NX302 — atomic refresh admission

Assigned branch: `mac/NX302`. Dispatch date: 2026-11-12. Native validation continued after local midnight on 2026-11-13. Runtime: Node v24.22.2, Darwin arm64. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX302` (`OUT` below).

## Revision and input evidence (A0)

- Pinned base for every Git comparison, contract check and selector: `fc37caa1416af6a7da853d462802d1da7e5f7213`. The local noibo ref was never used as a diff target.
- Incoming tar SHA-256: `b58185c06cea6ab6682e71810b95ddefd37ee4dca4ec56ca34cabe3c9c844680`. Its adjacent checksum matched. All seven members were checked for absolute/traversal/backslash paths and non-file/directory members before extraction into `OUT/NX302-in`; staging took 0.002 s. No repository extraction or evidence archive extraction occurred. See `input-staging.txt`.
- `verify.mjs inputs`: exit 0, `INPUTS_OK NX302 5`; the five supplied manifest hashes matched. `facts.md` and all 156 individually classified references were read before implementation. Historical attachment metadata remained context; the actual source hash matches its witness exactly.
- Base auth.js SHA-256: `2d31ad7254439b2d37832dfaaf8e62f7258f6c2e0d4a629319ac508568ba5910`.
- Final auth.js SHA-256: `f03806c629e85847b316dc75f1c56aabf912ff9c7a92bd434bc8e96a580320ca`.
- Final new-test SHA-256: `884d37da430fc4c677fbc237ca57583a3fa363790d49136a379d46a605515f40`.
- The unchanged A1 test body SHA-256 is `ea12580557091fdc9c20b4b39a3d0527c196f48d8f05cd5bc77b4a0cea41ac6f`. `witness-original.test.js` preserves the original one-test file; additional controls were appended after its red run. See `source-hashes.json`.
- Dependencies are `[]` and attachment `mergeEvidence` is `[]`. No dependency admission mark was required, synthesized or claimed; no separate owner, Gate B, voice or coast gate applies. `noibo/final_gate.log` was not supplied in this checkout. No witness invalidation was found.
- `CLAUDE.md` and the relevant auth, refresh-retention, transaction and device lessons in `KNOWLEDGE.md` were read. Those files stay read-only; the append-ready lesson is below.

## Change and TASK results

Only the existing rotation transaction in `server/src/api/auth.js` changed. It locks the account first and the refresh row second through q, rejects absent/deleted/banned accounts and absent/revoked tokens before consuming anything, and guards consumption with `expires_at > clock_timestamp()`. The database clock is evaluated after both row locks; `now()` would retain transaction-start time during a wait. A successful rotation inserts the successor and updates last_seen in the same transaction, then builds the session from the checked account row and the checked token device and rotation edge.

The complete upfront token, theft/reuse, race, expiry, fresh Supabase verification and named limiter block is byte-identical to the base. The 30-second double-submit and 14-day retention policies, newRefresh signature, rotated_from and device_id propagation remain intact. Account, token and IP limiter names, six routes, errors, metrics and access-token claims are unchanged. The bounded access-status cache and recovery, age and deletion routes are byte-identical. `source-audit.json` records these checks and all 54 read-only file hashes.

| Requirement | Behavioral evidence | Result |
| --- | --- | --- |
| Ban committed after upfront admission | First real HTTP/PGlite test requires 403 banned, unchanged old row and no successor | PASS |
| Expiry committed at the same boundary | Second real HTTP/PGlite test proves DB expiry, requires 401 unauthorized and exact committed token state | PASS |
| Account/token existence, deletion and revocation | Four real boundary controls cover deleted account, missing account, missing token and revocation without successor | PASS |
| Account-then-token locks and q-only work | Two logical pg-shaped clients use the real runTx adapter; the loser waits on account, then reads the revoked row from the winner; pool reads inside q fail the control | PASS |
| Expiry after transaction start | Deterministic DB-clock advance while the account holder is gated refuses consumption; transaction-start time would accept it | PASS |
| One winner under concurrent refresh | Both real HTTP requests reach transaction entry with the same initially live token; exactly one 200, one 409 refresh_race and one successor | PASS |
| Normal session and checked fields | Real success updates age/name/device at entry; returned account and JWT reflect checked fields, unchanged claim keys and correct device/rotated_from | PASS |
| 429 preserves the credential | Real account and token limiter controls reject without row changes, then succeed after an explicit bucket refill | PASS |
| Revoked/reused, expiry and retention policies | Real revoked/race/theft, upfront expiry/unknown/ban and 13-/15-day purge controls; existing refresh tests unchanged | PASS |
| Provider verification outside q | Upfront block unchanged; D14b fresh-verification and revocation regressions pass using local provider doubles | PASS |
| Public credential exchange and census | Same route/options and route keys; census data and enumerators unchanged | PASS; census checks pass in the completed selected run |

## Red and green evidence (A1–A2)

The first test owns a real in-memory PGlite database, all repository migrations, generated local Ed25519 keys, the real auth router and real named limiters on an ephemeral loopback HTTP port. It obtains a genuine guest refresh token, observes its active owner, and pauses entry to the next rotation transaction. A separate transaction on that same database commits the ban, completes, and releases the bounded barrier before the pending rotation enters q. There is no sleep-based scheduling, provider request, real account or shared fixture.

The unchanged production source returned 200 where 403 was required: `base-red.tap`, exit 1, 0 pass / 1 fail / 0 skip / 0 TODO. The failure is the behavioral assertion “a ban committed before rotation must prevent session issuance,” not setup, import or timeout. The identical first test body passes on the final source. `witness-green.tap` records that isolated pass; `final.tap` records all 14 new tests passing, zero failures/skips/TODO/cancellations, exit 0. Every HTTP server/database and each barrier is closed or released in finally.

An intermediate added expiry control incorrectly mocked Date.now independently of PGlite, whose WASM clock also uses the host clock. That fixture assertion failed (`coverage-first.tap`); it was corrected to use a real committed DB expiry. The separate pg-shaped clock control supplies the independent transaction-start/consumption-time check. No existing test or required refusal assertion was weakened.

## Commands and results (A0–A5)

Commands ran from the assigned worktree unless a base-comparison cwd is stated. `BASE` was exported before edits. `dl` is the supplied deadline helper with the job deadline; every long command had an explicit bound. Initial shell setup called dl before sourcing its definition (127; no check executed); the corrected input/require commands immediately passed.

| Exact command | Exit and counts | Evidence |
| --- | --- | --- |
| `dl 60 node "$INPUT/verify.mjs" inputs` | 0; five hashes | `inputs.log` |
| `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` | 0; six contracts | `requires-initial.log`, `requires-pre-report.log` |
| `dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx302_refresh_atomic.test.js` before production edits | 1; required assertion 200 != 403 | `base-red.tap`, `base-red.exit` |
| Same new-test command on final source | 0; 14 pass, zero fail/skip/TODO | `final.tap`, `final.exit` |
| `dl 1800 node "$INPUT/verify.mjs" regressions` | 0; all 36 files, 511 pass / 0 fail / 1 inherited Docker Compose skip; five syntax-only consumers pass | `regressions.log`, `regression-summary.json` |
| `dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base fc37caa1416af6a7da853d462802d1da7e5f7213 --json --no-cache` plus the supplied full=false assertion | 0; full=false, 317/1524 selected, three changed files | `selection.json` |
| `dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base fc37caa1416af6a7da853d462802d1da7e5f7213 --run --no-cache` | 124; serial run reached its 1800-second bound during census tests | `selected.log`, `selected.exit` |
| `dl 1800 python3 "$OUT/run-selected-retry.py"` runs the same native selector with `--run --no-cache --concurrency 2` | 1; 2759 pass / 15 fail / 8 inherited skips; two tracked-source prerequisites subsequently cleared | `selected-retry-command.json`, `selection-retry.json`, `selected-retry.log` |
| `dl 1800 python3 "$OUT/run-selected-final.py"` runs the selector with `--run --no-cache --concurrency 2` on committed source | 1; 2761 pass / 13 base/env failures / 8 inherited skips; all 14 new tests pass | `selected-final-command.json`, `selection-committed.json`, `selected-final.log` |
| `dl 300 node --test --test-concurrency=1 --test-timeout=240000 --test-name-pattern '^NX112: (real minor/adult cohort\|the real capture rejects an inconsistent)' server/test/nx112_u18_cohort.test.js` after the source commit | 0; both controls pass, zero skip/TODO | `final-nx112-postcommit.log`, `nx112-source-prerequisite.json` |
| `dl 120 node --test --test-concurrency=1 --test-timeout=90000 server/test/shared_codec.test.js` | 0; 13 pass, zero skip | `shared-codec.log` |
| `dl 30 node --check server/scripts/route_census.mjs` and `dl 30 node --check server/test/helpers/i1_inventory.mjs` | 0 each | Syntax-only enumeration checks |
| `dl 180 node "$INPUT/verify.mjs" final "$BASE"` on the completed report | 0; changed=3, provides=3, new_brand_hits=0 | `final-pre-go-audit.log`, `final-audit.log` |

The five mandatory consumers were only parsed by node --check through A3: `server/test/fixtures/nx49/harness.mjs`, `tests/net/fixtures/nx34a/pending_provider.mjs`, `tools/ops/cf_prepare.mjs`, `tools/qa/kf1b_shots.mjs`, `tools/qa/online_verify_browser.mjs`. No live/provider/operator invocation was used.

The required default serial invocation reached its 1800-second command bound before completing all files. A bounded rerun uses the supported selector concurrency=2 option with exactly the same 317 selected paths, retaining all tests and assertions. The retry JSON initially showed ten changed paths because the cutoff left seven generated 91-byte census PNGs in its own temporary directory. Their creation timestamps, NX102 mkdtemp source and absence of open descriptors were verified, then only that owned directory was removed (`census-timeout-temp.json`). Scope returned to the three allowed files; no shared fixture was changed.

Literal final selector result (the complete same-set rerun):

`TEST_SELECT pass=2761 fail=13 files=317 ms=1586193 skip=8`

## Selected-test base/env comparisons

Thirteen inherited cases in the completed selected run reproduce identically on the pinned base. The final committed-source selector completed all 317 selected files, with every remaining failure matched to the pinned base. `base-env-comparison.json` checks unchanged test bytes and matching error/assertion details, including the complete source-context findings in the pages failures. Each comparison is a bounded exact test or test file in the detached `OUT/base-compare` checkout at the pinned SHA, with the preinstalled dependency link. No base branch was committed and no full suite was run. After all comparisons passed, the clean auxiliary base checkout and its owned dependency link were removed; raw logs, hashes and the closure record remain (`base-checkout-close.json`).

| Test/file | Base command (after `dl`, cwd `OUT/base-compare`) | Classification / evidence |
| --- | --- | --- |
| G16a exact outputs | `180 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^G16a generator:' tests/v2/g16a_ingestion.test.mjs` | base/env; same art.json output mismatch; `base-g16a.log` |
| I1e detached fixture cleanup | `180`-second bounded native supervisor running `node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^I1e smoke timeout cleans a real detached grandchild before returning$' tests/v2/i1e_activation.test.mjs` | base/env; same ENOENT scandir /proc; `base-i1e-final.log` |
| NX07 migration 220 and G9r 240 targets | `240 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^NX07 migration scope:' tests/v2/nx07_migration_scope.test.mjs` | base/env; same Linux-only supervisor error; 1 pass / 2 fail; `base-nx07.log` |
| NX46 exact outputs | `180 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^NX46 portable ICN1-complete generation' tests/v2/nx46_so_release_metadata.test.mjs` | base/env; same art.json mismatch; `base-nx46.log` |
| NX81 allocation cancellation | `180 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^NX81 cancellation at the live allocation barrier' tests/v2/nx81_authority_fixture_lifetime.test.mjs` | base/env; same missing observed worker allocation (actual null); `base-nx81.log` |
| Two pages build/guard cases | `300 node --test --test-concurrency=1 --test-timeout=240000 --test-name-pattern '^(kế hoạch dựng từ HEAD:\|deploy_pages: giữ cổng cấm phát hành;)' tests/pages/build_pages.test.mjs` | base/env; same source-context refusal list; `base-pages.log` |
| I1a durable reopen | `180 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^I1a durable reopen across VN midnight' server/test/i1a_economy.test.js` | base/env; same missing /work fixture root; `base-i1a.log` |
| I1e internal startup cleanup | `180 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^I1e rejected options and startup timeout' server/test/i1e_internal.test.js` | base/env; same /proc task-children lookup; `base-i1e-internal.log` |
| Three NX140 fuzz/replay controls | `300 node --test --test-concurrency=1 --test-timeout=240000 --test-name-pattern '^NX140 (observes\|seeded valid sequences)' server/test/nx140_gateway_seq_fuzz.test.js` | base/env; same failed replay verification and child-rss-ceiling/resource-baseline case; `base-nx140.log` |

The initial I1e base probe reached its 180-second bound after the same /proc error (`base-i1e.log`, exit 124); the clean exact replay completed with exit 1 and one identical failure. The selected and base runs needed native cleanup of their own detached fixture processes after the Linux-only census failed. Before each signal, ancestry and cwd were verified; the timed-out base fixture also had its recorded pre-timeout ancestry, unchanged process birth identity and unique fixture descriptors rechecked. `fixture-process-audit.json`, `fixture-cleanup.json`, `fixture-orphan-cleanup.json`, and `base-i1e-final-cleanup.json` preserve ownership evidence. No process from another job was signalled, no process was chosen by name/port/SHA, and no port or files of another job were removed.

NX112 passed on the pinned base but its two controls rejected uncommitted production source in the first completed candidate run: the unchanged independentlyHashSources guard requires `git diff HEAD -- server/src js/shared content` to be empty (23 filename bytes versus zero). The isolated candidate run confirmed that exact prerequisite. The completed source and regression were committed as `acd7f32f287f094542b18786332ac7a4597d2d6f`; source bytes did not change. Both original controls then passed with zero skips/TODOs (`final-nx112-postcommit.log`). The final selector completed on that committed source; both NX112 controls passed there as well. The report is added by amendment after validation; production source blobs remain identical. No source check, fixture, assertion or allowlist was changed.

The eight inherited selected skips are recorded verbatim in `selected-skips.txt`: optional CSV input; dispatch parity checkout; unavailable container compose; disposable multi-connection database lock fixture; Windows ACL; PowerShell syntax; optional database boot; and an opt-in external verification probe. All 14 new tests have zero skips.

Comparison normalization is limited to checkout paths, per-run NX140 output-directory names and the PID in the Linux task-children path. Error causes, expected/actual values and duplicate source-context findings are retained. Raw logs preserve every diagnostic.

## Scope, contracts and reference census (A5)

The only repository writes are `server/src/api/auth.js`, `server/test/nx302_refresh_atomic.test.js`, and this report. Existing regressions, shared fixtures, migrations, packages/config/CI, game/client assets, enumerators and knowledge files remain unchanged. No route/opcode/event/error/claim/limiter/table/content/entitlement or census row was added. The existing public refresh exchange and product policies remain as dispatched.

All six Requires pass. All three Provides have behavior: register mounts the existing API, FOR UPDATE locks both owned rows in account-then-token order, and refreshAccount is the locked account used for status and session fields. `source-audit.json` records byte preservation, routes, vocabulary and all 54 read-only hashes; `final-audit.log` reports zero NEW brand findings with the current scanBrandText and validated allowlist. The completed-report audit passes with exactly three changed files, all three Provides and zero NEW brand findings (`final-audit.log`). `git diff --check` passes, all 54 read-only hashes match, and no census temporary directory remains. The final commit amendment adds this report with identical production and test blobs; commit metadata is in `commit.txt` and `commit-audit.json`.

The supplied 156 hits retain their classifications: 131 direct regression references, 19 read-only registry/enumerator references and six syntax-only hits across five consumers. Re-grep of all supplied patterns plus refreshRow, refreshAccount, both FOR UPDATE aliases and the DB-clock expiry predicate found those same 156 hits and 11 hits in the owned regression. There are zero incidental hits or edits and no incidental fixtures. Every hit is individually stored in `reference-audit.json`; the table enumerates every line under its classification and validation mode. Source-parser anchors/assertions and all existing refresh tests are preserved.

| Path | Hit lines | Classification | Validation |
| --- | --- | --- | --- |
| `server/test/account_delete.test.js` | 337 | Read-only regression | regression command |
| `server/test/age_band.test.js` | 10, 62, 69 | Read-only regression | regression command |
| `server/test/boot.test.js` | 35 | Read-only regression | regression command |
| `server/test/core_auth.test.js` | 8, 100, 105, 106, 107, 110, 111, 112, 113, 115, 116, 120 | Read-only regression | regression command |
| `server/test/d14b.test.js` | 77, 88 | Read-only regression | regression command |
| `server/test/fix1_regress.test.js` | 20 | Read-only regression | regression command |
| `server/test/fix_auth_refresh_growth.test.js` | 2, 5, 41, 92, 94, 103, 104, 106, 131, 134, 143 | Read-only regression | regression command |
| `server/test/fix_auth_refresh_growth_own.test.js` | 1, 5, 12, 45, 71, 79, 93, 102, 103, 104, 106, 108, 109, 110, 113, 125, 127, 129, 131, 150, 151, 154 | Read-only regression | regression command |
| `server/test/fixtures/nx102/adapters.json` | 60, 62, 65 | Read-only regression | read-only enumeration/hash |
| `server/test/fixtures/nx102/gaps.json` | 37, 41, 132, 136 | Read-only regression | read-only enumeration/hash |
| `server/test/fixtures/nx102/routes.json` | 83, 85, 89, 90, 91, 92 | Read-only regression | read-only enumeration/hash |
| `server/test/fixtures/nx49/harness.mjs` | 3 | Read-only regression | syntax only; no operator/network execution |
| `server/test/google.test.js` | 75 | Read-only regression | regression command |
| `server/test/nx100_shop_notices.test.js` | 19 | Read-only regression | regression command |
| `server/test/nx101_revocation.test.js` | 11, 455, 456 | Read-only regression | regression command |
| `server/test/nx170_actor_gate.test.js` | 9 | Read-only regression | regression command |
| `server/test/nx302_refresh_atomic.test.js` | 10, 87, 215, 238, 300, 304, 305, 315, 379, 433, 455 | Owned regression | A1 final.tap |
| `server/test/nxzdev_join_device.test.js` | 71, 270 | Read-only regression | regression command |
| `server/test/trust_ladder.test.js` | 169, 180 | Read-only regression | regression command |
| `tests/fixtures/nx167/run74072bc.json` | 745, 1077 | Read-only regression | read-only enumeration/hash |
| `tests/fixtures/nx89/witness.json` | 32, 1476, 1477, 1480 | Read-only regression | read-only enumeration/hash |
| `tests/ld_queue_client.test.mjs` | 28 | Read-only regression | regression command |
| `tests/net/account_gone_offline.test.mjs` | 3, 44 | Read-only regression | regression command |
| `tests/net/account_ui.test.mjs` | 137, 161, 170, 207, 227, 259, 267, 316 | Read-only regression | regression command |
| `tests/net/age_playtime_ui.test.mjs` | 141, 323, 342, 358, 434, 457 | Read-only regression | regression command |
| `tests/net/channel_ui.test.mjs` | 189 | Read-only regression | regression command |
| `tests/net/client_first_old_server.test.mjs` | 73, 90 | Read-only regression | regression command |
| `tests/net/delete_request.test.mjs` | 67, 88, 105, 125, 144, 161, 178 | Read-only regression | regression command |
| `tests/net/durtext.test.mjs` | 171 | Read-only regression | regression command |
| `tests/net/fixtures/nx34a/pending_provider.mjs` | 49 | Read-only regression | syntax only; no operator/network execution |
| `tests/net/join_error_title.test.mjs` | 2, 23, 164, 205 | Read-only regression | regression command |
| `tests/net/mounted_rejoin_spawn.test.mjs` | 186 | Read-only regression | regression command |
| `tests/net/never_live_stuck.test.mjs` | 177 | Read-only regression | regression command |
| `tests/net/nx34a_session_lifecycle.test.mjs` | 140 | Read-only regression | regression command |
| `tests/net/playtime_kick.test.mjs` | 44 | Read-only regression | regression command |
| `tests/net/proto_mismatch_direction.test.mjs` | 168 | Read-only regression | regression command |
| `tests/net/quest3_http.test.mjs` | 35 | Read-only regression | regression command |
| `tests/net/session_age.test.mjs` | 93, 118, 133, 149, 172 | Read-only regression | regression command |
| `tests/net/session_identity_race.test.mjs` | 16 | Read-only regression | regression command |
| `tests/net/session_multitab.test.mjs` | 3, 4, 5, 36, 56, 64, 67, 113, 118, 152, 163 | Read-only regression | regression command |
| `tests/net/session_stale_store_logout.test.mjs` | 5, 41, 58, 65, 68, 113, 116, 140, 141, 165 | Read-only regression | regression command |
| `tests/net/social_client.test.mjs` | 143, 190 | Read-only regression | regression command |
| `tests/net/takeover_rejoin_snap.test.mjs` | 181 | Read-only regression | regression command |
| `tools/ops/cf_prepare.mjs` | 53 | Read-only regression | syntax only; no operator/network execution |
| `tools/qa/kf1b_shots.mjs` | 298 | Read-only regression | syntax only; no operator/network execution |
| `tools/qa/online_verify_browser.mjs` | 24, 49 | Read-only regression | syntax only; no operator/network execution |

## Limits

Real PGlite supplies migrations, SQL, refusal/rollback and HTTP evidence. The locking control uses logical pg-shaped clients through real runTx; it is not a live multi-connection PostgreSQL test. There is no production, deploy, release, external-provider, real-account, browser, GPU or benchmark claim. No dependency installation/download, push, deployment or server restart was performed. No child agents were used.

## NX302 (2026-11-12)

Recheck local account and token truth under the same locks that guard refresh consumption. Lock account before token, evaluate database expiry at consumption after waits, keep fresh external identity verification outside q, and return the checked fields. A real PGlite regression must pause before transaction entry so the competing commit can complete without deadlock. Capture regressions that require source to equal HEAD must run after the completed source is committed. Avoid globally mocking Date.now to skew only the application clock: PGlite also uses the host clock; use a real committed expiry and a separate deterministic pg-shaped clock control.

STATUS: GO
