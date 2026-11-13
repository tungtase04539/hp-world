# NQ11 — Outdoor school ceremony props

BASE: `dca2e681ced61daac69584470e6bcc69097ea852` (captured before edits; initial checkout clean). Branch: `mac/NQ11`. All base comparisons use this pinned commit. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ11` (`E`). Native Node 24.22.2 / arm64 macOS. No push, deployment, install, download or child agent was used.

The isolated `createYardProps({tier, now, site, ceremony, canvas, boardTexture, lang})` runtime provides `group`, `update`, `visibleKinds`, `flagY`, `colliders`, `stats`, and idempotent `dispose`. The caller supplies an injected clock and the parsed NQ06 table. `canvas` is a canvas factory. NQ13 owns opt-in wiring, font readiness, scene attachment and collider consumption. The new modules are unimported by the game and LM worker; the feature remains OFF by default.

## Anchors and geometry

All horizontal positions come from NQ00 `site.js`: gate line 35, flagpole line 65, yard line 239, photo line 268, board line 276, stage line 284, stalls line 292. Existing anchors were sufficient. The optional deterministic fallback projects yard fractions with `toWorld`: stage (.28,.92), board (.94,.08), stalls (.30,.80)/(.92,.92), photo (.08,.08); yaw follows the photo anchor. No fallback was used in acceptance tests.

The stage deck is 6×3 m, approximately .6 m high, with two steps and a textured backdrop. Its collider includes the front steps. Frame feet, flower stall canopies/posts and the board have bounded footprints inside the yard, with >= .7 m pole clearance and >= 1.5 m clearance from each pedestrian-arch → inner-point → pole centreline. The photo frame includes a floor mark. Two overhead strings carry multicolour triangular pennants; two stalls carry procedural bouquets.

Gate cloth: 4×.65 m, local y 3.225–3.875, street face .58 m from gate centre. `thptnq.js:367` gives the leaf top <=3.05; `:373` gives the name panel bottom 4.1. Thus the cloth clears both the leaf and name panel. Ground/base y=2 was measured from the landmark build.

Geometry uses NQ00 `mergeParts`, canvas helpers, tracker, tier validation and `measure`. Coloured solids merge to one material; all lettering merges into one atlas mesh. Flag and confetti surfaces are derived from kit box faces. Flag tessellation and bouquet detail vary by tier, independently of touch.

`yard.json` has six complete NFC `{vi,en}` pairs. The single lettering atlas registers its import with `contentTable`, mints with `contentText`, wraps with `uiWrap`, and draws with `drawUiText`. Plain strings are rejected. No direct text sink or Vietnamese JS literal was added. Atlas command-stream SHA-256: vi `3b12895a55fbb6b89732690acd028d15fa0f09ef35c917c7fe1c445a991f604c`; en `63d490e13d423e8a6622c9c3d9f0a96e77a73b22ed0c5a39388b872a3fbce393`.

## State, culling and ownership

Every phase/decor decision uses `ceremonyStateAt(nowMs, table)`. Inside 150 m, the full eight-kind set appears during November 13–21 VN; outside the window only flag and photo frame render. Beyond 150 m the group has zero visible calls and animation/frame counters stop. Thirty seconds away, measured by the supplied clock, disposes GPU resources; returning rebuilds lazily. No timer, event emission or wall-clock date logic is installed.

The flag is at 1.2 m above the ground in gather, rises strictly through flag, and rests at 9.815 m (bottom) afterward and outside sessions. The canvas field is 3:2 red with a centred yellow five-point star and no text. Its vertex shader updates only from the injected time; ripple displacement is outward on each sheet.

Confetti is one seeded `InstancedMesh`, 120/300/800/1500 pieces at T0/T1/T2/T3, with an 8000 ms analytic lifetime. It runs only in confetti and within 80 m of yard centre. The caller's board texture is borrowed; all owned geometries, materials, textures and instance resources are disposed once, including eviction/rebuild cycles.

## Static flag coexistence and owner handoff

`static_flag_probe.mjs` builds the real landmark headlessly like `lm_check`, selecting 0xd02a22 vertices near the pole. Eight vertices pin the rectangle corners:

- (-241.23509248836356, 11.86, 246.68835178778798)
- (-241.51152529093883, 11.86, 245.21404350738652)
- (-241.51152529093883, 12.85, 245.21404350738652)
- (-241.23509248836356, 12.85, 246.68835178778798)

The flag's two 1.62×1.08 m sheets are .04 m on opposite sides of that plane, more than 4% larger in both dimensions. The pinned rectangle is enclosed at rest; only the outward sheet faces render. The school OBB direction is derived from NQ00's polygon.

During gather/hoist the baked original remains at the top. NQ11 cannot hide a quad merged into the landmark. The minimal owner proposal is to make the existing `thptnq.js:494` flagpole call pass `{flag: !nq2011Enabled}`, with that opt-in forwarded to the worker and included in its cache key. OFF must retain the original national flag; ON lets this runtime supply it. This is an owner handoff proposal only; no landmark/worker/cache file was changed. The top baked flag and mid-hoist runtime flag are visible together in [the T3 hoist capture](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_flag_t3.png); the closing captures show one visible flag at rest.

## A0–A6 commands and results

`dl` below means `node "$E/deadline.mjs"`; it bounds owned child commands and verifies ancestry/cwd before timeout signals.

| Gate | Command / check | Result / evidence |
|---|---|---|
| A0 | `git show "$BASE":<required path>` and each required regexp with flag `m`; merge ancestry for NQ00/NQ06/TXP1a | 16/16 pass; `requires.json`, `requires_final.json`, `requires_merge_log.txt`. `NOIBO_MERGED` rows are explicitly normalized from reachable merge commits, retaining their SHA/subject. |
| A1 | `git grep -n -i -E 'nq11\|js/nq/yard\|banner\|content/nq' "$BASE" -- 'tests/**' 'tools/**'` | Pre-edit census saved, 217 lines; `census.txt`. |
| A2 red | `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nq/nq11_*.test.mjs` before implementation | Exit 1; exact first assertion is deep-equal `[]` vs all eight kinds; `base-red.tap`. Guard catches only props.js's own `ERR_MODULE_NOT_FOUND`. |
| A2 final | Same command; also plain `dl 600 node --test --test-reporter=tap tests/nq/nq11_yard.test.mjs` | Both exit 0, 14 pass, zero fail/skip/todo; `final.tap`, `plain.tap`. First statement self-loads the register; repo imports are dynamic afterward. |
| A3 | Per-tier/per-state budgets from the new test | 24 deterministic rows, no tolerance; `budget.json`, `budget.md`; table below. |
| A4 | `dl 1200 node tools/qa/gpulock.mjs run -- node "$E/yard_shot.mjs"` | Exit 0 on the final run; four required shots plus two additional T3 views, Apple M5 Ultra / ANGLE Metal, exact Node measurements and zero raw added console errors. Earlier lease waits / local-server bootstrap attempts are retained in `yard_shot.log`; final proof is `yard_shot_final.log` and `yard_shot.json`. |
| A5 focused | `dl 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/d5_brand.test.mjs` | Base and final exit 0, 71/71, zero skip/todo; `base_regression.tap`, `regression.tap`. |
| A5 landmark | `dl 600 node tools/lm_check.mjs thptnq` before first edit and final | Both exit 0; logs byte-identical. T3 15,583/25,000 tris, 6/6 calls; T1 8,950/9,000, 6/6. |
| A5 content | `dl 300 node tools/check_i18n_content.mjs` | Both exit 1: same 167 inherited findings; file census 331→332. No yard.json findings. |
| A5 JS | `dl 300 node tools/check_i18n_js.mjs --ci` | Both exit 0: same 9,071 existing findings; owner files 956→961. Zero findings in the five new JS files. |
| A5 brand | `dl 300 node tools/ci_brand_grep.mjs` | Both exit 0; byte-identical logs. New JS and yard JSON also checked by `scanBrandText` in the new tests. |
| A5 diag | `dl 900 node tools/diag.mjs --port <owned ephemeral> --quality lite --software`, through `run_diag.mjs` | Initial base and final exit 1 with startup timeout / local connection resets before `__hp`; frequency varies. Extra baseline/final retries and the private server setup are retained. Props are unwired. With the effective backlog of 512, both full diagnostics boot and both exit 1 with exactly the same seven legacy missing-asset 404 errors; there are no entity/traffic or shader failures. See `base_diag_backlog512.log`, `diag_backlog512.log`, and the strict comparison in `diag_compare.json`. |
| A5 release | `dl 120 node "$E/release_gate.mjs"` | Exit 0; all five JS files have empty `checkContent(f, releaseText(f,src).check, compileRules(...),src).errors`; `release_gate.json`. |
| Selector | `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base dca2e681ced61daac69584470e6bcc69097ea852 --run` | Exit 1; 30 assertions reproduce on BASE and four pre-commit snapshot assertions pass after committing. No unresolved deliverable failure. `test_select.log`, `selector_classification.json`, base reruns and post-commit TAP files. |
| A6 | `git status --porcelain`, `git diff --stat "$BASE"`, `git diff --check`, required-contract recheck | Eight paths, all in WRITE_SET; no incidental edits; `status_before_commit.txt`, `diffstat.txt`, `scope.json`, `requires_final.json`; clean final status recorded after the report amendment. |

```
TEST_SELECT pass=3607 fail=34 files=378 ms=3538397 skip=16
```

The selector selected 378/1630 files, not the full suite. Existing selected browser tests were run headlessly as selected. Capture attempts use a real GPU lease; software diagnostics are not GPU evidence.

## Budgets

Props and confetti are separate budgets. The kit's `measure()` conservatively counts the entire geometry buffer even when the off-window draw range contains only the permanent photo geometry. Thus off-window triangles below overcount rendered triangles. Injected textures use exactly four low-tier prop calls (zero call headroom). Confetti adds its separate one call only while active.

| Atlas / texture | Tier | State | Props calls / limit | Props tris / limit | Call headroom | Tri headroom | Confetti calls / pieces / tris |
|---|---:|---|---:|---:|---:|---:|---:|
| placeholder | T0 | decor | 3 / 4 | 1580 / 3500 | 1 | 1920 | 0 / 0 / 0 |
| placeholder | T0 | off-window | 3 / 4 | 1580 / 3500 | 1 | 1920 | 0 / 0 / 0 |
| placeholder | T0 | confetti | 3 / 4 | 1580 / 3500 | 1 | 1920 | 1 / 120 / 240 |
| placeholder | T1 | decor | 3 / 4 | 1844 / 3500 | 1 | 1656 | 0 / 0 / 0 |
| placeholder | T1 | off-window | 3 / 4 | 1844 / 3500 | 1 | 1656 | 0 / 0 / 0 |
| placeholder | T1 | confetti | 3 / 4 | 1844 / 3500 | 1 | 1656 | 1 / 300 / 600 |
| placeholder | T2 | decor | 3 / 8 | 6116 / 10000 | 5 | 3884 | 0 / 0 / 0 |
| placeholder | T2 | off-window | 3 / 8 | 6116 / 10000 | 5 | 3884 | 0 / 0 / 0 |
| placeholder | T2 | confetti | 3 / 8 | 6116 / 10000 | 5 | 3884 | 1 / 800 / 1600 |
| placeholder | T3 | decor | 3 / 8 | 7004 / 10000 | 5 | 2996 | 0 / 0 / 0 |
| placeholder | T3 | off-window | 3 / 8 | 7004 / 10000 | 5 | 2996 | 0 / 0 / 0 |
| placeholder | T3 | confetti | 3 / 8 | 7004 / 10000 | 5 | 2996 | 1 / 1500 / 3000 |
| injected | T0 | decor | 4 / 4 | 1580 / 3500 | 0 | 1920 | 0 / 0 / 0 |
| injected | T0 | off-window | 3 / 4 | 1568 / 3500 | 1 | 1932 | 0 / 0 / 0 |
| injected | T0 | confetti | 4 / 4 | 1580 / 3500 | 0 | 1920 | 1 / 120 / 240 |
| injected | T1 | decor | 4 / 4 | 1844 / 3500 | 0 | 1656 | 0 / 0 / 0 |
| injected | T1 | off-window | 3 / 4 | 1832 / 3500 | 1 | 1668 | 0 / 0 / 0 |
| injected | T1 | confetti | 4 / 4 | 1844 / 3500 | 0 | 1656 | 1 / 300 / 600 |
| injected | T2 | decor | 4 / 8 | 6116 / 10000 | 4 | 3884 | 0 / 0 / 0 |
| injected | T2 | off-window | 3 / 8 | 6104 / 10000 | 5 | 3896 | 0 / 0 / 0 |
| injected | T2 | confetti | 4 / 8 | 6116 / 10000 | 4 | 3884 | 1 / 800 / 1600 |
| injected | T3 | decor | 4 / 8 | 7004 / 10000 | 4 | 2996 | 0 / 0 / 0 |
| injected | T3 | off-window | 3 / 8 | 6992 / 10000 | 5 | 3008 | 0 / 0 / 0 |
| injected | T3 | confetti | 4 / 8 | 7004 / 10000 | 4 | 2996 | 1 / 1500 / 3000 |

## Captures

All six final images were inspected after the 80 px lettering adjustment. Required poses use NQ00 photo coordinates, injected phase time and fixed 08:00 clear weather. Native Chrome uses the Mac compatibility preload with ANGLE Metal.

| Image | VN time, 20/11/2026 | Tier | In-page kit calls / tris (exactly Node) | Confetti pieces | Raw added console errors |
|---|---|---:|---:|---:|---:|
| [yard_flag_t1.png](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_flag_t1.png) | 07:32:00 | T1 | 3 / 1844 | 0 | 0 |
| [yard_confetti_t1.png](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_confetti_t1.png) | 07:48:30 | T1 | 4 / 2444 | 300 | 0 |
| [yard_flag_t3.png](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_flag_t3.png) | 07:32:00 | T3 | 3 / 7004 | 0 | 0 |
| [yard_confetti_t3.png](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_confetti_t3.png) | 07:48:30 | T3 | 4 / 10004 | 1500 | 0 |

Every `__hp.gpu` and unmasked WebGL renderer is `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. All new failed HTTP/request paths are also zero. T3 closing's 10,004 total triangles consist of 7,004 prop triangles plus the separately budgeted 3,000 paper triangles.

Additional views: [yard overview](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_overview_t3.png), [gate clearance / lettering](/Users/macstudio/hp-world-work/jobs-out/NQ11/yard_gate_t3.png). Full tier/GPU/Node comparison: `yard_shot.json`, `yard_shot_summary.json`; final run: `yard_shot_final.log` / `.exit`; visual notes: `visual_review.md`; image hashes: `image_hashes.json`.

The capture harness uses an owned `python3 -m http.server` on a free loopback port, closes it in `finally`, and keeps GPU locking inside capture attempts. Its job-private Python startup hook raises the shared TCP server backlog to 512; patching `http.server` itself does not affect the new classes created by `-m`. No global Python file or other job server was modified.

## Inherited failures

The selector exited 1. All 34 failing assertions are accounted for: 30 reproduce on the pinned base, and four immutable-capture failures were caused by staged new files not yet existing in `HEAD`. After the code commit, both NX111 files pass 4/4 and NX112 passes 6/6 (`capture_committed.tap`, `nx112_committed.tap`). No assertion logic or shared fixture was changed.

| Pinned-base evidence | Failed assertions | Result |
|---|---:|---|
| `base_fix2fu_watchdog.tap` | 3 | Same named failures; exit 1 |
| `base_env_batch1.tap` | 4 | Same named failures; exit 1 |
| `base_i1e.tap` | 1 | Same named failures; exit 1 |
| `base_env_batch2.tap` | 7 | Same named failures; exit 1 |
| `base_env_pages.tap` | 6 | Same named failures; exit 1 |
| `base_env_server1.tap` | 2 | Same named failures; exit 1 |
| `base_nx140.tap` | 2 | Same named failures; exit 1 |
| `base_env_server2.tap` | 5 | Same named failures; exit 1 |

Failures include Linux-only `/proc` and `prctl` fixtures, the absent `/work` fixture root, and existing migration/census/release expectations. The final five census/fuzz assertions were also rerun on BASE in `base_env_server2.tap`. Exact assertion names and base logs are mapped in `inherited_failures.json`; the complete classification is `selector_classification.json`.

The selected Pages login/deploy guard uses a stub and `--dry-run`; it performs no real Wrangler authentication or deployment.

The original content findings and diagnostic startup failures are retained as base/env. New i18n findings: 0. Brand/release errors in new files: 0. The focused regression and both hermetic censuses remain unchanged and pass.

The failed Linux `/proc` watchdog fixtures retained children/intervals on this Mac. Only this session's known descendants were cleaned up after the failures were recorded. Before every signal, the process ancestry was checked back to its owned shell and cwd checked inside this worktree or E. `owned_fixture_cleanup.json` records each PID, ancestry, cwd and signal. No process belonging to another job was signalled, no port was freed, and no foreign temporary file was deleted.

## Scope, risks and handoff

Write set: `js/nq/yard/{props,flag,confetti,decor}.js`, `js/nq/tex/banner.js`, `content/nq/yard.json`, `tests/nq/nq11_yard.test.mjs`, `docs/NQ11_REPORT.md`. Incidental: none. All do-not-touch files and shared allowlists remain unchanged. Evidence/helpers and a detached read-only baseline comparison tree live under E; existing dependency directories are linked, with no installation.

NQ13 must connect the opt-in, pass the parsed ceremony table and injected clock, await font readiness, attach/remove the group, and consume footprints. The baked flag during hoist requires the owner change proposed above. No gameplay integration or performance/FPS certification is claimed by this isolated package. No required deliverable gate remains unresolved. The expected baked-flag hoist residual and future NQ13 wiring are the documented handoff items.

## NQ11 (2026-11-13)

Measure baked geometry in its real builder frame, including the ground offset and OBB direction, before adding a runtime cover. Two outward sheets can enclose a static flag at rest but cannot remove the baked rectangle during a hoist. Keep an injected time source across hoist, ripple, particle lifetime and eviction. Deriving special surfaces from kit faces preserves the shared geometry contract. New Node tests outside the main test roots must self-load the register before any repo import. Keep registered content tables by reference through the UiText atlas; raw text should fail at the boundary.

Required tasks and A0–A6 are mapped to PASS/FAIL, commands and evidence in `E/self_review.md`. Local commit command: `git -c commit.gpgsign=false commit -F "$E/commit_message.txt"`; result and SHA are stored in `E/commit.log` / `E/commit.sha`. The report in E and this repository file are byte-identical.

STATUS: GO
