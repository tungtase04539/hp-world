# NQ03FUFU — pending-panel type and room-backed follow-up gates

Pinned base: `3932f5666369606dc7423d52d79c21048beb25d9`. Branch: `mac/NQ03FUFU`. Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/NQ03FUFU`. Native macOS arm64, Node 24.22.2; preinstalled dependencies only.

The counters and explicit-gates tests now build `truyen_thong` with the registered history/plaque fixtures. Both exercise the three reading stands, exact stand slot/tile ids, twelve panel/view slots and twelve unique exposed entries in year order, including the pending 2020 entry. The explicit-gates case repeats these checks after `setHistory`. Register remains the first statement; repository modules are imported dynamically.

Panel_11 retains standard body type by joining its complete source and pending UiText tokens with `uiJoin` in a compact source footer. All text still passes through `drawUiText`. The five atlas exports and returned `texture/uv/update/dispose` API are unchanged; the room builder, `surfaceGeometry`, UiText implementation, fixture JSON and existing exhibit/room tests match the pinned base byte for byte (`source-proof.json`).

The optional back plaque was not added. T1 remains **9 calls / 1390 triangles** and the existing −z reading-face raycasts pass. `docs/NQ03_REPORT.md` already says that original AMD/D3D11 host PNGs were unavailable; its historical wording and evidence are unchanged.

## Required checks and regression

All commands ran from the worktree, or from the detached pinned checkout at `E/base`, with `E/bounded.py` deadlines. Full commands, exits and durations are retained in the corresponding `.command.json` files.

| Check | Result (pass / fail / skip) | Evidence in E |
| --- | --- | --- |
| `node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq03_followup.test.mjs tests/nq/nq03_exhibit.test.mjs tests/nq/nq03_room.test.mjs` | 19 / 0 / 0 | `candidate-nq-plain.log` |
| Same three files with `--import ./tests/net/register.mjs` | 19 / 0 / 0 | `candidate-nq-preload.log` |
| Final follow-up test copied into pinned base; plain Node | 3 / 1 / 0, expected red | `final-base-regression-plain.log` |
| Same pinned base with register preloaded | 3 / 1 / 0, expected red | `final-base-regression-preload.log` |
| `node tools/check_i18n_content.mjs --ci` | Exit 0; existing 167 baseline findings accepted by CI policy | `content-audit.log` |
| `git -c core.whitespace=cr-at-eol diff --check` | Exit 0; preserve the atlas file's existing CRLF | Final scope check |

The new fourth follow-up case records canvas draw calls using font-dependent advance widths. It checks standard body size on panels 2016–2020/2023 across T0–T3 and VI/EN, the complete pending/source footer, its pending entry flag and absence of maxWidth squeezing. On the pinned runtime it fails at panel_11 body size (15.6243 px versus standard 19.2 px in the T0 Node model); the previous three cases pass. `base-proof.json` verifies identical final test hashes and exact pinned runtime/report/fixture bytes. Node fitting checks do not certify real font rasterisation.

## Native Metal evidence

`python3 E/bounded.py 300 metal-capture node E/metal-capture.mjs` exited 0. One headless Chrome 157.0.8103.51 held one shared GPU lease through the repo gpulock API. The temporary driver used a fresh loopback port allocated with `listen(0)`, served repository modules and unchanged registered fixtures, and waited for Be Vietnam Pro 400/600 including U+1EA0–U+1EF9 before building. It records zero console/page/HTTP errors and normal browser/server/lease cleanup in `metal-capture.json`.

| Tier | Actual renderer | First room frame and geometry calls / triangles | All twelve panel body fonts |
| --- | --- | --- | --- |
| 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 9 / 1390 | 19.2 px |
| 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 9 / 1614 | 38.4 px |

The driver preserves parent counters across nested environment renders. Counters are taken at the full-room camera before close-ups. Panel_01 and panel_11 use the same physical camera distance/FOV and quad height. Exact nearest-neighbour 2× crops retain all original pixels; the comparison places panel_01 on the left and panel_11 on the right:

- [T1 comparison](/Users/macstudio/hp-world-work/jobs-out/NQ03FUFU/metal-t1-panel-comparison-2x.png)
- [T3 comparison](/Users/macstudio/hp-world-work/jobs-out/NQ03FUFU/metal-t3-panel-comparison-2x.png)

Individual `metal-t{1,3}-panel_{01,11}-2x.png`, native frames and crops are also retained. `metal-capture.json` hashes all 14 final PNGs. `visual-review.md` records inspection: equal body/year type, full source/pending wording, Vietnamese diacritics and no clipping. T1 is softer at its 1024² atlas. These are fictional fixture captures on Apple Metal; original AMD/D3D11 PNGs remain unavailable.

## Selector

Actual command, bounded to 7200 s with task-owned TMPDIR:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3932f5666369606dc7423d52d79c21048beb25d9 --run --no-cache --concurrency 1 --test-timeout 600000
TEST_SELECT_INFO base=3932f5666369606dc7423d52d79c21048beb25d9 changed=4 selected=366/1638 full=no graph_ms=1369 parsed=4831 reparsed=4831
TEST_SELECT pass=3481 fail=30 files=366 ms=3231330 skip=16
```

Exit 1. Only 366 of 1638 files ran; full suite was not run. Existing source/brand scan edges account for the broad server selection. Groups: [root+net (register)] 42 tệp, concurrency=1; [v2] 53 tệp, concurrency=1; [pages+wave7+mapdata] 7 tệp, concurrency=1; [other] 30 tệp, concurrency=1; [server] 234 tệp, concurrency=1. The plan is retained in `selector-plan.log`; full results are in `selector-run.log`. The selected E9 real-font browser case ran headless using its existing functional renderer and passed. No selected browser case was excluded; the new/changed Node tests require no browser.

The 16 existing skips are two R0 attachment opt-ins, one missing D3 authored-data input, one G5G_BASE comparison opt-in, eight Python/Pillow gates, two disposable PostgreSQL gates and two Windows operations gates. No new or required NQ03 case skipped.

Every one of the 30 selected failures reproduces on the detached pinned base with unchanged test source and the same stable error fingerprint (`base-comparison.json`). Base reruns retain the selector's preload modes. Name filters target failing cases in build-pages, GLB, SEVb, I1a/I1e and the four server censuses; the other failing files rerun fully.

| Selected file | Candidate / base failed cases | Classification | Matching reason | Base evidence in E |
| --- | --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 / 1 | base/env | Hardcoded Linux /work/i1a-restart- temporary path is absent on this Mac | `base-env-i1a.log` |
| `server/test/i1e_internal.test.js` | 1 / 1 | base/env | Linux /proc/self/task process-children file is absent on macOS | `base-env-i1e-internal.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 / 3 | inherited | Existing child-rss-ceiling/resource-baseline refusal and negative-control replay verification failures | `base-inherited-nx140.log` |
| `server/test/nx170_actor_gate.test.js` | 1 / 1 | inherited | Historical owned-row census expects 25; both trees report 8 | `base-inherited-policy-census.log` |
| `server/test/nx196_platform_gate.test.js` | 1 / 1 | inherited | Historical u18-gap census expects 50; both trees report 22 | `base-inherited-policy-census.log` |
| `server/test/nx197_social_gate.test.js` | 1 / 1 | inherited | Historical eligibility census expects 44; both trees report 14 | `base-inherited-social-census.log` |
| `server/test/nx203_safety_routes.test.js` | 1 / 1 | inherited | Same historical moderation/safety route inventory mismatch on both trees | `base-inherited-social-census.log` |
| `tests/fix2fu_watchdog.test.mjs` | 3 / 3 | base/env | ENOENT: no such file or directory, scandir '/proc' | `base-env-fix2fu.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 / 4 | base/env | AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | `base-env-nx86.log` |
| `tests/pages/build_pages.test.mjs` | 2 / 2 | inherited | Existing source-context findings beginning at js/act3d/textures.js:41:20 | `base-env-pages.log` |
| `tests/pages/glb_parts.test.mjs` | 1 / 1 | inherited | Existing source-context findings beginning at js/act3d/textures.js:41:20 | `base-inherited-glb-parts.log` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 / 3 | base/env | Unavailable macOS /proc process inventory breaks fixture liveness/barrier assertions | `base-env-nx83.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1 | base/env | ENOENT: no such file or directory, scandir '/proc' | `base-env-i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 / 2 | base/env | NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | `base-env-migration.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 / 4 | base/env | NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin; real migration 220 startup must be held | `base-env-migration.log` |
| `tests/v2/sevb_shelter.test.mjs` | 1 / 1 | inherited | Historical source-diff guard rejects an already present translated literal | `base-inherited-sevb.log` |

After the FIX2FU/I1e Linux `/proc` failures were recorded, task-owned stuck fixtures were closed so the selector could continue. `owned-cleanup.jsonl` records 9 signals to 8 distinct PIDs, each with current ancestry to a command started by this session and cwd inside this worktree or E. The FIX2FU worker required SIGKILL after its broken signal handler; I1e workers exited after their children closed. No foreign process was signalled. Publication checks used temporary fixtures/dry runs and stub Wrangler, with no actual deployment.

## Scope

Committed paths: `js/nq/tex/exhibit.js`, `tests/nq/nq03_followup.test.mjs`, `KNOWLEDGE.md` (required technical note), and `docs/NQ03FU_FOLLOWUP_REPORT.md`. The same report bytes are written to `E/NQ03FUFU_REPORT.md`. Incidental: none. No installs, network fetches, push, deployment or release.

The required fix, new regression, room assertions and native evidence pass. All selector failures are proven inherited/base-env cases; no deliverable gate is unresolved.

STATUS: GO
