# F1 — accessibility / F1F final round (2026-11-05)

## Scope and provenance

Imported base: `bd7c966` (flattened `rv/F1` / `box/F1`); local `rv/F1` points to that exact commit. Item 1 is retained, with only the requested R4 presentation polish. `js/main.js`, generated tokens, assets and dependency files remain untouched.

The Windows path `C:/Users/Admin/hp-world-work/phaseD/jobs/F1.md` is absent from this Linux box, including `/in` and the repository. Missing Item 2 / Files / Rules / Report / Visual bar / acceptance sections were requested asynchronously; no answer was supplied. This report follows all explicit F1F requirements, but cannot certify the missing original whitelist, pinned suite or Visual bar. Only files explicitly named in F1F are changed.

No root/server `node_modules`, dependency archive or root package-lock was supplied. No installation was attempted, per box instructions. The exact requested npm-ci-dependency environment is therefore unavailable. Chromium 156 and global Playwright 1.48.2 are available. Browser results are functional checks; no FPS/performance conclusion is made from SwiftShader.

## R1 / Item 2 — cause and repair

The original modes applied whole-canvas filters, did not invalidate the palette on a colour-mode change, and shared colours between semantic roles. Added map-specific food/jobs/player/destination/pin/guidance tokens in `css/map2.css`; retained the existing map-route token. Normal aliases preserve every generated root token, original canvas semantic colour and guidance fill `#ffe2a1` / glow `#ffe1a0`. Custom pin colours remain unchanged in normal mode.

Deleted both colour-filter rules from platform.css. A root attribute observer watches only `data-pc-color`, refreshes the cached palette and semantic colours, clears label metrics, and repaints the open map and minimap. Disposal disconnects the observer and removes the theme listener on reinitialization/non-persisted pagehide. Style reads stay outside the frame draw path.

Food is circular, jobs square, destination diamond and saved pin a teardrop. Player remains a filled arrow; CVD routes gain a broken centre line. The labelled, bilingual six-entry legend lives in the map layers panel, and the map canvas references it. DOM POIs retain their pictograms and receive corresponding token colours; selected destinations have a diamond badge.

## Test-first evidence and colour measurements

`tests/f1_cvd_palette.test.mjs` was written and run before product edits. Raw first run: `/work/evidence/f1/cvd_base.txt`. Exact lines:

```text
ok 1 - F1 CIEDE2000 self-check: Sharma 2005 pairs 1 and 17, symmetry and identity
not ok 2 - F1 red-green/day/deutan: all semantic pairs >=20 and land >=15
  error: 'missing --map-food (red-green/day)'
not ok 9 - F1 removes colour filters from both sheets and uses cached guidance tokens
not ok 10 - F1 solo large subtitles: exact rule lives only in map2.css
  error: 'solo map sheet contains the unchanged selector and declarations'
not ok 11 - F1 colour observer: source wiring, live refresh without theme event, filtering and disposal
not ok 12 - F1 map cues distinguish food/jobs, route/player and destination/pin without colour
# tests 12
# pass 1
# fail 11
```

Final test assertions were also copied into the isolated base tree and rerun: `cvd_base_finaltest.txt`, 13 tests / 1 pass / 12 fail (includes the added real-browser solo test). No production fix was copied into that tree.

Machado 2009 matrices at severity 1.0 operate on linear sRGB, clip after multiplication, then convert D65 XYZ to Lab. CIEDE2000 self-checks Sharma 2005 pair 1 (2.0425) and pair 17 (27.1492) within 0.0001, plus identity and symmetry. All 15 pairs among six semantic colours are checked in each applicable vision mode; each also checks map-land. Guidance aliases the route role rather than introducing a seventh independent category.

| Mode | Theme | Simulation | Min pair ΔE00 (≥20) | Min land ΔE00 (≥15) |
|---|---|---|---:|---:|
| red-green | day | deutan | 23.1672 | 25.1027 |
| red-green | day | protan | 24.9202 | 23.4047 |
| red-green | night | deutan | 23.4457 | 27.6567 |
| red-green | night | protan | 24.5129 | 29.5931 |
| blue-yellow | day | tritan | 21.3500 | 22.5658 |
| blue-yellow | night | tritan | 21.7566 | 21.3654 |

These measurements establish the requested semantic-colour separation, not text contrast against every possible map feature. Shape cues supplement colour. Normal mode is checked against every original generated token in both themes, including browser-computed values after returning from both CVD modes.

## R2 — solo subtitles

Moved the exact large-subtitle selector/declarations from platform.css to map2.css, with no duplicate. Chromium loads only map2.css and confirms `.subtitle`, `.npcSubtitle`, and `[data-subtitle]` receive 22.4px type, dark backdrop and padding; ordinary text stays 16px. Switching back to normal restores 16px. The initial combined Item 1 / palette / map regression run passed 30/30; with the browser test the two F1 files pass 19/19. Raw: `r1_tests.txt`, `r2_tests.txt`.

## Camera integration handoff (document only)

In `js/main.js` right after `gameCtx` (~:870-890) add `import { applyStoredCamera } from './phone/settings4.js'; applyStoredCamera(cam);`

`main.js` stays NOT editable in this task. The stored camera helper is tested and already applies when opening solo Settings; boot integration is a host follow-up, not claimed as implemented here.

## R3 — shooter and visual evidence

`node tools/qa/f1_shots.mjs --out /work/evidence/f1/shots` boots the real solo game once, selects a character, opens Settings on touch 390px and PC, then captures normal/red-green/blue-yellow maps in day and night without reloading. It saves at most ten PNGs plus `tokens_runtime.json` and `summary.json`, checks no horizontal display overflow, checks each mode changes canvas pixels, and verifies all tokens restore after CVD. A final legend and PC keycap image cover shape/focus cues. Touch/PC are switched via the existing QA input hook and browser touch emulation; rendering tier stays fixed.

Initial supplied game-shot smoke: entered game, 0 pageerrors, 0 console errors, 0 failed JS/GLB requests, 0 final GLB failures. `/work/evidence/shots/f1_base/summary.json`. This began before the product edits; the script's default root is `/work/repo` (recorded in summary), not an isolated historical visual comparison.

Final shooter results and visual review are recorded below when complete.

## Regression and brand comparison

Whole base suite: all 397 recursively discovered `tests/**/*.test.mjs` / `*.test.js`, explicit sorted inventory `test-files.json`, `node --test --test-concurrency=1 --test-reporter=tap ...`. Complete base: 2,159 tests, 1,998 pass, 136 fail, 25 skip. `/work/evidence/f1/tests_base.txt`. Failures include missing dependency packages, unavailable historical objects/assets, Chromium sandbox conventions in existing tests, and existing assertions. Final uses the same files plus F1 CVD. Failure names and file coverage are compared; no pre-existing failure is waived based on historical reports.

The exact pinned acceptance-2 list cannot be identified without F1.md. A related Settings/input/map/theme/phone suite is run separately and compared on the same base; it is not represented as the missing pinned list. Brand grep runs unchanged on both trees and compares path/content/match identities, ignoring shifted line numbers.

## R4 — Item 1 polish

Pending at this checkpoint: keycap input appearance/focus and colour row presentation. No Item 1 behaviour is being redesigned.

## Files, limitations and decision

Allowed-by-F1F changes only: `css/platform.css`, `css/map2.css`, `js/map2/index.js`, `js/phone/settings4.js`, `tests/f1_cvd_palette.test.mjs`, `tools/qa/f1_shots.mjs`, `docs/F1_REPORT.md`, `KNOWLEDGE.md`. `git diff --stat rv/F1` is saved in evidence. Original F1 Files section remains unavailable, so original-whitelist compliance is not independently certified.

Remaining acceptance limits: absent original spec/pinned suite, absent npm dependencies, and final visual/regression checks pending at this checkpoint. Evidence is outside the repo under `/work/evidence/f1/`; no asset or dependency content is added to Git.

STATUS: PARTIAL
