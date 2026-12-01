# STREETBAKE2R — bake lại kế hoạch đường phố (2026-11-17)

BASE ghim: `a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c`; nhánh riêng: `mac/STREETBAKE2R`.
SHA mã cuối dùng cho bake và planBuild: `8fcc45e86286b08ac4f38ac1f9917cb515b4d7a7`. Commit báo cáo nối tiếp chỉ thay tài liệu; SHA HEAD được ghi tại `E/final-state.json` và `E/self_review.md` sau commit.
E = `/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2R`. Mọi bằng chứng và artifact nằm ngoài Git.

## Kết quả và giới hạn

Đã sửa harness bake QA để nhận đúng facts khi live owner gộp các thay đổi khô trong cùng giờ; bổ sung đủ nguồn thế giới vào danh sách định danh. Planner, world, owner và landuse không thay đổi. Plan là artifact QA cho Gate B, chỉ được game đọc dưới qaAllowed()/streetplans; đây không phải chứng nhận GPU, hình ảnh, hiệu năng hoặc phát hành.

## Contract, capture và BASE

`E/contract-gate.log`: đủ năm contract nguồn. LTOVAL1 `cf8a4af72d1f39cbcb443e1382f2064524e9dfd5` và CIFIX125 `dd30375122b705fcab3d72a05ac57b8cf2380888` đều là ancestor của BASE; LTOVAL2 đã có tại `d5d346475`. Không dùng ref noibo cục bộ làm đối chứng.
Bước skip-with-proof: thư mục dùng chung `macq/street-plans` chưa tồn tại lúc kiểm tra, nên không có bộ hiện hành để tái dùng (`E/capture-info.json`).
Capture đính kèm: `5affb94a16d28238c8cc1c80d839fd05319c1a480c250ca87db56d3b012ed156` — đúng SHA bắt buộc. Bản lọc giữ schema/complete và đúng một session tool=probe: `E/capture-probe.json`, SHA256 `061f840a7ba34796dafd58f9bd597b0733b81217315136715b9c8069bc78e59b`.

Lệnh BASE (timeout 1.800 s, Chromium CPU, 6 worker):

```sh
timeout --signal=TERM --kill-after=5s 1800s node tools/gfx/street_bake.mjs --engine browser --workers 6 --profiles T3,T2M,T1 --capture "$E/capture-probe.json" --out "$E/plans-base"
```

BASE tạo 7/48 mục rồi exit 1 tại `tools/gfx/street_bake.mjs:165`: `Browser refresh did not accept the requested facts` (`E/bake-base.log`). Audit Node riêng trên BASE exit 1, báo đúng 66 `Undeclared world sources` (`E/audit-base.log`). Đây là hai lỗi đã chứng minh, không suy đoán từ danh sách import.

Diagnostic Chromium trên detached BASE chỉ chèn ghi log, không đổi hành vi (`E/diagnose_base.mjs`, `E/bake-base-diagnostic.log`):

- expectedKey: `9e05fe8330ef707bfb9ec7cbcfad7bb13a343feb452fc026fa22f77497574b8f`.
- actualKey: `9003b8a9f14dfc29f15f27fb63a6f38c0b9584a8cddb6a4452ed016d87b6de14`.
- Cùng hour=17.333333, weather yêu cầu state=clear nhưng plan còn weather=null. `js/gfx/street/index.js:274` kích replan bằng giờ nguyên/ướt/events/lunar, trong khi `streetPlanFacts` giữ giờ lẻ và weather state.

Harness ghi expectedKey/actualKey cùng facts. Chỉ khi khóa sai và số replan chưa tăng, nó đi qua giờ kế rồi quay lại facts bằng cùng owner, giữ cold origin và đề xuất tĩnh chưa trim. Nếu khóa vẫn sai, vẫn throw kèm diagnostic. Hồi quy Node chạy callback thật với owner/planner thật, so JSON đúng từng byte với planner trực tiếp; cả bảy mục BASE đã bake thành công cũng giữ nguyên planSha256/gzSha256 (`E/base-plan-parity.json`).

## Danh sách nguồn

Thêm đúng 66 tệp audit BASE báo thiếu; 21 tệp thuộc closure import tĩnh gồm 190 tệp, 45 tệp còn lại được import động/registry/fetch khi dựng world. Danh sách 290→356, giữ nguyên thứ tự/phần tử cũ và chỉ sửa array trong plans.js (`E/source-scope.json`). Ước lượng 18/60 trong dispatch đã cũ: BASE có ACTGEAR3; ba nguồn tĩnh và sáu nguồn audit liên quan gear đã có trên cây này.
Các parent:line dưới đây là lý do đọc được ghi trong `E/sources-reasons.json`; “tĩnh” đánh dấu thuộc closure bốn root của spec, “audit” là nguồn runtime ngoài closure đó.

| Nguồn thêm | Phạm vi | Được đọc bởi |
| --- | --- | --- |
| `content/dot3q/npcs.json` | tĩnh | `js/world_labels.js:3` (static) |
| `content/lm/cvhkhu2_signs.json` | audit | `js/lm/viettiep.js:5` (static) |
| `content/lm/thptnq_signs.json` | audit | `js/lm/thptnq_detail.js:2` (static) |
| `content/nq/ceremony.json` | audit | `js/world.js:21440` (fetch) |
| `content/schools/decor.json` | audit | `js/world.js:21439` (fetch) |
| `content/schools/names.json` | audit | `js/world.js:21438` (fetch) |
| `content/v2/npc_index.json` | tĩnh | `js/world_labels.js:4` (static) |
| `content/v2/ui/cell_labels.json` | tĩnh | `js/cellsink.js:27` (static) |
| `content/v2/ui/gear_kiosk.json` | audit | `js/lm/gear_kiosk.js:2` (static) |
| `content/v2/ui/general_compound_labels.json` | tĩnh | `js/lm/general_compound.js:2` (static) |
| `content/v2/ui/landmark_labels.json` | tĩnh | `js/cellsink.js:28` (static); `js/lm/centralstrip.js:8` (static); `js/lm/kit.js:19` (static) |
| `content/v2/ui/nametags.json` | tĩnh | `js/cellsink.js:29` (static) |
| `content/v2/ui/npc_labels.json` | tĩnh | `js/world_labels.js:2` (static) |
| `content/v2/ui/opera_banners.json` | tĩnh | `js/opera_banners.js:17` (static) |
| `content/v2/ui/post_office_labels.json` | audit | `js/lm/buudien.js:18` (static) |
| `content/v2/ui/shop_sign_words.json` | audit | `js/shopsign_atlas.js:4` (static) |
| `content/v2/ui/world_labels.json` | tĩnh | `js/world_labels.js:1` (static) |
| `js/gfx/caps.js` | audit | `js/gfx/kits/runtime.js:31` (dynamic) |
| `js/gfx/kits/fade.js` | audit | `js/gfx/kits/runtime.js:31` (dynamic); `js/gfx/materials/facade_card.js:7` (static) |
| `js/gfx/look.js` | audit | `js/gfx/materials/library.js:10` (static) |
| `js/gfx/look_data.js` | audit | `js/gfx/look.js:1` (static) |
| `js/gfx/sampler_budget.json` | audit | `js/gfx/caps.js:3` (static) |
| `js/gfx/street/residency.js` | tĩnh | `js/gfx/street/index.js:17` (static); `js/gfx/street/render.js:7` (static); `js/gfx/street/sign_render.js:6` (static) |
| `js/gfx/veg/tree_batch.js` | tĩnh | `js/gfx/veg/install.js:8` (static) |
| `js/hobby/gear_stall_parts.js` | audit | `js/lm/gear_kiosk.js:5` (static) |
| `js/lm/centralstrip.js` | tĩnh | `js/world.js:46` (static) |
| `js/lm/cvhkhu.js` | audit | `js/lm/index.js:113` (registry dynamic) |
| `js/lm/cvhkhu_site.js` | tĩnh | `js/lm/cvhkhu.js:7` (static); `js/lm/index.js:20` (static) |
| `js/lm/gear_kiosk.js` | audit | `js/lm/index.js:113` (registry dynamic) |
| `js/lm/hoanbien.js` | audit | `js/lm/index.js:113` (registry dynamic) |
| `js/lm/hoanbien_materials.js` | audit | `js/lm/hoanbien.js:3` (static) |
| `js/lm/hoanbien_site.js` | tĩnh | `js/lm/hoanbien.js:2` (static); `js/lm/index.js:19` (static) |
| `js/lm/lachtray_exterior.js` | audit | `js/lm/svd_lachtray.js:5` (static) |
| `js/lm/lachtray_materials.js` | audit | `js/lm/svd_lachtray.js:6` (static) |
| `js/lm/lathe_profile.js` | audit | `js/lm/nhahat.js:20` (static); `js/lm/nhnn.js:22` (static) |
| `js/lm/nhaken.js` | audit | `js/lm/index.js:113` (registry dynamic) |
| `js/lm/nhaken_floor.js` | audit | `js/lm/nhaken_materials.js:3` (static) |
| `js/lm/nhaken_materials.js` | audit | `js/lm/nhaken.js:3` (static); `js/lm/nhaken.js:4` (static) |
| `js/lm/svd_lachtray.js` | audit | `js/lm/index.js:113` (registry dynamic) |
| `js/lm/thptnq_campus.js` | audit | `js/lm/thptnq.js:17` (static) |
| `js/lm/thptnq_campus_materials.js` | audit | `js/lm/thptnq.js:18` (static); `js/lm/thptnq_campus.js:7` (static) |
| `js/lm/thptnq_detail.js` | audit | `js/lm/thptnq_campus.js:2` (static); `js/lm/thptnq_campus_materials.js:2` (static) |
| `js/lm/thptnq_geometry.js` | audit | `js/lm/thptnq_campus.js:8` (static); `js/lm/thptnq_detail.js:6` (static); `js/lm/thptnq_mesh.js:3` (static) |
| `js/lm/thptnq_mesh.js` | audit | `js/lm/thptnq_campus.js:4` (static) |
| `js/lm/thptnq_plan.js` | audit | `js/lm/thptnq_campus.js:5` (static) |
| `js/lm/thptnq_r1.js` | audit | `js/lm/thptnq_campus.js:3` (static); `js/lm/thptnq_detail.js:5` (static) |
| `js/lm/thptnq_r1_pose.js` | audit | `js/lm/thptnq_r1.js:2` (static) |
| `js/lm/viettiep.js` | audit | `js/lm/cvhkhu.js:3` (static) |
| `js/nq/shared/ceremony.js` | audit | `js/schools/window.js:1` (static); `js/world.js:21437` (dynamic) |
| `js/schools/build.js` | audit | `js/schools/index.js:4` (static) |
| `js/schools/data.js` | tĩnh | `js/schools/flag.js:1` (static); `js/world.js:4` (static) |
| `js/schools/decor.js` | audit | `js/schools/index.js:8` (static) |
| `js/schools/flag.js` | tĩnh | `js/world.js:3` (static) |
| `js/schools/flags.js` | audit | `js/schools/index.js:7` (static) |
| `js/schools/index.js` | audit | `js/world.js:21436` (dynamic) |
| `js/schools/plan.js` | audit | `js/schools/build.js:2` (static); `js/schools/index.js:2` (static) |
| `js/schools/signs.js` | audit | `js/schools/index.js:6` (static) |
| `js/schools/styles.js` | audit | `js/schools/build.js:3` (static); `js/schools/index.js:3` (static); `js/schools/plan.js:1` (static); `js/schools/tex.js:2` (static) |
| `js/schools/tex.js` | audit | `js/schools/build.js:4` (static); `js/schools/index.js:5` (static) |
| `js/schools/window.js` | audit | `js/schools/index.js:9` (static) |
| `js/shared/gear_shops.js` | tĩnh | `js/shared/life2_gear.js:3` (static) |
| `js/shared/life2_gear.js` | tĩnh | `js/hobby/gear_stall_parts.js:1` (static); `js/lm/gear_kiosk.js:4` (static); `js/lm/index.js:21` (static) |
| `js/shared/shuttle_skins.js` | tĩnh | `js/shared/life2_gear.js:1` (static); `js/shared/life2_gear.js:2` (static) |
| `js/shared/stand_zones.js` | audit | `js/lm/svd_lachtray.js:3` (static) |
| `js/shared/ui_text.js` | tĩnh | `js/cellsink.js:30` (static); `js/lm/buudien.js:19` (static); `js/lm/centralstrip.js:9` (static); `js/lm/gear_kiosk.js:3` (static); `js/lm/general_compound.js:3` (static); `js/lm/kit.js:20` (static); `js/lm/thptnq_detail.js:3` (static); `js/lm/viettiep.js:6` (static); `js/opera_banners.js:18` (static); `js/schools/decor.js:2` (static); `js/schools/signs.js:4` (static); `js/shopsign_atlas.js:5` (static); `js/world.js:5` (static); `js/world_labels.js:5` (static) |
| `js/v2/flag.js` | tĩnh | `js/game_time.js:1` (static); `js/lm/centralstrip.js:7` (static); `js/main.js:83` (static) |

Audit final T3/T2/T2M/T1 đều đọc 327 nguồn, không còn undeclared (`E/audit-final-*.log`).

## Bake và công bố artifact

Probe dùng timeout 1.800 s, profiles T3,T2M,T1; full dùng `nice -n 10`, timeout 3.600 s, profiles T3,T2,T2M,T1. Cả hai dùng `--engine browser --workers 6`; Chromium 157.0.8103.79, `--disable-gpu --disable-software-rasterizer`, không tạo renderer.

Định danh `sha256(canonicalJSON(streetPlanIdentity(.)))[:12] = 187fad3696cd`, sourceCount=356.
Probe: complete=true, manifest issues=[], 48 mục; wall 1261.781 s; manifest SHA256 `be51a301f4698e732d5948bac4ebe2fdf619a819ef81e4c371a4d3e585e239a3`.
Đã công bố probe: `/Users/macstudio/hp-world-work/macq/street-plans/187fad3696cd/probe`.

Full: complete=true, manifest issues=[], 116 mục; wall 3133.824 s; manifest SHA256 `1efb9c5a21576aaeee2d8015fcf27b0954b601ba0290204b01d60229b7906189`.
Đã công bố full: `/Users/macstudio/hp-world-work/macq/street-plans/187fad3696cd/full`.

| Bộ | Profile | Số mục | Tổng thời gian worker (s) | Min–max/mục (s) | Gzip (B) |
| --- | --- | ---: | ---: | ---: | ---: |
| probe | T3 | 16 | 1984.954 | 61.871–188.872 | 318042211 |
| probe | T2M | 16 | 2525.308 | 77.872–239.395 | 215997927 |
| probe | T1 | 16 | 2741.826 | 86.195–254.695 | 171973803 |
| full | T3 | 33 | 4236.886 | 62.089–195.084 | 651095151 |
| full | T2 | 17 | 2571.461 | 79.091–227.526 | 316744574 |
| full | T2M | 33 | 5593.472 | 80.994–254.744 | 440631489 |
| full | T1 | 33 | 6016.364 | 92.590–282.064 | 349930435 |

Tổng worker có chồng thời gian do chạy song song. `E/validate_publish.mjs` kiểm complete, identity, capture SHA, toàn bộ task/key/profile, gzip SHA/độ dài, JSON SHA và facts của từng plan. Copy sang thư mục tạm cùng parent, kiểm hash bản copy, rename nguyên tử; không overwrite. `IDENTITY.json` chứa commit mã cuối, id12, sourceCount. Xem `E/validation-probe.json` và `E/validation-full.json`.

## planBuild và hồi quy bắt buộc

| Đích | File | Thời gian (ms) | errors |
| --- | ---: | ---: | --- |
| default | 4547 | 61345.32 | [] |
| phocang | 4547 | 68899.94 | [] |

`planBuild({repo:".",commit:"HEAD"})`, rồi thêm `targetProject:"phocang"`; bằng chứng `E/planbuild-final.json`.

- Hồi quy mới `tests/streetbake2_sources.test.mjs`: bản đúng đã commit được copy vào detached BASE sạch; plain và preload đều 0 pass/2 fail. Final plain và preload đều 2 pass/0 fail, gồm oracle JSON từng byte (`E/exact-regression-base-{plain,preload}.log`, `E/regression-final-bytes-{plain,preload}.log`). Test tự import register ở câu lệnh đầu tiên, các module repo import động sau đó.
- Danh sách bắt buộc (12 tệp): `gfx_gbre_world`, `gfx_street_data`, `gfx_street_flag`, `gfx_street_hook`, `gfx_street_parts`, `gfx_street_place`, `gfx_street_qa`, `gfx_gbg3_street`, `gfx_xb10ardy_street`, `gfx_xb5bpln_contract`, `gfx_xb5bpln_injection`, `ltoval1_track` — đều là `tests/<tên>.test.mjs`.
- Cùng danh sách trên: preload 109 pass/0 fail; plain 57 pass/2 fail. Hai lỗi link package three ở xb10ardy (qua js/gfx/warmup.js) và xb5bpln_injection tái hiện y hệt trên BASE: base/env, không thay test kế thừa (`E/street-{plain,preload}.log`, `E/street-base-plain-env.log`, `E/street-plain-base-env.json`).

## Selector và phân loại BASE/env

Đã chạy cả JSON `--no-cache` và `--run` bằng primer đính kèm/host (hai bản cùng SHA), BASE ghim; mọi lệnh selector có timeout 5.400 s theo TEST SLOT RULE, không dùng bound 180 cũ. Chọn 623/2005, full=no; thực chạy 622 tệp do một DARWIN_SKIP. Chờ slot 96.326 ms rồi chạy. Thêm báo cáo không làm tăng danh sách chọn (`E/test-select-with-report.json`, `E/selector-extra-files.txt` rỗng).

```sh
timeout --signal=TERM --kill-after=5s 5400s node /Users/macstudio/hp-world-work/macq/jobs/STREETBAKE2R/incoming/inputs/box-attach/primer/test_select.mjs --base a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c --json --no-cache
timeout --signal=TERM --kill-after=5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c --run
```

TEST_SELECT pass=7225 fail=71 files=622 ms=4528115 skip=25

Đối chứng đủ 71/71 lỗi: 70/70 chi tiết assertion trùng BASE và một parent NX21 do các ca con đó, trên 19 tệp (`E/selector-aggregate-base-env.json`, `E/selector-base-env.json`). Không có lỗi hồi quy mới của deliverable.

Không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo primer: fixture /proc có nguy cơ để con detached trên Mac; CI Linux chạy lại. Những test browser được chọn đã chạy headless qua harness/gpulock hiện có; NXJc trên cả BASE/final hết hạn chờ ba slot GPU bận, trước khi launch browser (không giành hay thu hồi lock của job khác).

So đối chiếu `test at`/tên ca/thông báo assertion với detached BASE; chỉ chuẩn hóa đường dẫn checkout/tên temp, PID trong đường dẫn /proc, timestamp và elapsed trong log, giữ nội dung lỗi và pin SHA. `E/selector-failure-comparison.json` giữ từng chữ ký; `E/selector-failure-summary.json` thống kê:

| Tệp đỏ | Chi tiết lỗi | Trùng BASE | Log BASE |
| --- | ---: | ---: | --- |
| `server/test/i1a_economy.test.js` | 1 | 1 | `E/base-server-i1.log` |
| `server/test/i1e_internal.test.js` | 1 | 1 | `E/base-server-i1.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | 3 | `E/base-server-nx140.log` |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | 1 | `E/base-gfx_xb5bsl_slices.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | 4 | `E/base-nx86.log` |
| `tests/pages/build_pages.test.mjs` | 1 | 1 | `E/base-build-pages.log` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | 2 | `E/base-nxjc-rendered.log` |
| `tests/v2/g3a_isolation.test.mjs` | 2 | 2 | `E/base-v2-isolation.log` |
| `tests/v2/g3c_isolation.test.mjs` | 2 | 2 | `E/base-v2-isolation.log` |
| `tests/v2/g4a_isolation.test.mjs` | 1 | 1 | `E/base-v2-isolation.log` |
| `tests/v2/g4b_isolation.test.mjs` | 1 | 1 | `E/base-v2-isolation.log` |
| `tests/v2/g4c_isolation.test.mjs` | 1 | 1 | `E/base-v2-isolation.log` |
| `tests/v2/g4d_isolation.test.mjs` | 1 | 1 | `E/base-v2-isolation.log` |
| `tests/v2/g4e_isolation.test.mjs` | 1 | 1 | `E/base-v2-isolation.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | 1 | `E/base-i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | 2 | `E/base-v2-isolation.log` |
| `tests/v2/nx21_port_isolation.test.mjs` | 33 | 33 | `E/base-nx21.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | 4 | `E/base-nx75-nx76.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | 8 | `E/base-nx75-nx76.log` |

Nguyên nhân kế thừa: slices pin byte/SHA cũ; NX86 thiếu prctl; G3/G4/NX21 gặp cạnh import động js/lm/index.js chưa được offGraph nhận; NX07 pin migration cũ; I1e đọc /proc; NX75 cần Linux/prctl và một timeout startup đi kèm; NX76 thiếu /opt/box/game-shot.mjs; NXJc chờ GPU lease; Pages pin ảnh D_portrait_man_ga.webp 42.648 B trong khi blob BASE/final đều 10.650 B (planBuild riêng vẫn errors=[]); server I1a thiếu /work và I1e thiếu /proc; NX140 hai replay không verified và clean run gặp child-rss-ceiling/resource-baseline trên cả hai phía. NX21 còn một lỗi parent tổng hợp do các ca con đã đối chứng. Các lỗi BASE/env không được tính là lỗi deliverable theo MAC TEST RULE.

Lượt BASE NX140 đầu trỏ evidenceDir chưa tồn tại nên không hợp lệ; giữ riêng `E/base-server-nx140-setup-error.log`, không dùng làm đối chứng. Lượt đúng dùng TMPDIR riêng của job, bằng chứng tại `E/base-server-nx140.log`.

I1e cũ vỡ trước cleanup trên Darwin. Chỉ dừng hai fixture con do chính lượt selector này tạo và hai fixture của lượt BASE: kiểm ancestry tới shell của phiên, start identity và cwd worktree riêng ngay trước mỗi SIGTERM; có receipt `E/i1e-cleanup.jsonl`, `E/base-i1e-cleanup.jsonl`. Không signal theo tên/cổng, không đụng tiến trình của job khác.

## Phạm vi, vệ sinh và commit

`git diff --stat BASE`, scope/untracked và HEAD sau commit nằm trong `E/final-state.json`/`E/diff-stat-final.txt`. Trong WRITE_SET: plans.js (array only), test mới, báo cáo, KNOWLEDGE.md (append đúng bốn dòng). E không được commit. ESM stdin check đúng ba file mã mới/đổi và git diff --check: exit 0 (`E/syntax-final.exit`). Brand scan: 0 hit mới, 0 stale, 77 allowed (`E/brand-scan.json`).

## Ngoài WRITE_SET (cần thiết)

`tools/gfx/street_bake.mjs`: 20 dòng diff để sửa nguyên nhân refresh bị từ chối và log expected/actual, theo chỉ thị REDO_NEEDED/STREETBAKE2R ưu tiên sửa lỗi này trên BASE và ngoại lệ scope cho tệp cần thiết. Chỉ thay harness QA; không sửa planner, world, owner hay landuse.

## Test oracles updated

Không cập nhật assertion hay fixture ngoài WRITE_SET.

## Incidental

Không có chỉnh sửa incidental.

Commit mã: `8fcc45e86286b08ac4f38ac1f9917cb515b4d7a7` — “Sửa refresh bake phố và bổ sung đủ nguồn thế giới”; trailer Co-Authored-By đúng yêu cầu. Commit báo cáo riêng cùng nhánh, không amend/push/deploy/release.

## Machine lines

STREET_PLANS: id12=187fad3696cd probe=/Users/macstudio/hp-world-work/macq/street-plans/187fad3696cd/probe entries=48 full=/Users/macstudio/hp-world-work/macq/street-plans/187fad3696cd/full entries=116
STREET_SOURCES_ADDED: 66 content/dot3q/npcs.json,content/lm/cvhkhu2_signs.json,content/lm/thptnq_signs.json,content/nq/ceremony.json,content/schools/decor.json,content/schools/names.json,content/v2/npc_index.json,content/v2/ui/cell_labels.json,content/v2/ui/gear_kiosk.json,content/v2/ui/general_compound_labels.json,content/v2/ui/landmark_labels.json,content/v2/ui/nametags.json,content/v2/ui/npc_labels.json,content/v2/ui/opera_banners.json,content/v2/ui/post_office_labels.json,content/v2/ui/shop_sign_words.json,content/v2/ui/world_labels.json,js/gfx/caps.js,js/gfx/kits/fade.js,js/gfx/look.js,js/gfx/look_data.js,js/gfx/sampler_budget.json,js/gfx/street/residency.js,js/gfx/veg/tree_batch.js,js/hobby/gear_stall_parts.js,js/lm/centralstrip.js,js/lm/cvhkhu.js,js/lm/cvhkhu_site.js,js/lm/gear_kiosk.js,js/lm/hoanbien.js,js/lm/hoanbien_materials.js,js/lm/hoanbien_site.js,js/lm/lachtray_exterior.js,js/lm/lachtray_materials.js,js/lm/lathe_profile.js,js/lm/nhaken.js,js/lm/nhaken_floor.js,js/lm/nhaken_materials.js,js/lm/svd_lachtray.js,js/lm/thptnq_campus.js,js/lm/thptnq_campus_materials.js,js/lm/thptnq_detail.js,js/lm/thptnq_geometry.js,js/lm/thptnq_mesh.js,js/lm/thptnq_plan.js,js/lm/thptnq_r1.js,js/lm/thptnq_r1_pose.js,js/lm/viettiep.js,js/nq/shared/ceremony.js,js/schools/build.js,js/schools/data.js,js/schools/decor.js,js/schools/flag.js,js/schools/flags.js,js/schools/index.js,js/schools/plan.js,js/schools/signs.js,js/schools/styles.js,js/schools/tex.js,js/schools/window.js,js/shared/gear_shops.js,js/shared/life2_gear.js,js/shared/shuttle_skins.js,js/shared/stand_zones.js,js/shared/ui_text.js,js/v2/flag.js

STATUS: GO
