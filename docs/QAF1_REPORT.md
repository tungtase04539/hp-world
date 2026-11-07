QAF1 — readable software-renderer warning (QA3-01 / J11 duplicate)

Dispatch baseline: `6fb019a9dc26f4e407e92d83c111913af6ca271d` (`base`). The reported QA3-01 defect was reproduced on this supplied checkout before changing production CSS. The known J11 blank yellow warning is the same text/surface contrast defect, covered by this repair rather than a separate rendering change.

Only `.gpu-warn` in `css/style.css` changes at runtime: background `var(--sun-soft)`, border `var(--sun-ink)`, foreground `var(--ink)`. These are existing day/night tokens. Font size remains 13px, line height 1.45; warning conditions, copy, title geometry, renderer detection and input/quality policy are untouched. The other three scoped files are the focused probe, its tests and this report. No new assets, dependencies, brand names, generated data or gameplay code were authored.

The initial real boot used the existing read-only box helper, stopped on the ready title without Start:

```sh
timeout 290 node /opt/box/game-shot.mjs --root /work/repo --name base-title \
  --path '/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear&seed=314159' \
  --w 1280 --h 720 --start off --shots 0 --settle-s 0 \
  --ready-timeout-s 210 --timeout-s 260 --out /work/evidence/qaf1
```

Exit 0: ready title, TIER 1, Chromium `156.0.8078.73`, SwiftShader, 0 page/console errors, 0 HTTP errors, no final GLB failures. [Baseline title screenshot](/work/evidence/qaf1/base-title/title.png) visibly reproduces the apparently blank yellow warning. The helper's default frame samples are incidental and provide no performance evidence. An independent DOM fixture measured the defect before the CSS edit: [raw baseline](/work/evidence/qaf1/reproduced/baseline.json), [fixture screenshot](/work/evidence/qaf1/reproduced/day-vi-desktop.png), [reproduction script](/work/evidence/qaf1/reproduce.mjs).

`tools/qa/qaf1_warning.mjs` builds its fixture from the real `index.html`, retains the full title ancestors, theme/art scripts, import map and all 31 stylesheet links in their real order, and enables deferred game CSS as the launcher does. It executes the warning insertion block read from `js/main.js`, imports real translations/device policy/appearance UI and reproduces ready title geometry. It omits the world boot and its optional asset progress row; full boot screenshots supplement this DOM acceptance fixture. No permissive gameplay kit double is used, and no v2 kit composition is part of this title-only change.

One Chromium process runs contexts sequentially with service workers blocked, SwiftShader, seed 314159 and DPR 1. Primary coverage is 1280×720 mouse and 390×844 touch, VI/EN, explicit day/night. Each of those eight cases also measures automatic theme at 10:00, 18:15 (dusk, effective night) and 21:00: 24 additional checks. The probe records computed colors, alpha chain to HTML, foreground fragments including bold text, all text/ancestor rectangles, source hashes, errors and screenshots. Contrast uses sRGB relative luminance after alpha composition through the first opaque painted ancestor. Unhandled gradients, group opacity and filters fail instead of falling back to `body`.

Measured colors and exact double-precision ratios (identical across both languages and viewports):

| Surface | Warning foreground | Warning background | Painted title card behind warning | Composited RGB | Contrast |
| --- | --- | --- | --- | --- | --- |
| Baseline day | `rgb(255,243,196)` | `rgba(255,196,0,.16)` | `rgb(255,248,238)` | `(255,239.68,199.92)` | **1.0193217352279742:1 FAIL** |
| Baseline night | `rgb(255,243,196)` | `rgba(255,196,0,.16)` | `rgb(19,38,58)` | `(56.760000000000005,63.28,48.72)` | **9.758333642843052:1 PASS** |
| Final day | `rgb(42,27,23)` | `rgb(253,235,194)` | `rgb(255,248,238)` | `(253,235,194)` | **14.07301917557626:1 PASS** |
| Final night | `rgb(242,246,250)` | `rgba(255,210,122,.14)` | `rgb(19,38,58)` | `(52.040000000000006,62.08,66.96000000000001)` | **10.08262962390187:1 PASS** |

The warning is inside `.out-load-progress` → `.title-inner` → `#titleScreen.u3-out` → body → HTML. `.out-load-progress` paints `--glass-solid`; the art/body below it cannot be substituted for this surface. Final day is opaque at the warning itself; final night still composites the translucent warning over the real opaque card. Every measured text fragment is visible at 13px and at least 4.5:1.

| Viewport (both languages/themes) | Warning rect `(x,y,width,height)` | Wrapped lines | Clipped / horizontal overflow / covered text |
| --- | --- | --- | --- |
| 1280×720 | `(70,435.78125,560,112.21875)` | 5 | false / false / false |
| 390×844 | `(32,321.25,326,168.75)` | 8 | false / false / false |

Baseline/final warning HTML, warning rectangle and every text fragment rectangle are identical in all eight pairs. Software renderer plus the diagnostics node produces exactly one `role=alert` immediately before Start; the production insertion block produces none for either false condition. There is no warning dismissal control; Escape leaves it visible and hiding the title hides it. `quality=lite` gives TIER 1 on both mouse and touch; fresh `quality=auto` gives TIER 0 on both with the same SwiftShader renderer string. Touch does not select quality.

Validation commands and results:

| Command | Result |
| --- | --- |
| `timeout 120 node --test tests/qaf1_warning.test.mjs` | Exit **0**, 7 pass, 0 fail/skip. Covers the labelled baseline failure, translucent parent/foreground composition, independent WCAG arithmetic, values immediately above/below 4.5 (including a failure that rounds to 4.500), and visibility/geometry failures. |
| `timeout 300 node tools/qa/qaf1_warning.mjs --root . --out /work/evidence/qaf1/browser-baseline` before CSS edit | Exit **1**, expected baseline failure. Four explicit day cases fail; four explicit night cases meet contrast. All cases' automatic day subcheck fails, so overall result is FAIL, not an unexplained night regression. Browser errors: 0. |
| Same final probe with baseline CSS temporarily restored, output `/work/evidence/qaf1/browser-baseline-verified` | Exit **1**, same labelled contrast failures; final CSS restored immediately afterwards. |
| `timeout 300 node tools/qa/qaf1_warning.mjs --root . --out /work/evidence/qaf1/browser` | Exit **0**, **8/8** primary layouts and **24/24** automatic theme checks pass, 0 browser/console/request/HTTP errors, 2/2 automatic quality checks pass. |
| Box helper again with `--name final-title --frames 0`, all other parameters as above | Exit **0**, actual ready title without Start, TIER 1/SwiftShader, 0 page/console/HTTP errors, 0 final GLB failures. |
| `git diff --check`; `timeout 20 node --check tools/qa/qaf1_warning.mjs` | Exit **0**. |

The first authoring run of the unit tests had 6 pass/1 fail because a synthetic exactly-4.5 value computed as 4.499999999999999. That test was corrected to bracket the threshold; the strict 4.5 production probe gate was retained. The original log remains [tests-first.log](/work/evidence/qaf1/tests-first.log).

Evidence is preserved under `/work/evidence/qaf1/`, including [final browser summary](/work/evidence/qaf1/browser/summary.json), [baseline summary](/work/evidence/qaf1/browser-baseline/summary.json), [final test log](/work/evidence/qaf1/tests.log), [probe command log](/work/evidence/qaf1/browser-command.log), [baseline/final comparison](/work/evidence/qaf1/comparison.json) and [CSS scope proof](/work/evidence/qaf1/css-scope.json). The CSS proof verifies that everything outside `.gpu-warn` is byte-identical and that only `background`, `border` and `color` changed. Each browser directory also retains fixture HTML/bootstrap, source SHA-256 values and eight screenshots named `<width>-<vi|en>-<day|night>.png`.

Screenshots visually reviewed include all eight final combinations and both real boot titles. Representative links: [baseline phone day](/work/evidence/qaf1/browser-baseline/390-vi-day.png), [final PC VI day](/work/evidence/qaf1/browser/1280-vi-day.png), [final PC EN night](/work/evidence/qaf1/browser/1280-en-night.png), [final phone VI day](/work/evidence/qaf1/browser/390-vi-day.png), [final phone EN night](/work/evidence/qaf1/browser/390-en-night.png), [actual ready title after repair](/work/evidence/qaf1/final-title/title.png).

Acceptance is GPU-less title contrast and layout evidence. SwiftShader does not certify FPS or physical GPU rendering performance; quality budgets and the PC/phone 60fps target were not altered. Only the four dispatched paths are committed. No push or publication was performed.

STATUS: GO
