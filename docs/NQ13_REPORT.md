# NQ13 — nq2011 integration

The code is integrated behind a default-off flag. NQ13FU remains **NO-GO**: three native A3 attempts timed out at GPU admission before Chromium launched. The selector now has a terminal aggregate, with all 16 failures reproduced on the starting tree. Follow-up BASE is pinned to `b8577a4fd7a1874b0a563c09aeeef56cfe347047`, the clean starting tree of branch `mac/NQ13FU`. Follow-up evidence (FU) is `/Users/macstudio/hp-world-work/jobs-out/NQ13FU`.

Original NQ13 pinned BASE: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Branch: `mac/NQ13`. Implementation commit: `579e75aac75f51fbf76497b00c8a8a015cd8f908`. Original final commit SHA is recorded in `E/commit.txt`; E below denotes the original task results directory. Historical evidence is retained explicitly; no follow-up comparison uses that older base or a local moving base reference.

## Wiring

- `flag.js`: NQ_DEFAULT=false and NQ_SYNC_DEFAULT=false; explicit 1/0 query flags. Owner controls the 16/11 feature flip. `main.js` has exactly the requested single ASCII line after initInteriors. Off imports only the flag in the importer-spy regression.
- `index.js`: import-free root entry, one promise per game; literal lazy glue import. `glue/install.js` returns the frozen API and QA methods. Frame and adopted indoor render each drive one clock tick; QA attachment also waits for the late host before Start, then stops. Disposal cancels that wait and all owned listeners, providers, UI, rigs, props, materials, textures, audio and sync resources.
- `glue/content.js` registers JSON. `rooms.js` uses four literal room imports, the actual teacher/mc anchors, twelve newest accepted typed board cards, alumni classroomWelcome, and a validated wall point at nq20_wall_slot. Every viewed entry emits its own id and cell. Alumni dialogue comes from teachers.json alumni[], not the NQ18 alternate lines.
- NQ04 manual shows finish after 65 seconds through adopted render; ceremony shows use setShowState and procedural NQ10 melody. Captions use registered captions.json tokens in DOM. The emit adapter accepts both calling conventions, allows EVENT_TYPES plus NQ18 extras, and drops unknown types with one warning.
- NQ12 receives the controller, flowers, SITE.photo spot, indoor/decor predicates and actual NQ11 stall anchors. Runtime collider push-out applies on foot; crowd avoidance uses those collider circles. Crowd rigs have a ground-height parent. The caretaker stands by stall_a.
- NQ18 first gate picker, role activities, assigned seat, duty holds, nametag and alumni header are wired. NQ19 uses game.player. NQ09 uses the runtime v2 getter with titles:null, publishes through the real producers, and shows a toast plus badge card exactly once.
- `glue/feeds.js` provides board-line and raw wall-panel feeds. `defaultLoadSync=null`; only nqSyncEnabled can load the injected seam. NQ13 never calls createNqSync, and createWallUI receives sync:null. NQ15 owns the later loader/server integration and the 20/11 sync flip.
- `view.js`, `style.js`, `templates.js` and `collision.js` own the DOM/provenance, CSS lifetime, typed template composition and runtime collision adapters. integration.json owns the new bilingual labels. The manifest glob replaces the old exact roles row and follows content/horizon/LICENSE.txt. KNOWLEDGE has one new top section; its schools pointer exists on pinned BASE.

## Acceptance A0–A6

| Gate | Result | Evidence in E |
| --- | --- | --- |
| A0 | PASS: 13 source checks and 13 merged dependency ancestry checks | requires.json, base_merge_proof.log, api.md |
| A1 | PASS: pre-edit pinned-base census and per-row decisions | census.txt, census_decisions.json |
| A2 red | Expected exit 1, 0 pass / 1 fail / 0 skip; exact required badge assertion | base-red.tap, final-base-red.log |
| A2 new | FU PASS: 20/0/0 both plain and preloaded; original 19/0/0 | FU/integration-plain.log, FU/integration-preload.log |
| A2 all NQ | FU PASS: 379/0/0; existing sibling tests unchanged; original 368/0/0 | FU/nq-all.log |
| A3 | FUFU PASS on pinned b7366279: GPU=1, Apple M5 Ultra / ANGLE Metal, exact local ASSETS_SHA assets. Flag on T1/T3 ready 6826/7437 ms, phase `flag`, four rooms × 30 adopted-room renders per tier; maxima (hanh_lang/lop_hoc/truyen_thong/hoi_truong) 19/20/13/18 calls ≤ 55 (T1) / 90 (T3). Flag off T1/T3 ready 6676/7365 ms, only `/js/nq/flag.js` requested. All four runs: zero console/page/HTTP errors. Earlier FU admission failures remain historical | /Users/macstudio/hp-world-work/jobs-out/NQ13FUFU/boot.json, native-summary.json, native-final.log, assets-proof.json; eight native-final/T*-nq_*.png screenshots |
| A4 named | FU release-text PASS: 1/0/0 with existing esbuild 0.28.2, also green on starting tree. Original named regression: 211 pass / 2 inherited release refusals / 0 skip | FU/release-text.log, FU/base-release-text.log; original regression.log, base-regression.log |
| A4 isolation | PASS: NX21 47/0/0; offGraph unknown/missing empty | nx21.log, final-plain.log |
| A4 static | PASS: content i18n, JS i18n, brand scan, waterbfs exit 0 | content-i18n.log, js-i18n.log, brand-final.log, waterbfs.log |
| A4 diag | No new code issue; missing legacy assets reproduced/verified on BASE | base-diag.log, final-diag.log, final-diag-enabled.log, gate_comparison.json |
| A4 selector | FU COMPLETE: 49/1671 files, full=no; 755 pass / 16 fail / 10 skip, driver exit 1 without timeout, 980620 ms. All 16 failures match starting tree: 14 base/env, 2 base/inherited; zero new failures | FU/selected.log, FU/TEST_SELECT.txt, FU/selection.json, FU/selected-status.json, FU/selected_comparison.json |
| A5 | PASS; BASE 1087, HEAD 1027, added 0, removed 60; NQ JSON planned 19 | plan_comparison.json, plan_BASE.json, plan_HEAD.json |
| A6 | PASS: WRITE_SET plus the declared 2-line incidental fixture, 45 sibling diff lines, all Provides, 54 text gates clean | a6.json, text_gate.json, feature_freeze.json |

The historical commit bodies lack literal NOIBO_MERGED markers. The Mac BASE recheck reconstructs those evidence rows from actual pinned merge ancestors and verifies their source objects; requires.json preserves that distinction and the original raw-marker observation. No final_gate.log was read.

The failing-first guard catches only index.js's own ERR_MODULE_NOT_FOUND. Its first visit test uses gate/D1/stall/photo interactions, frame at the flag, adopted rendering and QA actions for five exhibits, sitting/posting, a 65-second show, flowers and the photo. The final first-test prefix is byte-identical to the detached BASE counterexample, with no skips. Its failure is exactly: `NQ13: full visit must award the badge exactly once`.

The focused gates also cover six named phases from 07:20–07:50, permanent-only yard on 25/11, forced yard phases outside that window, every crowd tier throughout gathering, alumni copy provenance, student tasks/uniform, repeated visit teardown, delayed QA exposure, disabled/default sync loaders and late sync disposal, rejected brand text never reaching a canvas, shipping scope and the conservative import graph.

## Original selector and inherited failures

Literal final run metadata:

```text
TEST_SELECT_INFO base=079a7d6b7b106f66647e370bc1d227f7f7a529a4 changed=21 selected=626/1657 full=no graph_ms=1433 parsed=4882 reparsed=4882
```

The driver did not emit a final `TEST_SELECT pass=...` line. Its actual exit is 124 after 2700 seconds; the server group was incomplete. The earlier four groups completed. Do not treat the scheduled file count as proof that all 626 files completed.

`SELECTOR_FULL_SKIPPED`: the first JSON preview classified the new fake-host helper as shared infrastructure (42 readers, limit 40). No full suite was launched. Inlining that helper into the self-registering integration test removed the trigger; the second and last CLI invocation ran with full=no. Its snapshot contains 21 changed paths. The later NQ11 state seam and source-location fixture were checked with the full NQ gate and the dedicated 27-test shader gate; no third selector run was made.

There are 38 observed failed case records in the completed groups: 37 reproduce on detached BASE with the same failure witness after normalizing temporary names, ports and timestamps; one is the now-fixed incidental source-position fixture. selected_comparison.json keeps every case and its BASE log. Linux-only /proc, supervisor/box fixtures, legacy snapshots, pre-existing font/text findings and release refusals remain outside this deliverable. The two existing world-cache browser tests were run headless as selected; their same unexpected horizon image 404 is reproduced on BASE. Their software renderer is not native GPU evidence.

The prescribed named planner refusal loses 28 NQ missing-content-reference diagnostics under the new manifest, adds none, and remains red on other baseline refusals; it is a subset comparison rather than a claim of byte-identical whole arrays. The deployment-guard failure witness is identical on BASE. Post-commit release planning is recorded separately in A5.

The software diagnostics share eight missing legacy asset paths. The final enabled run selected a different legacy ambience track, also absent on BASE and candidate. There is no new NQ asset URL or procedural-audio file. The diagnostics and waterbfs introduce no new code issue; the recorded missing input resources are not repaired outside scope.

The Linux watchdog and I1e fixtures required cleanup to let the selection proceed. Every manual signal was preceded by a verified ancestor chain to this job's own launcher and an owned worktree cwd. owned_selector_tree.json, owned_cleanup.jsonl and owned_signals.jsonl retain that proof. The final budget-bound helper refused to signal after its launcher had exited. No process was selected for termination by port, base SHA or a global name match.

## CPU room budgets

Calls include integrated room extras, followed by a +2 player reserve. Triangles are the measured room/extras geometry. These are Node measurements; native renderer acceptance remains unmeasured under A3.

| Tier | Cell | Calls + reserve | Triangles | Call / triangle limit |
| --- | --- | ---: | ---: | ---: |
| 0 | nq_hanh_lang | 17+2 | 3380 | 40 / 12000 |
| 0 | nq_lop_hoc | 18+2 | 6195 | 40 / 12000 |
| 0 | nq_truyen_thong | 11+2 | 2093 | 40 / 12000 |
| 0 | nq_hoi_truong | 16+2 | 4629 | 40 / 12000 |
| 1 | nq_hanh_lang | 17+2 | 3492 | 55 / 20000 |
| 1 | nq_lop_hoc | 18+2 | 6227 | 55 / 20000 |
| 1 | nq_truyen_thong | 11+2 | 2205 | 55 / 20000 |
| 1 | nq_hoi_truong | 16+2 | 8085 | 55 / 20000 |
| 2 | nq_hanh_lang | 17+2 | 5872 | 70 / 35000 |
| 2 | nq_lop_hoc | 18+2 | 6499 | 70 / 35000 |
| 2 | nq_truyen_thong | 11+2 | 2317 | 70 / 35000 |
| 2 | nq_hoi_truong | 16+2 | 8085 | 70 / 35000 |
| 3 | nq_hanh_lang | 17+2 | 5984 | 90 / 50000 |
| 3 | nq_lop_hoc | 18+2 | 6531 | 90 / 50000 |
| 3 | nq_truyen_thong | 11+2 | 2429 | 90 / 50000 |
| 3 | nq_hoi_truong | 16+2 | 8085 | 90 / 50000 |

## Sibling wiring hunks

Only wiring/provenance seams changed in existing NQ modules: 45 added-plus-deleted lines in total, below 60. Their existing tests are unchanged and pass.

| File | Diff lines | Hunk coordinates | Reason |
| --- | ---: | --- | --- |
| js/nq/role/tasks.js | +1/-1 | -72 +72 | Accept the phase-bearing flag_visit producer for a role selected during flag phase. |
| js/nq/rooms/hoi_truong.js | +6/-5 | -3,0 +4; -14 +15; -118,4 +119,4 | Register hall content and measure/draw typed content. |
| js/nq/tex/wall_tex.js | +4/-2 | -4,0 +5; -17 +18,2; -20 +22 | Compose registered template tokens; moderate only runtime free text. |
| js/nq/wall/ui.js | +11/-11 | -1 +1; -3,0 +4; -18 +19; -53,3 +54,2; -97,2 +97,2; -102 +102; -106 +106; -109,2 +109,2 | Preserve typed tokens across DOM helper/branch forwarding. |
| js/nq/yard/props.js | +2/-2 | -14 +14; -48 +48 | Optional getState seam uses the same forced ceremony state as the integration clock. |

## Incidental

`tests/gfx_patch_audit.test.mjs:33`: source-position census metadata changes only the expected activation line 945→946, because the required main.js bootstrap shifts the unchanged initLife call. The producer identity and every predicate/operator stay the same. This is two diff lines, within the supplied 10-line incidental allowance. The original BASE case passes, the unadjusted candidate was red, and the corrected candidate passes all 27 shader-audit tests (incidental-gfx.log). No other test, census allowlist, scanner or read-only source was edited.

## Gaps and handoff

NQ_DEFAULT and NQ_SYNC_DEFAULT remain false. Owner flips the feature after the 16/11 review. NQ15 must supply its seam and enable server configuration plus the sync default for 20/11. Titles remain null because their API imports js/v2; the rep.js label and original static LM flag remain owner gaps. QA examples and complete storage keys are in the new KNOWLEDGE section. No logo, motto, personal staff data, new music asset or SVG text is introduced.

Feature/source freeze: 2026-11-13T05:21:09.585Z, T+94.39 minutes, before T+105. Hashes are retained for final comparison. No dependencies were installed; no push, deployment, release or existing server restart occurred.

## NQ13 (2026-11-14)

Keep the root entry import-free for NQ00, and keep the four room imports literal for the conservative graph. Pass registered tables and typed tokens by reference. NQ11 needs the same forced clock state; crowd rigs need a ground-height parent. Runtime prop collisions need an independent push-out because the host grid was compiled earlier. A one-line integration hook can shift a source-position fixture without changing its assertion logic.

## NQ13FU native follow-up (2026-11-13)

`wall_tex.js` contains no `templateText`; `wall/ui.js` imports `../glue/templates.js`. The new integration regression renders all 180 template choices in both languages through both actual renderers, with canvas tiers 1 and 3. A stale entry `text` cannot override registered template IDs, and unregistered content is rejected. All 20 integration tests pass both plain Node and with the register preload. The focused released-module text test passes with the existing esbuild 0.28.2; no install was needed.

The starting-tree integration file passes 19/0/0. Transplanting the new template regression into the clean pinned tree also passes 1/0/0. The template runtime is already correct on this follow-up base, so this is added coverage, **not a fails-on-pinned-base regression**. No artificial red result is claimed. Free entries still use `userText(checkBoardText(..., {freeSay: true, ...}))`; the existing wall/board rejection and permission tests remain green in the 379-test NQ run. No `js/nq/**` or `content/nq/**` file changed.

Native attempts at 06:32:50, 06:36 and 06:40:50 UTC waited 180, 180 and 600 seconds respectively. Every attempt reported all three Apple lease slots busy before any browser launch. `boot.json` retains the final failed admission, with zero runs. Consequently neither tier's ready deadline, flag phase, 30 frames in four rooms, native call budget, console errors nor the flag-off fetch isolation is certified. `__hp.tier`/`__hp.gpu` cannot be sampled without boot. The reviewer's AMD 890M counts (lop_hoc 20, hoi_truong 18) are background supplied by the review, not Mac measurements.

The follow-up selector was run with a 120000 ms per-test timeout and a 3000000 ms outer bound:

```text
TEST_SELECT_INFO base=b8577a4fd7a1874b0a563c09aeeef56cfe347047 changed=4 selected=49/1671 full=no graph_ms=2216 parsed=4913 reparsed=4913
TEST_SELECT pass=755 fail=16 files=49 ms=980620 skip=10
```

All selected groups completed. The selected E9 real-font browser check ran headlessly and passed. No full suite was run or requested by the selector. A detached local clean copy of the pinned starting tree supplied the failure controls; only an untracked copy of the new regression was added to run its transplant check. Its tracked files remained clean. `selected_comparison.json` records every failing case and matching failure witness:

| Cases | Classification | Matching witness |
| --- | --- | --- |
| FIX2FU ×3 and I1e ×1 | base/env | Missing Linux `/proc` |
| NX86 ×4 | base/env | Python `prctl` symbol unavailable on Darwin |
| NX07 ×2 and NX75 ×4 | base/env | Linux-only supervisor; NX75's first case cannot hold migration startup |
| Release planner ×1 | base/inherited | All 884 diagnostic strings in its assertion diff are byte-identical |
| Release dry-run guard ×1 | base/inherited | Same refused build, same first diagnostic, exit 1 where the test expects 2 |

Failed Linux cleanup fixtures required bounded, owned-process cleanup to let the driver finish. Every signal has an ancestry/cwd proof in `owned-signals.jsonl`; the later baseline orphan additionally has its recorded spawn chain and matching live process birth. One early reparented process (PID 13285) had no recoverable ancestry proof and was not signalled. No shared GPU owner was inspected, stopped or reclaimed manually. These base/env failures are not a deliverable NO-GO reason; unmeasured native A3 is.

Incidental edits: none. The four changed paths are the integration test, explicit native runner, this report and only the NQ13 section of KNOWLEDGE.md. No install, push, deployment, release or server restart was performed.

STATUS: NO-GO: native A3 unmeasured after three GPU admission timeouts; new template regression already passes on pinned base
