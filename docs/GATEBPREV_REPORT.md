# GATEBPREV — Gate B PREVIEW gallery

PREVIEW GO: all eight scenes have both flags, with 96 selected raw PNGs, 48 matched before/after pairs and eight contact sheets. The new-look strict runs timed out waiting for street readiness; their failed manifests are preserved, and the recovery images are visibly marked as preview warnings. This is not a formal Gate B approval or performance result.

Captured candidate and pinned base: `897334416e5a119990a8d365082e4b02f1c7e7d1`. Branch: `mac/GATEBPREV`. Host: macOS arm64. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/GATEBPREV`.

[Open the owner gallery](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery/index.html) · [Eight-scene PC overview](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery/pc-overview.jpg) · [PC-before companion](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery/pc-before/index.html) · [Phone-before companion](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery/phone-before/index.html) · [Warnings for all 96 views](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery/warnings.json).

## Capture matrix and hardware

PC: C1–C8 × main/variant × walk/high × gfx2=0/1 = 64 PNGs. Phone: C1–C8 × main/variant × walk × gfx2=0/1 = 32 PNGs. The tool label `new` is shown as **after / Mới** in the gallery. Conditions are the scene definitions, including weather/season variants rather than an assumed day/night pair.

| Render / side | PNGs | __hp.tier | Actual gfx profile | Viewport / DPR | Chromium |
| --- | ---: | ---: | --- | --- | --- |
| before-pc | 32 | 3 | absent while gfx2=0 | 1280×720 / 1 | 157.0.8103.51 |
| after-pc | 32 | 3 | T3 | 1280×720 / 1 | 157.0.8103.51 |
| before-phone | 16 | 1 | absent while gfx2=0 | 390×844 / 3 | 157.0.8103.51 |
| after-phone | 16 | 1 | T1 | 390×844 / 3 | 157.0.8103.51 |

Every selected run reports `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Device readbacks are retained in each selected run’s `device.json`. Raw PC PNGs are 1280×720; raw phone PNGs are 1170×2532. Phone is desktop emulation, not a physical-device certification.

The supplied phone preset has `qaTier=1` and `qaProfile=T2M`. The external capture plan explicitly selects `qaProfile=T1` to satisfy this task; both phone sides use the same resulting camera poses. PC uses the supplied T3 preset. Camera, time, weather, calendar, wetness and seed readbacks are retained. The artifact regression checks those values and exact same-render paired poses.

## Scenes — observed differences

The following lines describe the captured images; they do not attribute differences to an unverified subsystem.

| ID / name | Main / variant | Observed before → after |
| --- | --- | --- |
| C1 · Quảng trường Nhà hát lớn | Nắng cuối chiều / Đêm quang | PC: bầu trời sáng vàng với nhiều đốm sáng hơn; nhiều tán cây gần nhà hát không còn hiện, có các dải sáng ngang qua mặt tiền. |
| C2 · Phố Cầu Đất | Nắng gắt giữa trưa / Biển cửa hàng ban đêm | PC: mặt đường tối và phẳng hơn, hàng cây giữa phố không còn hiện; bầu trời có đốm sáng và các dải ngang qua dãy nhà. |
| C3 · Phố quanh Chợ Sắt | Sáng nhiều mây / Sáng mưa phùn | PC: cảnh ven chợ bị phủ màn sáng trắng rất dày, làm mờ gần hết nhà và xe ở xa so với ảnh trước. |
| C4 · Hồ và sông Tam Bạc | Sương sớm ven sông / Hoàng hôn trên mặt nước | PC: vùng ven nước và các khối nhà chuyển sang gần trắng, bầu trời tối xám hơn; cây và màu tím hồng của ảnh trước không còn hiện rõ. |
| C5 · Phố Điện Biên Phủ | Mưa rào đêm, đường ướt / Sau mưa, độ ướt 0,6 | PC: xuất hiện vùng lóe sáng rất mạnh ở dãy nhà bên trái cùng các dải sáng ngang; vỉa hè và mặt đường sáng hơn trong mưa đêm. |
| C6 · Cảng Hoàng Diệu | Nắng chiều tại cảng / Đèn cảng ban đêm | PC: bầu trời chuyển hồng tím với họa tiết đốm dày, các tán cây ven đường không còn hiện và lộ thêm dãy nhà phía sau. |
| C7 · Vườn hoa và tượng Lê Chân | Phượng mùa hè / Vườn hoa mùa đông | PC: nhiều tán cây lớn quanh tượng không còn hiện, lộ các khối nhà phía sau; bầu trời xanh có nhiều đốm trắng hơn. |
| C8 · Khu tập thể và toàn cảnh lõi đô thị | Mây chiều trên khu tập thể / Toàn cảnh hoàng hôn | PC: chi tiết cửa hàng và cửa cuốn trước mặt không còn thấy như ảnh trước; thay vào đó thấy các khối tường vàng, cửa sổ và vùng trời lóe sáng mạnh. |

## Capture warnings and strict-run results

| Standard golden run | Captured / requested | Wall seconds | Result |
| --- | ---: | ---: | --- |
| before-pc | 32 / 32 | 146.318 | completed |
| new-pc | 0 / 32 | 925.766 | Street settlement timeout; original failure retained |
| before-phone | 16 / 16 | 82.897 | 2 view-grid warnings |
| new-phone | 0 / 16 | 917.310 | Street settlement timeout; original failure retained |

Both standard after runs used live street planning with the existing `--street-ready-ms 900000` bound. No pre-baked street plan directory was supplied. The PC timeout recorded `ready=false`, `planning=true`, `needsInitialPlan=true`, `firstReadyAtMs=null`; no strict readiness success is claimed.

| Recovery trial | PNGs | Wall seconds | Raw evidence |
| --- | ---: | ---: | --- |
| preview-new-pc (retained partial trial) | 20 | 237.988 | [manifest](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/raw/preview-new-pc/manifest.json) |
| preview-new-phone (retained partial trial) | 12 | 253.911 | [manifest](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/raw/preview-new-phone/manifest.json) |
| preview2-new-pc (selected) | 32 | 307.926 | [manifest](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/raw/preview2-new-pc/manifest.json) |
| preview2-new-phone (selected) | 16 | 274.981 | [manifest](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/raw/preview2-new-phone/manifest.json) |

The external recovery script uses the unchanged golden camera/condition hooks, virtual clock, quality grid and canvas screenshot function. Each view gets a bounded 15-second settle attempt; false settle results and all capture warnings remain false/failed in the manifest. A recovery image never upgrades a strict gate result. Original strict manifests stay under `raw/new-pc` and `raw/new-phone`; `capture-inputs.json` identifies the selected recovery inputs.

The first recovery saved 20 PC and 12 phone PNGs. Its missing views failed in the QA state accessor with `TypeError: pending?.frameStats is not a function`; those partial manifests and images are preserved. A fresh second pass retries that specific error at most eight times with one-second waits, retaining each exception in `attemptErrors` and the view warnings. It does not patch a runtime method, replace missing art or mark a failed settle as passed. The PC recovery also reports `Street decal art unavailable for 4433 required descriptors`.

The selected PC run records one console error: `[gfx/kits] runtime error (session remains ON) Error: Facade exceeds flat material rectangle limit`. The selected phone run records `Street dressing resident resources exceed whole-profile budget`. Both remain open graphics/resource failures; their screenshots do not establish successful activation. The 32 PNGs from partial recovery trials are retained in addition to the 96 selected raw images.

Observed warnings include the new-look texture-unit limit (17–18 requested versus 16 supported), WebGL sampler-type `GL_INVALID_OPERATION`, and street readiness still pending. Common boot warnings include blocked service-worker registration, already non-indexed geometry, Canvas2D readback advice and landmark-worker fallback. PC new-look warmup also reported optional landmark warm timeout. These are visible capture limitations, not performance measurements.

Before-phone C4/main/walk and C4/variant/walk are blocked by the view grid. The original quality warnings are retained. Every view has its own warning list, settle state, tier, GPU and profile in [gallery/warnings.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery/warnings.json); run-wide boot warnings are explicitly carried to every affected view. [capture-events.jsonl](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/capture-events.jsonl) retains the original primary-run warning events and recovery event records.

| Selected run | Page errors | Console errors | Missing paths | Request failures | Asset substitutions |
| --- | ---: | ---: | ---: | ---: | ---: |
| before-pc | 0 | 0 | 0 | 0 | 0 |
| new-pc | 0 | 1 | 0 | 0 | 0 |
| before-phone | 0 | 0 | 0 | 0 | 0 |
| new-phone | 0 | 0 | 0 | 0 | 0 |

Console warnings listed above remain warnings even where the console-error count is zero. Per-view recovery warnings also identify any blocked views, pending queues or screenshot problems.

## Assets, tooling and output

Restored the pinned local Git archive at ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec` into this worktree: **2798 files**, including **200 GLBs** (100 full and 100 lite), 1648302708 bytes, 3.353 seconds. Both `assets/` and `assets_lite/` contain 1,399 restored archive files. No full-to-lite server substitution was used. Inventory: [assets-restored.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/assets-restored.json).

Read `CLAUDE.md`, relevant `KNOWLEDGE.md` notes, `golden.mjs`, `golden_lib.mjs`, `gallery.mjs`, `golden_scenes.json` and both `docs/gfx/XB10_*.md` documents. All four required export/data contracts and scene validation pass; [contracts.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/contracts.json) records source SHA-256 values and all fourteen enabled gfx2 members.

The external driver calls the existing `parseArgs`, `makePlan` and `runCapture` with `env=host`, all scenes, main/variant, PC walk/high and phone walk. Each local listener uses an ephemeral allocation. The host launcher acquires the shared GPU lease; Chrome runs sequentially on ANGLE Metal. No D3D11 or software-renderer evidence is claimed. `HPW_QA_EXTRA` is removed; assets are local and external page requests are blocked.

`buildGallery` generates the PC-before and phone-before companion pages at JPEG quality 88. The host-only preview copy removes approval controls/exports, adds matching two-column views and contact sheets, and copies the completed folder to `E/gallery`. Individual-view JPEGs have a maximum edge of 1280 px; the eight 1600×1536 contact sheets and 1600×1040 PC overview satisfy the 1600 px limit. Raw PNGs and manifests are unchanged.

Gallery: 157 files, 153 JPEGs, 21411937 bytes (21.41 MB), below 250 files / 60 MB. [gallery-summary.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery-summary.json) records JPEG dimensions and hashes.

A final static-gallery review used one leased headless Chrome, after capture browsers closed, at 1440×1080 and 390×844. Both widths decoded all 120 image elements, showed all eight scene cards, had no horizontal overflow, no approval controls and zero page/console/HTTP errors. All eight scene contact sheets and the PC overview were visually inspected. [gallery-layout-review.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gallery-layout-review.json) and `gallery-layout-*.png` retain the review.

## Validation

Required selector command (90-minute timeout; no full suite):

```sh
timeout --foreground 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 897334416e5a119990a8d365082e4b02f1c7e7d1 --run
```

```text
TEST_SELECT pass=664 fail=2 files=39 ms=417964 skip=5
```

Selection was 40/1807, `full=no`; 39 files executed. The Mac-wide slot wait was accepted. The selector explicitly emitted `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` for its /proc/process-cleanup fixture; laptop CI re-runs that base/env file on Linux. Selected tests used their normal Node/fixture entry paths; no selected native-browser mode was invoked.

Two inherited failures in `tests/pages/build_pages.test.mjs` reproduced on the pinned base, with a clean tracked tree and this report absent: line 175’s HEAD build-plan assertion has the identical 44 findings (43 source-text findings and one missing `docs/gfx/sampler_budget.json` release reference); line 449’s stubbed dry-run release-guard test receives exit 1 instead of 2 because that same build is refused. No real deployment or account check occurred. [base-control.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/base-control.json), [base-control-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/base-control-comparison.json) and [base log](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/regression-existing-base.log) retain the control. These are **base/env (inherited on the pinned base)**, not caused by this preview.

The new artifact regression is outside the repository at [gatebprev-artifacts.test.mjs](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/gatebprev-artifacts.test.mjs). Its baseline mode fails against the pinned commit because the preview report is absent (0 pass, 1 expected fail, 4 skipped artifact checks). This is a deliverable regression, not a claimed runtime bug fix. Candidate: plain Node 5 pass, 0 fail, 0 skipped; with `--import ./tests/net/register.mjs` 5 pass, 0 fail, 0 skipped.

The candidate checks verify all 96 PNG hashes and dimensions, nonblank images, hardware/tier/profile readbacks, actual condition pins, exact paired poses, all 48 gallery pairs, eight contact sheets, JPEG limits and the permitted Git scope. The raw capture/gallery records are preserved separately from this documentation.

## Timing and scope

Capture started 2026-11-14T12:25:11.125Z and completed 2026-11-14T13:20:23.982Z. Gallery built 2026-11-14T13:21:58.048Z. Report written 2026-11-14T13:34:03.985Z. Relative to the first intake clock: captures 59.73 minutes, gallery 61.30 minutes, report 73.40 minutes. [task-timings.json](/Users/macstudio/hp-world-work/jobs-out/GATEBPREV/task-timings.json) retains these milestones. Standard-run and recovery wall times are listed above; they include the retained readiness waits and are not GPU timing or frame-rate evidence.

Only `docs/GATEBPREV_REPORT.md` is added to Git. No repo source/test file, flag default, camera definition, budget, text gate or asset pin was edited. Incidental tracked edits: none. Test oracles updated: none. No owner approval record, deployment, release or push was made. The report is mirrored byte-for-byte to `E/GATEBPREV_REPORT.md`.

GO applies only to this task’s capture-coverage criterion: eight scenes × two flags captured. Formal Gate B remains upstream and the warned graphics/readiness issues remain open.

STATUS: GO
