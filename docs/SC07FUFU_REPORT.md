# SC07FUFU — school banner contrast and layout

Pinned base: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. Branch: `mac/SC07FUFU`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/SC07FUFU`. Host: native macOS arm64, Node v24.22.2.

## Result and scope

GO for this banner follow-up: all owned tests and material/layout acceptance checks pass. The selected regression's unrelated failures are retained and classified below; this is not a release or deployment certification.

The slogan uses lighter cream on slightly darker red, and both school text materials have a 0.2 textured emissive floor. The existing textures supply both diffuse and emissive color; the name atlas remaps both UV sets to the same slot. No additional canvas, texture, mesh, draw call or updater is introduced. Vietnamese text still follows registered `contentText`/`uiSlice`/`uiUpper` through `drawUiText`.

The slogan's bottom is now gate height +0.5 m, above the name sign's top at +0.45 m. The name plane moves 0.45 m toward the street, ahead of the lintel and pier caps. Gate plans, corridors, collision registration, entrance plaza claims, name registration, generated data, content and the default-off feature flag retain pinned-base bytes. `unchanged-scope.diff` is empty. The changed SC05 assertion follows the new vertical placement; its other geometry/resource assertions remain intact.

## Measured colors and contrast

Measurements use actual native canvas pixels after loading Be Vietnam Pro 700, and solid-ink/background pixels rendered through the production `createDayNight`, `installToneMapping` and emissive exposure compensation. WCAG relative luminance uses the sRGB transfer function and `(Llight + 0.05)/(Ldark + 0.05)`. Antialiased edge pixels are excluded from the solid-color contrast pair.

| Surface | Real canvas before → after | Canvas contrast before → after | Rendered 21:00 before → after | Rendered noon before → after |
|---|---|---:|---:|---:|
| Slogan | `#fff0cf/#b82420` → `#fff8e7/#ac2420` | 5.6223 → 6.5513 | 2.4454 → **5.3359** | 4.5469 → **4.8316** |
| Tan/maroon upper-school name | `#f3d477/#7f252b`, unchanged | 6.5828 → 6.5828 | 2.0602 → **5.0236** | 6.3681 → **6.3101** |
| r14484151 school name | `#ffffff/#405c6b`, unchanged | 7.0918 → 7.0918 | 2.9371 → **6.4774** | 6.8474 → **6.0548** |

At 21:00 the final slogan's rendered solid pixels are RGB(179,174,165) on RGB(104,29,30); the tan/maroon sign is RGB(171,149,76) on RGB(65,29,31). The review's approximate 4:1 is not substituted for these fresh measurements. Raw inputs/results: `base-ceremony-measurement.json`, `final-v2-measurement.json`; hard acceptance assertions and source hashes: `accept-banner.mjs`, `banner-acceptance.json`.

## Layout diagnosis against the pinned base

Before editing production code, a native headless probe booted the actual r14484151 `initSchools` campus from the exact pinned checkout with ceremony decoration enabled. Base and candidate use TIER 3 and `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, holding `tools/qa/gpulock.mjs` throughout each browser lifetime. Local HTTP uses an ephemeral loopback port; nonlocal requests are blocked. This is an isolated real-school scene with production lighting and tone mapping, without the full-world AO/composer. It makes no full-world or performance certification.

The base captures reproduce overlapping text, a dark/z-fighting smear and lintel/pier occlusion. This is a real placement defect rather than an artifact confined to a CPU capture. Both text planes originally shared the gate plane and overlapped vertically; the lintel also crossed the name sign's lower line. Screenshots at noon/21:00 and front/oblique views were inspected: `base-ceremony-r14484151-*.png` and `final-v2-r14484151-*.png`.

Per view, actual solid glyph samples on base have 1,718/3,323 slogan points and 2,485/3,249 name points obstructed. After the offsets, both front and oblique views have **zero** obstructed samples. The Node regression independently raycasts the real campus's text areas at T0–T3. It does not infer GPU acceptance from the fake canvas.

The initial `base-*` probe used a wall-clock date before the ceremony window and omitted the day/night update; its numbers are retained but excluded. The corrected `base-ceremony-*` probe is the before oracle. Intermediate `after-initial-*`/`final-*` captures are tuning evidence; `final-v2-*` is the final source. Every native probe reports zero JavaScript page errors and the same unchanged `/assets/lechan.glb` 404; that asset is absent in both pinned and candidate trees (`base/env`). The raw probe exit is 1 for that inherited request, while the separate material/layout acceptance passes.

An additional detached-base verification request (`base-verified-probe.log`) timed out waiting for the shared Apple GPU lease, before launching a browser. It supplies no pixels and does not replace the completed before oracle, which ran while the original worktree's production sources exactly matched the pinned SHA. No lease owner was disturbed.

## Validation

| Check | Result | Evidence in E |
|---|---|---|
| New self-registering Node regression against unchanged pinned production source | 0 pass / 4 fail, no skip/TODO; missing textured night floor | `base-red.tap` |
| All `tests/schools/*.test.mjs`, plain `node --test --test-concurrency=1` | 119 pass / 0 fail / 0 skip / 0 TODO | `schools-final-plain.tap` |
| All school tests with `--import ./tests/net/register.mjs` | 119 pass / 0 fail / 0 skip / 0 TODO | `schools-final-preload.tap` |
| Native canvas/day/night contrast and glyph occlusion assertions | PASS; all nine final contrast pairs >=4.5 | `banner-acceptance.json` |
| Required supplied selector | Complete; 5,930 pass / 35 fail / 16 skip; 494/1,661 files, `full=no` | `test-select.log`, `complete-test-selection.json` |
| Failure classification | All 13 failing files classified; no unknown failure | `failure-classification.json` |
| Scope/whitespace | PASS | `unchanged-scope.diff`, `git diff --check` |

The new test's first statement is `await import('../net/register.mjs')`; repository imports are dynamic. It checks the actual paint foreground/background ratio >=4.5, textured emission/atlas mapping, completed detail publication and real-campus unobstructed text areas at all four tiers.

## Selected regression and environment classification

The exact requested selector command uses the supplied primer and the pinned SHA, with no full-suite flag. It completed normally with exit 1 for the documented unrelated failures. The full suite was never run. The final report addition changes the original five-file source selection to six changed files, but both selections contain exactly the same 494 tests (`final-test-selection.json`, `complete-test-selection.json`); every final selected file was exercised.

```text
TEST_SELECT pass=5930 fail=35 files=494 ms=3576534 skip=16
```

| Selected group | Files | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| Root/network, register | 49 | 526 | 7 | 2 |
| V2, register | 162 | 2,593 | 17 | 2 |
| Pages/wave7/mapdata | 9 | 176 | 6 | 0 |
| Other, plain Node | 39 | 679 | 0 | 8 |
| Server | 236 | 1,956 | 5 | 4 |

File groups include one wave7 file in both prescribed modes; the final count is 494 unique files. All 33 failures outside the G17 parent/subtest pair reproduce on pinned base. The two G17 failures are the unrelated SVG snapshot variability described below. The 16 inherited skips concern supplied inputs, environment gates and optional tooling; no owned school test is skipped.

Existing browser-using regressions kept their shipped headless settings and were not excluded from selection. The worker/cache, cups DOM and needs-glyph browser checks were exercised; opt-in landmark GPU paths retain their original invocation policy. Potential browser consumers and their selected source paths are recorded in `browser-selected.json`. Owned native evidence uses the separate leased Metal probe above.

The first existing failure is `tests/fix2fu_watchdog.test.mjs`: all three assertions fail on missing Linux `/proc`, identically on the detached pinned base under E (`base-fix2fu.tap`). Its broken watchdog leaves a busy-loop fixture and timers alive. Only this session's exact owned PIDs are stopped after fresh ancestry and cwd checks; every signal is recorded in `owned-cleanup.jsonl` or `deadline-signals.jsonl`. The selector retains the failures and continues. No foreign process, port or temporary file is targeted.

All six Pages failures reproduce on pinned base (`base-pages.tap`): three inherited source-context/publication assertions, and three fixture-lifetime assertions. No text scanner, baseline, release guard or outside production source is edited.

The G17 cups DOM run initially observes zero-size external SVG `use` elements during its flag-off snapshot. Plain standalone candidate and pinned-base reruns each pass all 96 tests (`candidate-g17b.tap`, `base-g17b.tap`). In the selector's preload mode the candidate rerun gives 93 pass / 3 fail; three pinned-base boots each pass 96/0. Both candidate failures are the same external-SVG snapshot assertion, at different viewport/theme cells. All results remain recorded (`candidate-g17b-preload.tap`, `base-v2-preload.tap`, `base-g17b-preload-2.tap`, `base-g17b-preload-3.tap`). This is an unrelated DOM-fixture variability finding, not claimed as an identical pinned-base failure: the test and served club/cups/UI3 JavaScript, CSS and SVG retain pinned-base bytes (`cups-ui-unchanged.diff`), and the school rendering modules are outside that DOM fixture. No outside UI or test is changed to suppress it.

NX86, I1e, NX07, NX75 and NX76 failures reproduce on pinned base with the same missing `/proc`, Linux `prctl`/subreaper, or `/opt/box/game-shot.mjs` contracts (`base-nx86.tap`, `base-i1e.tap`, `base-nx07.tap`, `base-nx75-nx76.tap`). The V2 failures also reproduce with the selector's register preload (`base-v2-preload.tap`, `base-i1e-preload.tap`).

Server comparisons reproduce I1a's missing `/work/i1a-restart-*` path, I1e's missing `/proc/self/task/*/children`, and all three NX140 assertions on the pinned base (`base-i1a.tap`, `base-server-i1e.tap`, `base-nx140.tap`). NX140's two minimized-replay checks return false on both trees; its seeded run hits the same `child-rss-ceiling`. No resource limit or assertion is relaxed.

Incidental: none. No push, deploy, release, dependency install, external network fetch or default-flag change. The six committed files are the two rendering modules, the new regression, the one-line SC05 expectation update, the school knowledge note and this report. Commit identity is recorded separately in E/`commit.json` on branch `mac/SC07FUFU`.

STATUS: GO
