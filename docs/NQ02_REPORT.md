# NQ02FU — room readability polish

Pinned base: `cfee833d5261d0e15e25cacf0dffcdc14bd92ee0`. Branch: `mac/NQ02FU`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ02FU` (E). Native Mac arm64, Node v24.22.2. Production source captured at commit `3cec2a498`; the final commit is recorded in `/Users/macstudio/hp-world-work/jobs-out/NQ02FU/commit.txt`.

T1–T3 are complete. `setMessages`, `createBlackboard`, `wrapText`, cell IDs, point IDs, `act`/`o.to` links, seats, dimensions and `ROOM_BUDGETS` retain their contracts. `scope-and-source.json` verifies the exact cell-data differences and matches all five production files to the GPU capture hashes.

**T1 — chalk.** T0–T1 retain the newest twelve messages and display the newest six in two columns; T2–T3 display all twelve in three columns. Low-tier card text starts at 26 px; the hard floors are 11 px body and 9 px signature per 1024 canvas pixels, doubled on the 2048 canvas. Canvas dimensions remain 1024×512 / 2048×1024. Every displayed 140-character body and role signature is wrapped without ellipsis. Font loading, UiText validation, update reuse and disposal remain covered.

The pure Node regression uses a conservative font-aware advance model and measures the fonts sent to the drawer. It checks full text reconstruction, NFC/grapheme integrity (`ầ ữ ợ ễ`, decomposed accents and unbroken wide text), horizontal/vertical bounds and separation between cards. Its worst measured sizes across three 140-character fixtures are:

| Tier | Visible cards | Minimum body, 1024 equivalent | Minimum signature, 1024 equivalent |
| --- | ---: | ---: | ---: |
| 0 | 6 | 15.592 px | 11.226 px |
| 1 | 6 | 15.592 px | 11.226 px |
| 2 | 12 | 11.585 px | 9.000 px |
| 3 | 12 | 11.585 px | 9.000 px |

**T2 — notices and corner.** The notices at x=14.0 and x=17.6 use 640×512 canvases, fixed 76 px titles (14.84% of height) and 48 px details (9.38%). The 512×512 learning corner uses 96 px titles and 80 px details. Generic VI/EN details are shorter; complete bilingual copy fits through `uiWrap`. The Node regression also projects the corner's font boxes through the real entrance-follow camera at 1280×720 and requires at least 9 px.

Native GPU measurements below are in original screenshot pixels. “Font” is the projected em height; “ink” is the actual Canvas glyph bounding-box height. Crop enlargement does not increase native resolution.

| View | Body / title font | Body / title ink | Signature / detail font | Signature / detail ink |
| --- | ---: | ---: | ---: | ---: |
| T1 phone chalk, board view | 8.22 px | 9.13 px | 5.92 px | 5.92 px |
| T3 PC chalk, board view | 8.54 px | 9.60 px | 6.15 px | 6.15 px |
| T1 phone notices, both in view | 11.82 px | 9.85 px minimum | 7.47 px | 8.50 px minimum |
| T3 PC notices, both in view | 24.71 px | 20.58 px minimum | 15.61 px | 17.76 px minimum |
| T3 PC corner, actual entrance-follow camera | 13.53 px minimum | 13.53 px minimum | 10.99 px | 9.17 px |

The chalk minimum is a canvas-space requirement; screenshot-space sizes are recorded separately. NQ13 still owns tap-to-zoom and application camera behavior.

**T3 — corridor.** The ceiling pigment is warm `#c9b889` versus wall `#edd9a1`: weighted sRGB luma ratio 0.848, or 15.2% darker. Existing vault vertices have continuous radial normals on the inner/outer curved faces, preserving end caps and all segment counts. A warm hemisphere fill of 0.7 is present only at T2–T3; the vault material has a small warm emissive lift. The yard ground is a flat `#d2bd8b` with no radial strokes; sky, building and trees remain bright and visible.

Calls / triangles are unchanged from the pinned base, checked exactly at every tier:

| Cell | T0 | T1 | T2 | T3 |
| --- | --- | --- | --- | --- |
| Corridor | 15 / 3330 | 15 / 3442 | 15 / 5822 | 15 / 5934 |
| Classroom | 16 / 5380 | 16 / 5412 | 16 / 5684 | 16 / 5716 |

`ROOM_BUDGETS` remains 40/12000, 55/20000, 70/35000 and 90/50000. Actual GPU counters, first render and settled render are retained in `shots.json`; culling can lower them. Every render is at or below the unchanged full scene counts. All meshes retain the existing shadow policy and resource-disposal checks pass.

**A3 evidence.** The final `shoot.mjs` run holds one gpulock lease and one headless Chromium for all eighteen views, sequentially. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. T1 is a 390×844 phone viewport; T3 is 1280×720 PC; both use DPR 1. These are isolated room renders. No phone-hardware or FPS claim is made. All font checks pass, all glyph ink stays inside its source canvas, all GL errors are zero, and console/page/HTTP error arrays are empty. The final run's source hashes match the committed production files. Draft previews are retained separately and are not acceptance evidence.

| Artifact | T1 phone | T3 PC |
| --- | --- | --- |
| Classroom, board and corner | [front](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T1-front.png) | [front](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T3-front.png) |
| Chalk board, native | [board](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T1-board.png) | [board](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T3-board.png) |
| Chalk, 2× nearest-neighbor crop | [crop](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T1-board-crop-2x.png) | [crop](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T3-board-crop-2x.png) |
| Corner, entrance camera | [entrance](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T1-entrance-follow.png) | [entrance](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/lop_hoc-T3-entrance-follow.png) |
| Corridor notices and vault | [notices](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T1-notices.png) | [notices](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T3-notices.png) |
| Notice, 2× nearest-neighbor crop | [crop](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T1-notice-crop-2x.png) | [crop](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T3-notice-crop-2x.png) |
| Corridor ceiling | [arcade](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T1-arcade.png) | [arcade](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T3-arcade.png) |
| Bright yard and flat ground | [yard](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T1-yard.png) | [yard](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/hanh_lang-T3-yard.png) |

**Validation.** Every long command has a deadline. `deadline.mjs` and `owned-stop.mjs` check session ancestry and worktree/evidence cwd before signals; cleanup proofs are in `owned-fixture-cleanup.jsonl` and `owned-timeout-cleanup.jsonl`. No process outside this session was signaled. The temporary pinned checkout was used only for base comparisons; no packages were installed or fetched.

| Gate | Result / evidence |
| --- | --- |
| Unmodified-base precondition: `node --test tests/nq/nq02_rooms.test.mjs tests/nq/nq02_blackboard.test.mjs` | 14 pass, 0 fail / skip; `precondition.tap` |
| Final new test on pinned base, plain and `--import ./tests/net/register.mjs` | 0 pass, 4 assertion failures, 0 skip in each mode; `base-final-red.tap`, `base-final-red-preload.tap` |
| `node --test tests/nq/nq02_rooms.test.mjs tests/nq/nq02_blackboard.test.mjs tests/nq/nq02_readability.test.mjs tests/nq/nq00_contract.test.mjs` | 36 pass, 0 fail / skip; `target-plain.tap` |
| Same command with `--import ./tests/net/register.mjs` | 36 pass, 0 fail / skip; `target-preload.tap` |
| `releaseText` + `checkContent` on all three owned JS files; brand scan on both JSON files | Zero errors / hits; `release-check.json` |
| `ci_brand_grep`, `check_i18n_content --ci`, `check_i18n_js --ci` | Exit 0; global JS audit output is byte-identical to pinned base; corresponding logs |
| GPU / budgets / public data / source identity | Pass; `shots.json`, `scope-and-source.json`, `audit.log` |
| Required selector | TEST_SELECT pass=3494 fail=26 files=367 ms=3391929 skip=16; exit 1 from base/env assertions; all 367 selected files completed; no new failure. |
| Final root/net recheck after font tuning | `TEST_SELECT pass=290 fail=7 files=40 ms=95775 skip=2`; all repeated failures match base; `root-final.log` |
| Whitespace, final scope and commit | `git diff --check` passes; `scope-and-source.json`, `commit.txt` |

Selector command: `node /Users/macstudio/hp-world-work/jobs-out/NQ02FU/deadline.mjs 4200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cfee833d5261d0e15e25cacf0dffcdc14bd92ee0 --run --test-timeout 180000`. The selection is 367 of 1642 files, `full=no`: root/net 40, v2 53, pages 7, other 33, server 234. No full suite was run. The root/net group began during font iteration and was repeated against the final production source using the selector's unchanged `runTests` with exactly those forty original files; `root-final-files.json` records the subset. The later groups ran after the final production tuning. The final report adds no test beyond the original selection; final graph equality is recorded. Existing browser-aware tests were kept in their selected default headless modes; `selected-browser-policy.json` records references and no exclusions or added acceptance flags.

Literal selector footer:

```text
TEST_SELECT pass=3494 fail=26 files=367 ms=3391929 skip=16
```

| Classification | Matched assertions | Evidence / reason |
| --- | ---: | --- |
| base/env | 3 | [base-fix2fu.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-fix2fu.tap) — Linux /proc watchdog; three completed assertions, owned hanging fixture cleanup. |
| base/env | 4 | [base-nx86.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-nx86.tap) — Four Linux supervisor/prctl assertions. |
| base/env | 1 | [base-i1e.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-i1e.tap) — Linux /proc detached-child cleanup; all eleven assertions completed. |
| base/env | 2 | [base-nx07.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-nx07.tap) — Two Linux supervisor admission assertions. |
| base/env | 5 | [base-nx75-sevb.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-nx75-sevb.tap) — Four Linux lifetime assertions and one inherited historical-diff Unicode assertion. |
| base/env | 6 | [base-pages.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-pages.tap) — The same six build/publication-fixture assertions fail on pinned base. |
| base/env | 2 | [base-server-env.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-server-env.tap) — The same two /work and /proc fixture-path assertions fail on Darwin. |
| base/env | 3 | [base-nx140.tap](/Users/macstudio/hp-world-work/jobs-out/NQ02FU/base-nx140.tap) — The same three gateway observer/sequence assertions fail on pinned base. |

Every observed selector failure has a matching pinned-base assertion; `base-failure-audit.json` lists each name and evidence file. The Linux-only watchdog fixtures can leave timers/children after their assertions fail on Darwin; owned cleanup preserved those failures and let the selector finish. New/changed NQ02 tests have zero failures or skips.

**Scope.** Only `content/nq/rooms/{hanh_lang,lop_hoc}.json`, `js/nq/rooms/{hanh_lang,lop_hoc}.js`, `js/nq/tex/blackboard.js`, `tests/nq/nq02_blackboard.test.mjs`, `tests/nq/nq02_readability.test.mjs` and `docs/NQ02_REPORT.md` changed. The existing chalk test's visibility expectation follows the explicitly authorized low-tier reduction; its other assertions remain intact. All production text still travels through registered content / UiText, `uiWrap` and `drawUiText`. No shared text scanner, build tool, application wiring or budget was edited. Incidental: none. No push, deployment or release was performed.

STATUS: GO
