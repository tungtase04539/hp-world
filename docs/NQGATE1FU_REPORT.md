# NQGATE1FU — tinh chỉnh cổng Ngô Quyền

Base ghim: `a5875ec76bd57de20752ae152740d18f727c45e6`. Nhánh `mac/NQGATE1FU`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQGATE1FU`. Không push/deploy/release, tác tử con, cài hoặc tải dependency.

## Kết quả theo nhiệm vụ

1. Hai precondition `js/lm/gear_kiosk.js` và `tests/nq/nqgate1.test.mjs` đều có. Hai pin sau merge đã cộng cả ACTGEAR3 và NQGATE1, không cần sửa pin hoặc cap. Kiosk vẫn 616/88 tris, 4 call.
2. T0/1: nền khe tối hơn, cạnh song có viền xám rộng đủ đọc ở mip nhỏ; đồng và nét sáng tăng value và bề rộng nét trên atlas. B3_big tại mắt người đi phố đọc rõ nhịp song hơn. Giữ backing kín của tier thấp; không tuyên bố có khoảng hở alpha thật. T2/3 giữ màu sắt/đồng cũ.
3. Đá khóa chính giữ **0,75 m** (3,45–4,20 m), dài hơn survey 0,42 m. Ở camera phố cao mắt 1,65 m, nó đọc như dải nối trắng mảnh giữa đỉnh vòm 3,50 m và đáy biển 4,20 m. Rút xuống ≤0,55 m sẽ bỏ ít nhất 0,20 m đoạn nối hoặc kéo đáy lên trên đỉnh vòm. Đánh giá hiện tại chấp nhận được ở phố; không tuyên bố khớp chiều cao survey. Năm photo-fit point và các cao độ vòm/biển giữ nguyên.
4. Hai đai chân trụ chính tại 0,37–0,41 và 0,58–0,66 m đã bỏ đoạn đua 7–8 cm sang phía bản lề cổng bé bắc. Bề rộng mới **0,798 m**, lùi 1 mm trong mỗi cạnh trụ 0,80 m. Ảnh T3 và kiểm tra vertex thật xác nhận không vượt mặt bản lề. Khoảng lùi cũng tránh mesh finisher chia mặt đồng phẳng, giữ nguyên tổng tris.
5. Painter biển thực tế nằm trong `js/lm/thptnq_detail.js`, được atlas dùng qua `thptnq.js`. Reset `letterSpacing=0px`, đặt N cuối theo biên mực tiền tố có Ề để bỏ advance thừa của font fallback. PC **1280×720, T3, 10:00** và bản 900×1200 đọc liền. Không tăng texture; nội dung vẫn `contentTable → contentText → uiSlice → drawUiText`, không số điện thoại.
6. Hoa văn T1 đêm rõ hơn và vẫn nhận ánh sáng thường. Đo lõi hoa văn so với backing trên ảnh phone cho tỷ lệ code-value Rec.709 **2,43–3,31**, trước **1,09–1,17**. Vùng bóng tối khoảng 2,44, phía bắc cổng lớn 3,31. Đây là mức xấp xỉ 3:1 phụ thuộc chiếu sáng, không khẳng định mọi pixel đạt 3:1. Không bật emission.

Không đổi API, hình lá, góc mở 65°, collider, route, UV, số vật liệu, số tris hoặc draw call. Chỉ bề rộng phào được căn lại theo nhiệm vụ 4; kết cấu cổng giữ nguyên. Hai đảo artwork và mask emission đen dùng nguyên atlas hiện có.

## Ngân sách

| Ledger | Module | Flame | Tổng / cap |
| --- | ---: | ---: | ---: |
| LM T3, gồm ACTGEAR3 + NQGATE1 | 322.962 | 1.056 | **324.018 / 340.000** |
| LM T1, gồm ACTGEAR3 + NQGATE1 | 140.842 | 562 | **141.404 / 142.000** |

Campus T0/T1/T2/T3 vẫn **8.797 / 8.851 / 20.133 / 23.621 tris**, **6 call**; giữ trần 9k/25k. Atlas vẫn 512×1536 hoặc 1024×3072. HVT báo riêng 58.326.

## Kiểm thử bắt buộc và hồi quy mới

- `node --test tests/nq/nqgate1.test.mjs tests/lm/nhaken2g_caps.test.mjs tests/nx142_lm_budget.test.mjs`: **9/9 đạt, 0 skip**, `E/logs/required_final_plain.log`. Hai pin còn được chạy trước chỉnh sửa: 4/4 đạt, `pins_initial.log`.
- `node --import ./tests/net/register.mjs --test tests/nq/nqgate1.test.mjs`: **5/5 parent đạt, 0 skip**, `nqgate1_preload_final.log`; mỗi TIER có 10 kiểm tra con. Câu đầu tệp vẫn tự nạp register, import repo động sau đó.
- Pixel check chạy Canvas2D thật trong Chromium headless qua `gpulock`: khe Ề–N **2→1 px ở W512**, **4→2 px ở W1024**. Tracking kế thừa 2 px nay cho cùng raster với 0 px; giữ đủ chữ và dấu.
- **Cùng byte test cuối** trên snapshot base ghim với `TEST_TARGET_ROOT`: **0/5 đạt, 5 fail**, cả plain và preload. Đỏ đúng ở pixel-gap, tương phản T0/1 và vertex phào; không dùng lỗi import làm chứng minh. Logs: `nqgate1_base_plain_final.log`, `nqgate1_base_preload_final.log`.
- `tests/nqcampus4c_detail.test.mjs` và `tests/trong1_drum.test.mjs` cuối: **6/6 parent đạt**, `campus4c_trong1_final.log`. Đã kiểm lại sau khi phào lùi 1 mm để giữ tris; không repin oracle.
- Text gate cho ba tệp production: `errors: []`, `text_rule_final.log`. Brand grep: 0 hit. ESM syntax sáu tệp và `git diff --check` đạt.

## Ảnh native và giới hạn đo

`E/native.json`: **4 lượt before/after × T1/T3, 22 ảnh**, ANGLE Metal **Apple M5 Ultra**, mọi page/shader/HTTP error bằng 0. Before lấy từ base ghim; after có SHA-256 nguồn, khớp byte production cuối trong `E/source_hashes.json`. Mỗi lượt 6 mesh/call; T1 8.851, T3 23.621 tris trước và sau.

Đã xem `frames/B3_big_PC_10h_after_T3.jpg`, `B3_big_after_T1.jpg`, `B3_small_n_after_T3.jpg`; đêm mỗi cổng `B3_big_after_T3_night.jpg`, `B3_small_n_after_T3_night.jpg` và hai ảnh `_after_T1_night_phone.jpg`. Lá cổng không có quầng phát sáng; test xác nhận texel leaf trong emissiveMap đen sau mọi lần cập nhật cửa sổ.

`E/night_contrast.json` ghi phương pháp: chiếu texel hoa văn/backing thủ tục lên ảnh phone, lấy median Rec.709-weighted sRGB code-value, loại pixel phân loại không rõ. Đây là bằng chứng JPEG/viewport, không phải WCAG hoặc phép đo quang kế. Phone là viewport 390×844 ép TIER 1 trên Mac, không phải đo điện thoại thật; không dùng số này chứng nhận FPS/perf.

Ảnh chủ nhà qua MAC_ATTACH chỉ có trong bảng đối chiếu riêng `E/owner/`; runtime không dùng pixel ảnh thật. Atlas tự vẽ ở `E/atlas.png`, `E/atlas_T1.png`. Log capture cuối `E/logs/native_after_final.log`; manifest và frames cuối là bằng chứng chính, các thư mục contrast trial là trung gian.

## Regression selector

Lệnh bắt buộc đã chạy với timeout 4 giờ, lớn hơn tối thiểu 90 phút:

`HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQGATE1FU timeout 14400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a5875ec76bd57de20752ae152740d18f727c45e6 --run`

`TEST_SELECT_INFO base=a5875ec76bd57de20752ae152740d18f727c45e6 changed=8 selected=513/2020 full=no graph_ms=779 parsed=5723 reparsed=0`

`TEST_SELECT pass=4855 fail=79 files=512 ms=4369203 skip=24`

Selector thoát mã **1** với **26 tệp báo lỗi** trong lượt thô. 513 tệp được chọn, một Darwin skip nên 512 tệp thực thi; 24 skip trong tổng kết là số ca kiểm thử. Các lỗi đã được phân loại và đối chứng dưới đây; đây không phải tuyên bố selector toàn xanh.

Log nguyên bản: `E/logs/test_select.log`. Selection JSON cuối đúng cùng 513 tệp, không thêm/bớt; không chạy full suite. Các browser test có sẵn được chạy headless theo selector.

Phân loại kết quả:
- **Lỗi trung gian của việc này, đã sửa:** `nqcampus4c_detail` hai tier và `trong1_drum` T1 từng tăng 32 tris khi mặt phào trùng mặt trụ. Lùi 1 mm khôi phục toàn bộ totals; rerun cuối 6/6 đạt. Không gán ba lỗi này cho base/env.
- **GPU reservation tạm thời:** hai ca trong `tests/v2/fixtures/nxjc/rendered.test.mjs` hết hạn chờ lease 180 giây. Rerun headless qua gpulock sau capture đạt **2/2**, `E/logs/nxjc_rerun.log`.
- **Base, không do polish:** `gfx_xb9_mapping` thiếu mapping `gear_kiosk:gear_kiosk:gear_gate_body`; `ltstadafu_artifacts` và các test G3a/G3c/G4a–e, I1c QA, I1e proof, NX21, RGCLEAN3aFU và NQ13 manifest cùng vướng dynamic off-graph tại offset 9343 của `js/lm/index.js` và offset 26204 của `js/lm/idle_build.js`. Đối chứng base: `xb9_base_final.log`, `ltstada_base.log`, `v2_g3_g4a_base_final.log`, `v2_offgraph_base_final.log`, `i1e_offgraph_base_final.log`, `nx21_base.log`, phần RGCLEAN trong `v2_env_remaining_base.log`.
- **Base/env macOS:** NX86 (4 ca) cần `prctl`; I1e smoke (1 ca) đọc `/proc`; NX07 migration (2 ca), NX75 lifetime (4 ca) cần Linux supervisor; NX76 (8 ca) thiếu helper Linux `/opt/box/game-shot.mjs`. Đối chứng cùng lỗi: `nx86_base.log`, `i1e_base_final_retry.log`, `nx07_base.log`, phần NX75 trong `v2_env_remaining_base.log`, `nx76_base_final.log`. Các lần snapshot thiếu fixture trước đó không được dùng làm chứng minh.
- `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do watchdog đọc `/proc` là base/env theo selector; laptop CI chạy lại trên Linux.

Một ca `tests/pages/build_pages.test.mjs:263` cũng thất bại ở ledger ảnh CDE ngoài phạm vi: `assets/art/cde/D_portrait_man_ga.webp` là **10.650 byte**, ledger đòi **42.648**. Cùng byte asset, ledger và test không đổi ở base/HEAD; replay chính assertion này cho cùng actual/expected, `E/logs/pages_asset_base_witness.log`. Đây là chứng minh assertion riêng, không tuyên bố đã chạy toàn bộ test Pages trên snapshot base. `planBuild` chỉ đọc ở base và HEAD đều **0 lỗi**, `E/release_plan_comparison.json`.

NQ13 manifest có cùng lỗi off-graph trên base, `E/logs/nq13_offgraph_base.log`.

Server I1a reopen qua nửa đêm vướng đường dẫn Linux cố định `/work/i1a-restart-*`; cùng ca trên base lỗi ENOENT trước khi tạo DB, `E/logs/i1a_restart_base.log` (base/env).

Server I1e rejected-options đọc `/proc/self/task/.../children`; cùng ca trên base lỗi ENOENT trước bước khởi động timeout, `E/logs/i1e_server_proc_base.log` (base/env).

Ba ca NX140 server tái hiện trên base cuối với cùng test/helper và dependency đã có: hai negative control thất bại tại `minimizedReplay.verified` (dòng 18/33), ca seeded báo `child-rss-ceiling` tại `resource-baseline` (dòng 44). Logs `E/logs/nx140_base_final.log`; witness nguồn, failure và bộ nhớ trong `E/nx140_base_witness.json`. Các lượt snapshot thiếu dependency ban đầu được loại khỏi chứng minh. Đây là base/env trên Mac; không tăng cap hoặc sửa test server.

## Test oracles updated

Không sửa oracle ngoài phạm vi. Kiểm tra ba dòng trong test cổng giữ nguyên nội dung/màu, chỉ gộp hai lần vẽ UiText cùng baseline trước khi so sánh vì tên nay vẽ bằng tiền tố và N cuối. Hai pin ngân sách không đổi.

## Incidental

Không có chỉnh sửa census/registry/count/snapshot ngoài phạm vi.

## Host hygiene

Mọi lệnh dài có timeout; selector được cấp 4 giờ, GPU qua gpulock, server kiểm thử dùng port 0. Không push/deploy/release, không đọc auth home hoặc credential, không cài/tải dependency, không tác tử con.

Chỉ gửi signal tới fixture do job tạo sau khi xác minh PID còn là hậu duệ của shell job và cwd trong worktree; audit `E/selector_fixture_cleanup.json`, `E/i1e_base_fixture_cleanup.json`. Hai fixture base cũ mất quan hệ cha đã được để nguyên; kiểm lại thấy cả hai không còn tồn tại, không gửi signal (`E/orphan_fixture_absence.json`).

Sau khi selector và mọi rerun thoát, đã chuyển snapshot base từ `E/base` bỏ qua bởi git trong worktree sang `E/base/` của thư mục evidence ngoài, kèm script đo đêm. Log giữ đường dẫn lúc thực thi. Đã xóa đúng thư mục tạm riêng `/Users/macstudio/hp-world-work/tmp/NQGATE1FU`; `E/temporary_cleanup.json` xác nhận không còn tồn tại.

STATUS: GO
