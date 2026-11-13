# NQ02 — Hành lang và Lớp học

Base: `0eb7e7b99fa936ca32894e280f833bc62f74802b`. Branch: `mac/NQ02`.
Implementation commit: `37b2cd0cbbd18336a3c9421423f5849adcdbad64`. Final branch head is recorded in `/Users/macstudio/hp-world-work/jobs-out/NQ02/commit.txt`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQ02`. Native environment: darwin / arm64, Node v24.22.2.

The two isolated cells, procedural geometry, UiText chalk texture and hermetic Node regressions are complete. They remain unimported by the application until NQ13 connects the feature.

## Layout and handoff

- `nq_hanh_lang`: 24 × 3 × 4.2 m; nine 2.6 m segmental arcade bays, vaulted ceiling bays, cream trim/plinth, tile texture, bench, plants, two generic notices and a bright, self-drawn courtyard texture facing the corridor. Notice panels leave the door openings clear.
- `nq_lop_hoc`: 9 × 7.5 × 4.2 m; 20 double desks in five rows and four columns, 40 chairs, longitudinal aisles ≥ 0.9 m and front/rear aisles ≥ 0.9 m. Every seat has an explicit side approach reachable on the 0.25 m / 0.3 m grid. Cream `#edd9a1` walls, green `#50a676` shutters, two ceiling fans, generic learning corner, teacher desk and day/dusk/night lighting profiles are data-driven.
- `nq20_wall_slot`: x=4.7, z=0, w=6, d=0.3 on the far wall; `o.kind='zone'`, collision-free and clear of room links. The room builder does not render placeholder zone geometry.

| Cell | Point id | Action | Destination / options |
| --- | --- | --- | --- |
| Corridor | `exit_d1` | `exit` | `o.to='world'`; midpoint of yard side |
| Corridor | `to_lop_hoc` | `cell_link` | `nq_lop_hoc` |
| Corridor | `to_truyen_thong` | `cell_link` | `nq_truyen_thong` |
| Corridor | `to_hoi_truong` | `cell_link` | `nq_hoi_truong` |
| Classroom | `to_hanh_lang` | `cell_link` | `nq_hanh_lang` |
| Classroom | `write_board` | `write_board` | Writing interaction |
| Classroom | `duty_board` | `duty` | `o.task='duty_board'`, `o.roles=['student']`; within 1.5 m of chalk surface |
| Classroom | `teacher` | `teacher` | `o.teacherRole='homeroom'` |

All point labels are `{vi,en}` under `o.label`. NQ01/NQ13 must resolve links by `act === 'cell_link'` and `o.to`; point ids vary between room packages, including NQ04's `exit_hanh_lang`.

Both modules export `CELL_ID`, `cellData()` and `buildCell({tier,lang,chalk?})`. `cellData()` returns the same deeply frozen, validated content table. Tiers outside integer 0..3 throw `TypeError`. `buildCell()` returns `{group,cell,ready,stats,dispose}`; the classroom additionally exposes `setMessages(messages, opts)`. Await `ready` when capturing fonts/text immediately after construction. Geometry uses the NQ00 kit, material merging and instanced desks/chairs/arches/louvres. T0/T1 use cheaper parts; only T2/T3 use the kit environment cube. Meshes do not cast or receive shadow maps. Disposal releases all owned resources once.

For NQ13, pass chronological messages, oldest first, as `{text:UiText,sig:UiText}`; only the newest 12 are retained. Signatures must be role phrases supplied by the caller. Raw string messages/signatures/headers throw `TypeError`. `setMessages(messages,{header:UiText})` supports NQ18's welcome header; omitting `header` selects the localized default. Tables are registered at their JSON imports; words reach canvas only through `contentText` / UiText transforms and `drawUiText`.

An optional external `chalk` is a `{texture,update,ready?}` object, such as the result of `createBlackboard()`. The room forwards message updates and leaves ownership/disposal of an injected chalk object to the caller. Without injection, the classroom owns its chalk texture. `createBlackboard({tier,lang})` exposes `{texture,canvas,ready,update,dispose}`. `wrapText(t,maxWidth,measure)` delegates to `uiWrap`. Canvas dimensions are 1024×512 at T0/T1 and 2048×1024 at T2/T3. Updates reuse one canvas/texture and fit all characters without truncation. Vietnamese font loading completes before text is painted, and pending readiness cannot repaint after disposal.

## Validation

`dl SECONDS ...` below means `node "$E/deadline.mjs" SECONDS ...`, with detached children and checked ownership/cwd before timeout signals. All baseline comparisons use the pinned SHA, including the detached baseline at `$E/base-audit-nq02-2236`. Its dependency links use the worktree's preinstalled dependencies; no packages were installed.

| Gate | Command / check | Exit and evidence |
| --- | --- | --- |
| A0 | Read `CLAUDE.md`, relevant interior notes in `KNOWLEDGE.md`, DESIGN §§1–3/6–7, TEXT_RULE, NQ00 contract/kit/viewer and UiText API; `git show BASE:path` with `RegExp(...,'m')` | 16/16 source requirements pass; `requires.json`; NQ00/TXP1a merge-log rows are exempt before merge; `final_gate.log` was never read or generated |
| A1 | Pre-edit `git grep -n -E 'js/nq|content/nq|nq_hanh_lang|nq_lop_hoc|CENSUS_ALLOW|hermetic_census|scanRepository|readdirSync' BASE -- tests/** tools/**` | `census.txt`; no required source edit outside WRITE_SET |
| A1 | `dl 300 node tools/pre_c2c_content.mjs` on the unmodified pinned base | Exit 1, inherited 1,970 findings; `pre_c2c.base.json` |
| A2 red | New tests before implementation, then the final tests copied onto detached BASE | Exit 1; `base-red.tap`, `base-red-final.tap`; seat witness `0 !== 40`, missing three corridor destinations, and empty wrapping result; assertion failures with no module/syntax error, timeout or skip |
| A2 final | `dl 600 node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq02_rooms.test.mjs tests/nq/nq02_blackboard.test.mjs` | 14 pass / 0 fail / 0 skip; exit 0; `final.tap` |
| A2 loader | Same command with `--import ./tests/net/register.mjs` | 14 pass / 0 fail / 0 skip; exit 0; `final-preload.tap` |
| A3 | `OUT="$E" dl 1200 node tools/qa/gpulock.mjs run -- node "$E/shoot.mjs"` | Exit 0; `shots.json`, four overview PNGs, arcade/front views, texture crops and actual GPU 2× crops; no tool files modified |
| A4a | `dl 900 node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq00_contract.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/i18n/nx131_js_scan.test.mjs` | Exit 0, 45/45; `regression-a4a.tap` |
| A4b | `dl 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/net/interior_scene.test.mjs` | Exit 0, 39/39; `regression-a4b.tap` |
| A4 census | E10/NX225 rerun after staging the new tests | Exit 0, 8/8; `census-staged.tap`; no CENSUS_ALLOW edit |
| A4 text | `dl 300 node tools/check_i18n_content.mjs --ci`; `dl 300 node tools/check_i18n_js.mjs --ci`; `dl 300 node tools/ci_brand_grep.mjs` | All exit 0; corresponding `.log` / `.exit` files; zero new JS findings, nonempty EN, matching placeholders |
| A4 release | `checkContent(f,releaseText(f,src).check,compileRules(manifest),src).errors` for each new JS; `scanBrandText` for both new JSON files | Exit 0; `release_gate.json`; all three errors arrays and both brand-hit arrays empty |
| A4 content | `dl 300 node tools/pre_c2c_content.mjs`, compared with a detached BASE run | Exit 1 on both; findings identical; `pre_c2c.detached-diff.json`; zero added findings |
| A4 selection | `dl 180 node "$TS" --base 0eb7e7b99fa936ca32894e280f833bc62f74802b --json --no-cache` | Exit 0, `full=false`, 366/1630; `selection.json`; adding the report leaves the selected file list unchanged |
| A4 run | `dl 2400 node "$TS" --base 0eb7e7b99fa936ca32894e280f833bc62f74802b --run --no-cache` | Initial exit 124 at the required 40-minute bound; exact 109-file continuation completed, then HEAD-dependent fixtures were rechecked; full=false and all 366 selected files accounted for |
| A5 | `audit.mjs`, `git diff --check BASE`, `git diff --stat BASE` | Eight paths inside WRITE_SET, seven Provides matches; `scope.json`, `provides.json`, `diff-stat.txt`, `source-shas.json` |

`TS=/Users/macstudio/hp-world-work/macq/jobs/NQ02/incoming/inputs/box-attach/primer/test_select.mjs` is the read-only attachment supplied for this job. Only selected regressions were run; no full suite was requested or run.

The required original CLI ran with its 2,400-second bound and exited 124. Its unchanged selection was 366 of 1,630 files with `full=false`. Four non-server groups and the completed server prefix ran before that bound. The owned progress record identifies the interrupted tail. `selection-coverage-plan.json` partitions the original selection into 257 completed-prefix files and 109 continuation files, including one deliberately repeated file before the last observed active file.

The continuation command was `dl 2400 node "$E/resume.mjs"`. It imports the supplied attachment's exported `runTests` and passes exactly those 109 original selected files with concurrency 1. `selection-coverage.json` proves that the union covers all 366 original selected files and adds none. A CLI `--files-from` graph probe would expand the selection; its guard prevented execution, so the continuation used the exact original file list. The final graph in `selection-final.json` confirms that the completed code/report changes retain precisely the same 366 selected files.

Literal continuation result (exit 1, before the targeted fixture rechecks):

```text
TEST_SELECT pass=1140 fail=10 files=109 ms=957051 skip=3
```

Three continuation failures came from HEAD-dependent capture inputs: new content existed in the working tree before the first code commit but could not be read with `git show HEAD:<path>`. After implementation commit `ebb6ef8936404dfc85d3ee3a7012139bdafe0410`, NX111/NX112 capture checks and the delayed-ride case passed on rerun. The remaining seven continuation assertions reproduce on pinned BASE. Across the original run and continuation, the remaining inherited assertions are listed below. The timeout and interrupted-file work are fully resolved by continuation/rechecks; no selected file remains unrun.

Existing optional browser lanes were kept as selected, without enabling extra acceptance modes. Their Chromium launch sites specify `headless:true` (`selected-browser-sources.json`). New NQ02 unit gates are Node-only; the NQ02 screenshot gate uses the explicitly required Metal/gpulock path. Manual cleanup of the two Linux-only hanging watchdog fixtures verified ancestry and cwd before each signal; `owned-fixture-cleanup.json` and `owned-i1e-cleanup.json` retain that proof.

| Classification | Matching failures | Pinned baseline evidence |
| --- | ---: | --- |
| base/env | 3 | `base-fix2fu.tap` — Linux /proc watchdog; three matching ENOENT assertions and dangling fixture handled by checked timeout/owned cleanup |
| base/env | 4 | `base-nx86.tap` — Linux prctl symbol missing on Darwin; four matching supervisor failures |
| base/env | 1 | `base-i1e.tap` — Linux /proc process enumeration; same ENOENT assertion and asynchronous watchdog activity |
| base/env | 2 | `base-nx07.tap` — NX75 supervisor requires Linux /proc and prctl; same two platform failures |
| base/env + base/inherited | 5 | `base-nx75-sevb.tap` — Four NX75 platform/lifetime failures; one pre-existing SEVb historical-diff Unicode assertion |
| base/env + base/inherited | 6 | `base-pages.tap` — The same six existing build/fixture failures reproduce on detached BASE. |
| base/env | 2 | `base-server-env.tap` — The same /work temporary-directory and /proc children paths fail on native Darwin. |
| base/inherited | 3 | `base-nx140.tap` — The same three NX140 observer/probe assertions fail on detached BASE. |
| base/inherited | 4 | `base-server-gates.tap` — The same actor/platform/social/safety census expectations fail: 8 vs25,22 vs50,14 vs44 and unchanged route-list mismatch. |

The normalized failure catalog has 30 inherited assertions and zero unclassified failures. `regression-audit.json` maps every observed failure to a pinned-base reproduction or a later passing rerun. The four HEAD-dependent assertions and the interrupted NX112 file are resolved by `head-fixtures-final.tap` (9 pass; its 3 NX140 failures reproduce on base) and `cadence-final.tap` (1 pass). The new NQ02 tests have zero failures and zero skips.

The unchanged early content audit also contains two inherited findings in `js/nq/rooms/hoi_truong.js` at lines 121 and 156. Both occur identically on detached BASE. They remain outside NQ02's write set. Every new NQ02 JS file passes its release text gate, and both new JSON files have zero brand hits.

## Budgets and screenshots

Calls / triangles are measured from the actual scene graph. Browser rows retain raw frame-1 counters and a separate settled second render; the T3 settled counters equal Node. T0/T2 browser values were not requested and are not claimed. Every Node row meets `calls <= ROOM_BUDGETS[t].calls - 12` and `triangles <= .8 * ROOM_BUDGETS[t].triangles`; both browser counters meet the hard room budget and Node + 2.

| Cell | Tier | Node calls / tris | Browser frame 1 | Browser settled |
| --- | ---: | ---: | ---: | ---: |
| `nq_hanh_lang` | 0 | 15 / 3330 | — | — |
| `nq_hanh_lang` | 1 | 15 / 3442 | 15 / 3442 | 15 / 3442 |
| `nq_hanh_lang` | 2 | 15 / 5822 | — | — |
| `nq_hanh_lang` | 3 | 15 / 5934 | 10 / 5586 | 15 / 5934 |
| `nq_lop_hoc` | 0 | 16 / 5380 | — | — |
| `nq_lop_hoc` | 1 | 16 / 5412 | 16 / 5412 | 16 / 5412 |
| `nq_lop_hoc` | 2 | 16 / 5684 | — | — |
| `nq_lop_hoc` | 3 | 16 / 5716 | 9 / 5344 | 16 / 5716 |


All four captures report `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, matching standalone `__hp.tier` / `__hp.gpu` markers. `Be Vietnam Pro` weight 400 with Unicode range U+1EA0–1EF9 loaded before construction. All font-coverage checks pass, all WebGL errors are zero, and all console-error arrays are empty. Luma standard deviation is 69.06–70.87, above the required 4. These are isolated cell-render checks, without game FPS claims.

| Artifact | T1 | T3 |
| --- | --- | --- |
| Corridor overview | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/hanh_lang-T1.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/hanh_lang-T3.png) |
| Corridor interior / bright yard | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/hanh_lang-T1-arcade.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/hanh_lang-T3-arcade.png) |
| Classroom overview | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/lop_hoc-T1.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/lop_hoc-T3.png) |
| GPU-rendered chalk crop, pixel ratio 2 | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/lop_hoc-T1-render-2x.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/lop_hoc-T3-render-2x.png) |
| Full chalk canvas, 2× | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/lop_hoc-T1-chalk-2x.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/NQ02/lop_hoc-T3-chalk-2x.png) |

The twelve demo cards in `demo-messages.json` each have 140 NFC characters and include intact `ầ ữ ợ ễ`. The GPU crops were visually inspected at both tiers. `budget-proof.json` and `shots.json` retain source dimensions, crop rectangles, tier/GPU markers, font faces, frame counters and luma.

## Scope, source identity and remaining integration

Exactly the two JSON files, two room modules, chalk module, two new test files and this report changed. Incidental: none. No application import, controller, store, role implementation, teacher, wall implementation, build tool, manifest, allowlist, existing test or KNOWLEDGE file was edited. NQ13 still owns application wiring and the default-off feature integration; the NQ18/NQ20 APIs above are ready for their consumers.

Source Git blob SHAs are recorded in `source-shas.json`:

| File | Git blob SHA |
| --- | --- |
| `content/nq/rooms/hanh_lang.json` | `262a61aa62071fbbcc0b83d3d9af89e3f6850fb2` |
| `content/nq/rooms/lop_hoc.json` | `eca2161fe04f15eaff6566c6287862d6df87ce91` |
| `js/nq/rooms/hanh_lang.js` | `88e067b9e7e3432ce4960952039b7fd7f0e99e6d` |
| `js/nq/rooms/lop_hoc.js` | `7e4dc25f53076a87848302abc983b89cd15079e7` |
| `js/nq/tex/blackboard.js` | `9c1bea26ae87f3c917a93141abafdbae9f47754f` |
| `tests/nq/nq02_blackboard.test.mjs` | `eb61bc9f5329a12480e60237d256899df67c7356` |
| `tests/nq/nq02_rooms.test.mjs` | `fa7927cc22ca76969070589aab1adb11c36d51eb` |


## NQ02 (2026-11-13)

Keep every desk pair reachable from longitudinal aisles through explicit side approaches, and check the front and rear aisles separately. Treat reserved wall zones as nonblocking metadata and keep notice panels out of door openings. Preserve UiText through wrapping/drawing; load the Vietnamese font subset before painting and guard asynchronous completion after disposal. Count every allocated geometry/material/texture, including temporary kit geometry, as well as the final scene inventory when verifying ownership. Retain first-frame GPU counters and the settled render separately when procedural environment setup changes the initial counters. Capture fixtures that read files from HEAD need new content committed before complete captures can be rechecked; preserve the original failures and the passing reruns.

STATUS: GO
