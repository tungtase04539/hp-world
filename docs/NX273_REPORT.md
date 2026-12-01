# NX273 — Photo mission overlay DOM retention

Implementation commit: 0266c0f3c33b91acc2547877518658e0f390bfef. Branch: mac/NX273. Dispatch/base: 5751c086cb89c3bd1cdaa054c7762c0a18439341. Planning SHA: eec0c7e31f3e9e9b6665557da8b978e5d43e251d. Host: Darwin arm64. Evidence directory: /Users/macstudio/hp-world-work/jobs-out/NX273.

The overlay scores the current photo camera, player, render size, resolved target, hour and weather on every active update. It projects current checklist text/state and reconciles retained rows by check key. Identical rows/footer receive no writes. Mission/free-photo structure changes and root retirement clear the relevant retained nodes. Brief headings, ARIA labels and options translate in place without selecting another mission or calling its command.

Timer, status and final-result regions stay independent. The shutter-timer factory is byte-identical to base. Rebuilding a brief on the same photo root/camera preserves its pending countdown; retiring the actual root/camera cancels it. Existing classes, roles, guide percentages, pending labels, result copy and actions remain.

## TASK and A1–A2

The new test was written and run before production changed. The actual overlay mounted on .d4-photo with a real selected catalogue mission; its second update replaced the first checklist child on base. This was an assertion failure, not a setup/import/ENOENT/timeout/skip/TODO failure.

The test command used for red and final was:

~~~sh
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx273_photo_overlay_idle.test.mjs
~~~

| Evidence | Exit | Result |
| --- | ---: | --- |
| base-red.tap | 1 | Required first-child identity assertion fails on untouched base; 11 failed cases, no skip/TODO |
| base-red-recheck.tap | 1 | Final regression source rechecked against pinned base; same identity witness |
| final.tap | 0 | 11/11 pass, no skip/TODO |
| review-timer-red.tap | 1 | Review caught an introduced same-owner brief-rebuild countdown cancellation; corrected before the selector v2 group |

The counted DOM uses the shipped 362-row catalogue and its 60 real missions. After first stable update, 60 updates advanced time by one second each. Every row, footer and descendant text node retained its reference. Exact counts: creates 0, checklist replacements 0, text writes 0, all checklist writes 0; live renderer samples 60 and time reads 60.

Cases cover one-row camera verdict changes at the same timestamp; camera position, player availability, renderer size, resolved-target replacement/waiting state; mission/free-photo transitions; size/hour/weather rule changes; locale and option labels without mission commands; online pending and missing shots; all UI-hide inputs; root replacement/disconnect; busy/full/unavailable/save status; full pass/fail/ungraded result copy and actions; timer independence; same-owner brief rebuild; and disposal.

The initial red attempt was stopped while Node formatted a recursive DOM assertion. Its exit 124 and output remain in base-red-initial-aborted.tap. Compact fixture inspection fixed the diagnostics; that attempt is not the required red witness.

## A3

~~~sh
deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g16d_view.test.mjs tests/v2/g16d_core.test.mjs tests/v2/nx69_shutter_root_lifetime.test.mjs
~~~

regressions-final.tap: exit 0, 71/71 pass, no skips/TODO. All three existing files, including the NXQa/NX69 timer-owner tests, remain byte-identical to base. These files also occur in the selection and are counted once.

The selector JSON was captured separately from stderr, parsed strictly, checked for full === false, and checked again before retries. Selection: 492 of 1,507 files, full:false, identical across all validated plans. The initial mixed stdout/stderr JSON was rejected with exit 1 and retained; no run used that invalid JSON.

~~~sh
deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --json --no-cache
deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache
~~~

Both exact 1800-second attempts reached the server group and exited 124. Their complete logs/exits are retained in selected-run-initial-timeout.tap and selected-run-second-timeout.tap. Each JSON plan was revalidated as the same full:false selection. The canonical command was then repeated with a 3600-second bound, preserving all 492 files and the default test ordering/concurrency:

~~~sh
deadline 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache
~~~

The 3600-second whole run also exited 124 during the server group. Its log remains selected-run.tap. A bounded continuation invokes the original selector module exports planRuns/runTests with the unexecuted suffix, the last confirmed file again, and four earlier server failures. It preserves the original serial server order. coverage-audit.json proves 405 completed-prefix files plus 91 continued files, with four replays, cover all 492 original selected files. No selected file was dropped and no aggregate TEST_SELECT marker was synthesized. The continuation command was deadline 900 node /Users/macstudio/hp-world-work/jobs-out/NX273/continue_selected.mjs; exit 1 reflects the inherited failures below. All whole-run timeout exits are retained.

Literal final runner result:

~~~text
TEST_SELECT pass=909 fail=5 files=91 ms=717407 skip=3
~~~

Clean pinned-base comparisons reproduce all 33 failing assertions across 14 files: base/env under the Mac host rule. base-checkout-clean.json proves HEAD at the pinned base and empty Git status, including absence of NX273 additions; frozen files and staged entries were restored afterward. Comparison commands are bounded exact-file runs, with exact failed-name filters for the expensive Pages files. comparison-resolution.json records every file, failure count and evidence path. The only normalization is the variable PID in the identical missing Linux /proc/self/task/<pid>/children error; raw messages are retained. The initial friends worker exit passed the continuation, an explicit clean-base run and an explicit final run (both exits 0); it is retained as transient, not counted as a persistent feature failure. The initial raw comparison exit 1 remains recorded, with its PID-only mismatch resolved by comparison-resolution-final.txt (exit 0).

- tests/nx86_mackit_negative_fixture.test.mjs: base/env, 4 identical failure(s); base-failed-000.tap
- tests/v2/g16a_ingestion.test.mjs: base/env, 1 identical failure(s); base-failed-001.tap
- tests/v2/i1e_activation.test.mjs: base/env, 1 identical failure(s); base-failed-002.tap
- tests/v2/nx07_migration_scope.test.mjs: base/env, 2 identical failure(s); base-failed-003.tap
- tests/v2/nx46_so_release_metadata.test.mjs: base/env, 1 identical failure(s); base-failed-004.tap
- tests/v2/nx75_migration_fixture_lifetime.test.mjs: base/env, 4 identical failure(s); base-failed-005.tap
- tests/v2/nx76_phone_fixture_ownership.test.mjs: base/env, 8 identical failure(s); base-failed-006.tap
- tests/pages/build_pages.test.mjs: base/env, 2 identical failure(s); base-failed-007.tap
- tests/pages/glb_parts.test.mjs: base/env, 1 identical failure(s); base-failed-008.tap
- tests/pages/nx83_release_fixture_lifetime.test.mjs: base/env, 3 identical failure(s); base-failed-009.tap
- tests/i18n/nx131_js_scan.test.mjs: base/env, 1 identical failure(s); base-failed-010.tap
- server/test/i1a_economy.test.js: base/env, 1 identical failure(s); base-failed-011.tap
- server/test/i1e_internal.test.js: base/env, 1 identical failure(s); base-failed-012.tap
- server/test/nx140_gateway_seq_fuzz.test.js: base/env, 3 identical failure(s); base-failed-013.tap

The I1e fixture left interval descendants alive after completing its assertions. Only those verified owned descendants were terminated, preserving the test failure. The same cleanup was used for its base comparison. Details are in selected-fixture-cleanup.json, selected-run.tap.fixtures.json and base-comparison.json. No repository fixture, selected test or selector source was changed to repair inherited failures.

## A4 and scope

~~~sh
deadline 180 node tools/check_i18n_js.mjs --ci --json
deadline 60 git diff --check 5751c086cb89c3bd1cdaa054c7762c0a18439341
deadline 60 git diff --stat 5751c086cb89c3bd1cdaa054c7762c0a18439341
deadline 60 git diff --name-only 5751c086cb89c3bd1cdaa054c7762c0a18439341
deadline 60 git ls-files --others --exclude-standard
~~~

The i18n CI command exits 1 because 14 findings in unchanged js/lm/index.js and js/phone/house.js match base; the former also has one inherited growth row. NX273 has zero new findings and zero growth, with allowed overlay findings decreasing from 11 to 10. The Vietnamese literal multiset is unchanged. i18n-final.json and i18n-comparison.json retain the exact results. No baseline was refreshed.

Only the four allowed paths change: js/v2/so_overlay.js, tests/v2/nx273_photo_overlay_idle.test.mjs, tests/v2/fixtures/nx273/counted_dom.mjs and docs/NX273_REPORT.md. Diff check/stat/names/untracked commands and scope.json retain the final scope audit. No incidentals. The final report is identical in this repository and the OUT directory.

The changed-file brand scan calls scanBrandText with validateAllowlist of the current allowlist: zero unallowed hits across the four changed source/test/fixture/report files (brands.json). Each source/fixture/reference hit is retained and classified in reference-classification.json: 303 hits across 172 files; 292 read-only regression hits and 11 owned hits. All 12 planning references are retained as read-only regression; incidentals: none. No new shared census row or pin refresh.

Source contract gate: all six Requires pass against BASE using JS RegExp with the m flag; both Provides pass against final. createSoOverlay and createShutterTimer remain source-compatible and are exercised by actual calls. contracts.json records each regex and the unchanged scorer/timer/protected-reference hashes.

Log gates remain admission-owned. The dispatcher supplied G16dFU merge 96622b679a51b80e62d1822d7029a7abc8b718d2 at admission log line 2413 and NXQa merge f3498cdf558a3bdc617b4b5013a5b2200742218c at line 11523. Both are independently verified ancestors of pinned BASE; no tagged unmerged follow-up remains. The final broad grep also found an old Knowledge-only prose mention of G16dFU, classified in dependency-mentions.json; it has no FU job tag or code changes. No merge marker was synthesized and the stale local noibo ref was never used as a diff target.

Exact commands/exits for acceptance are in the adjacent .command.json files and commands.jsonl. Full failed outputs and helper preflight failures remain outside the checkout.

## Limits

This is an exact DOM/state gate. It makes no timing, CPU, GPU, Metal, layout or screenshot claim. No world/render geometry changed; diag/waterbfs/GPU evidence is inapplicable. Installed dependencies only; no downloads, installs, child agents, push, deployment, release or shared rule/content/asset edits.

## NX273 (2026-11-12)

Chấm lại ảnh sống trước, rồi chỉ ghi DOM khi nội dung hiển thị đổi. Giữ định danh hàng và đếm cả lần ghi giống nhau để bắt vòng dựng lại. Tách vòng đời bộ nhớ DOM khỏi chủ hẹn giờ: dựng lại đề trên cùng gốc/máy ảnh phải giữ lượt đếm đang chờ; thay hoặc đóng chủ ảnh mới huỷ lượt đó.

STATUS: GO
