# NX240 — River fishing controls and cues in English

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX240`.
Implementation source commit: `aa72448ddbbb665698b9d86bee41362b1223fdac`.
Fishing source SHA-256: `66a703a33b5b29b3addc978f2862e10d5b372f19f00374ea391202ec474f97e7`.
Native host: darwin arm64, Node v24.22.2. Start: 2026-11-12 11:21:34 UTC; production source frozen at 11:35:40 UTC, before T+155. All feature work stopped before verification. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX240`.

`mountFisher` now chooses English only for `options.lang === 'en'`; all other or missing values choose Vietnamese. A complete local catalogue pairs every leaf-owned label and template. Initial controls, live water/float/net/power/timing cues, rank/role/round/lane status, completion and catch cards, image alternatives, canvas labels and control ARIA use that selection. Numeric display uses en-US or vi-VN. Current design names and prose titles select their supplied translation; missing prose preserves a supplied proper name or uses a labelled catch identity.

The existing five action controls, selectors, D1/D5 structure and camera/input flow remain. The geometry builder and `qaPlan` are byte-identical to BASE. The presentation's added language option is optional and defaults to Vietnamese. Shared frame labels remain owned by NX235; this leaf uses its existing title/step/feedback APIs without rewriting frame DOM. Service dispatcher, capture host, shared rules, content, generators, audio, hobby owners and runtime registries remain unchanged.

The hold button updates `aria-pressed` synchronously after a successful press. Catch-card caching includes confirmation state so an asynchronous authoritative receipt changes the estimated heading even when its fish records equal the preview. Neither change alters events, catches or scoring.

## Behaviour and regression evidence

All commands below use the supplied bounded `deadline.mjs` in OUT. No full-suite result is claimed.

| Check | Bound / exact command | Exit | Result / evidence |
| --- | --- | --- | --- |
| A1, test first on unchanged BASE | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx240_fishing_lang.test.mjs` | 1 | `base-red.tap`: 18 tests, 3 pass / 15 fail, 0 skip/TODO. Required behavioural assertion sees `Đọc nước · R` and `Quăng cần · Space` instead of English. `contract-base.json` records production unchanged and all eight API checks passing before edits. |
| A2, final regression | Same command | 0 | `final.tap`: 19 pass / 0 fail / 0 skip/TODO. |
| Final regression copied onto pinned base source | Same command from the isolated base source tree | 1 | `base-regression-final.tap`: 19 tests, 4 pass / 15 fail, same required Vietnamese controls, no setup/import/timeout/skip evidence used as red. |
| Existing catches and hold/cancel checks not selected | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g6e_catches.test.mjs tests/v2/nx61_service_hold_cancel.test.mjs` | 0 | `relevant-extra.tap`: 56 pass / 0 fail / 0 skip/TODO. |
| Existing mount, caller and census checks | Included in the inspected selector set; no separate passing mount rerun | Named files pass; group 1 | `test-select-two-worker-timeout.log`, completed v2 group; includes `g6e_mount`, `g6f_client`, actual dispatcher and integration checks. |
| A3 selection | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` | 0 | `test-select.json`: 477 / 1474 files, `full:false`, exactly four changed files. |
| A3 execution, completed first 223 selected files | `deadline 1800 node "$OUT/run-selected.mjs"`; unchanged primer CLI `--base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 2` | 124 overall; both completed groups retain their exits | `test-select-two-worker-timeout.log`: root 633 tests, 627 pass / 4 fail / 2 skip; v2 2,331 tests, 2,312 pass / 16 fail / 1 cancel / 2 skip. Every fishing test passes. |
| A3 execution, remaining 254 selected files | `NX240_FORCE_TEST_EXIT=1 deadline 1800 node --import "$OUT/selector-guard.mjs" "$OUT/resume-selected.mjs"` | 1 (inherited failures) | `test-select-resume.log`: 2,374 tests, 2,349 pass / 13 fail / 12 skip. The original primer exports `planRuns`/`runTests` execute every remaining original file, with four workers; `selected-coverage.json` proves the exact 477-file union, no missing or duplicate file. |
| A4 localisation | `deadline 180 node tools/check_i18n_js.mjs --ci --json` | 1 | `i18n.json`: fishing findings 53 -> 0. The one remaining new finding is unchanged `js/lm/index.js:85`; the pinned base checker also exits 1 with the identical fingerprint (`i18n-base.json`). No baseline/allowlist edit. |
| A4 hermetic inputs | `deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` | 1 | `hermetic.tap` and `hermetic-base.tap`: both 29 tests, 27 pass / 2 fail / 0 skip/TODO; same nested G5b floating-point mismatch. E10 reports no missing inputs, including newly tracked NX240 files. |
| Brands, Provides, scope and source invariants | `deadline 180 node "$OUT/verify-source.mjs"` | 0 | `source-checks.json`: four changed files, zero unexpected files, zero brand hits, local literal scanner zero findings; both Provides match; geometry and plan unchanged. Original allowlist validated through the published API. |
| Whitespace and stat | `deadline 60 git diff --check "$BASE"`; `deadline 60 git diff --stat "$BASE"` | 0 / 0 | `diff-check.log`, `diff-stat.log`, after staging final report. |

Literal selector summary:

```text
TEST_SELECT pass=2349 fail=13 files=254 ms=1695642 skip=12
```

The literal line above is the actual summary emitted by the unchanged selector runner for the remaining 254 files. It is not a fabricated aggregate for 477 files. The two earlier completed groups and this run cover every inspected selected file on the identical fishing source hash. The selection contained 477 of 1,474 files with `full:false`.

The 19 new tests cover rod and cast-net rounds; all four ranks; every current night-net role with 2, 3 and 4 lanes; keyboard, touch, tap holds, hobby refusal, focus loss and disposal; power and spread/hook/pull timing before, at, inside and after the stored bands; partial/invalid/empty/confirmed/estimated and late receipts; current prose translations and proper-name fallback; exact weight grouping and rare flags; and the unchanged service caller. Forty paired complete VI/EN flows and 27 paired boundary variants preserve identical serialized input and deterministic score/catch results. Unknown species remain excluded by the river catalogue; six reserved sea icons remain unused. Direct presentation checks retain default VI and identical profile statistics; the existing mount test covers borrowed bow-eye ownership and tier budgets. These are functional CPU checks, with no GPU or performance claim.

## Base and environment dispositions

| Item | Base comparison | Disposition |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs`, four cases | `base-exact-root.tap` / `final-exact-root.tap`: same four names and missing `prctl` symbol; combined exact-file runs are both 16 pass / 4 fail out of 20 | `base/env` |
| `tests/v2/i1e_activation.test.mjs`, cleanup case | `base-exact-i1e.tap` / `final-exact-i1e.tap`: both 10 pass / 1 fail out of 11, same missing `/proc` | `base/env` |
| NX20 G5b nested case and failed parent | `hermetic-base.tap` / `hermetic.tap`: byte-identical leaf diagnostic, e.g. native `-0.7253087079993067` versus fixture `-0.7253087079993069` | `base/env`, retained exact assertions |
| Global i18n landmark finding | `i18n-base.json` / `i18n.json`: same path, literal and fingerprint; only fishing decreases by 53 | Pre-existing source finding outside WRITE_SET; leaf adds zero debt |
| NX07, NX75 and NX76 migration/fixture lifetime cases | `base-exact-lifetime.tap` / `final-exact-lifetime.tap`: both 17 tests, 3 pass / 14 fail; all 14 normalized failure messages match (`lifetime-message-comparison.json`), chiefly Linux supervisor / `prctl` requirements. The selected parallel NX07 negative-control failure and NX75 unsupported-host cancellation pass on both exact serial controls | `base/env`; parallel-only symptoms retained and resolved by exact controls |
| Selected publication planning cases (three) | `base-resume-pages.tap` / `final-resume-pages.tap`, exact failing names in the unchanged two files: both 3 fail / 0 skip; same pre-existing source-context refusals and mocked authentication result | `base/env`; no publish was performed |
| NX83 release fixture lifetime (three) | `base-resume-nx83.tap` / `final-resume-nx83.tap`: both 3 fail / 0 skip; same incomplete-record/live-helper assertions, no retained leaks | `base/env` |
| NX131 actual inventory | `base-resume-i18n.tap` / `final-resume-i18n.tap`: same failed baseline coverage assertion; global checker independently identifies the unchanged landmark finding | Pre-existing source finding |
| Server I1a/I1e, NX140 negative controls, NXZCAP receipt | `base-resume-server.tap` / `final-resume-server.tap`: the same five failure diagnostics after removing only stack paths/PIDs | `base/env` |
| NX140 seeded resource ceiling | First base control passes; final and selected runs fail `child-rss-ceiling/resource-baseline`. Bounded repeated base control `base-resume-nx140-third.tap` reproduces the identical failure, architecture/runtime and assertion; `resume-message-comparison.json` records the match | `base/env`, native resource variability disclosed |

The additional exact-file comparisons are bounded and retain the original assertions. Root native fixtures use `deadline 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/gfx_ktx2.test.mjs tests/nx86_mackit_negative_fixture.test.mjs` on base and final. I1e uses `deadline 180 node "$OUT/exact-i1e.mjs" <tree> <tap>`; its command JSON records the unchanged exact file, 120000 ms test timeout and live reporter. Migration lifetime comparisons use `deadline 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=240000 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` on both trees.

`deadline 1120 node "$OUT/resume-base-checks.mjs"` runs four independent exact-file groups, each bounded by `deadline 540 node --test --test-force-exit --test-concurrency=1 --test-timeout=420000 --test-reporter=spec --test-name-pattern=<failing-name-pattern> <unchanged-files>`. Every exact argv, cwd and exit is in `{base,final}-resume-{pages,nx83,server,i18n}.command.json`; all eight runs exit 1. Their counts are respectively 0/3, 0/3, base 1/5 versus final 0/6, and 0/1 pass/fail, with zero skips/cancellations. The seeded resource repeat uses `deadline 180 node --test --test-force-exit --test-concurrency=1 --test-timeout=150000 --test-reporter=spec '--test-name-pattern=^NX140 seeded valid sequences' test/nx140_gateway_seq_fuzz.test.js` from the base server tree, with an existing output directory; exit 1, 0 pass / 1 fail. The comparison records all 13 remaining selected failures as identical base diagnostics; only variable stacks, paths and PIDs are excluded, and NX83 compares its actual issue/status fields.

Exact-file base runs use sources archived from the pinned commit, existing dependencies, and the unchanged tests. `base-source-prepare.json`, `base-comparisons.json`, `resume-message-comparison.json` and `evidence-summary.json` retain provenance, commands, counts and equality checks. No shared fixture, scanner, census or baseline was modified to hide a finding. GO/NO-GO concerns the NX240 deliverable and its tests, per the Mac host rule; inherited failures are disclosed for the later native CI run.

## Verification incidents retained

Git briefly resolved the NX240 checkout to an external worktree directory after the inspected plan. The first selector invocation therefore fell back to full mode; it was stopped, exit 124, without a completed full-suite result (`test-select-aborted-full.log`). This was a verification deviation, not permission to run a full suite. An output-local Git wrapper now binds only this checkout and its base comparison tree per invocation, preserves temporary fixture repositories, and leaves shared configuration unchanged. `selector-guard.mjs` refuses any full selection before tests start; its refusal is tested in `selector-guard-check.log`.

A first corrected one-worker selected run reached its 1800-second bound before all files finished (`test-select-timeout.log`, exit 124). A Linux cleanup case left two owned interval fixtures; their ancestry was verified and they were terminated after its failed assertion (`selector-owned-cleanup.json`). The two-worker attempt also reached its bound after completing 223 selected files; those passing files were not repeated. The remaining 254 files were derived from the inspected plan using the original selector API. An unforced remaining-file attempt was stopped and retained (`test-select-resume-unforced.log`). The completed remaining-file run uses Node’s `--test-force-exit` only for the selector’s test subprocesses, after assertions/after-hooks complete. Passing and failing-after-hook controls verify this option in `force-exit-check.log` and `force-exit-failure-check.log`; no assertion or selected file was removed. This completion option is a disclosed command deviation, not used for the required new-test command. The initial wrapper also mishandled a fixture's `git init`; that wrapper was fixed, and the exact storage-checker file passes on both base and final in the recorded root comparisons. No test assertion was changed.

One repeated resource diagnostic first failed to create its requested output directory (`base-resume-nx140-second.tap`); that setup error is retained and excluded from base/env proof. Creating the output directory and rerunning the same existing seeded assertion reproduces the resource-ceiling failure.

An initial A1 fixture lookup correction is retained in `base-red-initial.tap` (2 pass / 16 fail); the valid corrected red ran before production edits. Development attempts 1–3 are retained (each 17 pass / 1 fail out of 18), covering the hold ARIA update, a test's integer-millisecond midpoint expectation, and the receipt heading cache. The final 19-test file also fails behaviourally on the pinned base. An initial base I1e diagnostic using a buffered reporter timed out and is retained as `base-exact-i1e-timeout.*`; the completed exact comparisons use the live reporter and are the evidence used above.

## Scope, contracts and remaining gaps

Production edit: `js/jobs4/service/fishing.js` only. Added tests: `tests/v2/nx240_fishing_lang.test.mjs` and `tests/v2/fixtures/nx240/dom.mjs` (1,886 bytes; within 64 KiB per fixture and 256 KiB total). Documentation: `docs/NX240_REPORT.md`. Incidental census/fixture rows: none. The output report is byte-identical to the committed document.

All eight REQUIRES source patterns were checked against captured BASE. Log gates were supplied by trusted admission; live queue/dependency/log state was not read or edited. Both final Provides patterns match source and behaviour: `export function mountFisher\(` and `export \{ mountFisher as mount \}`. Existing aliases, controller/inspect/plan fields, service action/slot selectors and the six-game registry remain compatible.

There is no unresolved NX240 implementation or new-test failure. The disclosed native fixture and pre-existing i18n findings remain outside this write set. Shared frame copy remains NX235's responsibility. No renderer/world change, new art, runtime file/route/wire/event/entitlement key, dependency install, push, deployment, delegated agent or GPU performance claim was added.

## NX240 (2026-11-12)

- Catalogue VI/EN riêng ở leaf phải bao cả nút, cue cập nhật, ARIA và tên lấy từ prose; `lang === 'en'`, giá trị khác giữ VI. Map enum/ID sang chữ hiển thị, không sửa task hay dữ liệu sinh.
- Chỉ định dạng số ở view bằng locale; giữ nguyên log/payload, speciesId, gram và quality. Giữ tên riêng đã có; thiếu prose dùng fallback có nhãn và ID.
- Cache thẻ cá cần gồm trạng thái ước tính/xác nhận; receipt trả cùng cá vẫn phải cập nhật heading. ARIA giữ/nhả phải phản ánh ngay input hiện tại.
- Kiểm caller thật bằng kit/scene/camera ports đã có; fixture mới không import `*.test.*`. Giữ frame API và phạm vi NX235. Trên host nhiều worktree, ràng buộc Git theo từng invocation và chặn selector full trước khi chạy; không đổi cấu hình chung.

STATUS: GO
