# NX211 - QUALITY-18: reviewed route-gap ratchet

Pinned base captured before edits: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd`. Branch: `mac/NX211`. Date: 2026-11-12; native arm64 macOS. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX211`.

Readiness is NO-GO: five existing census assertions fail after the required prune, and the exact selector command expands to a forbidden full suite. The new NX211 regression, production census and strict negative control pass their behavioral checks.

The unchanged default census passes with 210 baseline rows, 111 current gaps and exactly 99 resolved-gap warnings. This change removes exactly those 99 keys, retains all 111 observed keys, records 58 report-backed exemptions and tags all 103 remaining rows owned by the five reviewed packages. No route, adapter, limiter, gate or server source is changed.

The frozen `STRICT_RESOLVED_TAGS` list is exactly NX170, NX176, NX196, NX197 and NX203. Every resolved row still produces one unchanged `resolved_gap <key>` warning. A resolved row with one of those tags also produces a sorted `staleResolvedGaps` row with `message: stale_resolved_gap <key>`, fails comparison and prints `STALE_RESOLVED_GAP <key>` on CLI stderr. Other tags retain warning-only behavior.

Read before editing: `CLAUDE.md`, relevant `KNOWLEDGE.md` census/auth/test guidance, and all five upstream reports from the pinned base. External admission-log checks belong to trusted depsd as stated in the dispatch; no admission log was supplied or marker synthesized.

## Base observation and exact pruning

| Owner | Original rows | Pruned resolved keys | Retained rows | Reviewed intentional | Other retained |
| --- | ---: | ---: | ---: | ---: | ---: |
| NX170 | 25 | 17 | 8 | 2 | 6 |
| NX176 | 43 | 6 | 37 | 0 | 37 |
| NX196 | 50 | 28 | 22 | 22 | 0 |
| NX197 | 44 | 30 | 14 | 12 | 2 |
| NX203 | 40 | 18 | 22 | 22 | 0 |
| other | 8 | 0 | 8 | 0 | 8 |

Base totals: `{"routes":309,"playerRoutes":249,"controls":249,"probes":1494,"exceptions":11,"coverageErrors":0,"currentGaps":111,"newGaps":0,"resolvedGaps":99}`. The small import runner saves the complete result, keys and warnings in `base-census.json`, `base-script-census.json` and `base-summary.json`; `base-cli-exact.log` retains the requested CLI result. `prune-audit.json` verifies exact set subtraction, retained metadata and per-owner classifications. The fixture keeps the census JSON-lines layout, sorted unique keys and LF endings. `--write-baseline` was never used.

### NX170 pruned keys (17)

```text
off GET /v1/account/badges banned
off GET /v1/resident u18
off GET /v1/tour/stamps u18
off POST /v1/account/badges/import banned
off POST /v1/auth/google/link banned
off POST /v1/resident u18
off POST /v1/tour/stamps u18
on GET /v1/account/badges banned
on GET /v1/npc u18
on GET /v1/resident u18
on GET /v1/tour/stamps u18
on POST /v1/account/badges/import banned
on POST /v1/auth/google/link banned
on POST /v1/npc/gift u18
on POST /v1/npc/talk u18
on POST /v1/resident u18
on POST /v1/tour/stamps u18
```

### NX176 pruned keys (6)

```text
on GET /v1/jobs4/port/state u18
on POST /v1/jobs4/port/action u18
on POST /v1/jobs4/port/cancel u18
on POST /v1/jobs4/port/create u18
on POST /v1/jobs4/port/leave u18
on POST /v1/jobs4/port/start u18
```

### NX196 pruned keys (28)

```text
off GET /v1/platform/party/chat u18
off GET /v1/platform/photo/:id u18
off GET /v1/platform/profile/:id u18
off POST /v1/platform/mail/:id/claim u18
off POST /v1/platform/party/accept u18
off POST /v1/platform/party/chat u18
off POST /v1/platform/party/invite u18
off POST /v1/platform/photos u18
off POST /v1/platform/profile u18
off POST /v1/platform/push/subscribe u18
off POST /v1/platform/referral/finish u18
off POST /v1/platform/referral/redeem u18
off POST /v1/platform/visit u18
off POST /v1/platform/visit/consent u18
on GET /v1/platform/party/chat u18
on GET /v1/platform/photo/:id u18
on GET /v1/platform/profile/:id u18
on POST /v1/platform/mail/:id/claim u18
on POST /v1/platform/party/accept u18
on POST /v1/platform/party/chat u18
on POST /v1/platform/party/invite u18
on POST /v1/platform/photos u18
on POST /v1/platform/profile u18
on POST /v1/platform/push/subscribe u18
on POST /v1/platform/referral/finish u18
on POST /v1/platform/referral/redeem u18
on POST /v1/platform/visit u18
on POST /v1/platform/visit/consent u18
```

### NX197 pruned keys (30)

```text
off GET /v1/friends banned
off GET /v1/friends u18
off GET /v1/map/pins banned
off GET /v1/map/pins deleted
off GET /v1/map/pins u18
off GET /v1/meet/mine banned
off GET /v1/meet/mine u18
off POST /v1/friends/code u18
off POST /v1/friends/prefs banned
off POST /v1/friends/prefs u18
off POST /v1/friends/redeem u18
off POST /v1/map/pins banned
off POST /v1/map/pins deleted
off POST /v1/map/pins u18
off POST /v1/meet u18
on GET /v1/friends banned
on GET /v1/friends u18
on GET /v1/map/pins banned
on GET /v1/map/pins deleted
on GET /v1/map/pins u18
on GET /v1/meet/mine banned
on GET /v1/meet/mine u18
on POST /v1/friends/code u18
on POST /v1/friends/prefs banned
on POST /v1/friends/prefs u18
on POST /v1/friends/redeem u18
on POST /v1/map/pins banned
on POST /v1/map/pins deleted
on POST /v1/map/pins u18
on POST /v1/meet u18
```

### NX203 pruned keys (18)

```text
off GET /v1/moderation/blocks banned
off GET /v1/moderation/blocks deleted
off GET /v1/moderation/me deleted
off POST /v1/demo/events u18
off POST /v1/demo/survey u18
off POST /v1/feedback/image banned
off POST /v1/feedback/image deleted
off POST /v1/moderation/blocks banned
off POST /v1/moderation/blocks deleted
on GET /v1/moderation/blocks banned
on GET /v1/moderation/blocks deleted
on GET /v1/moderation/me deleted
on POST /v1/demo/events u18
on POST /v1/demo/survey u18
on POST /v1/feedback/image banned
on POST /v1/feedback/image deleted
on POST /v1/moderation/blocks banned
on POST /v1/moderation/blocks deleted
```

## Reviewed exemptions left open

Every policy reason below is a verbatim, single-line quotation from its owning pinned-base report. Each listed route/probe has both `off` and `on` rows. Only `reason`, `policy` and `followUp.tag` change; `followUp.owner` and all observed evidence stay unchanged.

| Owner / report | Modes | Route / probe | Intentional reason | Quoted report reason |
| --- | --- | --- | --- | --- |
| [NX170](./NX170_REPORT.md) | off, on | `POST /v1/auth/google/unlink banned` | `intentional_privacy_unlink` | "verified ownership plus a non-deleted account remains sufficient while banned, underage, or over budget." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/mail u18` | `intentional_own_data` | "Read own inbox without claiming a reward." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/party u18` | `intentional_own_data` | "Inspect existing membership without joining or inviting." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/party/invites u18` | `intentional_own_data` | "Read received invitations without accepting." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/photos u18` | `intentional_own_data` | "List own photo metadata without uploading or sharing." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/profile/me u18` | `intentional_own_data` | "Read the verified caller account ID." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/referral u18` | `intentional_own_data` | "Read own code and referral history; no redemption or grant." |
| [NX196](./NX196_REPORT.md) | off, on | `GET /v1/platform/settings u18` | `intentional_settings` | "Inspect own preferences and privacy settings." |
| [NX196](./NX196_REPORT.md) | off, on | `POST /v1/platform/party/leave u18` | `intentional_leave` | "Allow departure from an existing social group." |
| [NX196](./NX196_REPORT.md) | off, on | `POST /v1/platform/profile/:id/report u18` | `intentional_safety` | "Keep safety reporting available; retain live-session and report checks." |
| [NX196](./NX196_REPORT.md) | off, on | `POST /v1/platform/push/unsubscribe u18` | `intentional_privacy` | "Remove an existing notification subscription." |
| [NX196](./NX196_REPORT.md) | off, on | `POST /v1/platform/settings u18` | `intentional_settings` | "Change own preferences and privacy settings." |
| [NX197](./NX197_REPORT.md) | off, on | `POST /v1/friends/block banned` | `intentional_self_service` | "Owner can stop unwanted contact while banned or over budget." |
| [NX197](./NX197_REPORT.md) | off, on | `POST /v1/friends/block u18` | `intentional_self_service` | "Owner can stop unwanted contact while banned or over budget." |
| [NX197](./NX197_REPORT.md) | off, on | `POST /v1/friends/remove banned` | `intentional_self_service` | "Owner can end contact while banned or over budget." |
| [NX197](./NX197_REPORT.md) | off, on | `POST /v1/friends/remove u18` | `intentional_self_service` | "Owner can end contact while banned or over budget." |
| [NX197](./NX197_REPORT.md) | off, on | `POST /v1/meet/revoke banned` | `intentional_self_service` | "Owner can withdraw an invitation while banned or over budget." |
| [NX197](./NX197_REPORT.md) | off, on | `POST /v1/meet/revoke u18` | `intentional_self_service` | "Owner can withdraw an invitation while banned or over budget." |
| [NX203](./NX203_REPORT.md) | off, on | `DELETE /v1/demo/data u18` | `intentional_privacy` | "Consent and data erasure remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `GET /v1/demo/consent u18` | `intentional_privacy` | "Consent and data erasure remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `GET /v1/moderation/blocks u18` | `intentional_safety` | "Safety status and block/mute controls remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `GET /v1/moderation/me banned` | `intentional_sanction_visibility` | "A banned player must be able to see their own sanction." |
| [NX203](./NX203_REPORT.md) | off, on | `GET /v1/moderation/me u18` | `intentional_safety` | "Safety status and block/mute controls remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `POST /v1/demo/consent u18` | `intentional_privacy` | "Consent and data erasure remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `POST /v1/demo/errors u18` | `intentional_diagnostics` | "Error diagnostics remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `POST /v1/demo/feedback u18` | `intentional_reporting` | "Feedback and safety evidence remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `POST /v1/demo/voice-report u18` | `intentional_reporting` | "Feedback and safety evidence remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `POST /v1/feedback/image u18` | `intentional_reporting` | "Feedback and safety evidence remain available after the minor play budget." |
| [NX203](./NX203_REPORT.md) | off, on | `POST /v1/moderation/blocks u18` | `intentional_safety` | "Safety status and block/mute controls remain available after the minor play budget." |

The four pre-existing auth `intentional_banned_self_service` rows retain their original policy, reason, owner and `NX102-follow-up` tag. The two surviving feedback-image U18 rows keep owner `NX101`; their reviewed package tag becomes `NX203` as required.

## Other rows left open

The owning reports explain that immutable adapters still declare no limiter for six NX170 rows, 37 NX176 rows and two NX197 rows. These 45 rows receive the owning package tag and keep `missing_limiter`; no intentional exemption is invented. Upstream proposals to edit adapters are superseded by this job's explicit read-only boundary. Fleet and origin retain their four original rows and tags; origin remains assigned to NX168/NX200.

### NX170 ordinary open keys (6)

```text
off GET /v1/account/badges burst
off POST /v1/account/badges/import burst
off POST /v1/auth/google/unlink burst
on GET /v1/account/badges burst
on POST /v1/account/badges/import burst
on POST /v1/auth/google/unlink burst
```

### NX176 ordinary open keys (37)

```text
off GET /v1/jobs3 burst
off GET /v1/quest3/catalog burst
off GET /v1/quest3/state burst
off POST /v1/jobs3/accept burst
off POST /v1/jobs3/finish burst
off POST /v1/jobs3/work burst
off POST /v1/quest3/ride burst
on GET /v1/jobs3 burst
on GET /v1/jobs4 burst
on GET /v1/jobs4/port/state burst
on GET /v1/jobs4/service/state burst
on GET /v1/jobs4/service/tour/state burst
on GET /v1/quest3/catalog burst
on GET /v1/quest3/state burst
on POST /v1/jobs3/accept burst
on POST /v1/jobs3/finish burst
on POST /v1/jobs3/work burst
on POST /v1/jobs4/accept burst
on POST /v1/jobs4/finish burst
on POST /v1/jobs4/group/create burst
on POST /v1/jobs4/group/join burst
on POST /v1/jobs4/group/leave burst
on POST /v1/jobs4/group/start burst
on POST /v1/jobs4/port/action burst
on POST /v1/jobs4/port/cancel burst
on POST /v1/jobs4/port/create burst
on POST /v1/jobs4/port/join burst
on POST /v1/jobs4/port/leave burst
on POST /v1/jobs4/port/start burst
on POST /v1/jobs4/port/submit burst
on POST /v1/jobs4/service/tour/cancel burst
on POST /v1/jobs4/service/tour/create burst
on POST /v1/jobs4/service/tour/join burst
on POST /v1/jobs4/service/tour/leave burst
on POST /v1/jobs4/service/tour/start burst
on POST /v1/jobs4/service/tour/submit burst
on POST /v1/quest3/ride burst
```

### NX197 ordinary open keys (2)

```text
off GET /v1/map/pins burst
on GET /v1/map/pins burst
```

### other ordinary open keys (4)

```text
on GET /v1/fleet burst
on GET /v1/origin burst
on POST /v1/fleet burst
on POST /v1/origin/choose burst
```

## Regression and validation

The new `NX211 ratchet: no stale resolved gaps; strict tags fail` test was written before production or baseline changes. On unchanged base the 11 existing tests pass; only the new test and its four subtests fail. Its production failure is `99 resolved warnings; census ok=true`, its strict comparison incorrectly returns true, its export assertion receives undefined, and its owner-tag assertion sees the old generic tag. This is behavioral red evidence, with no setup failure, cancellation or timeout (`base-red.tap`, `base-red-exact.log`).

After the implementation, all four new subtests pass and production has zero resolved rows. The complete owned file has 15 pass / 1 fail / 0 skip: its separate image test still asserts at least four warnings after those rows have been pruned. TASK 6 permits only two existing edit spots, so the proposed third fixture adjustment remains unapplied pending clarification. `proposed-legacy-control.patch` supplies an in-memory synthetic legacy fixture while preserving every assertion. Its output-only test copy passes against the saved live census (`proposed-image-control.tap`); this is a proposal check, not the required green full-file run. An initial proposal omitted the source anchor, was corrected to obtain it from inventory, and is retained in `proposed-image-control-initial.tap`. No repository assertion has been weakened or removed.

All commands use the assigned worktree and a timeout. Owned test and census CLI commands below run from `server/`; helper and selector commands run from the repository root. `OUT` is the evidence directory above.

| Item / exact command | Exit / result | Evidence |
| --- | --- | --- |
| A1 `timeout 30s python3 "$OUT/check-requires.py"` | 0; 7/7 source expressions match `git show "$BASE":<path>` | `requires.txt` |
| TASK 1 `timeout 180s node "$OUT/run-base-census.mjs"` | 0; unchanged production; 210 baseline / 111 current / 99 resolved | `base-script.log`, `base-script-census.json`, `base-summary.json` |
| A2 `NX102_EVIDENCE_DIR="$OUT/base" timeout 240s node --test --test-concurrency=1 test/nx102_route_census.test.js` | 1; 11 old tests pass; only the new parent/four subtests fail; 0 skip/cancel | `base-red-exact.log`, `base-red.exit` |
| Same base command with `--test-reporter=tap` | 1; 11 pass / 5 fail / 0 skip, including parent count | `base-red.tap`, `base-red-tap.exit` |
| A2 `timeout 180s node scripts/route_census.mjs --out "$OUT/base-census.json"` | 0; exact same 99 resolved keys and warnings as import runner | `base-cli-exact.log`, `base-cli-exact.exit`, `base-census.json` |
| TASK 2-3 `timeout 30s python3 "$OUT/prune.py"` | 0; exact key subtraction; 58 report-backed exemptions; 103 strict-owner tags | `prune.log`, `prune-audit.json` |
| A3 `NX102_EVIDENCE_DIR="$OUT/final" timeout 240s node --test --test-concurrency=1 test/nx102_route_census.test.js` | 1; 15 pass / 1 fail / 0 skip; all new NX211 subtests pass | `final-exact.log`, `final-exact.exit` |
| Same final command with `--test-reporter=tap` | 1; same image-warning failure; no timeout/cancellation | `final.tap`, `final-tap.exit` |
| A3 `timeout 180s node scripts/route_census.mjs --out "$OUT/final-census.json"` | 0; 111 current rows identical in full to base; 0 resolved, warnings, new gaps or coverage errors | `final-cli.log`, `final-cli.exit`, `census-comparison.json` |
| A4 `timeout 180s node scripts/route_census.mjs --gaps "$OUT/stale-gaps.json"` | Expected 1; re-added exactly one pruned row with NX170 tag; stderr names it | `stale-cli.stdout`, `stale-cli.stderr`, `stale-cli.exit`, `negative-control-key.txt` |
| Strict behavior `timeout 30s node "$OUT/ratchet-unit.mjs"` | 0; all five exact tags fail, legacy/SEC-M1/unrelated tags warn; sorted rows/messages; no input mutation | `ratchet-unit.log`, `ratchet-unit.json` |
| A5 plan `timeout 180s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --json` | 0; 46 affected before full fallback; 42 fixture users exceed 40; expands to all 1,505 | `selection.json`, `selection-plan.log` |
| A5 affected derivation `timeout 180s node "$OUT/derive-affected.mjs"` | 0; every dependency/name-selected affected test retained; count matches exported selector result before full fallback | `affected-selection.json`, `affected-tests.txt`, `derive-affected.log` |
| A5 safe subset `timeout 3300s node "$OUT/run-affected.mjs"` | 1; 710 pass / 10 fail / 1 existing skip; all 46 affected files; default grouping/concurrency | `test-select.log`, `test-select.exit`, `TEST_SELECT.txt` |
| Bounded exact-name comparisons `timeout 1800s python3 "$OUT/replay-selected.py"` | Helper 0; all 10 selected names executed on current and clean pinned base; no timeout; restored exact implementation bytes | `selected-replays.json`, `replay-selected.log`, `replay-base-state.json`, `base-replay-restore.json` |
| Compare fields `timeout 30s python3 "$OUT/compare-replays.py"` | 0; 5 introduced, 5 identical base/env, 0 unattributed | `selected-base-comparison.json` |
| A6 `timeout 30s python3 "$OUT/audit.py"` and `timeout 60s node "$OUT/brand-scan.mjs"` | 0; four allowed paths only; protected bytes unchanged; four Provides; zero brand hits | `scope-audit.json`, `scope-audit.log`, `diff-stat.txt`, `diff-check.txt`, `brand-changed.json`, `brand-scan.log` |

Literal result from the exported selector runner:

```text
TEST_SELECT pass=710 fail=10 files=46 ms=1276715 skip=1
```

The exact required `--base <pinned SHA> --run` invocation was not executed because its verified plan would run the full suite, which this job forbids. A clarification request for the 46-file fallback remains unanswered; no exception is assumed. `run-affected.mjs` calls the unchanged selector's exported `runTests` using every file reached by its exported dependency/name-selection logic and the original serial/group settings. No test is omitted from the 46-file affected set. An unused `--files-from` JSON plan additionally selected 16 unrelated files (62 total); that plan was not run. The actual runner emitted the literal line above.

## Selected failures and base attribution

The replay phase temporarily restored the three owned code/test/fixture files from the pinned SHA and removed this untracked report, verified empty tracked diff and pinned HEAD, then ran only the exact failing names with the selector's original cwd/preload. Finally it restored all four allowed files byte-for-byte on `mac/NX211`. Every argv, exit and log is in `selected-replays.json`. Failure comparison preserves message, code, expected, actual, operator and nested cause; only process IDs in `/proc` paths and random suffixes in owned temporary-directory paths are normalized.

| Classification | File / exact failed name | Current / base | Evidence |
| --- | --- | --- | --- |
| `base/env` | `tests/v2/g16a_ingestion.test.mjs`: G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | fail / fail | `replay-current-06.tap`, `replay-base-06.tap` |
| `base/env` | `tests/v2/i1e_activation.test.mjs`: I1e smoke timeout cleans a real detached grandchild before returning | fail / fail | `replay-current-07.tap`, `replay-base-07.tap` |
| `base/env` | `tests/v2/nx46_so_release_metadata.test.mjs`: NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | fail / fail | `replay-current-08.tap`, `replay-base-08.tap` |
| `base/env` | `tests/pages/build_pages.test.mjs`: kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | fail / fail | `replay-current-05.tap`, `replay-base-05.tap` |
| `base/env` | `tests/pages/build_pages.test.mjs`: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | fail / fail | `replay-current-05.tap`, `replay-base-05.tap` |
| `introduced` | `server/test/nx102_route_census.test.js`: strict-empty still names valid-PNG deleted+banned defects, while independent resolutions warn | fail / pass | `replay-current-00.tap`, `replay-base-00.tap` |
| `introduced` | `server/test/nx170_actor_gate.test.js`: NX170 census resolves every non-intentional owned row with no new gaps or rejected writes | fail / pass | `replay-current-01.tap`, `replay-base-01.tap` |
| `introduced` | `server/test/nx196_platform_gate.test.js`: NX196 census resolves every non-intentional platform gap without new gaps or rejected writes | fail / pass | `replay-current-02.tap`, `replay-base-02.tap` |
| `introduced` | `server/test/nx197_social_gate.test.js`: NX197 census resolves owned eligibility gaps and retains only safety and static limiter rows | fail / pass | `replay-current-03.tap`, `replay-base-03.tap` |
| `introduced` | `server/test/nx203_safety_routes.test.js`: NX203 exact 40-row policy resolves 18 gates and retains exactly 22 intentional rows | fail / pass | `replay-current-04.tap`, `replay-base-04.tap` |

The five introduced failures are the image test's `warnings.length >= 4`, NX170's 25-row baseline assertion (now 8), NX196's 50-row assertion (now 22), NX197's 44-row assertion (now 14), and NX203's original 40-key set assertion (now its 22 intentional keys). All five pass on the exact pinned base. The four upstream test files are outside WRITE_SET; the owned image assertion lies outside the two permitted existing edit spots. They require authorized test-fixture migrations rather than a weaker ratchet or retained resolved allowances.

The other five failures match the pinned base and are `base/env` under the host rule. They do not alone cause NO-GO. The I1e failure leaves a fixture parent and detached grandchild on this Mac; after each failure was recorded, only verified descendants with the exact fixture command were terminated so the runner could finish (`selector-owned-processes.json`, `selector-env-cleanup.json`, `replay-env-cleanup.json`). No assertion or timeout expectation was changed.

## Provides

| Required expression | Static and behavioral evidence |
| --- | --- |
| `export const STRICT_RESOLVED_TAGS\b` | `scope-audit.json`; frozen exact list in new test and `ratchet-unit.json` |
| `staleResolvedGaps` | `scope-audit.json`; synthetic missing strict row, sorted five-owner rows and empty legacy result |
| `stale_resolved_gap` | `scope-audit.json`; exact row messages in new test/`ratchet-unit.json`; CLI stderr negative control |
| `NX211 ratchet` | `scope-audit.json`; base-red then four green subtests in `final.tap` and selected run |

A3 and A5 retain required failures. GO is forbidden by the task's final gate; no base/env exception is used for the five introduced failures.

## Scope and review

Only the four WRITE_SET paths are changed: the gap fixture, census script, owned test and this report. Protected fixture/report/knowledge hashes, all `server/src` bytes, dependencies, queues and CI state remain unchanged. No installs, downloads, child agents, browser/GPU work, credentials/auth-home access, push, deployment, release or production-server restart. Long commands have timeouts. No full suite was run.

The report copy in OUT is byte-identical. Commit identity and clean-tree evidence are recorded outside the repository to avoid self-reference. Final TASK 1-6 / A1-A6 checks and exact evidence links are in `self_review.md`.

## NX211 (2026-11-12)

- Khóa gap là `mode method template probe`; dọn đúng tập resolved đo trên base ghim, không tái sinh baseline vì sẽ mất quyết định đã duyệt.
- Giữ một warning cho mỗi resolved row, đồng thời làm lỗi với tag của năm package đã duyệt để gap đã đóng không tiếp tục được dung thứ. Tag khác vẫn giữ hành vi cũ.
- Ngoại lệ phải dẫn đúng báo cáo chủ sở hữu và trích nguyên lý do; adapter thiếu limiter không tự trở thành ngoại lệ. Giữ tag/owner của fleet và origin theo phạm vi đã giao.
- Khi dọn allowance thật, test mô phỏng warning cũ có thể cần fixture tổng hợp riêng. Nếu giới hạn edit không cho phép, báo mâu thuẫn và giữ assertion thay vì nới cổng hoặc che lỗi.

STATUS: NO-GO: mandatory pruning breaks five legacy census assertions; exact selector conflicts with the no-full-suite rule
