# NX293 — Runbook reference preflight and inventory lifecycle

Base: `d00553c031b2c0d19d21107dccf67de86ca6781e`. Implementation branch: `mac/NX293`. Native arm64 macOS, Node `v24.22.2`. Results: `/Users/macstudio/hp-world-work/jobs-out/NX293/` (`OUT` below). The immutable dispatch HEAD matched the pinned base; no local noibo ref was used as a diff target.

## Result and behavior

All 23 new cases pass without skips or TODOs. The identical final regression on the pinned base has 3 passes and 20 behavioral failures. The normal NX141 test keeps all original names and its entire control block byte-for-byte: 16 cases pass with real node:test and PGlite, one helper import, one boot, one created app and one stop in that process.

The local defects were the static server-helper import, inventory boot before reference validation, and retention of rejected inventory promises. Validation now completes manifest/ID, confined-file, regex-anchor, declaration, command, citation and inline checks before route membership requests inventory. Environment declarations use their already checked source; shared CLI infrastructure is read only for commands. A path-only manifest works with a root containing just its referenced document.

Inventory uses fs.realpath(root) as its key and shares an in-flight or successful promise. On rejection, identity is checked before deleting that entry, protecting a replacement promise. The exact literal dynamic import is retained for selector dependency discovery. Production boot options, FEATURES/router composition, inner admin parsing and outer/public registrations are retained. File reading, admin parsing and both route getters remain inside app.stop()'s finally boundary.

Static route declarations are checked before boot. Their diagnostic retains both the existing unregistered-route wording and route-not-declared context; live membership still rejects a statically declared route absent from the actual router. No static production route inventory or server code was added.

## A0 — inputs, pinned base and contracts

The owned tar hash matched its sidecar, all six entries were regular files, and MANIFEST hashes passed. Only the named NX293 input tar was extracted; no evidence archive was unpacked. CLAUDE.md and relevant KNOWLEDGE.md guidance were read; the latter remains unchanged. There are no tracked AGENTS.md files in this checkout.

The bootstrap command was:

```sh
node -e 'const f=require("fs"),c=require("child_process"),h=require("crypto");const [t,o]=process.argv.slice(1);if(h.createHash("sha256").update(f.readFileSync(t)).digest("hex")!==f.readFileSync(t+".sha256","utf8").trim().split(/\s/)[0])throw Error("input_hash");const l=c.execFileSync("tar",["-tvf",t],{encoding:"utf8",timeout:30000});if(l.trim().split("\n").some(x=>!x.startsWith("-")))throw Error("input_type");f.mkdirSync(o,{recursive:true});c.execFileSync("tar",["-xf",t,"-C",o],{timeout:30000});console.log(l);' /Users/macstudio/hp-world-work/macq/jobs/NX293/incoming/inputs/box-attach/NX293-in.tar /Users/macstudio/hp-world-work/jobs-out/NX293/input
```

Validation and test shells exported the pinned BASE, native OUT, INPUT=OUT/input, SELECTOR=INPUT/test_select.mjs, pipefail and UV_THREADPOOL_SIZE=4. Long operations were deadline-bounded. Test concurrency was one; script hygiene's existing syntax worker limit was four.

| Command | Exit | Evidence / result |
| --- | --- | --- |
| git rev-parse HEAD; git status --short --branch | 0 | pinned SHA above; initially clean mac/NX293; dispatch-and-parity.json |
| trusted SHA-256/type bootstrap above | 0 | a0-bootstrap-and-dependency.json; 6 regular entries |
| node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs | 0 | a0-inputs.log: INPUTS_OK NX293 |
| node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE" | 0 | a0-contracts.log: REQUIRES_OK NX293, 3 source contracts against BASE |

The required NXYf admission pattern matched trusted input facts.json mergeEvidence. Admission remains owned by trusted precheck/final_gate; this job generated no merge marker. The checker export, bootTestServer export and runbook manifest marker all match on BASE. Final Provides is checked separately against the candidate.

## A1 / A2 — same regression, real semantics and lifecycle counts

The QA regression and loader fixtures were written before changing the original validator. a1-untouched-source.diff is empty. After refining watchdog cleanup, the exact final regression and four fixtures were copied into an owned detached BASE checkout and the same command recaptured the behavioral red. Its original validator stayed untouched (a1-base-control-untouched-source.diff is empty). a1-regression-hashes.json matches every final regression/fixture byte on both sides.

| Command | Exit | Counts / evidence |
| --- | --- | --- |
| node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx293_runbook_preflight.test.mjs (BASE) | 1 | base-red.tap: 23 total, 3 pass, 20 fail, 0 skip/TODO/cancel |
| identical command in implementation checkout | 0 | final.tap: 23 pass, 0 fail/skip/TODO/cancel |
| node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions | 1 | regressions.tap: 130 pass, 2 inherited NX20 failures, 0 skip |
| node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references | 0 | references.log: REFERENCES_OK NX293 files=5 |
| node "$INPUT/deadline.mjs" 60 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs | 0 | final-census.tap: 3 pass, 0 fail/skip |

TAP was selected through NODE_OPTIONS for the red/final command, preserving the native preload. Child probes avoid adding duplicate reporter options. Earlier reporter/setup diagnostics are retained in separately named files and are excluded from the behavioral red. The final paired capture has no setup/import/timeout/skip/TODO failure: missing-path and anchor probes first assert their intended error, then fail the zero-helper-import assertion on BASE; the retry control fails because its second attempt still receives the original boot rejection.

| New boundary | Deterministic assertions |
| --- | --- |
| 14 cheap failures, including a valid route before the bad reference | intended error; helper imports 0, boots 0, stops 0 |
| path-only minimal root | exact return { count: 1 }; helper imports 0, boots 0 |
| four concurrent calls followed by success reuse | 5 exact { count: 2 } results; helper imports 1, boots/stops 1/1; both route getters once; active apps 0 |
| rejected boot, retry, success reuse | first rejection; next two exact successes; boots 2, created 1, stops 1; active apps 0 |
| canonical alias and a separate canonical root | 3 successes; helper imports 1, boots/stops 2/2; active apps 0 |
| malformed admin source, admin getter failure, public getter failure | each rejects then retries; boots/created/stops 2/2/2; active apps 0 |
| declared but unregistered route | real membership rejection; boots/stops 1/1 |
| ordinary unchanged NX141 test | real helper import/boot/created/stop 1/1/1/1; 16 pass, 0 skip; no node:test suppression |

Only isolated synthetic children suppress the target's node:test registration. The ordinary test forwards to the real helper and current production graph. Synthetic children have a 20 s watchdog; the real child retains 900 s. Cleanup verifies the owned PID's parent and native cwd before signalling, awaits close in finally, then removes its sandbox. No new case was skipped and no assertion threshold or fixture inventory was relaxed.

The runbook retains all 43 references: 22 path, 7 environment, 10 route and 4 command references. All positive admin-inner/admin-outer controls and all 13 independent negative controls plus the parser control remain intact. Return shape and public signature are unchanged.

## A3 — selector and exact-file base attribution

The staged selector is byte-identical to the required canonical primer (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`). The plan was inspected before execution: full=false, 46 selected of 1515 files, 7 changed paths. No selected test was dropped and no full suite ran.

| Command | Exit | Evidence |
| --- | --- | --- |
| node "$INPUT/deadline.mjs" 180 node "$SELECTOR" --base "$BASE" --json --no-cache | 0 | test-select-plan.json, full=false |
| node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 900000 | 1 | completed test-select.log; canonical command with bounded native concurrency |

Literal selector result:

```text
TEST_SELECT pass=614 fail=14 files=46 ms=1312942 skip=10
```

All 14 selected failure messages match the pinned base after replacing only the two owned checkout root prefixes and trimming outer whitespace. Stack frames and timing are outside error.message. The complete diagnostic hashes, case names and immutable source hashes are in base-selected-attribution.json. Every failed selected source file is byte-identical to BASE.

| Selected file | Failed cases | Classification / same cause on BASE | Exact-file BASE evidence |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: native supervisor calls unavailable prctl | `base-tests__nx86_mackit_negative_fixture.test.mjs.tap` |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/env: existing art.json reproducibility assertion | `base-tests__v2__g16a_ingestion.test.mjs.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: existing supervisor explicitly requires Linux | `base-tests__v2__nx07_migration_scope.test.mjs.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env: existing current-output art.json assertion | `base-tests__v2__nx46_so_release_metadata.test.mjs.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: same startup-held assertion and Linux supervisor requirement | `base-tests__v2__nx75_migration_fixture_lifetime.test.mjs.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | base/env: same release source-context errors; dry-run refuses that plan before expected stub-login exit | `base-tests__pages__build_pages.test.mjs.tap` |

All selected failed names:

- `tests/nx86_mackit_negative_fixture.test.mjs`: NX86 actual original consumer passes inside a three-slot outer environment — base/env, identical diagnostic.
- `tests/nx86_mackit_negative_fixture.test.mjs`: NX86 supervisor reaps detached descendants and removes owned fixtures on failure — base/env, identical diagnostic.
- `tests/nx86_mackit_negative_fixture.test.mjs`: NX86 supervisor reaps detached descendants and removes owned fixtures on abort — base/env, identical diagnostic.
- `tests/nx86_mackit_negative_fixture.test.mjs`: NX86 supervisor reaps detached descendants and removes owned fixtures on deadline — base/env, identical diagnostic.
- `tests/v2/g16a_ingestion.test.mjs`: G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps — base/env, identical diagnostic.
- `tests/v2/nx07_migration_scope.test.mjs`: NX07 migration scope: migration 220 target accepts current catch-up — base/env, identical diagnostic.
- `tests/v2/nx07_migration_scope.test.mjs`: NX07 migration scope: G9r migration 240 target accepts current catch-up — base/env, identical diagnostic.
- `tests/v2/nx46_so_release_metadata.test.mjs`: NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs — base/env, identical diagnostic.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: NX75 lifetime: actual NX07 target cancellation drains startup before the next target — base/env, identical diagnostic.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts — base/env, identical diagnostic.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection — base/env, identical diagnostic.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal — base/env, identical diagnostic.
- `tests/pages/build_pages.test.mjs`: kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD — base/env, identical diagnostic.
- `tests/pages/build_pages.test.mjs`: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản — base/env, identical diagnostic.

The base controls used git worktree add --detach "$OUT/base-control" "$BASE", the already installed server dependency link, and primer planRuns for each exact file's loader/cwd with concurrency one and a 900 s child deadline. Commands/exit/signal are retained in base-selected-5-results.json and base-selected-1-results.json. Each file exited 1 with the same failures; none timed out or terminated by signal. The two bounded runner commands were:

```sh
node "$INPUT/deadline.mjs" 1800 node "$OUT/base_selected_controls.mjs" tests/nx86_mackit_negative_fixture.test.mjs tests/v2/g16a_ingestion.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node "$INPUT/deadline.mjs" 1800 node "$OUT/base_selected_controls.mjs" tests/pages/build_pages.test.mjs
```

The separately required NX20 control used node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs in BASE (exit 1, 24 pass / 2 fail / 0 skip). The g5b subtest and its failed parent reproduce the same native last-bit geometry mismatch. The full assertion object matches exactly (base-env-nx20.json, message SHA-256 `90ba866956b1c4cd2e7785dede5ca9818e9fc8556b229a5d0158e8c7b9aea890`). It is base/env under the host rule, independently of the selected 14 failures.

Owned baseline fixture copies and dependency symlink were removed, tracked/untracked cleanliness was checked, and git worktree remove "$OUT/base-control" exited 0 (base-control-cleanup-precheck.log, base-control-remove.exit).

Inherited selector skips, preserved and not counted as new coverage:

- attached inputs and recorded CSV hash, when explicitly enabled # R0_OV not set
- attach-gated full CITYX parity and every input checksum # R0_ATTACH not set
- make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force # không có python+Pillow
- splitTriptych: 3 khung, sai cỡ → lỗi "triptych size" # không có python+Pillow
- runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy # không có python+Pillow
- runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed # không có python+Pillow
- runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json # không có python+Pillow
- runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub # không có python+Pillow
- ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối # không có python+Pillow
- fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped # không có python+Pillow

## References, source/literal contracts and A4

The original BASE grep was git grep -n -F with the five facts.json symbols across tests/**, server/test/** and tools/** (base-reference-grep.log). The 14 direct hits classify as 10 owned checker/control lines and four historical nx167 fixture rows; the three transitive census/hygiene regressions remain read-only and ran through audit.mjs. Historical inventories and fixture enumerations were not rewritten.

The extended git grep -n -F -f "$OUT/additional-reference-patterns.txt" "$BASE" -- 'tests/**' 'server/test/**' 'tools/**' queried 59 paths/function/literal patterns and found 27 lines. Classification: 21 owned source/parser/control lines, four immutable nx167 fixture rows and two unrelated ESM resolve/load signature matches. No existing NX293 caller requires edits. The referenced MJS files (tests/docs/nx141_van_hanh_v2_refs.test.mjs, tests/fixtures/nx80/observe-loader.mjs, tests/talent/a/ports-loader.mjs) passed bounded node --check; extra grep and syntax results are in additional-reference-lines.log and additional-caller-checks.json. Broad word/signature collisions in additional-grep.log are unrelated read-only code, not consumers of this checker.

| Final check | Exit / result | Evidence |
| --- | --- | --- |
| node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE" | 0; Provides and all 7 paths inside WRITE_SET | a4-scope-provides.log |
| node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE" | 0 | final-diff-stat.log |
| node "$INPUT/deadline.mjs" 30 git diff --check "$BASE" | 0 | final-diff-check.log |
| actual E10 test plus its unchanged literal rules on all 6 changed MJS files | 0; no census hits | final-census.tap; a4-changed-census-rules.json |
| required script hygiene regression | 87 pass; 0 hits, 0 stale allowlist rows | regressions.tap, SCRIPT_HYGIENE summary |
| scanBrandText and brandHits, validated repository allowlist, all 7 final changed texts | 0 hits; no emoji/SVG additions | brand-scan.json |
| unchanged legacy control block and regression/fixture hashes | exact byte equality | dispatch-and-parity.json; a1-regression-hashes.json |

Only tests/docs/nx141_van_hanh_v2_refs.test.mjs, tests/docs/fixtures/nx293/{loader,probe,register,server_double}.mjs, tests/qa/nx293_runbook_preflight.test.mjs and this report change. server/test/helpers/client.mjs, docs/multiplayer/VAN_HANH_V2.md, server/src/**, server/ops/**, KNOWLEDGE.md, production content/assets/config and all protected paths are unchanged. No census allowlist, fixture baseline, production route/wire/event/content key, entitlement or owner flag changed.

## Limits

The fixtures prove preflight, retry, cache separation and cleanup behavior. They do not establish a historical CI root cause or a scene speedup. Selector runtime is descriptive; boot counts, completion and semantic assertions are the gates. All inherited failures/skips remain visible for Linux CI. Diag/GPU/render evidence is N/A: no world/render changes, real GPU use or browser captures. No remote network/download/install, push, deploy, release, credential access or child agents were used for the implementation. The inherited deployment tests use a local stub and dry-run/refusal controls.

## NX293 (2026-11-12)

Complete cheap validation before importing infrastructure. Cache in-flight work by canonical root and remove a rejected promise only if it still owns the entry. Keep file parsing and route extraction within the application's finally cleanup. Use isolated ESM instrumentation for deterministic import/boot/stop counts, then retain an ordinary real-server control for the full current router graph. Record native base/env failures without weakening their assertions.

STATUS: GO
