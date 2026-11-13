# NQFLAGFIXR — A0 precondition failed

The required fail-fast A0 gate failed before any implementation or regression-test edit. Both BASE phases reproduce two scene cloths, but the specified image metric finds **four red connected components**, not two. The two additional components are the red roof on either side of the pole. The gate was not relaxed or masked to remove background pixels.

- BASE: `5e96fca3ea8489602f01834fb902f8bb94a6dcc2`.
- HEAD used for the audited runtime: `5e96fca3ea8489602f01834fb902f8bb94a6dcc2`; runtime is unchanged. The final report-only commit is recorded in the external `commit.json` to avoid a self-referential commit hash.
- Branch: `mac/NQFLAGFIXR`.
- Evidence root (E): `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIXR`.
- Started: `2026-11-13 17:18:17 UTC` (`2026-11-14 00:18:17 +07`). A0 completed within the first 25 minutes.
- Host identity for both authoritative shots: `__hp.tier = 2`; `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

## A0 evidence

Each boot used `tools/qa/launch.mjs::openGame()` directly, without a second GPU lease, with `--use-angle=metal`, `qaTier=2`, 1280×720, `tourQuery(2, phase, true, '0')`, the exact `tour_nq.mjs::yardCamera` teleport, NQ ready, and a further two-second settle. An ephemeral loopback server served the detached BASE and the exact local asset blobs from `ASSETS_SHA=0120be106238e95d8db230ce960061a1defa15ec`; no download, install or deployment was performed. `assets_staged.json` records 2,798 staged files / 1,648,302,708 bytes and individual SHA-256 values.

The projected column spans pole ground y=2 to top y=13, with ±2 m along the live camera's horizontal right vector. At this camera it is x=562.918…693.065, y=48.624…405.203 pixels. Components use r>150, g<90, b<90 and area ≥12 px. Independent four-connected and eight-connected recounts both give four components in both phases (`E/a0_gate.json`, `E/a0_gate.log`, audit exit 1). No area threshold or background exclusion was added.

| Phase | Scene cloths (required 2) | Red blobs (required 2) | Blob areas (pixels) | Console errors | HTTP failures | Evidence |
| --- | ---: | ---: | --- | ---: | ---: | --- |
| gather | 2 | **4** | 1418, 1185, 1140, 1499 | 0 | 0 | `E/a0/gather.json`, `E/a0/gather.png` |
| flag | 2 | **4** | 1418, 1185, 1140, 1502 | 0 | 0 | `E/a0/flag.json`, `E/a0/flag.png` |

The flag components are centred near (652,67) and (652,350)/(652,345). Roof components are near (662,240) and (594,243). The PNGs visibly show both separate flags and the roof crossing the measured column. Both shots report 24 landmark cloth triangles, zero cloth triangles at the flat buffer tail, `flatIndexCount=8526`, and an untouched draw range `{start:0,count:Infinity}`. There were zero `[nq] landmark flag cloth not found` warnings. Existing Three.js `toNonIndexed` / Canvas2D performance warnings were recorded in the JSON; none is a console error.

An earlier exploratory gather shot used a wider x/z bounding column and omitted horizon gzip blobs; it was replaced by the authoritative fully staged shot above. No conclusion depends on that exploratory run. The complete output probe is `E/flagprobe.mjs`.

## Design and static baseline

The authorized design would move the unchanged pole+cloth construction after the S→B merge, preserving its saved builder transform and the `core` band. It would then verify the last K cloth triangles and shorten only the existing `lmp_thptnq_flat.geometry.drawRange` while every yard-flag ancestor is visible; far/interior/release/dispose would restore the original start/count. This preserves six landmark draw calls; a separate mesh would exceed the six-call budget. **This design was not implemented because A0 failed.**

Measured BASE K is **24 triangles** (four red field triangles and twenty yellow star triangles). The current pole+cloth run is mid-buffer, not the tail. `E/lm_base.json` and `E/lm_base.log` contain the all-module checker; `E/lmhash_base.json` contains per-buffer SHA-256 and sorted-triangle SHA-256 for all 20 modules at T1 and T3.

| Tier | thptnq triangles | thptnq calls | All-module triangles | Result |
| --- | ---: | ---: | ---: | --- |
| 1 | 8950 / 9000 | 6 / 6 | 128612 / 130000 | PASS |
| 3 | 15583 / 25000 | 6 / 6 | 296667 / 300000 | PASS |

## Acceptance audit

| Gate | Result | Command / evidence |
| --- | --- | --- |
| A0 | **FAIL** | `node E/deadline.mjs 1200 node E/flagprobe.mjs E/base 2 <gather\|flag> 1280x720 a0/<phase>`; both scene=2 / blobs=4 |
| A1 | PASS (read-only census) | `git grep -n -E 'flagpole\|lmp_thptnq\|nq_yard_flag\|drawRange' <BASE> -- js tests tools` → `E/census.txt`; no test pinning thptnq triangle order or the flagpole source line found |
| A2 | NOT RUN — blocked by A0 | The instruction to write the regression **after A0** was preserved. No `tests/nq/nqflagfix.test.mjs` or `base_red.tap` was fabricated. |
| A3 | BASE PASS; HEAD comparison not applicable | `node E/deadline.mjs 900 node tools/lm_check.mjs --json E/lm_base.json` exited 0, both tiers all PASS; baseline hashes recorded. No geometry edit exists. |
| A4 | NOT RUN — blocked by A0 | Flag-OFF SSIM, renderer counts and lmproc-off acceptance were not claimed. |
| A5 | NOT RUN — blocked by A0 | No HEAD phase/mobile/far/cache/flicker acceptance was claimed. |
| A6 | Selector completed; inherited failures only | JSON exit 0 / run exit 1, `full=false`, 519 pass / 42 base failures / 1 internal skip across 32 executed files. The implementation regression list and CLAUDE GPU diag/waterbfs/tour were stopped by fail-fast A0. No full suite. |
| A7 | PASS for report-only scope | Only this allowed report is changed. No runtime, kit, registry, glue, interior, CSS, feature switch, golden or KNOWLEDGE edit. |

## Regression selection

Both mandatory selector commands used the exact MAC_ATTACH input, the pinned base, `--no-cache`, and a 5,400-second deadline (90 minutes). Evidence: `E/selection.json`, `E/selection.stderr.log`, `E/test_select.log`, `E/selected-files.txt`.

```text
TEST_SELECT_INFO base=5e96fca3ea8489602f01834fb902f8bb94a6dcc2 changed=1 selected=33/1718 full=no graph_ms=1619 parsed=5027 reparsed=5027
TEST_SELECT pass=519 fail=42 files=32 ms=406690 skip=1
```

The selector waited 3 ms for a Mac test slot. One selected file, `tests/fix2fu_watchdog.test.mjs`, was quarantined by its supplied `TEST_SELECT_DARWIN_SKIP` rule because it reads Linux `/proc` and can leak detached fixtures on macOS; this is **base/env**, rerun by laptop Linux CI. The separate internal skip is the existing optional recorded-CSV case with `R0_OV` unset. All 32 retained files ran with the selector's configured lanes; no selected path was suppressed by this job and no full suite ran.

The six failing paths are `tests/net/nx79_road_scope_lifetime.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/g4d_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs`, and `tests/pages/build_pages.test.mjs`. They are inherited BASE failures, not failures introduced by this report. Reproduction commands, all from `E/base`:

| BASE comparison | Command after `node E/deadline.mjs 1200` | Exit / fail count | Evidence |
| --- | --- | --- | --- |
| NX79 and current graph consumers | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx79_road_scope_lifetime.test.mjs tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/g4d_isolation.test.mjs` | 1 / 4 | `E/base_selected_failures_1.tap` |
| NX21 matrix and its imported consumers | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs` | 1 / 36 | `E/base_selected_failures_2.tap` |
| Two exact failing release cases | `node --test --test-concurrency=1 '--test-name-pattern=kế hoạch dựng từ HEAD: không lỗi\|deploy_pages: giữ cổng cấm phát hành' tests/pages/build_pages.test.mjs` | 1 / 2 | `E/base_selected_failures_3.tap` |

The 4+36+2 reported BASE failures cover all 42 selector failures. `E/base_failure_comparison.json` also matches all 41 individually printed failure blocks by source location, test name and primary error after normalizing checkout roots (one failed parent is represented in Node's totals rather than a separate block); unmatched blocks: zero. The `*.tap` filenames above contain Node's default human-readable reporter output. These inherited failures do not change the A0-specific NO-GO reason.

## Golden scenes and incidental edits

If the fix is subsequently implemented, `yard_*` and `uniform` are expected to change and require the separate NQ14R recording. No golden was edited here. Incidental edits: none.

## KNOWLEDGE candidate

Raw red-component counting in the complete projected flagpole column also counts the red campus roof. On this pinned BASE, the required camera yields two flags but four qualifying red components in both gather and flag. A future task specification needs an explicit background-disambiguation rule before an exact two-component precondition can be used. This job did not alter the supplied metric.

## NQFLAGFIX (2026-11-14)

Use `openGame()` as the single owner of each boot's Apple GPU lease. The earlier nested-lease deadlock did not recur. Stage every pinned heavy-asset type, including horizon `.bin.gz`, before treating a boot as authoritative. Report scene-cloth and image-component counts independently: reproducing the visual duplicate does not satisfy an additional exact-component gate when the roof also qualifies.

The requested fix remains unimplemented. Per the explicit fail-fast rule, a required A0 failure prevents GO and prevents starting Tasks 1–3. This report records the stop without relaxing acceptance or claiming owner approval.

STATUS: NO-GO: A0 gather and flag each have scene cloths=2 but red blobs=4; required blobs=2
