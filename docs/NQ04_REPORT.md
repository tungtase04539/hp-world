# NQ04 — Hội trường và sân khấu

BASE: `026e8bd6c2edf72d2386e6338be7576a45e7be80`. Branch: `mac/NQ04`.
Date: 2026-11-13 (Asia/Ho_Chi_Minh). Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/NQ04`.
Native arm64 macOS, Node 24.22.2. No installs, downloads, sub-agents, push or deployment.

## Deliverable and interface

- `content/nq/rooms/hoi_truong.json`: validated, recursively frozen 18×12×6 m cell `nq_hoi_truong`; 96 seats in eight rows of twelve, central and side aisles, a separate aisle access point for every seat, the corridor link, watch action and role-only MC point for `nq_t03`.
- `js/nq/rooms/hoi_truong.js`: `CELL_ID`, `cellData()`, `stageHeight(x,z)`, `canStep(from,to)`, `reachable(from,to)`, `showTimeline(startMs,nowMs)`, `walkGrid()`, and `buildCell()`. The builder returns `{group,cell,info,update,setShowState,startShow,stats,dispose}`.
- NQ00 declares the cell schema, labels, event bus and geometry helpers, but no room-module interface. The requested NQ02/NQ03 shape is followed. JSON uses a native import attribute `with {type:'json'}`, exercised in both Node and Chromium. `canvas` is a factory matching the kit's `createCanvas`; `now` is an injected millisecond clock function or a finite numeric clock for the JSON-configured viewer. Default clock: `performance.now()`.
- The 12 m end wall is at X=0. Stage width runs along Z: the rect is `x=0,z=2,w=4,d=8,h=0.8`, physically 8 m wide by 4 m deep. Rows run along the 18 m X axis. One-metre row pitch is close to the design's approximate 0.9 m and admits the radius-0.3 walking grid between folded seats. The front gap is 2.5 m; a rear aisle remains clear. Both 1.25 m side step runs rise at most 0.16 m per 0.25 m cell, and the solid front apron cannot be crossed.
- Kit geometry merges static props by material; seats use two InstancedMeshes, one per material. Velvet folds, wood grain, cream plaster and the original VI/EN backdrop are canvas textures. Visible strings come only from JSON and pass through `L()`. No logo, motto, anthem, brand or external music is used.
- `js/nq/show/stage_show.js`: six fictional students created through `makeHumanoid`, in white shirts and navy bottoms. Original deterministic keyframes include entry, formations, a bow and exit within 60 seconds. Blobs are hidden by visibility at T0/T1 by default, enabled at T2/T3, and configurable with `blobs`. Their geometry/materials are released even when hidden. Shared body/depth materials are never disposed.
- The injected clock drives 5 s preshow → 60 s show → idle. Curtains move at one full opening per 2.5 s, including reversals and sparse updates. Repeated state delivery preserves choreography time. Disposed methods return without even reading the injected clock. House/stage factors are idle 1/0, preshow 0.5/0.2, show 0.15/1. Completion emits only `emit('show_watched',{showId:'nq_hoi_truong'})`, once; reset/restart/dispose cancels the prior completion. No timers, listeners or shadow maps are allocated. Kit environment cubes appear only at T≥2. Proscenium posts reach the floor and block their own footprints.
- The game import graph is unchanged; NQ13 owns flag-gated integration. NQ08/NQ13 place the MC and NQ10 supplies music. CLAUDE.md, relevant KNOWLEDGE.md sections, the attached DESIGN §1–3/§7, NQ00 headers and cell_shot usage were read. SCOUT_intr.md was neither present in the checkout nor supplied through MAC_ATTACH; the explicit layout rules in this task and the read-only special layout source supplied the interior background.

## A0–A6 acceptance and commands

All long commands use `dl <seconds> <command…>`, where `dl` is `node $E/deadline.mjs`. The shim spawns with the owned cwd, returns 124 on expiry, and verifies ancestry/cwd before signalling. `BASE.txt` records HEAD before any repository edit. The pinned base, never the stale local noibo ref, is used for all comparisons.

| Gate | Command / evidence | Result |
|---|---|---|
| A0 | `dl 60 node $E/precheck.mjs "$BASE"`; `requires.json`, `precheck.log` | Exit 0; all nine REQUIRES match `git show BASE:path` using RegExp flag m. The readiness marker `NOIBO_MERGED NQ00 026e8bd6c2edf72d2386e6338be7576a45e7be80` is emitted after checking the actual pinned NQ00 merge subject, both parents and every contract header. |
| A1 | Pre-edit census command below; `census.txt` | Exit 0; 28 pre-edit matches reviewed. Existing NQ owner contracts and the known scanner/census paths are present; no existing registry or fixture edits were needed. |
| A2 red | `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nq/nq04_hall.test.mjs`; `base-red.tap`, `base-red.exit` | Exit 1 on unchanged implementation: first assertion is exactly `0 !== 0.8`, after successful imports. No unguarded JSON read or ENOENT red. The test was written before implementation. |
| A2 final | Same command; `final.tap`, `final.exit` | Exit 0; 10 pass, 0 fail, 0 skip, 0 todo. |
| A2 plain | `dl 600 node --test --test-reporter=tap tests/nq/nq04_hall.test.mjs`; `plain.tap`, `plain.exit` | Exit 0; 10 pass, 0 fail, 0 skip, 0 todo. First statement self-loads the register; repository imports are dynamic thereafter. |
| A3 | Budget diagnostics in `final.tap`; extracted `budgets.json` | Every idle/show tier leaves at least six calls and 2,000 triangles. Show is sampled at 30 s with all six dancers visible. |
| A4 | The commands and image links below; per-shot JSON/log/exit and `shot-proof.json` | Required stock captures and three supplemental close views pass on Apple Metal, 0 console/page errors. |
| A5 required | Exact named regression command below; `regression.tap`, `regression.exit` | Raw exit 1; 84 pass / 1 inherited nx131 failure, reproduced on BASE in `base-nx131.tap` (12 pass / 1 fail). New tests and both hermetic censuses pass unchanged. |
| A5 scans | `dl 300 node tools/check_i18n_content.mjs`; `dl 300 node tools/check_i18n_js.mjs --ci`; `dl 300 node tools/ci_brand_grep.mjs` | Exits 1 / 1 / 0. Content has the same 167 findings as BASE; JS has the same 9,149 findings. `i18n-comparison.json` proves byte-identical finding bodies; only owner/file counts increase. Both new JS modules and the new JSON have zero findings in the focused tests. |
| A5 selector | `dl 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 026e8bd6c2edf72d2386e6338be7576a45e7be80 --run`; `test-select.log`, `test-select.exit` | Raw exit 1; selected 362/1,609 files, full=no. All 35 cases are accounted for: 16 base/env, 15 base/inherited, four fixed committed-input cases. No unresolved failure. TEST_SELECT pass=3445 fail=35 files=362 ms=3209969 skip=16 |
| A6 | `git status --porcelain`, `git diff --stat "$BASE"`, `git diff --check`, final REQUIRES recheck; `scope.json`, `requires-final.json`, `self_review.md` | Final audit is recorded before commit; only the five WRITE_SET files are changed. Commit is on the current branch with the required Vietnamese message and co-author trailer. |

Pre-edit census command:

~~~sh
dl 60 git grep -n -i -E 'nq04|hoi_truong|stage_show|js/nq|content/nq' "$BASE" -- tests tools > "$E/census.txt"
~~~

Required selected regression command (never the full suite):

~~~sh
dl 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 \
  tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs \
  tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs \
  tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs \
  tests/nx225_hermetic_census.test.mjs tests/v2/nx04_special_material.test.mjs \
  tests/net/interior_scene.test.mjs tests/asset1_brand_grep.test.mjs tests/d5_brand.test.mjs
~~~

## Budget at idle and show 30 s

Counts are canonical `kit.measure()`, including instance multiplicity. Headroom is the room budget minus the measured result, before spending the required six-call / 2,000-triangle reserve on player, MC and markers.

| Tier | State | Calls | Triangles | ROOM_BUDGETS calls / tris | Headroom calls / tris |
|---|---|---:|---:|---:|---:|
| T0 | idle | 13 | 3794 | 40 / 12000 | 27 / 8206 |
| T0 | show | 19 | 8168 | 40 / 12000 | 21 / 3832 |
| T1 | idle | 13 | 7250 | 55 / 20000 | 42 / 12750 |
| T1 | show | 19 | 11624 | 55 / 20000 | 36 / 8376 |
| T2 | idle | 13 | 7250 | 70 / 35000 | 57 / 27750 |
| T2 | show | 25 | 11708 | 70 / 35000 | 45 / 23292 |
| T3 | idle | 13 | 7250 | 90 / 50000 | 77 / 42750 |
| T3 | show | 25 | 11708 | 90 / 50000 | 65 / 38292 |

## Native GPU screenshots

Each stock capture uses `OUT=$E dl 900 node tools/qa/gpulock.mjs run -- node tools/nq/cell_shot.mjs --module js/nq/rooms/hoi_truong.js --tier T --opts '{"now":35000}' --after '["startShow",0]' --out $E/hall_show_tT.png --json $E/hall_show_tT.json`, at T=1 and T=3, both exit 0. Idle uses T=3, `--opts '{"now":0}'` and no `--after`, also exit 0.

| Capture | State | Tier / GPU | Console errors |
|---|---|---|---:|
| [hall_show_t1.png](/Users/macstudio/hp-world-work/jobs-out/NQ04/hall_show_t1.png) | show, 30 s, curtain=1 | 1 / Apple M5 Ultra, ANGLE Metal | 0 |
| [hall_show_t3.png](/Users/macstudio/hp-world-work/jobs-out/NQ04/hall_show_t3.png) | show, 30 s, curtain=1 | 3 / Apple M5 Ultra, ANGLE Metal | 0 |
| [hall_idle_t3.png](/Users/macstudio/hp-world-work/jobs-out/NQ04/hall_idle_t3.png) | idle, curtain=0 | 3 / Apple M5 Ultra, ANGLE Metal | 0 |

The stock NQ00 viewer loads the room module directly; no fallback loader was needed. Its diagnostic object is `__nqView`. An additional E-only inspection harness, `verify-shots.mjs`, uses the same owned loopback server, headless browser and finally cleanup. Each capture reloads a fresh local `?qa=1&qaTier=T` document, verifies `device.js::TIER` equals the room tier, and exposes that actual value and renderer as `__hp.tier` / `__hp.gpu`. Thus the shared humanoid material is Lambert at T1 and Standard at T3 without mutating it. The probe captures closer views and checks all six actual SkinnedMeshes. Command: `OUT=$E dl 900 node tools/qa/gpulock.mjs run -- node $E/verify-shots.mjs`, exit 0. GPU lock is held only for image work. All servers allocate port 0 and close in finally.

| Supplemental image | __hp.tier | __hp.gpu | Students | Warm render calls / tris |
|---|---:|---|---:|---:|
| [hall_stage_t1.png](/Users/macstudio/hp-world-work/jobs-out/NQ04/hall_stage_t1.png) | 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 6 | 19 / 11624 |
| [hall_stage_t3.png](/Users/macstudio/hp-world-work/jobs-out/NQ04/hall_stage_t3.png) | 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 6 | 25 / 11708 |
| [hall_stage_idle_t3.png](/Users/macstudio/hp-world-work/jobs-out/NQ04/hall_stage_idle_t3.png) | 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 0 | 13 / 7250 |

All six PNGs were inspected. The closer show views make the six dancers unambiguous; curtains are open, idle curtains close fully, and the original lines “Hội trường” / “Cùng nhau gửi lời cảm ơn” retain correct Vietnamese diacritics. No shadow maps are enabled. The stock viewer's first PBR frame reports fewer calls than its own canonical measure (18 versus 25 at show T3); after three frames the E-only probe matches the canonical measure exactly. Budgets use the required deterministic measure, never the lower first-frame counter. This is hardware render/count evidence, not an FPS claim.

## Inherited failures and Mac environment

The detached BASE worktree is `$E/base`, with the same preinstalled server/QA dependency links; it is removed after comparisons. The following focused commands reproduce selected failures on the pinned BASE, without changing existing tests or tools:

- `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap tests/i18n/nx131_js_scan.test.mjs`: exit 1, 12 pass / 1 fail; unchanged strict baseline debt.
- Both i18n scanners: exits 1/1 with byte-identical finding bodies; `base-i18n-content.log`, `base-i18n-js.log`, `i18n-comparison.json`. Brand scan: exit 0 on both trees.
- FIX2FU watchdog: `dl 30 node $E/base-watchdog.mjs`, exit 1; three identical missing-`/proc` failures. The E-only supervisor closes the fixtures that the Linux-only watchdog cannot close on this Mac. Evidence: `base-fix2fu.tap`.
- NX86 + I1e: `dl 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs tests/v2/i1e_activation.test.mjs`, exit 1; 12 pass / 5 fail. NX86 requires Linux `prctl`; I1e reads `/proc`. Evidence: `base-selector-env.tap`.
- NX07 + NX48: `dl 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx48_asset_manifest.test.mjs`, exit 1; 54 pass / 3 fail. Evidence: `base-nx07-nx48.tap`.
- NX75 lifetime: `dl 300 node --import ./tests/net/register.mjs --test --test-reporter=tap tests/v2/nx75_migration_fixture_lifetime.test.mjs`, exit 1; 2 pass / 4 fail, same Linux supervisor admission failures. Evidence: `base-nx75.tap`.
- Build/release harnesses: `dl 1200 node --test --test-reporter=tap tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs`, exit 1; 42 pass / 6 fail, the same six test names and assertions. Existing source-context findings begin at `js/act3d/textures.js:41`; NX83 retains the same event/input barrier failures. Evidence: `base-pages.tap`. The selected deployment-guard unit test uses `--dry-run` and the existing `stub_wrangler.mjs`; no real deployment or account authentication occurs.
- Server I1: from `$E/base/server`, `dl 600 node --test --test-reporter=tap --test-concurrency=1 test/i1a_economy.test.js test/i1e_internal.test.js`, exit 1; 12 pass / 2 fail. I1a attempts a Linux-only `/work` scratch directory; I1e reads `/proc/self/task/.../children`. Evidence: `base-server-i1.tap`.
- NX140: from `$E/base/server`, `dl 300 node --test --test-reporter=tap --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js`, exit 1; 0 pass / 3 fail, identical to the selected run. Evidence: `base-nx140.tap`.
- Policy censuses: from `$E/base/server`, `dl 600 node --test --test-reporter=tap --test-concurrency=1 test/nx170_actor_gate.test.js test/nx196_platform_gate.test.js test/nx197_social_gate.test.js test/nx203_safety_routes.test.js`, exit 1; 48 pass / 4 fail, the same four census assertions. Evidence: `base-policy.tap`.

Four initial selector failures were caused by a new tracked JSON file being staged but absent from HEAD, not by the completed code. The authorized local code commit made the inputs coherent. The unchanged NX111 cadence/social files then pass 4/4 in `retry-git-backed.tap` (exit 0, `dl 1200 node --test --test-reporter=tap --test-concurrency=1 test/nx111_ride_cadence.test.js test/nx111_social.test.js` from server); NX112's actual `test/nx112_u18_cohort.test.js` separately passes 6/6 in `retry-nx112.tap` (exit 0, `dl 600 node --test --test-reporter=tap --test-concurrency=1 test/nx112_u18_cohort.test.js`). The first command also contained an unmatched NX112 filename; Node ran the two valid NX111 files, and NX112 was explicitly rerun at its correct path. All ten executed tests pass with zero skips. No production code or existing assertion was changed to obtain these results.

`selector-comparison.json` maps every one of the 35 initial failures to a BASE failure or passing rerun, verifies all 17 inherited test files remain byte-identical to BASE, and records zero unresolved cases. The selector was run without filtering browser tests; NQ04's own tests are Node-only and its GPU evidence uses headless Chromium. The exact required summary line is:

~~~text
TEST_SELECT pass=3445 fail=35 files=362 ms=3209969 skip=16
~~~

The selector's Linux-only FIX2FU and I1e child owners cannot finish their own cleanup after `/proc` throws. Only PIDs started by this session were closed, after current ancestry back to their recorded session shell and an owned worktree/E cwd were verified. Exact PID chains, cwd, signal and reason are in `owned-process-cleanup.jsonl`. No process was selected by name, port or base SHA, and no other job was signalled. Environment-only selected failures are classified `base/env`; inherited baseline failures are `base/inherited`. The final comparison inventory is `selector-comparison.json`.

## Scope, risks and handoff

WRITE_SET contains exactly the room JSON, two runtime modules, one new test file and this report. Incidental: none. No assertion, census fixture, i18n baseline, brand allowlist, shared character material or do-not-touch source is edited. `scope.json` includes tracked and untracked files; `source-hashes.json` records the delivered code. `self_review.md` maps every task and A0–A6 to commands and evidence. The E copy of this report is byte-identical.

The feature remains gated by the future NQ13 integration; MC placement and procedural music remain with their assigned owners. Geometry follows the binding design rather than unprovided room photographs. Repository-wide inherited i18n debt and Mac-only supervisor limitations remain visible in the raw logs; no baselines or expectations are relaxed. Feature work finished well before T+120; later changes and commands are acceptance/validation work.

## NQ04 (2026-11-13)

- Hội trường `nq_hoi_truong` dùng trục X dài 18 m; sân khấu 4 m theo X, 8 m theo Z, cao 0,8 m. Ghế gập cách hàng 1 m để lưới 0,25 m và bán kính 0,3 m đi được; mỗi ghế có `o.access` riêng. Bậc hai bên dài 1,25 m, chênh cao mỗi ô tối đa 0,16 m; mép sân khấu chỉ qua được từ bậc.
- Khi đồng hồ nhảy qua nhiều pha, cập nhật rèm ở đúng mốc 5 s và 65 s trước khi lấy mẫu thời gian hiện tại. Xoá phiên trước callback hoàn thành để mỗi tiết mục chỉ phát một `show_watched`; reset/dispose không phát muộn. Không cần timer.
- `makeHumanoid` sở hữu vật liệu thân/depth dùng chung. Phòng chỉ thu hồi geometry thân, skeleton, geometry/vật liệu bóng và tài nguyên tự tạo; ẩn blob theo tier bằng visibility. Probe GPU cần render đủ khung trước khi đối chiếu bộ đếm PBR với `kit.measure()`.

STATUS: GO
