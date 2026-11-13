# NQUIFIXF — NQUIFIX delivery

## NQUIFIX (2026-11-13)

Fit the focus together with the player, reserve each HUD element against one edge, and move the camera's principal point into the usable area. Preserve the entrance camera when no nearby facing cluster is selected. Native screenshots must include the posted board and the real dialogs; fit math alone cannot reveal overlapping controls or coach popovers.

## Source and scope

- Branch: `mac/NQUIFIXF`.
- Pinned BASE and dispatch HEAD: `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`. The local `noibo` ref was never used as a diff target.
- T+78 source checkpoint tree: `2716eaf98042f12ef7f3220f9b60e519a4bd3244`. Feature/QA commit: `9bfbbedd911e9aded825801502a5fbb4d1277bba`. The final report commit receipt is `E/commit.json`.
- `ASSETS_SHA`: `0120be106238e95d8db230ce960061a1defa15ec`.
- E: `/Users/macstudio/hp-world-work/jobs-out/NQUIFIXF`; detached BASE: `E/base`.
- Fresh evidence was produced for this job. No proof was taken from the previous NQUIFIX branch/report.
- No push, deploy, release, restart, install, download or child agent. Activities tabs, chess Board host API v1, and the fishing/kite hold split retain their BASE bytes.

## Changes

| Defect | Fix |
|---|---|
| D1: focus clipped on phones and off-centre on desktop | `js/nq/interior/camera.js:29` fits all eight corners of focus ∪ player, uses the BASE distance floor/caps and widens 43°–65° only when required. `js/nq/interior/controller.js:71`, `:263`, `:275` precompute nearby facing clusters and cache one-edge HUD insets. Far entry and seated framing retain their BASE contracts. |
| D2: room/modal chips cover content | `js/nq/glue/view.js:44` removes controls for active interiors or visible aria-modal dialogs; compact outdoor viewports use the interior-table menu. `install.js:157` passes active state. `css/nq.css:23`, `:33` hide coach/modal HUD and place minimum-44 px chips below the measured coach/map area with safe-area offsets. |
| D3: generic room titles | `js/nq/interior/controller.js:133` uses `cell.label ?? cell.strings?.title ?? labels.goTo`, including room changes. |
| D4: keyboard help on touch | `content/nq/interior.json:3` supplies NFC VI/EN helpTouch; `js/nq/interior/panel.js:51` updates help and action prefixes live. Desktop text remains byte-identical. |
| D5: small unthemed closes | `js/nq/glue/view.js:18`, `js/nq/wall/ui.js:39`, `css/nq.css:36` retain u3-button and add nqDialogClose, minimum 44×44, theme and focus ring. `E/close-contrast.json` measures normal 12.116:1 and hover 9.391:1, both ≥4.5:1. |
| D6: hall captions outside show | `js/nq/glue/install.js:157` restricts hall captions to show; the preceding sound-cue block is unchanged. |
| Repeatable QA | `tools/qa/nq/ui_fit.mjs:201` drives actual NQ UI and projected focus; `tests/nq/nquifix_ui.test.mjs:1` provides hermetic failing-first coverage and self-registers before dynamic repository imports. |

Production content labels use named `ui_text.js` APIs and registered JSON tables. The old injected Node-host string API remains supported. `E/source-provenance.json` checks all six changed production JavaScript files with the unchanged canonical classifier: zero errors. Desktop help and action-prefix bytes remain unchanged; touch help and action labels update live.

## Preconditions and failing first

`E/requires.json`: all 18 BASE content predicates pass, including the absence of `ui_fit.mjs` and this report. Checks used `git show BASE:path` and regular expressions, without history/ancestry or `final_gate.log`.

`tests/nq/nquifix_ui.test.mjs` was written before feature changes. `E/base_red.tap` records 14 tests: 4 pass, 10 assertion failures, zero skip/todo. The required title, fit, touch, chips and close cases fail on BASE. The final regression has 15 cases; `E/base-final-red.tap` still fails 11 assertions on the detached BASE, while `E/final-plain.tap` and `E/final-preload.tap` each pass 15/15 with zero fail/skip/todo. The first statement self-loads the register and repository imports are dynamic.

`E/a0.json`: BASE at 390×844/T1, with a real board UI post, has four blackboard corners outside the viewport, controls overlapping the board, and the assembly title equal to `goTo`. PNGs: `E/a0-blackboard.png`, `E/a0-hall.png`. `E/census.txt` records a decision for every A1 grep hit; `E/hud.json` records the BASE phone HUD.

## Native acceptance

Candidate capture source: `E/after/`: 100/100 rows, 100 passing; summary pass=true. BASE source: `E/before-final-1/`: 40/40 rows, comprising the mandated three viewports (30 rows) and the additional landscape viewport (10 rows).

Candidate measured maximum vfov 62.28°, minimum touch target 44 px, 0 overlaps, 0 wrong room titles, and 0 NQ errors. Native room draw-call maximum is 20; every recorded candidate room verdict passes=true.

Final candidate phase: 2026-11-13T16:57:44.310Z → 2026-11-13T17:10:04.934Z, exit 0; final BASE phase: 2026-11-13T17:10:05.785Z → 2026-11-13T17:14:44.084Z, exit 1, 40 actual rows. BASE blackboard and generic-title rows fail as required. The additional 932×430 BASE boot supplies the landscape comparison images. `E/native-acceptance.json` passes all required checks.

Commands ran serially through `node tools/qa/gpulock.mjs run -- …`, with the job deadline/lease-wait wrappers. Candidate: `node tools/qa/nq/ui_fit.mjs --root . --variants all --out E/after --shots`; BASE: the same tool with `--root E/base --variants 390x844@1,430x932@1,1280x720@1,932x430@1 --out E/before-final-1 --shots`.

Exact phase exits/admission results remain in `E/gpu-serial.json`, `E/gpu-ui-settle.json`, `E/after-final-phase.json`, `E/final-base-phases.json` and their logs. The earlier load-admission-only exits are not BASE red proof. An earlier equal-window matrix retained idle CLI handles after cleanup; its capture was preserved as `after-pre-exit`. The final committed CLI above exits 0 after cleanup and supplies all final candidate images.

The final tool captures ten scenes per boot: picker, expanded outdoor controls, tasks, hallway slot, wall dialog, board dialog, posted blackboard, tradition panels, reader and assembly stage/backdrop. It uses an ephemeral loopback server, fresh storage per boot, `openGame`, full quality, seed 20111, the prescribed query, touch/mobile below width 1000, and ANGLE Metal. Every boot records the requested tier and Apple renderer. No software renderer claim is used.

Transparent coach rings are measured as their painted border bands; their transparent centres do not count as opaque panels. Outdoor controls/tasks receive the same observation window on both trees. The CLI flushes logs and exits explicitly after awaited browser/server cleanup, avoiding idle adapter handles.

The table shows BASE → candidate, tier 1. Room distances are metres from the eye to the focus/player union centre; dialogs have no camera-distance gate. “Title” means equality with the room title. NQ errors count page errors, NQ console errors and NQ HTTP failures. Complete per-scene values, point projections, HUD rectangles, button sizes, render counters and errors are in `E/before-final-1/fit.json`, `E/after/fit.json` and each scene's `fit.json`.

| Viewport | Tier | Scene | Focus in | Overlaps | Min px | FOV° / dist m | Title correct | NQ errors |
|---|---:|---|---|---|---|---|---|---|
| 390x844 | 1 | picker | yes → yes | 0 → 0 | 34 → 44 | — | — | 0 → 0 |
| 390x844 | 1 | controls | yes → yes | 4 → 0 | 34 → 44 | — | — | 0 → 0 |
| 390x844 | 1 | tasks | yes → yes | 3 → 0 | 34 → 48 | — | — | 0 → 0 |
| 390x844 | 1 | nq_hanh_lang | yes → yes | 0 → 0 | 34 → 44 | 43 / 21.76 → 43 / 21.60 | yes → yes | 0 → 0 |
| 390x844 | 1 | wall | yes → yes | 6 → 0 | 21 → 48 | — | — | 0 → 0 |
| 390x844 | 1 | board | yes → yes | 6 → 0 | 34 → 44 | — | — | 0 → 0 |
| 390x844 | 1 | nq_lop_hoc | no → yes | 3 → 0 | 34 → 44 | 43 / 12.65 → 43 / 17.49 | yes → yes | 0 → 0 |
| 390x844 | 1 | nq_truyen_thong | no → yes | 1 → 0 | 34 → 44 | 43 / 15.21 → 62.20 / 21.60 | no → yes | 0 → 0 |
| 390x844 | 1 | reader | yes → yes | 2 → 0 | 34 → 48 | — | — | 0 → 0 |
| 390x844 | 1 | nq_hoi_truong | no → yes | 4 → 0 | 34 → 44 | 43 / 21.53 → 60.08 / 21.60 | no → yes | 0 → 0 |
| 430x932 | 1 | picker | yes → yes | 0 → 0 | 34 → 44 | — | — | 0 → 0 |
| 430x932 | 1 | controls | yes → yes | 3 → 0 | 34 → 44 | — | — | 0 → 0 |
| 430x932 | 1 | tasks | yes → yes | 2 → 0 | 34 → 48 | — | — | 0 → 0 |
| 430x932 | 1 | nq_hanh_lang | yes → yes | 0 → 0 | 34 → 44 | 43 / 21.76 → 43 / 21.60 | yes → yes | 0 → 0 |
| 430x932 | 1 | wall | yes → yes | 6 → 0 | 21 → 48 | — | — | 0 → 0 |
| 430x932 | 1 | board | yes → yes | 6 → 0 | 34 → 44 | — | — | 0 → 0 |
| 430x932 | 1 | nq_lop_hoc | no → yes | 2 → 0 | 34 → 44 | 43 / 12.65 → 43 / 17.52 | yes → yes | 0 → 0 |
| 430x932 | 1 | nq_truyen_thong | no → yes | 1 → 0 | 34 → 44 | 43 / 15.21 → 62.28 / 21.60 | no → yes | 0 → 0 |
| 430x932 | 1 | reader | yes → yes | 1 → 0 | 34 → 48 | — | — | 0 → 0 |
| 430x932 | 1 | nq_hoi_truong | no → yes | 4 → 0 | 34 → 44 | 43 / 21.53 → 60.16 / 21.60 | no → yes | 0 → 0 |
| 932x430 | 1 | picker | yes → yes | 4 → 0 | 34 → 44 | — | — | 0 → 0 |
| 932x430 | 1 | controls | yes → yes | 1 → 0 | 34 → 44 | — | — | 0 → 0 |
| 932x430 | 1 | tasks | yes → yes | 5 → 0 | 34 → 48 | — | — | 0 → 0 |
| 932x430 | 1 | nq_hanh_lang | yes → yes | 0 → 0 | 34 → 44 | 43 / 18.16 → 43 / 18 | yes → yes | 0 → 0 |
| 932x430 | 1 | wall | yes → yes | 6 → 0 | 21 → 48 | — | — | 0 → 0 |
| 932x430 | 1 | board | yes → yes | 6 → 0 | 34 → 44 | — | — | 0 → 0 |
| 932x430 | 1 | nq_lop_hoc | yes → yes | 3 → 0 | 34 → 44 | 43 / 10.59 → 43 / 12.23 | yes → yes | 0 → 0 |
| 932x430 | 1 | nq_truyen_thong | no → yes | 5 → 0 | 34 → 44 | 43 / 12.54 → 43.73 / 18 | no → yes | 0 → 0 |
| 932x430 | 1 | reader | yes → yes | 5 → 0 | 34 → 48 | — | — | 0 → 0 |
| 932x430 | 1 | nq_hoi_truong | yes → yes | 3 → 0 | 34 → 44 | 43 / 17.96 → 55.83 / 18 | no → yes | 0 → 0 |
| 1280x720 | 1 | picker | yes → yes | 0 → 0 | 34 → 44 | — | — | 0 → 0 |
| 1280x720 | 1 | controls | yes → yes | 1 → 0 | 34 → 44 | — | — | 0 → 0 |
| 1280x720 | 1 | tasks | yes → yes | 3 → 0 | 34 → 48 | — | — | 0 → 0 |
| 1280x720 | 1 | nq_hanh_lang | yes → yes | 0 → 0 | 34 → 44 | 43 / 18.16 → 43 / 18 | yes → yes | 0 → 0 |
| 1280x720 | 1 | wall | yes → yes | 4 → 0 | 21 → 48 | — | — | 0 → 0 |
| 1280x720 | 1 | board | yes → yes | 4 → 0 | 34 → 44 | — | — | 0 → 0 |
| 1280x720 | 1 | nq_lop_hoc | yes → yes | 2 → 0 | 34 → 44 | 43 / 10.59 → 43 / 10.35 | yes → yes | 0 → 0 |
| 1280x720 | 1 | nq_truyen_thong | no → yes | 1 → 0 | 34 → 44 | 43 / 12.54 → 43 / 15.32 | no → yes | 0 → 0 |
| 1280x720 | 1 | reader | yes → yes | 2 → 0 | 34 → 48 | — | — | 0 → 0 |
| 1280x720 | 1 | nq_hoi_truong | yes → yes | 1 → 0 | 34 → 44 | 43 / 17.96 → 46.68 / 18 | no → yes | 0 → 0 |

`E/compare/` currently contains 12 before/after pairs and native 2× focus crops; the requirement is twelve (three rooms plus picker at 390×844, 430×932 and 932×430). Visual review complete=true. BASE is left, candidate is right. `E/visual-review.json` records the inspection. Four final frames are in `E/owner/`; these are supplied for owner review and do not claim owner approval. Golden SSIM was not a gate.

Both trees serve the same linked local `assets/`; `assets_lite/` is absent in both (`E/assets.json`). Missing assets were logged, without fetching replacements. For the mandated three-viewport BASE comparison (390×844/T1, 430×932/T1, 1280×720/T1; 30 rows per side), normalized console sets equal=true, response sets equal=true, and network-failure sets equal=true. BASE-only and candidate-only response paths are both empty (`E/other-errors-final.json`). The supplementary fourth BASE viewport, 932×430, additionally requests missing `/assets_lite/audio/ambience/ambience-bicycle-bell.ogg`; its response set differs by this BASE-only 404, with no candidate-added path (`E/other-errors-landscape-extra.json`). The asset is absent on both trees and all four audio catalog/manifest/provenance blobs are identical to BASE (`E/ambient-env.json`). An older BASE run also requested a missing ambient voice; it is retained with the older captures and does not occur in the final mandated comparison.

## Regression selection

No full suite was run. The required command was run with a 1200-second deadline:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 35f7005f8ab3305ea7126ab2e4c3a51d706ba183 --run --no-cache --test-timeout 180000
TEST_SELECT_INFO base=35f7005f8ab3305ea7126ab2e4c3a51d706ba183 changed=10 selected=439/1713 full=no graph_ms=1841 parsed=5015 reparsed=5015
```

The deadline expired after the complete root/net (78 files) and v2 (65 files) groups. The exact remaining selection was continued with the same primer's exported `runTests`: pages 10, other 49, server 237. This covers all 439 selected files; it is not a full-suite run. The original timeout and partial results remain in `E/selector.log`; the continuation and its actual summary line are in `E/selector-continue.log`:

```text
TEST_SELECT pass=3000 fail=15 files=296 ms=3175347 skip=12
```

| Recorded group | Tests | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| Root/net original | 644 | 628 | 14 | 2 |
| V2 original | 918 | 867 | 49 | 2 |
| Pages continuation | 202 | 196 | 6 | 0 |
| Other continuation | 814 | 804 | 2 | 8 |
| Server continuation | 2011 | 2000 | 7 | 4 |

Inherited failures were compared on the detached pinned BASE, without modifying tests:

| Group | BASE evidence / disposition |
|---|---|
| Root/net | `base-selector-root.tap`, `base-watchdog.tap`, `base-census.tap`: the same assertion names; Linux `/proc` watchdog failures are base/env. Existing ring/source pins, negative fixtures and lifetime/snapshot checks retain their BASE failures. |
| V2 graph | `base-graph.tap`: 43 existing opaque/missing LM import-graph failures. `tools/js/mapdata.js` is absent on both trees. |
| V2 replay | `base-selector-v2.tap`, `candidate-selector-v2.tap`: 20 tests each, 13 pass / 7 fail. Original NX75 timeout is superseded by completed assertion results. |
| Pages | `base-pages.tap`: same six failures, including the two build/deploy refusal tests and existing GLB/NX83 fixtures. These are inherited; no deployment was performed. |
| Other | `base-m2l2.tap`, `base-nq13.tap`: same existing LM dependency and opaque-graph assertions. |
| Server Linux/host | `base-server-i1.tap`: `/work` and `/proc` failures; `base-server-extra.tap`, `candidate-server-extra.tap`: the same three NX140 assertions, including child-rss-ceiling on Mac. |
| NX112 source identity | Before commit, both assertions reject the changed uncommitted content bytes (`worktree sources must equal the tracked Git blobs`). BASE is clean and passes. After feature commit, `postcommit-nx112.tap` passes 6/6, zero fail/skip/todo. This is reported separately from inherited errors. |

The selected existing native browser tests were run headlessly, as required by the Mac regression rule: `E/selector-native.tap`, 2 pass, 0 fail/skip. Their initial lease-timeout results were superseded by the completed native run. The original selector deadline interrupted NX75; its three-file replay completed 20 tests with the same 13 pass / 7 fail on BASE and candidate (`E/{base,candidate}-selector-v2.tap`). No timeout artifact is called a product regression.

The mandated named regression finishes with 536 tests, 532 pass, four inherited failures and zero skip (`E/regression-final.tap`). The failures are E10's missing pinned census input, two NX225 wrappers of that same contract, and NQ13's existing opaque LM graph edges; detached BASE controls reproduce them (`E/base-census.tap`, `E/base-nq13.tap`). NQ01 and NQ02 remain unchanged and pass; NQ13's caption/watch behavior passes, with its unrelated graph assertion still red on BASE.

`E/design-regression.tap`: 48/48 pass. JS VI/EN has the same 9069 findings in 1010 owner files as BASE; content VI/EN has the same 167 findings in 358 files. Both logs are byte-identical to detached BASE (`E/{base-,}i18n.log`, `E/{base-,}content.log`). Brand scanning has zero content hits in 22 files. No scanner or read-only baseline was changed to silence a finding.

## Scope, timing and review

`E/a5.json` and `E/pin_diff.txt`: pass=true; 11 changed paths, 0 outside WRITE_SET, no untracked outside scope. Wall UI is one changed line; nq01_panel is unchanged; all read-only path diffs are empty. NQ test files are 31 → 32. All seven Provides predicates match. `git diff --check BASE` passes. The final selector preview with the report staged selects 439/1713 files, full=false, with no additional files beyond the original selection.

Incidental: none.

All process cleanup was limited to receipt-owned descendants, with fresh ancestry and cwd verification before each signal; receipts are in `E/cleanup-receipts.jsonl` and `E/signals.jsonl`. A provisional queued GPU comparison overlapped within this job because the Mac lease permits re-entry. Those captures were discarded. The final acceptance captures and selected native regression were run serially; the phase ledgers record starts, ends and exits.

Start: 2026-11-13 15:19:30 UTC. Product feature code completed/staged at 16:37:43 (T+78:13), before T+85. The final QA-only picker keyboard activation correction was made around 16:48; it enables BASE measurement after coach obstruction without changing the product or suppressing the measured obstruction. A3 deadline: 17:29 UTC (T+130). Native admission remains load ≤45 on 30 CPUs, polled for at most ten minutes per invocation; GPU leases use gpulock and retry up to 25 minutes. Final report generated at 2026-11-13T17:21:47.625Z.

`E/self_review.md` rereads TASK 1–7 and A0–A5 and records commands, evidence and disposition, including the explicitly allowed inherited BASE/environment failures.

STATUS: GO
