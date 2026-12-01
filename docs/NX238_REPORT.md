# NX238 — playable English controls and cues

Dispatch/source BASE: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`, recorded before edits in `base.sha`. Branch: `mac/NX238`. All comparisons use this pinned base.

The only production change is `js/jobs4/service/mechanic.js`. Exact `options.lang === 'en'` selects English; missing, unsupported and differently cased values select Vietnamese. The local catalogue pairs every leaf string/template. Parts and verbs use stable IDs; the four engine view states map the scorer's original values to display text. The good/bad sound branch still compares the original smooth-engine Vietnamese value, and sound IDs/payloads are unchanged.

The existing generated job-name pair supplies the title in the selected language. Ordinary mechanic tasks contain Vietnamese symptom strings, without localized symptom/prose records; the catalogue covers the 7 current labels. Unknown symptoms and parts receive a labelled original, preserving identifiers, proper names, quantities and units. Numbers use the selected locale only in display copy; CSS angles and serialized events retain their numeric representation.

Initial controls, step/order/hint updates, torque states, hold/release and tap-latch text, engine/completion text, picker/bench/angle accessibility, and symptom drawer visibility attributes are covered. Existing D1/D5 composition, action/slot selectors, mount alias and synchronous controller/qaPlan contract remain compatible. Frame-owned labels continue through the existing frame API. The service dispatcher and I1 caller remain unchanged; the regression mounts the real dispatcher with English and supplied kit/ports and checks I1's existing `common.lang` forwarding.

## Changed files

- `js/jobs4/service/mechanic.js`: paired copy and leaf view localization.
- `tests/v2/nx238_mechanic_lang.test.mjs`: failing-first regression and complete behavioral matrix.
- `tests/v2/fixtures/nx238/host.mjs`: 5,416-byte structural DOM/input fixture using the shared non-test helper; no test registration imports.
- `docs/NX238_REPORT.md`: this report. No incidental changes or census/fixture baseline updates.

## Behavioral evidence

The required ordinary-task English assertion failed before production edits: actual picker `Chọn bộ phận` and action `Chẩn đoán · Enter`, expected `Choose part` and `Diagnose · Enter`. `base-production-unchanged.txt` and the captured base establish the original source. Initial `base-red.tap`: exit 1, 35 tests, 9 pass, 26 fail, 0 skip/TODO. No setup/import/timeout failure provided the red evidence.

Final `final.tap`: exit 0, 36/36 pass, 0 skip/TODO. The initial implementation attempt had 34/35 passing; its sole failing assertion incorrectly assumed the order of I1 object spreads. The test now verifies the actual unchanged `...serviceMount,...common` call. That attempt is retained as `final-attempt-1.tap`; the required red predicate was unchanged. One additional all-fault-card matrix was added before final validation.

The matrix covers all 14 picker parts, all eight generated fault cards, all four ranks and three work modes, keyboard/touch, diagnosis/retry before disassembly, all 7 symptoms and labelled unknown data, rotation, step updates, loose/inclusive good/over-tight torque boundaries, smooth/vibrating/rattling engine words and both sound outcomes, decimal localization, left-handed/tap-to-hold behavior, and nine blur/cancel/dispose endings. VI/EN plans, serialized input logs, scorer/replay results and sound calls are equal. Shared tasks and design data retain identical JSON. Disposal is idempotent and leaves no listeners, captures or owned resources.

Required existing regression command: `existing.tap`, exit 0, 81/81 pass, 0 skip/TODO. Includes G6d mounts/mechanic, NX61 and NX219 audio checks, with their unchanged registered dependencies.

## Source and contract checks

Native host: darwin/arm64, Node v24.22.2. Final production Git blob: `0e22138102f82fd1efbac454b4c74c95220bbacc`; SHA-256: `d1e6f75a4813148850190bf47f98e8028f2b1774fdeffffde18dc6bbf8e9b051`. Baseline replays restored the final file byte for byte.

All eight REQUIRES source expressions pass against captured BASE. The dependency log gates were checked by trusted admission; live queue/log state was not queried or edited. Both Provides expressions pass on final source: `export function mountMechanic\(` and `export \{ mountMechanic as mount \}`. Actual alias identity, mounting, synchronous methods and qaPlan behavior pass in `final.tap`. Details: `audit.json`.

## Bounded commands and outcomes

Every command below uses the supplied deadline wrapper; `deadline N ...` means `node "$OUT/deadline.mjs" N ...`. `$BASE` is the captured pinned SHA above and `$OUT` is `/Users/macstudio/hp-world-work/jobs-out/NX238`.

| Gate | Exact command | Evidence in OUT | Exit / result |
|---|---|---|---|
| A1/A2 | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx238_mechanic_lang.test.mjs` | base-red.tap / final.tap | 1 (9 pass/26 fail) / 0 (36 pass) |
| A3 | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g6d_mounts.test.mjs tests/v2/g6d_mechanic.test.mjs tests/v2/nx61_service_hold_cancel.test.mjs tests/audio/nx219_job_sfx.test.mjs` | existing.tap | 0; 81 pass |
| A3 | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` | test-select.json; selection-recheck.json | 0; full=false; 482/1474 files |
| A3 | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 1` | test-select-run-attempt-1.log | 124; bounded publication-group interruption |
| A3 | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 4` | test-select-run.log; selector-supervisor.log | 124; bounded publication-group interruption |
| A4 | `deadline 180 node tools/check_i18n_js.mjs --ci --json` | i18n.json; base-i18n.json; base-i18n-comparison.json | 1 on both; identical inherited finding; mechanic 50 -> 0 |
| A4 | `deadline 60 git diff --check "$BASE"` | diff-check.txt | 0 |
| A4 | `deadline 60 git diff --stat "$BASE"` | diff-stat.txt | 0; final four-file staged scope |
| A4 | `deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` | hermetic.tap; exact-file base replay | 1 on both; 27 pass/2 fail, 0 skip |
| A4 | `deadline 180 node "$OUT/audit.mjs"` | audit.json; audit.log | 0; validated allowlist, changed-text scanBrandText/brandHits both zero |

## Complete selector coverage

The two required selector invocations reached their deadlines. Completed groups and ordered file prefixes were retained, then only unfinished files were continued through the unchanged exported `planRuns`/`runTests` API of the named selector. The Node interruption lists determine the earliest unfinished file; every later selected file is included. The original selection and every continuation are recorded in `test-select*.json`, `resume-selection-*.json`, `tail-selection-*.json` and `selector-final-coverage.json`. The initial comparison helper also compared diagnostic reason chains; two chains varied while the 482 file names stayed identical. This is recorded in `selection-check-notes.txt`.

| Original selected group | Completed file coverage | Evidence |
|---|---:|---|
| root/net | 76 | test-select-run.log, before v2 RUN |
| v2 | 152 | test-select-run.log, complete v2 group |
| other | 28 | test-select-rest.log, before server RUN |
| server | 155 + 65 | test-select-rest.log; test-select-server-tail.log |
| publication | 1 + 4 + 1 | test-select-pages.log; test-select-pages-tail.log; test-select-pages-final.log |
| Total | 482/482 | exact file-set union, no pending files |

Continuation commands were bounded at 1,800 s for `resume_selector.mjs pages/non_pages` (exit 124), 1,200 s for `run_tail.mjs pages` (124) and `run_tail.mjs server` (1), then 600 s for `run_tail.mjs pages --last` (0). These scripts call the unchanged selector API with the original admitted file names. Resource caps were one publication worker plus three other/server workers, at most four total. I1e had already failed on missing `/proc` while leaving known interval fixtures alive; only those owned fixture processes were stopped to allow later files to run. Failures remain in the raw logs and cleanup journals. No assertion or existing test was edited.

Literal TEST_SELECT lines from the completed 65-file server tail and final one-file publication tail:

```text
TEST_SELECT pass=556 fail=1 files=65 ms=249818 skip=3
TEST_SELECT pass=18 fail=0 files=1 ms=149276
```

Both selected client runs also execute and pass all 36 new mechanic cases. Full candidate failure evidence is retained in `selector-evidence.log`.

## Exact-file baseline diagnosis

Only observed failing assertions were replayed, using their exact files and Node name filters; the original selector coverage includes the complete files. Exact argument arrays, deadlines, exits, counts, raw messages and per-file logs are stored in `replay-candidate*.json`, `replay-base*.json` and `final-comparison.json`. BASE replays restore the sole changed production file from the captured Git object; every other tracked source/fixture already matches BASE. The final production bytes are restored afterwards. Commands are bounded; no whole baseline suite was run.

All persistent failures match candidate and BASE replays in names, error codes, semantic messages and counts. Complete diagnostics were also captured for the publication cases whose first selected output was compact. Equality normalizes owned scratch suffixes and Linux task IDs; NX83 additionally includes per-run PID, duration and TAP digest in its assertion JSON, so those observational fields and owned path suffixes are normalized while issues, status, inventory and counts remain exact. Every raw message is retained.

| Files | Candidate / BASE replay | Classification |
|---|---|---|
| `server/test/i1a_economy.test.js` | 1 / 1; 1 failed, 0 passed | base/env |
| `server/test/i1e_internal.test.js` | 1 / 1; 1 failed, 0 passed | base/env |
| `server/test/nx102_route_census.test.js` | 0 / 0; 0 failed, 2 passed | resolved transient; isolated candidate/base pass |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 / 1; 1 failed, 0 passed | base/env |
| `server/test/nxzcap_port_room.test.js` | 1 / 1; 1 failed, 0 passed | base/env |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 / 1; 1 failed, 0 passed | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 / 1; 4 failed, 0 passed | base/env |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 0 / 0; 0 failed, 34 passed | resolved transient; isolated candidate/base pass |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0 / 0; 0 failed, 2 passed | resolved transient; isolated candidate/base pass |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1; 1 failed, 0 passed | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 1; 2 failed, 1 passed | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 / 1; 4 failed, 0 passed | base/env |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1 / 1; 8 failed, 0 passed | base/env |
| `tests/e10_hermetic_census.test.mjs`, `tests/nx20_hermetic_inputs.test.mjs` | 1 / 1; 2 failed, 27 passed | base/env |
| `tests/pages/build_pages.test.mjs` | 1 / 1; 2 failed, 0 passed | base/env |
| `tests/pages/glb_parts.test.mjs` | 1 / 1; 1 failed, 0 passed | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 / 1; 3 failed, 0 passed | base/env |

Per MAC_TEST_RULE, the reproduced inherited failures are **base/env**. They include Linux process APIs, unchanged numeric/route/receipt expectations, the existing JavaScript ratchet and publication fixtures. NX87, NX102 and native origin probes pass in isolated candidate and base replays, resolving the earlier resource-dependent failures. No shared baseline, census, content, scorer, audio or fixture was modified to obtain these results.

## Localization, scope and limits

`scanJsLiterals` reports zero findings for this leaf. The repository CI ratchet still fails on the same single `js/lm/index.js` finding and 3-to-4 growth on both BASE and candidate. Total inventory decreases from 9,657 to 9,607; all 50 removed findings belong to this mechanic. Reviewed allowlists and baselines are unchanged. Changed-text `scanBrandText` and `brandHits`, after `validateAllowlist`, report zero hits for all four files.

Scope includes tracked differences and untracked additions: exactly the four listed WRITE_SET files. The sole new fixture is 5,416 bytes (below 64 KiB per file and 256 KiB total), contains no host-path or pinned-SHA literals, and imports no `*.test.*` file. Action/slot selectors, qaPlan source, actor geometry, pointer/keyboard lifetime code and listener wiring match BASE. Shared frame, dispatcher, I1, scorers, generated data, capture host and audio remain read-only. No incidental census rows or runtime/route/wire/content/entitlement keys were added.

New mechanic verification is structural DOM/input work on the CPU. No renderer/world change or GPU/performance conclusion is part of this deliverable. Production feature work finished before T+135; remaining work was verification, reporting and commit. Remaining NX238 gaps: none. Inherited Mac results and transient resource observations are documented above for the Linux CI rerun. Final checklist: `$OUT/self_review.md`.

## NX238 (2026-11-12)

- Bản địa hóa mechanic ở lớp hiển thị: giữ nguyên ID bộ phận/thao tác và giá trị engine tiếng Việt từ scorer; chỉ ánh xạ sang chữ theo ngôn ngữ. Nhánh âm thanh phải so sánh trạng thái nội bộ, không so sánh chữ đã dịch.
- Dùng catalogue cục bộ với từng cặp `vi/en` và cùng placeholder để scanner chứng minh đủ bản dịch. Định dạng số theo locale chỉ tại text/ARIA; CSS, log đầu vào và điểm replay giữ nguyên.
- Fixture kiểm DOM nên dùng helper không đăng ký test. Chứng minh cả caller thật, cập nhật động, ARIA, mọi kết thúc hold và parity VI/EN; không sửa frame/scorer/census hoặc dữ liệu sinh để dịch chữ của leaf.

STATUS: GO
