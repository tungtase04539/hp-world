# NX309 report

RaceGuard now rejects invalid or regressing server clocks and overflowing arithmetic before accepting race state. Constructor validation snapshots finite checkpoint coordinates, nonnegative radii, speed caps and minimum times. Existing return fields, rejection vocabulary, speed slack, minimum timing, checkpoint order and restart semantics are preserved.

Implementation branch: `mac/NX309`. Pinned comparison base: `8b0582a2dd42baa7c1a55cef11fee1535734f31a`. Native runner: Darwin arm64, Node v24.22.2. Evidence directory (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NX309`. Implementation and new tests were frozen at T+27.29 minutes, before the T+95 feature stop.

## A0: verified inputs and contracts

The attachment SHA-256 matches its adjacent checksum. Archive paths, traversal, duplicate targets and non-regular/link members were checked before copying the six regular members into `OUT/NX309-in`; nothing was unpacked into the repository and no nested evidence archive was extracted. The host Python lacks the newer tar extraction filter API, so staging used explicitly validated regular-member copies under the 60-second wrapper. `input-stage.json` records the archive inventory and every extracted hash.

`facts.md` and `references.json` were read before the reference census. The initial production SHA-256 matches the supplied fact, and the first behavioral witness reproduced the defect. All comparisons use the pinned base above; the local `noibo` ref was never used as a diff target.

The package declares `mergeEvidence: []` and no syntax-only consumers. Trusted dispatch admission remains external: `noibo/final_gate.log` is absent in this worktree, and no `DEPS_OK` or other admission mark was synthesized. No owner, Gate B, voice or coast-M2 gate is claimed.

| Input | SHA-256 |
| --- | --- |
| NX309-in.tar | `a46845a157828e2e24702b53316214d5efbcf95c87d4cfc8cc458df161f41a8e` |
| MANIFEST.json | `1c29f24f01b0b801ddcc1fe245016883fe1fe3986adf80059ef8ad55b85c1aa2` |
| deadline.mjs | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| facts.md | `ace81a754d1cc24a5aca3b5843580cf8aaabdbb1797628250c3fecdc7a998fe7` |
| package.json | `ca0a2efa3cbb1a2398b6c4e5484887a0f4f0ea59a5b94b4489f1b6727bb44184` |
| references.json | `d9b8367906726c81fa724d9f817c972d748c6b8b48ca8f8ee51c1d58b8e9e0e2` |
| verify.mjs | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

| Source evidence | SHA-256 |
| --- | --- |
| Pinned production source | `b86f9854ce3f03d0e6ed9ff5cc3b56607a0932a94bd8b4d40aa0279b3d5c9b92` |
| Final production source | `7745fa662f1e9e55814d64c2f077ef986abd80c024dd2f0c8a9a6584cceba99e` |
| Final new regression | `43976aa8b70f2b1f16cd7f1f47a78918d4bb69550695a91dafa0c0a4bc036f93` |
| Original witness, preserved as final file prefix | `08edea08b925528f4631bed1bbfc06c59292a0143d172f3ebaaa9dd83a63ed19` |

## A1-A2 and TASK controls

The first test was written before production edits and invoked the existing exported class with `now: () => NaN`, `{x:0,z:0,radius:2}` and valid speeds. Base returned an accepted sample, one actor and `{ok:true,finished:true,elapsedMs:NaN}`. `base-red.tap` contains exactly one behavioral assertion failure (0 pass / 1 fail / 0 skip / 0 TODO), with the unchanged production hash in `base-red-source.sha256`. The same witness prefix is byte-identical on final source; final execution passes 29 / 29 with no skips or TODOs.

Review also exposed an enumerable Symbol-key speed entry that object spread copied but `Object.values` did not validate. `symbol-red.tap` records 28 pass / 1 constructor assertion failure before the `Reflect.ownKeys` correction; final validation covers every copied speed entry. No existing test was edited.

| Control | Evidence in the 29 deterministic tests |
| --- | --- |
| TASK 1: clock admission and recovery | NaN, positive/negative Infinity, string, undefined, null, boolean, bigint, object and Symbol clocks cannot create, advance or finish accepted state; seeded sample/checkpoint snapshots survive rejection and later valid input recovers. |
| TASK 1: actor clock ordering | Sample rollback against both sample and checkpoint clocks; checkpoint rollback against both accepted clocks; equal-time stationary samples pass while moving samples cannot accumulate slack. |
| TASK 2: arithmetic | Subtraction and Math.hypot overflow, speed-budget overflow, elapsed/delta overflow and later recovery; rejected responses never expose non-finite distance or elapsed values. |
| TASK 2: constructor and snapshot | Invalid x/z, radius, every configured speed (including unused and Symbol-key entries), minMs, missing/sparse points; caller mutation cannot alter validated checkpoints, radii, array length or caps. |
| TASK 2: approved values | Negative coordinates, zero radius/speed/minMs, empty checkpoints, incomplete/empty speed maps and unknown-vehicle speed rejection remain supported; omitted/undefined minMs stays 2000. |
| TASK 3: red witness and state | The initial NaN witness fails on untouched base for the stated behavior, passes unchanged on final, and seeded bad-clock controls retain the last accepted state. |
| TASK 4: boundaries and progression | Inclusive radius/minMs boundaries, exact cap*dt+3 speed boundary, normal three-checkpoint finish/order, repeat refusal, restart and actor isolation; public objects are asserted exactly. |

All new fixtures are literal local data with injected clocks. The new test opens no child, stream, server, browser or GPU resource and contains no host path or historical Git command. This is logic evidence; it makes no movement-capacity or new-race-mode claim.

## A3: read-only regressions

| Exact regression path | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- |
| `server/test/fix_server_race.test.js` | 3 | 0 | 0 | 0 |
| `server/test/homes_v2.test.js` | 10 | 0 | 0 | 0 |
| `server/test/platform.test.js` | 5 | 0 | 0 | 0 |
| `server/test/platform_http.test.js` | 1 | 0 | 0 | 0 |
| `server/test/ui3_theme.test.js` | 2 | 0 | 0 | 0 |
| `tests/tools/script_hygiene.test.mjs` | 87 | 0 | 0 | 0 |
| `tests/v2/g7_rules.test.mjs` | 9 | 0 | 0 | 0 |

Total: 7 files, 117 pass, 0 fail, 0 skip, 0 TODO. `regressions.log`, `regressions.exit` and `regression-summary.json` are from the final frozen source. All seven files, the seven named census/enumerator files and both brand-check inputs remain byte-identical to the pinned base (`read-only-integrity.json`, 16 files). No syntax-only consumer was specified or live/operator consumer invoked directly.

## A4: selected execution and inherited failures

`selection.json` has `full=false`, selects 202 of 1526 files and includes the new regression. The exact default serial command was attempted and reached its 1800-second limit during the server group (exit 124); its complete partial output is retained in `pre-review-selected.log`, with no invented TEST_SELECT summary.

The first complete repeat, `precommit-selected.log`, recorded 1641 pass / 10 fail / 6 skip. Two NX112 failures explicitly required production bytes to match HEAD; they were caused by the uncommitted source diff. The already-tested code/test bytes were committed unchanged as implementation commit `898d7a5993e8a64d42fbcc84d4e5dd3905a7186d`, and the full selected set was then repeated from a clean production tree.

The final bounded repeat used the same 202-file list and only increased the server-file worker count to two through `OUT/selected-scheduling.json` (`{"concurrency":{"server":2}}`). Root/net, v2, pages, other groups and the default serial-only rules retain their existing scheduling. `selected-run.json` verifies the unchanged file list, full=false and frozen source hashes. No selected file was removed and no full-suite fallback was run. Temporary output is isolated under `OUT/tmp`.

Literal final selector output:

```text
TEST_SELECT pass=1642 fail=9 files=202 ms=1386687 skip=6
```

Every final failure has the same test name, source location, code and assertion payload on the pinned base. Only working-tree prefixes, the `/proc/self/task/<PID>/children` process ID and owned NX140 evidence-directory nonces are normalized. These are `base/env`, not NX309 failures, per the Mac test rule (`base-comparison.json`, `verification-summary.json`).

| Failed test location and name | Base evidence | Classification |
| --- | --- | --- |
| `tests/v2/g16a_ingestion.test.mjs:9:1` G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | `base-v2-first.log` | base/env |
| `tests/v2/i1e_activation.test.mjs:153:1` I1e smoke timeout cleans a real detached grandchild before returning | `base-v2-first.log` | base/env |
| `tests/v2/nx46_so_release_metadata.test.mjs:139:1` NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | `base-nx46.log` | base/env |
| `tests/pages/build_pages.test.mjs:175:1` kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | `base-pages-pair.log`, `base-pages.log` | base/env |
| `tests/pages/build_pages.test.mjs:449:1` deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | `base-pages-pair.log`, `base-pages.log` | base/env |
| `test/i1e_internal.test.js:24:1` I1e rejected options and startup timeout leave no generated fixture or child | `base-i1e-internal.log` | base/env |
| `test/nx140_gateway_seq_fuzz.test.js:9:1` NX140 observes a swallowed synchronous handler throw | `base-nx140-full.log`, `base-nx140.log` | base/env |
| `test/nx140_gateway_seq_fuzz.test.js:24:1` NX140 observes an asynchronous handler rejection | `base-nx140-full.log` | base/env |
| `test/nx140_gateway_seq_fuzz.test.js:39:1` NX140 seeded valid sequences preserve policies, canary and cleaned memory | `base-nx140-full.log` | base/env |

The pre-review shared-temporary-root run had one additional NX106 catalog scratch-census assertion. It passed in an exact base replay, the original two-file base group (`base-pages-pair.log`: 50 pass / 2 inherited fail), and the final job-local temporary-root group (50 pass / 2 inherited fail). Its assertions and fixtures were not changed.

The inherited I1e `/proc` smoke failure leaves its own detached fixture alive on macOS. Only this session's fixture PIDs were terminated, after live ancestry to the recorded launch shells and worktree/output cwd verification. Evidence: `owned-fixture-cleanup.json`, `owned-fixture-cleanup-complete.json`, `precommit-owned-fixture-cleanup.json`, `precommit-owned-fixture-cleanup-complete.json`, `final-owned-fixture-cleanup.json`, `final-owned-fixture-cleanup-complete.json` and the retained cleanup-monitor logs. The original failures remain visible; no fixture-success mark was manufactured.

Inherited selected skips (none are in the new test):

- attached inputs and recorded CSV hash, when explicitly enabled # R0_OV not set
- G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) # ENV: supply G5G_BASE dispatch checkout for source parity
- J2F [pg]: a ban committed while the final account lock waits must be observed # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- D3 ACL script restricts only a disposable synthetic file to its current owner # SKIP
- ops scripts parse in Windows PowerShell 5.1 # SKIP
- [pg] boot with DB_URL: migrations, /healthz, PING/PONG # TEST_DB_URL not set (run npm run test:pg)

## Reference census, source anchors and scope

The complete current grep is `reference-grep.log`; `reference-classification.json` classifies each hit with its text and validation. All 12 attachment references remain read-only regressions; the 33 new-file hits are owned regression evidence. Incidental source hits or edits to shared repository fixtures: zero. Added constructor error strings and arithmetic/finite-clock anchors were re-grepped; no new external consumer or public symbol was introduced.

| Path | Every matching line | Classification |
| --- | --- | --- |
| `server/test/fix_server_race.test.js` | 3, 5, 11 | Read-only regression |
| `server/test/homes_v2.test.js` | 128 | Read-only regression |
| `server/test/nx309_race_clock.test.js` | 3, 6, 14, 29, 33, 41, 50, 62, 78, 98, 120, 126, 133, 135, 136, 142, 153, 157, 168, 181, 193, 200, 208, 216, 238, 247, 255, 262, 276, 290, 303, 320, 346 | Owned regression |
| `server/test/platform.test.js` | 7, 55, 57, 61 | Read-only regression |
| `server/test/platform_http.test.js` | 37, 40 | Read-only regression |
| `server/test/ui3_theme.test.js` | 3 | Read-only regression |
| `tests/v2/g7_rules.test.mjs` | 102 | Read-only regression |

Only `server/src/api/platform_core.js`, `server/test/nx309_race_clock.test.js` and this report are in the implementation write set. Production edits are confined to RaceGuard; the source before the class and after it is byte-identical to base. `export class RaceGuard`, `checkpoint(id, index)` and both brand-helper export anchors remain intact. Both Provides regexes match real behavior, including executable `Number.isFinite(t)` checks in sample and checkpoint, backed by the red/final tests.

The four existing reasons remain `bad_position`, `position_jump`, `speed`, `checkpoint`; return fields, +3 speed slack, minimum timing, rewards and checkpoint progression stay intact. Settings/config validators and all named census/enumerator files remain read-only. No route, API/settings enum, wire opcode, event, reward, content ID, race flag, entitlement or table was added. The task's retained product policies and owner flags are unaffected.

A5 PASS: `REQUIRES_OK NX309 4`; `FINAL_OK NX309 changed=3 provides=2 new_brand_hits=0`. The current `scanBrandText` and `validateAllowlist` were used against the pinned base; route keys, changed/untracked allowlist and `git diff --stat` passed. See `requires-final.log`, `final-audit.log`, `source-contracts.json` and `read-only-integrity.json`.

## Commands, exits and limits

Implementation commands ran in native bash from the assigned worktree, with the supplied `dl` helper and shared 150-minute absolute deadline; long wrappers also used host timeouts. Bounded base replays ran in `OUT/base`, except the internal I1e case in `OUT/base/server`. BASE was exported from HEAD before edits and equals the pinned base above.

| Command | Exit / result | Evidence |
| --- | --- | --- |
| dl 60 node "$INPUT/verify.mjs" inputs | 0; INPUTS_OK NX309 5 | inputs.log |
| dl 120 node "$INPUT/verify.mjs" requires "$BASE" | 0; REQUIRES_OK NX309 4 | requires-initial.log; requires-final.log |
| dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx309_race_clock.test.js | Base 1 (0/1/0/0); final 0 (29/0/0/0), pass/fail/skip/TODO | base-red.tap; final.tap; respective .exit files |
| dl 1800 node "$INPUT/verify.mjs" regressions | 0; 7 files, 117/0/0/0 | regressions.log |
| dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --json --no-cache | 0; full=false, 202/1526 | selection.json; selection-review.log |
| dl 30 node --input-type=module -e 'import fs from "node:fs"; const j=JSON.parse(fs.readFileSync(process.env.OUT+"/selection.json","utf8")); if(j.full!==false)throw Error("full_suite_forbidden"); console.log(JSON.stringify({base:j.base,full:j.full,selected:j.selected.length,total:j.total,newTest:j.selected.some(x=>x.file==="server/test/nx309_race_clock.test.js")}));' | 0; full-suite forbidden guard passed | selection-review.log |
| dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --run --no-cache | 124; retained partial serial run | pre-review-selected.log; pre-review-selected.exit |
| dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --run --no-cache --serial "$OUT/selected-scheduling.json" | 1; complete, all failures matched base | selected.log; selected.exit; selected-run.json |
| dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-v2-first.tap" tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs | 1; 12 pass / 2 fail / 0 skip / 0 TODO | base-v2-first.log/.tap/.exit |
| dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=240000 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-nx46.tap" tests/v2/nx46_so_release_metadata.test.mjs | 1; 6 pass / 1 fail / 0 skip / 0 TODO | base-nx46.log/.tap/.exit |
| dl 900 node --test --test-concurrency=1 --test-timeout=600000 --test-name-pattern='^kế hoạch dựng từ HEAD: không lỗi\|^deploy_pages:\|^NX106 catalog batches preserve large blobs' --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-pages.tap" tests/pages/build_pages.test.mjs | 1; 2 pass / 2 fail / 0 skip / 0 TODO | base-pages.log/.tap/.exit |
| dl 900 node --test --test-timeout=600000 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-pages-pair.tap" tests/pages/build_pages.test.mjs tests/pages/rel2_release_blockers.test.mjs | 1; 50 pass / 2 fail / 0 skip / 0 TODO | base-pages-pair.log/.tap/.exit |
| dl 120 node --test --test-concurrency=1 --test-timeout=90000 --test-name-pattern='^I1e rejected options and startup timeout' --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-i1e-internal.tap" test/i1e_internal.test.js | 1; 0 pass / 1 fail / 0 skip / 0 TODO; cwd OUT/base/server | base-i1e-internal.log/.tap/.exit |
| dl 300 node --test --test-concurrency=1 --test-timeout=180000 --test-name-pattern='^NX140 observes' --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-nx140.tap" test/nx140_gateway_seq_fuzz.test.js | 1; 1 pass / 1 fail / 0 skip / 0 TODO; cwd OUT/base/server | base-nx140.log/.tap/.exit |
| dl 300 node --test --test-concurrency=1 --test-timeout=240000 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$OUT/base-nx140-full.tap" test/nx140_gateway_seq_fuzz.test.js | 1; 0 pass / 3 fail / 0 skip / 0 TODO; includes resource-ceiling failure; cwd OUT/base/server | base-nx140-full.log/.tap/.exit |
| dl 180 node "$INPUT/verify.mjs" final "$BASE" | 0 | final-audit.log |

The intermediate Symbol-key red run and the pre-review green runs are retained as `symbol-red.tap`, `pre-review-final.tap` and `pre-review-regressions.log`. The final selector includes all 29 passing new tests on the frozen source. No install/download, remote provider, real account, push, deployment, release, server restart or child agent was used. No browser/GPU/benchmark or full-CI readiness is claimed; laptop CI still owns its Linux rerun.

Commit target: `mac/NX309`, with the requested Vietnamese subject and co-author trailer. `OUT/commit.json` records the resulting local commit after report validation. The final item-by-item review is `OUT/self_review.md`.

## NX309 (2026-11-12)

- Validate each server clock before changing actor state, against both the accepted sample and checkpoint clocks. Rejected clocks must not consume later valid time or position.
- Finite operands can overflow in subtraction, Math.hypot, speed budgets and total elapsed time. Check the computed results before comparison or mutation.
- Snapshot validated checkpoint/speed values. Object spread copies enumerable Symbol keys, so validate all copied keys rather than only Object.values.
- On a shared Mac, isolate test temporary output and retain exact pinned-base comparisons for inherited failures. Verify PID ancestry and cwd before cleaning up any owned fixture.

STATUS: GO
