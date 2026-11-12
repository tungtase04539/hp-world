# NX294F — ABBA summary integrity

The implementation passes the new regression and all four mandatory graphics acceptance files. Overall status is NO-GO because the initial selector attempt inherited browser capability variables and ran an existing browser fixture. The completed CPU-only selector has 21 failures, all reproduced on the pinned base; those base/env failures are not the reason for NO-GO.

- Pinned BASE and dispatch HEAD: `be5f896f9ee5cf00964420a546dec443cf0b267e`. No comparison used the local noibo ref.
- Implementation branch: `mac/NX294F`; native darwin/arm64, v24.22.2.
- Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NX294F`.
- No attachments were supplied. NX294F explicitly waived the original archive/bootstrap and dependency-marker gates; no merge marker was synthesized. The unavailable first attempt was not used.
- Read CLAUDE.md and relevant KNOWLEDGE.md testing, CPU-fixture and brand guidance. KNOWLEDGE.md remains unchanged; the append-ready lesson is below.

## Behavior and scope

The base pairedSummary only groups viewport/view/pair, so duplicate order slots or incompatible captures can produce numeric deltas. The implementation adds five private validation helpers and one validation call before the unchanged arithmetic. Contradictions throw ERR_ABBA_INTEGRITY with string pair, viewport and view properties and identity in the message.

Scheduled cells require unique integer slots 0..3 with sides A,B,B,A. Supplied pair/run identifiers must be finite and nonnegative. Numeric strings are inspected for identifier/scale validation without mutating rows; timing/count strings remain unavailable to the existing arithmetic. Incomplete, consistent groups keep their existing empty/skip behavior.

Valid measurement rows compare phase, GPU, TIER, profile, profileSource and targetFps across the corpus because overall aggregates across views and viewports. Viewport/view presence must also be consistent among valid measurements, while their values may identify different views/viewports; grouping/public-key aliases reject. Optional identity fields may be omitted everywhere; partial presence or incompatible String(value) values reject. renderScale is only checked for a supplied finite positive value and may vary between sides.

Rows with valid false, "false", 0 or "0", or positive numeric errors, still occupy scheduled slots and undergo side/duplicate/identifier checks, but do not contribute identity. Their existing invalidRows/timing/count skip semantics are unchanged. Golden startup diagnostics with run "boot"/"plans" and no pair/order retain their existing non-scheduled behavior when they have no finite selected measurements; numeric measurements without slots reject, including custom counters. A diagnostic label on a scheduled cell still rejects. The read-only golden runner emits unmeasured startup records. Supplied renderScale is validated even on diagnostics.

CSV_HEADER, parseCSV, csvRow, abba, validRow, median, staticServer, enterSolo, all other exports, and the original paired-summary arithmetic are byte-preserved. The audit removes only the private helper block and its single call and asserts exact equality to BASE. Both capture runners and all existing test names, counts and fixtures remain unchanged.

WRITE_SET only:

- tools/qa/gfx/perf_gate_lib.mjs
- tests/qa/nx294_abba_integrity.test.mjs
- docs/NX294_REPORT.md

## A0–A4 commands and evidence

Command notation below uses E above, BASE above, D="$E/deadline.mjs", A="$E/audit.mjs", and S="/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs". The local audit was re-derived because no original input archive was attached. Every command has its .exit.json; later bounded commands also have .run.json. Exact arguments are retained there. Test concurrency is one; hygiene itself bounds syntax children at four.

| Gate | Command after node | Exit / evidence |
| --- | --- | --- |
| A0 | "$D" 60 "$E/inputs.log" node "$A" inputs | 0; inputs.json records base, branch, architecture and selector hash |
| Contracts | "$D" 120 "$E/contracts.log" node "$A" contracts "$BASE" | 0; contracts.json |
| A1 initial | "$D" 300 "$E/base-red.tap" node --test --test-concurrency=1 tests/qa/nx294_abba_integrity.test.mjs | expected 1; initial 25 tests, 11 pass, 14 fail, zero skips |
| A1 final-file control | "$D" 300 "$E/base-red-final-28-control.log" node "$E/base-control.mjs" base-red-final-28.tap --test --test-concurrency=1 --test-reporter=tap tests/qa/nx294_abba_integrity.test.mjs | expected 1; final 28 tests, 12 pass, 16 fail, zero skips |
| Self-review regression | "$D" 300 "$E/self-review-red.tap" node --test --test-concurrency=1 --test-reporter=tap tests/qa/nx294_abba_integrity.test.mjs | expected 1; 26 pass/1 fail before dimension-presence correction |
| Diagnostic regression | "$D" 300 "$E/diagnostic-red.tap" node --test --test-concurrency=1 --test-reporter=tap tests/qa/nx294_abba_integrity.test.mjs | expected 1; 27 pass/1 fail before numeric-diagnostic correction |
| A2 | "$D" 300 "$E/final.tap" node --test --test-concurrency=1 tests/qa/nx294_abba_integrity.test.mjs | 0; 28/28, zero skips |
| Plain/register compatibility | "$D" 300 "$E/final-register.tap" node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/qa/nx294_abba_integrity.test.mjs | 0; 28/28, zero skips |
| A2 regressions | "$D" 2400 "$E/regressions-final.tap" node "$A" regressions | 1; 157 tests, 155 pass, 2 base/env failures; regressions.json |
| References | "$D" 300 "$E/references.log" node "$A" references "$BASE" | 0; references.json and references.md |
| A3 plan | "$D" 180 "$E/test-select-plan-frozen.log" node "$A" plan "$BASE" | 0; test-select-plan.json, full=false, 98/1574 |
| A3 run | "$D" 1800 "$E/test-select.log" env -u CHROME_PATH -u PW_PATH node "$S" --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 900000 | 1; completed all 98 selected files |
| Attribution | "$D" 60 "$E/outcomes.log" node "$A" outcomes "$BASE" | 0; selected-outcomes.json checks all failed names and base signatures |
| A4 | "$D" 120 "$E/final-audit.log" node "$A" final "$BASE" | 0; final-audit.json and brands.json |
| A4 diff | "$D" 30 "$E/diff-stat.log" git diff --stat "$BASE" | 0; three allowed files |

The initial default reporter output is retained in base-red.tap; initial green runs are in first-green.tap/first-green-register.tap. Before implementation, the library diff was empty (base-source.diff). base-test.diff and base-regression.test.mjs retain the initial 25-case test. Read-only module-load overlays against git show BASE:tools/qa/gfx/perf_gate_lib.mjs reproduce both the initial 11 pass/14 fail result (base-red-control.tap) and the final 28-case 12 pass/16 fail result (base-red-final-28.tap). The named duplicate-slot assertion fails with "Missing expected exception", rather than setup/import/timeout failure; that fixture produces medianDelta 30 on base.

Final self-review added two dimension-presence cases before tightening that boundary: a missing viewport/view could previously form a separate incomplete group. self-review-red.tap records the first implementation failing that new assertion (26 pass/1 fail). A further diagnostic case proves un-slotted boot/plans records could produce a numeric delta (diagnostic-red.tap: 27 pass/1 fail) before the diagnostic guard. Both fail on pinned BASE. The existing 25 cases were preserved, no assertion was weakened, and no test changes followed the final 28-case red capture. final-regression.test.mjs/final-regression.json preserve that exact source; frozen-source.json binds it and the library to the entire final selector run.
Final regression source SHA-256: `86c9e054733cf38c3dbd8fd57dae46a06b5f60c8eb0bc784e5fcef13dcbbd273`; initial 25-case SHA-256: `8432e1718751969edc218f0b326779dc86b7a1f5d3db8ece9a8771bc4f568386`.

The new 28-test file covers all 24 quartet permutations, five full ABBA pairs, every prefix 0..20, every missing-cell subset, missing/invalid identifiers and scales, metadata mismatch/partial presence including viewport/view presence, alias collisions, two viewports and three views, per-pair weighting under reorder, unavailable/string/nonfinite metrics, CSV non-conversion, software structural counts, unmeasured startup diagnostics and numeric/custom counter rejection without slots. The failure-prefix case checks 20 failure positions × six failure markers × 20 prefixes against frozen dispatch arithmetic. Failure duplicates and mixed GPU among valid rows still reject. Failure rows with omitted viewport/view still preserve dispatch results; valid numeric/string dimension identities and consistently omitted legacy dimensions remain accepted. This test imports no three/js modules and passes plain and with the register.

| Exact read-only regression | Pass / tests | Exit | Evidence |
| --- | --- | --- | --- |
| tests/gfx_perf_gate.test.mjs | 3/3 | 0 | regression-gfx_perf_gate.test.mjs.tap |
| tests/gfx_xb10ardy_street.test.mjs | 23/23 | 0 | regression-gfx_xb10ardy_street.test.mjs.tap |
| tests/gfx_xb10a_bundle.test.mjs | 12/12 | 0 | regression-gfx_xb10a_bundle.test.mjs.tap |
| tests/lean_hud_perf.test.mjs | 3/3 | 0 | regression-lean_hud_perf.test.mjs.tap |
| tests/e10_hermetic_census.test.mjs | 3/3 | 0 | regression-e10_hermetic_census.test.mjs.tap |
| tests/nx20_hermetic_inputs.test.mjs | 24/26 | 1 (base/env) | regression-nx20_hermetic_inputs.test.mjs.tap |
| tests/tools/script_hygiene.test.mjs | 87/87 | 0 | regression-script_hygiene.test.mjs.tap |

Street parity was also run before and after the library edit with the same node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10ardy_street.test.mjs command under a 300-second deadline: base-street.tap and final-street.tap are both 23/23, exit 0. The repeated regression-gfx_xb10ardy_street.test.mjs.tap validates both final corrections at 23/23. The required perf gate (3/3), bundle (12/12), street (23/23) and new integrity (28/28) files are green.

## Selector and bounded base controls

Literal completed selector line:

```text
TEST_SELECT pass=1178 fail=21 files=98 ms=1001135 skip=20
```

All selected failed file lines:

```text
TEST_SELECT_FAILED tests/cityx_traffic_data.test.mjs
TEST_SELECT_FAILED tests/fix2fu_watchdog.test.mjs
TEST_SELECT_FAILED tests/nx78_cityx_fixture_isolation.test.mjs
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/v2/g16a_ingestion.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx46_so_release_metadata.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

All 21 assertion failures below are base/env. Each bounded control uses the unchanged exact test file and pinned library bytes through base-control.mjs/base-register.mjs. All tracked files outside WRITE_SET are unchanged, and no baseline worktree or alternative branch was used. Controls have a 300-second outer deadline (watchdog: 15 seconds plus cleanup grace) and 900-second inner deadline. Root/v2 controls use --import ./tests/net/register.mjs; the pages control is plain with --test-name-pattern "kế hoạch dựng từ HEAD|deploy_pages: giữ cổng cấm phát hành". CPU controls remove browser capability variables. Baseline controls do not replace or drop any selected final test.

| Failed assertion (every occurrence retained) | Base control |
| --- | --- |
| tests/cityx_traffic_data.test.mjs:137 — real deck-aware core, Float32 round trip and ordered extension retain upstream semantics | base-cityx.tap |
| tests/fix2fu_watchdog.test.mjs:8 — FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | base-watchdog.tap |
| tests/fix2fu_watchdog.test.mjs:17 — FIX2FU idle watchdog also kills owned descendants with separate process groups | base-watchdog.tap |
| tests/fix2fu_watchdog.test.mjs:27 — FIX2FU watchdog preserves the probe exit and summary on normal completion | base-watchdog.tap |
| tests/cityx_traffic_data.test.mjs:137 — real deck-aware core, Float32 round trip and ordered extension retain upstream semantics | base-cityx.tap |
| tests/nx78_cityx_fixture_isolation.test.mjs:14 — NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation | base-nx78.tap |
| tests/nx86_mackit_negative_fixture.test.mjs:8 — NX86 actual original consumer passes inside a three-slot outer environment | base-nx86.tap |
| tests/nx86_mackit_negative_fixture.test.mjs:34 — NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base-nx86.tap |
| tests/nx86_mackit_negative_fixture.test.mjs:34 — NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base-nx86.tap |
| tests/nx86_mackit_negative_fixture.test.mjs:34 — NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base-nx86.tap |
| tests/v2/g16a_ingestion.test.mjs:9 — G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | base-g16a.tap |
| tests/v2/i1e_activation.test.mjs:153 — I1e smoke timeout cleans a real detached grandchild before returning | base-i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs:12 — NX07 migration scope: migration 220 target accepts current catch-up | base-nx07.tap |
| tests/v2/nx07_migration_scope.test.mjs:17 — NX07 migration scope: G9r migration 240 target accepts current catch-up | base-nx07.tap |
| tests/v2/nx46_so_release_metadata.test.mjs:139 — NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | base-nx46.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:32 — NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base-nx75.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:88 — NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base-nx75.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:107 — NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base-nx75.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:207 — NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base-nx75.tap |
| tests/pages/build_pages.test.mjs:175 — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base-pages.tap |
| tests/pages/build_pages.test.mjs:449 — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base-pages.tap |

Matching evidence: traffic compares the same 26.710436557693374 versus 26.71043655769337 (also registered by NX78); watchdog/I1e lack /proc; NX78 lacks /usr/bin/prlimit; NX86 cannot resolve prctl; NX07/NX75 require the Linux supervisor, with the same NX75 startup-held assertion; G16a/NX46 fail the same content/v2/so16/art.json byte assertion. The pages cases reproduce the existing source-context refusal starting at js/act3d/textures.js:41:20, including the same stubbed publication refusal. No production publication, account or login operation was performed; those tests use the committed stub.

The separately required NX20 file has the same 24 pass/2 fail on base and final (base-nx20.tap): the G5b exact geometry fixture differs at the same final numeric bits; one leaf failure also fails its parent. The watchdog control reports three identical ENOENT assertions; its inner test exits 1 after owned cleanup, and its outer bounded controller records 124 because cleanup exceeded its 15-second cap. selected-outcomes.json retains full errors and matched signatures. None of these controls proves a historical CI root cause.

Twenty inherited skips remain visible and supply no acceptance coverage:

- XB2b every core family has complete measured LOD1 coverage: T3 # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- XB2b every core family has complete measured LOD1 coverage: T2 # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- XB2b every core family has complete measured LOD1 coverage: T2M # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- XB2b every core family has complete measured LOD1 coverage: T1 # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- XB2b every core family has complete measured LOD1 coverage: T0 # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- XB2b visible street night lit sets equal at 0, 30 and 60 degrees # ENV: set XB2B_STREET_NIGHT_OUT for the serial Chromium street gate
- XB2bK CPU Chromium: two selected keys, repeated bakes in one owned session # ENV: CPU Chromium/playwright-core unavailable
- XB3RFU CITYX LOD1 roof uids are a subset of each profile far set # No cityx path under js/gfx/kits; XB8b2 roof capacity is outside --check.
- attached inputs and recorded CSV hash, when explicitly enabled # R0_OV not set
- attach-gated full CITYX parity and every input checksum # R0_ATTACH not set
- NXJc native origin Start remains reachable with the production stylesheet cascade # native Chromium environment required
- NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions # native Chromium environment required
- make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force # không có python+Pillow
- splitTriptych: 3 khung, sai cỡ → lỗi "triptych size" # không có python+Pillow
- runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy # không có python+Pillow
- runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed # không có python+Pillow
- runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json # không có python+Pillow
- runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub # không có python+Pillow
- ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối # không có python+Pillow
- fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped # không có python+Pillow

## References, contracts and final checks

BASE git grep -n -F across tests/**, server/test/** and tools/** re-derived 13062 classified hits with 137 additional source-literal/helper/path patterns. references-base.log, references-additional.log, references.json and references.md retain every path/line classification (binary literal coincidences explicitly have no line).

- pairedSummary/CSV_HEADER declarations in perf_gate_lib are WRITE_SET. The three public exports/signature contracts and software-summary test anchor pass against BASE/final as applicable.
- perf_gate.mjs:9,32,81 and xb10_perf_golden.mjs:11,236,238 are read-only capture callers; the unchanged CPU fixtures/source contracts and all-prefix tests cover their incremental saves and failure rows.
- tests/gfx_perf_gate.test.mjs:3,6,12,16 is the direct statistics regression. tests/fixtures/gfx_xb10a/bundle.mjs:7,57 and xb10_bundle.mjs:9,143 are read-only CSV/bundle consumers exercised by the 12-test fixture.
- lean_hud_perf pairedSummary is a different module; its three tests pass unchanged. ring_buildings CSV_HEADER is unrelated. Remaining unchanged utility importers and literal coincidences add no new call edge; byte preservation plus the selected regressions protect their existing contracts.
- Census: 3/3 after staging the new test, zero new external-input misses. Hygiene: 87/87, zero skips, zero unallowlisted/stale hits, 469 shell syntax files checked with the available supported shell.
- Final changed/untracked paths versus WRITE_SET, Provides, git diff --check, byte preservation and branch checks pass in final-audit.json. The final committed worktree status is recorded in commit-verification.json.
- Changed-file scanBrandText/brandHits uses validated tools/data/brand_grep_allow.json: three files, zero hits, no new exceptions (brands.json). All existing source/fixture files outside WRITE_SET remain untouched.

## Constraint failure and limits

FAIL: the initial selector inherited CHROME_PATH/PW_PATH. Its existing "XB2bK CPU Chromium: two selected keys, repeated bakes in one owned session" test ran a real browser and passed its one-launch/one-close checks. That launch was outside this task’s no-browser boundary. Its temporary fixture evidence is excluded from acceptance. The later native rendered test was still waiting for the GPU lease: native-browser-not-run.json records browserLaunches 0, rows 0 and stateRows 0; that owned attempt was stopped before its native launch. test-select-initial.log and native-selector-stop.json retain the incident. The final selector explicitly removed both browser variables and reports those existing capability guards as skips. The earlier launch cannot be undone, so Task 5/no-browser remains FAIL and the overall report is NO-GO despite the passing deliverable tests.

The read-only Linux-only watchdog and I1e fixtures also left live test children after reporting /proc failures. Only this session’s proven descendants whose cwd was inside this worktree/E were reaped. inspect-owned-*.log, cleanup-*-watchdog-*.log, owned-watchdog-cleanup-*.json and reap-i1e-*.json record ownership checks before signals. One already-recorded child became reparented when its owned test process exited; recorded-orphan-cleanup.json verifies its original ancestry, unchanged pre-snapshot birth time (no PID reuse), parent cleanup by this session and current worktree cwd before reaping it. No process was selected by name, port or base SHA, and no other job’s process, port or temporary files were changed.

No network fetch, installation, push, real deployment, credential/auth-home access, child agent, production runtime/content/asset change, or shared-object repair was performed. GPU/world diagnostics and performance certification are N/A. No real-GPU renderer or speedup is claimed; test durations are descriptive only. The shared packed-object finding was informational and left alone.

## NX294 (2026-11-12)

- Validate scheduled ABBA slot/side contradictions on every save; consistent prefixes must remain saveable.
- Failure rows can retain slots without measurement identity. Comparing their absent GPU/profile source masks the real capture error; excluding them from identity must not change dispatch invalidRows or timing/count arithmetic.
- Compare valid corpus identity before a public overall summary can mix captures. Treat renderScale as a positive measured window value, and keep timing strings unavailable until a caller converts them.
- For a CPU-only job, remove inherited browser capability variables before running the selector. Existing environment guards are not evidence of rendered/GPU acceptance.

The completed code and this report are committed only on mac/NX294F with the requested Vietnamese message and exact co-author trailer. Commit details and clean status are in commit.log/commit-verification.json. The final item-by-item review is E/self_review.md; the no-browser constraint is the retained FAIL.

STATUS: NO-GO: initial selector launched an existing browser fixture despite the no-browser constraint
