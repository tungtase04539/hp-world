# NX310 telemetry retention validation

Pinned source/dispatch base: `8b0582a2dd42baa7c1a55cef11fee1535734f31a`; implementation branch: `mac/NX310`.
Validation ran with Node v24.22.2 on darwin/arm64. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX310`.

## Change and behavior

`register` still provides the existing telemetry service. Its `purge(days)` now rejects non-positive, fractional, unsafe, non-finite or non-number retention with `400 bad_request` before reading the clock or issuing SQL. Omitted and explicit `undefined` still mean 180 days.
The supplied clock must be a finite, representable numeric time. The raw cutoff and its Vietnam day must be representable before SQL. Date overflow and days before the SQL DATE range reject without querying. Valid long overrides remain supported, including BC and expanded AD years; those dates need SQL-compatible formatting because the shared helper takes only ten ISO characters. There is no new retention policy value, setting or public option.
The comparison remains `day < cutoff`. Constants, bucket/validation code, extra-key compatibility, anonymous boot route, disabled 404/enabled 204 behavior, limiter name/rate and six-hour managed timer remain unchanged. Validation errors contain only the fixed error code. The timer control verifies that rejected clock data does not reach errors or logs.

Only `server/src/api/telemetry.js` is production-writable and changed. No route, opcode, schema, table, admin API, content, flag, entitlement or owner-number change. No incidental file/fixture edits; existing tests and enumerators remain read-only. Project gameplay and publication policies are unaffected.

Production and new regression bytes were frozen at 2026-11-12T17:32:12.726Z, before the T+55 feature stop, and their hashes remained unchanged during verification (`features-frozen.json`).

## A0: inputs, provenance and contracts

- Input tar SHA-256: `5600be390a5254e92c3ded9c5d929546c32448930c712241493b2e21f50128ec`.
- Adjacent checksum-file SHA-256: `62a3ba38f24bc7cd38b9242f55a4a8e6b1701293007e4ad2630f26ff163279ac`.
- Staging verified the digest and inspected every member before extraction under a 60-second deadline. Only directories and regular relative files were accepted; absolute/traversal/link members were rejected. No evidence archive was extracted.
- `facts.md` and `references.json` were read before reference searches. Their historical provenance names a different commit, but the attachment source hash exactly matches the pinned dispatch base. All base comparisons and diffs against dispatch use the pinned SHA; the stale local ref is never used.
- Admission is dispatcher-owned; dependencies are empty and there is no owner/Gate B/voice/coast gate. No local `noibo/final_gate.log` or `DEPS_OK` value was supplied. No admission marks were created or synthesized.
- `inputs`: exit 0, `INPUTS_OK NX310 5`; `requires`: exit 0, `REQUIRES_OK NX310 5`. Current source also passes all five Requires and both Provides (`current-contracts.json`).

| Source | SHA-256 |
| --- | --- |
| Base telemetry source | `56b465d8b9f76e9a9ffd379ee8222fd317450888b7c7ba237713f612a73b65ac` |
| Final telemetry source | `147592f15a2be50d20107bf652d9b13d7a5560e6f5e75a41174d223936933705` |
| New regression source | `47996cbaa83e3687faca0ab46796ddaa96f70f6dfa76ad180d72693aa3996127` |

Verified input member hashes (`MANIFEST.json`):

| Member | SHA-256 |
| --- | --- |
| `deadline.mjs` | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| `facts.md` | `0e4734e9dc523b82bc3fb54d713e4fcaa27ed1db64f144bc6c625d244dd038a2` |
| `package.json` | `31664e79f67110a77d8f2f8c8ab94e328a1ec9fd6e88163a5f57920e12b6e60d` |
| `references.json` | `c6ad4349f03d08f1d2c37ed363e4a463ce680116b26003a81e8422b401ae9246` |
| `verify.mjs` | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

## A1–A3: red witness and deterministic controls

The new test was written first. Before changing production, the single witness captured `register`’s provided service with a tiny SQL recorder, called `purge(-1)`, and required a 400 rejection plus zero SQL. Base-red exit 1: 0 pass / 1 fail / 0 skip / 0 TODO, solely `Missing expected rejection`. The recorder captured `DELETE FROM boot_stats WHERE day < $1::date` with cutoff `2026-11-11`, proving the destructive one-day coercion.
The exact witness body remains in the final test and passes with an empty recorder. Final new-file result: exit 0, 50 pass / 0 fail / 0 skip / 0 TODO. Evidence: `base-red.tap`, `production-unchanged-before-red.log`, `base-red-witness.js`, `final.tap`, `readonly-and-witness.json`.

| Required control | Evidence/result |
| --- | --- |
| Invalid retention domains | Numbers/strings/null/objects/arrays/boxed values/booleans/functions/symbol/bigint; 400 and zero SQL; no coercion or clock reads |
| Invalid server time | Undefined/null/non-finite/string/object/Date/bigint/symbol/out-of-Date-range; 400 and zero SQL |
| Arithmetic overflow | Safe integer retention whose millisecond product exceeds Date range; raw cutoff below Date range despite a valid VN shift; SQL DATE underflow; zero SQL |
| Real aggregate rows | Real in-memory PGlite uses only the existing boot_stats migration and self-made aggregate rows; one day older deletes, exact cutoff and newer survive with all counts/keys unchanged |
| Default and overrides | Omitted, undefined and explicit 180 match; valid 7-day override preserves old behavior; long BC/AD overrides and first SQL DATE work |
| Rejection leaves data intact | Every seeded aggregate remains, including very old rows; purge issues no query |
| VN midnight | Injected app.nowMs at 16:59:59.999Z retains May 16; at 17:00:00.000Z the cutoff advances to May 17 |
| Timer/privacy | Lifecycle-owned six-hour boot_stats_purge uses 180 days; success logs only deleted count; invalid clock logs fixed bad_request without fixture data |
| Cleanup | Every new real DB closes in finally; no new child, server, stream or real timer is created |
| Existing regressions | telemetry.test.js: 13 pass; script_hygiene.test.mjs: 87 pass; 0 fail/skip/TODO; both unchanged |
| Consumers/syntax | Attachment syntaxOnly list is empty. Production and new test parse with node --check, exit 0 |

Exact acceptance commands (all invoked at repository root through `dl`, with pipefail and captured exits):

```bash
dl 60 node "$INPUT/verify.mjs" inputs
dl 120 node "$INPUT/verify.mjs" requires "$BASE"
dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx310_telemetry_retention.test.js 2>&1 | tee "$OUT/base-red.tap"
dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx310_telemetry_retention.test.js 2>&1 | tee "$OUT/final.tap"
dl 1800 node "$INPUT/verify.mjs" regressions 2>&1 | tee "$OUT/regressions.log"
```

## A4: selected tests and failure accounting

`selection.json`: `full=false`, 198 selected of 1526. Both selections contain the identical ordered file list. The graph was computed after code/tests and before the report. No full suite or selected-test removal was used.
The exact first --run command hit its 1800-second deadline before completing the long server group (exit 124; selected-attempt1.log / selected-attempt1.exit). It has no final TEST_SELECT line. Its original shell lineage and every live descendant cwd were checked before the supplied timeout fired (selected-attempt1-predeadline-ownership.json). The complete retry keeps the same 198 files and assertions, uses a private TMPDIR under OUT, and runs two test files at a time. This changes only invocation concurrency; no CI/config/source check was weakened.

```bash
dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --json --no-cache > "$OUT/selection.json"
dl 30 node --input-type=module -e 'import fs from "node:fs"; const j=JSON.parse(fs.readFileSync(process.env.OUT+"/selection.json","utf8")); if(j.full!==false)throw Error("full_suite_forbidden");'
dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --run --no-cache 2>&1 | tee "$OUT/selected.log"
# After the bounded first attempt ended, its log/exit were renamed selected-attempt1.log/.exit.
export TMPDIR="$OUT/selected-tmp"
dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --run --no-cache --concurrency 2 2>&1 | tee "$OUT/selected.log"
```

Literal result (exit 1):

```text
TEST_SELECT pass=1644 fail=10 files=198 ms=1471948 skip=6
```

The complete retry reported ten failures: eight match the pinned base (base/env). The other two are the NX112 clean-commit guards and pass after the local code commit. The initial-only NX106 scratch snapshot race is separately reproduced and documented below.

The following failures across the bounded attempts are classified individually. Exact test comparisons use an isolated checkout of the pinned base, the preinstalled dependencies, bounded name-filtered commands, and unchanged test files. The scratch snapshot failure belongs to the first shared-TMPDIR attempt; private controls pass. The two NX112 failures were clean-commit preconditions, resolved by committing the already-verified code and rerunning both unchanged cases. Runtime and regression bytes did not change. Raw selector results remain in the logs.

| File / case | Classification and evidence |
| --- | --- |
| `tests/v2/g16a_ingestion.test.mjs` — G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | **base/env**: Pre-existing generated content/v2/so16/art.json byte mismatch. Evidence: base-exact-v2.log; final-exact-v2.log |
| `tests/v2/i1e_activation.test.mjs` — I1e smoke timeout cleans a real detached grandchild before returning | **base/env**: ENOENT scandir /proc on darwin; verified owned-fixture cleanup was needed after the already-reported failure. Evidence: base-exact-v2.log; final-exact-v2.log; owned-fixture-cleanup.jsonl |
| `tests/v2/nx46_so_release_metadata.test.mjs` — NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | **base/env**: Same pre-existing generated art.json byte mismatch. Evidence: base-exact-nx46.log; final-exact-nx46.log |
| `tests/pages/build_pages.test.mjs` — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | **base/env**: Identical pre-existing source-context parser refusals. Evidence: base-exact-pages.log; final-exact-pages.log |
| `tests/pages/build_pages.test.mjs` — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | **base/env**: Stub-only dry-run has identical build refusals and exit mismatch; no account/provider/deployment used. Evidence: base-exact-pages.log; final-exact-pages.log |
| `tests/pages/build_pages.test.mjs` — NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals | **base/env**: Initial shared-TMPDIR snapshot sees an arriving unrelated catalog directory. Private-directory exact controls both pass; a deterministic owned concurrent arrival reproduces the identical assertion/location and 2-versus-1 catalog counts on base and final. Evidence: selected-attempt1.log; base-exact-pages.log; final-exact-pages.log; nx106-scratch-probe.json; nx106-fingerprints.json; base-nx106-scratch.log; final-nx106-scratch.log |
| `server/test/i1e_internal.test.js` — I1e rejected options and startup timeout leave no generated fixture or child | **base/env**: ENOENT opening /proc/self/task/<PID>/children before startup; identical after normalizing only the process ID. Evidence: base-exact-i1e-internal.log; final-exact-i1e-internal.log |
| `server/test/nx140_gateway_seq_fuzz.test.js` — NX140 observes a swallowed synchronous handler throw | **base/env**: The minimizedReplay.verified assertion is false on both unchanged base and final source, at the same test location; the injected fault is observed but its minimized replay is not verified. Evidence: base-exact-nx140.log; final-exact-nx140.log |
| `server/test/nx140_gateway_seq_fuzz.test.js` — NX140 observes an asynchronous handler rejection | **base/env**: The minimizedReplay.verified assertion is false on both unchanged base and final source, at the same test location; the injected fault is observed but its minimized replay is not verified. Evidence: base-exact-nx140.log; final-exact-nx140.log |
| `server/test/nx112_u18_cohort.test.js` — NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight | **resolved after local commit**: The precommit source-to-HEAD guard reported 28 versus 0 bytes of changed-path output. The unchanged test passes on base and after committing the finished runtime/test bytes (2/0/0 in each exact replay); no production or regression bytes changed. Evidence: selected.log; base-exact-nx112.log; final-exact-nx112.log; code-commit.log; nx112-postcommit.json |
| `server/test/nx112_u18_cohort.test.js` — NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows | **resolved after local commit**: The precommit source-to-HEAD guard reported 28 versus 0 bytes of changed-path output. The unchanged test passes on base and after committing the finished runtime/test bytes (2/0/0 in each exact replay); no production or regression bytes changed. Evidence: selected.log; base-exact-nx112.log; final-exact-nx112.log; code-commit.log; nx112-postcommit.json |

Exact replay commands, exits and failure fingerprints: `comparison-commands.json`, `base-comparisons.json` and the referenced base/final logs. Only root paths, elapsed times, the PID in the /proc children path, and documented random scratch suffixes are normalized where relevant; error type, assertion, source location and expected/actual behavior are retained. NX106 retains the actual/expected catalog counts and subset relationship in nx106-fingerprints.json.
The /proc failure left synthetic fixtures running after the test had already failed. Cleanup signaled only verified descendants of this job’s original shells whose cwd was inside this checkout or this job’s output tree. Per-signal ancestry/cwd checks are in `owned-fixture-cleanup.jsonl`; no unrelated process was signaled. The test was retained as failed and the selected run continued. A bounded PID-file observer could not see the fixture after its existing test hook removed that directory; stdout-file-descriptor ownership provided the independent verification used for cleanup.

Inherited skips (none are in the new regression):

- ﹣ attached inputs and recorded CSV hash, when explicitly enabled (0.124291ms) # R0_OV not set
- ﹣ G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) (0.33625ms) # ENV: supply G5G_BASE dispatch checkout for source parity
- ﹣ J2F [pg]: a ban committed while the final account lock waits must be observed (0.402167ms) # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- ﹣ D3 ACL script restricts only a disposable synthetic file to its current owner (0.489959ms) # SKIP
- ﹣ ops scripts parse in Windows PowerShell 5.1 (0.082292ms) # SKIP
- ﹣ [pg] boot with DB_URL: migrations, /healthz, PING/PONG (0.321541ms) # TEST_DB_URL not set (run npm run test:pg)

## References and incidental findings

The three attachment hits remain unchanged: routes.json:186 and telemetry.test.js:13,107 are Read-only regressions (enumeration/hash and A3 execution respectively). The broader search also covers the distinct added cutoff identifiers, validation form, service calls and date strings. Every hit is classified below by exact file and line; complete text/search provenance is in `grep-classifications.json`.

| Classification | File | Individual matching lines |
| --- | --- | --- |
| Incidental | `server/test/account_delete.test.js` | 368 |
| Incidental | `server/test/admin_dot0.test.js` | 78, 80 |
| Incidental | `server/test/admin_dot1.test.js` | 64, 127 |
| Incidental | `server/test/club_tournaments.test.js` | 61 |
| Incidental | `server/test/clubs.test.js` | 98 |
| Incidental | `server/test/content4.test.js` | 33 |
| Incidental | `server/test/core_auth.test.js` | 81 |
| Incidental | `server/test/economy.test.js` | 45 |
| Incidental | `server/test/g18_origin.test.js` | 214 |
| Incidental | `server/test/g5_running_parity.test.js` | 60 |
| Incidental | `server/test/google.test.js` | 144, 148 |
| Incidental | `server/test/interiors.test.js` | 14 |
| Incidental | `server/test/jobs4_groups.test.js` | 26, 30 |
| Incidental | `server/test/nx103_garden_chess.test.js` | 128, 129 |
| Incidental | `server/test/nx176_jobs_limits.test.js` | 250 |
| Incidental | `server/test/nx231_fleet_rank.test.js` | 163 |
| Incidental | `server/test/nx91_eat.test.js` | 256 |
| Incidental | `server/test/nx91_solo.test.js` | 35 |
| Incidental | `server/test/nx93_repair.test.js` | 473 |
| Incidental | `server/test/nx95_work.test.js` | 344, 345 |
| Incidental | `server/test/nxwg_work.test.js` | 157, 263 |
| Incidental | `server/test/quan.test.js` | 20, 26, 114 |
| Incidental | `server/test/quest3_engine.test.js` | 47, 88 |
| Incidental | `server/test/resident.test.js` | 23, 24 |
| Incidental | `server/test/tutorial3_ride.test.js` | 42, 63 |
| Incidental | `tests/ld_feedback.test.mjs` | 33 |
| Incidental | `tests/net/delete_request.test.mjs` | 164 |
| Incidental | `tests/v2/g18b_solo.test.mjs` | 57 |
| Incidental | `tests/v2/g2_solo.test.mjs` | 40 |
| Incidental | `tests/v2/g3f_shift.test.mjs` | 31 |
| Incidental | `tests/v2/g3h_solo.test.mjs` | 101 |
| Incidental | `tests/v2/g6g_solo.test.mjs` | 106, 107, 110 |
| Incidental | `tests/v2/g7_rules.test.mjs` | 107 |
| Incidental | `tests/v2/g9_fleet.test.mjs` | 64, 66, 68 |
| Incidental | `tests/v2/g9r_parity.test.mjs` | 71 |
| Incidental | `tests/v2/nx02_service_records.test.mjs` | 314, 360, 363 |
| Incidental | `tests/v2/nx53a_shop_room.test.mjs` | 233, 234 |
| Incidental | `tools/econ/sim.mjs` | 40 |
| New regression (WRITE_SET) | `server/test/nx310_telemetry_retention.test.js` | 4, 9, 26, 35, 68, 85, 94, 99, 109, 141, 151, 173, 186, 190, 214, 216, 240, 252, 254 |
| Read-only regression | `server/test/fixtures/nx102/routes.json` | 186 |
| Read-only regression | `server/test/nx102_route_census.test.js` | 140 |
| Read-only regression | `server/test/telemetry.test.js` | 13, 61, 74, 107, 140 |

Total: 83 individually classified hits ({'Incidental': 57, 'New regression (WRITE_SET)': 19, 'Read-only regression': 7}). Incidental hits are unrelated existing error assertions or independent economy validation, all read-only; no consumer repair or incidental fixture edit was needed. Purge-local variables have no external callers. No route/parser anchor or existing assertion was removed or weakened.

## A5: scope, contracts, census and brands

- Final audit: PASS; detailed official output is `final-audit.log`. Supplemental structural/hash audit: PASS (`scope-audit.json`).
- Requires 5/5 and Provides 2/2 match current source. Named behavior is covered by the service capture, invalid-input controls, real aggregate deletes, and unchanged existing HTTP tests; matching text is not the sole evidence.
- The entire constants/bucket/validation/anonymous-route/limiter block and provided-service/timer tail are byte-identical to the base. The only route remains POST /v1/telemetry/boot. No schema/opcode/table changes.
- Allowed changes/untracked paths are exactly telemetry.js, the new NX310 regression and docs/NX310_REPORT.md. `git diff --check` passes. Final diff/stat is in final-audit.log and git-diff-stat.txt.
- Current scanBrandText with validateAllowlist compares changed files against the pinned base: zero NEW hits. No brand/fixture exception or allowlist edit.
- Read-only hash census covers CLAUDE.md, KNOWLEDGE.md, both existing regressions, nx102_route_census.test.js, fixtures/nx102/{routes,adapters,gaps}.json, route_census.mjs, shared_codec.test.js and helpers/i1_inventory.mjs. All remain byte-identical (`readonly-before.json`, `readonly-and-witness.json`, scope-audit.json).
- The new test has self-made data, relative module/migration references, no host paths, no historical Git commands, no skips/TODO, and no new export. Existing gameplay, privacy and publication policies remain intact.

Final commands:

```bash
dl 120 node "$INPUT/verify.mjs" requires "$BASE"
dl 180 node "$INPUT/verify.mjs" final "$BASE" 2>&1 | tee "$OUT/final-audit.log"
dl 60 node "$OUT/scope_audit.mjs"
git diff --check
git diff --stat "$BASE"
```

## Limits and handoff

Evidence establishes local recorder, real PGlite and existing HTTP behavior on darwin/arm64. Inherited failures above are not hidden or repaired outside scope. Linux CI remains the merge-time authority for the full suite. No install/download, provider call, real account, browser/GPU/benchmark claim, server restart, push, deployment or release was performed.
The report is copied identically to docs/NX310_REPORT.md and this output directory. Only the three WRITE_SET files are committed on mac/NX310 with the required Vietnamese subject and model trailer; commit output is retained in git-commit.log. Mandatory final TASK/A0–A5 mapping is retained in self_review.md.

## NX310 (2026-11-12)

- Validate optional destructive-operation arguments before coercion, clock reads or SQL; undefined alone selects the documented default.
- Numeric validity, Date arithmetic, timezone shifts and the target SQL calendar are separate boundaries. Preserve valid long overrides instead of inventing a retention ceiling.
- Capture an existing provided service with a SQL recorder for the first red witness, then use real aggregate rows around the exact VN cutoff to verify deletion and non-deletion.

STATUS: GO
