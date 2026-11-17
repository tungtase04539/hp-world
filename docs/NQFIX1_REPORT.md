# NQFIX1 — sửa release 2 THPT Ngô Quyền

Base ghim: `62515e60264292eb2f25796343ee10461f41ef8f`; nhánh `mac/NQFIX1`. Đã đọc CLAUDE.md, các phần NQTT1/NQTT3/TRONG1/TRONG1F và kiểm thử trong KNOWLEDGE.md, cùng audit 17/11 qua MAC_ATTACH. Giữ `js/nq/flag.js:2`, `NQ_SYNC_DEFAULT = true`.

Gói kết quả ở `/Users/macstudio/hp-world-work/jobs-out/NQFIX1`; đường dẫn `qa/` và `owner/` bên dưới tính từ gói này. Bằng chứng gốc ở `E/` (không commit). Ba bản báo cáo docs/E/jobs-out giống từng byte.

## Kết quả

1. Ảnh lớp đã chụp rời ngay tại máy: xóa session/finished, về idle, không cần API. Bảng done không có session hiện lại Chụp ảnh lớp/Vào ảnh. Kiểm đủ solo chụp → rời → chụp lần hai; online chụp → hết hạn 61 giây → rời → chụp lần hai.
2. Start gặp enabled:false, 404, nq_classphoto_off, offline/network hoặc lỗi kết nối chuyển sang countdown solo 5 giây, lấp NPC và tải PNG. GET disabled giữ backoff 10 phút nhưng vẫn có nút chụp. Giữ từ chối 401/403/409/429, điều kiện vị trí/ceremony và consent read online. Ba fixture solo chọn OFF tường minh; thêm kiểm query trống dùng sync ON thật.
3. Dọn listener Hủy của countdown dock và mọi nút panel trước replaceChildren/dispose. NQTT1 timeline đã qua, không sửa oracle timeline.
4. Dùi nằm ngoài rig thủ tục bị N1 ẩn, trong worldRoot; setHold đặt tay, palmWorld('R') cập nhật grip từng frame, hướng vung được đổi về tọa độ parent. Trả hold/prop/dùi khi kết quả hoặc thoát. Không thay hình học dùi/trống, scoring hoặc âm thanh.
5. Bảng thấp/ngang co lane 64 px, pad 56 px; màn rộng ngang đặt bảng bên phải. DOM thật ở 844×390 và 932×430 giữ lane/feedback/hai pad/Đóng trong bảng, overflow = 0, đủ cả ba bài. Enter/Space kích hoạt nút menu đang focus; countdown/playing giữ phím đánh, result trả phím về game. Không cần sửa js/input.js.

## Kiểm thử và đối chứng

- ESM syntax của bốn module và ba test đổi/thêm: PASS qua `node --input-type=module --check < file`. `git diff --check`: PASS.
- Chạy plain và với `--import ./tests/net/register.mjs`: **65/65 mỗi lượt**, gồm NQTT1, NQTT3, NQTT3F, TRONG1 play và NQFIX1 DOM. Test mới tự nạp register ở câu đầu, rồi import repo động.
- Danh sách bổ sung: `tests/trong1_drum.test.mjs`, `tests/trong1f_finish.test.mjs`, `tests/net/nqtt3_stage.test.mjs` cùng nhóm drum/NQTT3F: **29/29**, preload. Các test mới của ba tệp cũng đã chạy plain trong nhóm 65 ca.
- Đối chứng bằng JS/content/lib nguyên byte từ base ghim, chỉ chép test mới vào snapshot: cả plain và preload **19 ca: 17 đỏ, 2 xanh**. Các ca sửa lỗi đều đỏ (hai vòng ảnh, done Start/Join, fallback, listener, N1, layout và phím menu). Hai guard xanh sẵn là sync-default-ON thành công và giữ từ chối 401/403/409/429.
- Test cũ trên base: NQTT1 listener còn 1; ba ca NQTT3 dùng query trống sai nghĩa solo đều đỏ (4/4). Bản sửa đạt toàn bộ.
- Log: `qa/final-targeted-{plain,preload}.tap`, `qa/drum-and-related-preload.tap`, `qa/base-final-{plain,preload}.tap`, `qa/base-existing-photo-timeline.tap`, `qa/syntax-check.txt`.

## Regression selector

Lệnh thực tế, timeout 120 phút (cho phép chờ slot Mac):

```sh
gtimeout --foreground 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 62515e60264292eb2f25796343ee10461f41ef8f --run
```

`TEST_SELECT pass=4917 fail=29 files=474 ms=3348363 skip=24`

Selection cuối: `changed=9 selected=475/1981 full=no`; chạy 474 tệp, một tệp watchdog được loại riêng trên Darwin. **29 đỏ = 15 lỗi base + 14 base/env, 0 đỏ thuộc NQFIX1**; phân loại đủ 18 tệp trong `qa/selector-red-classification.json`. Không chạy full suite. `TEST_SELECT_WAIT 2 slot=3/6` là chờ slot bình thường. Có `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`, base/env theo quy tắc host; Linux CI chạy lại. Test DOM được chọn chạy Chromium headless (`--disable-gpu`, chỉ đo DOM), không dùng kết quả đó làm chứng nhận GPU.

Các đỏ sau đây tái hiện trên base; test và implementation liên quan đều nguyên byte so với base (`qa/base-unchanged-red-sources.json`):

| Tệp | Phân loại | Đối chứng |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | base, 1 ca | Cùng thiếu khai báo pinned Git cho tests/actgear2.test.mjs và tests/actgear2_rods.test.mjs. |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env, 4 ca | Cùng `dlsym(..., prctl): symbol not found`; hai pool control vẫn xanh. |
| tests/v2/i1e_activation.test.mjs | base/env, 1 ca | Cùng `ENOENT: scandir /proc`; fixture giữ interval/tiến trình con sau lỗi. |
| tests/v2/nx07_migration_scope.test.mjs | base/env, 2 ca | Cùng supervisor cần Linux /proc + prctl, từ chối darwin. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env, 4 ca | Cùng timeout chờ startup migration 220 và ba lỗi supervisor Linux. |
| server/test/i1a_economy.test.js | base/env, 1 ca | Cùng ENOENT mkdtemp `/work/i1a-restart-XXXXXX`; fixture ghim đường dẫn Linux. |
| server/test/i1e_internal.test.js | base/env, 1 ca | Cùng ENOENT đọc `/proc/self/task/<pid>/children`; Mac không có /proc. |
| server/test/nx140_gateway_seq_fuzz.test.js | base, 2 ca; base/env, 1 ca | Hai inject cùng `minimizedReplay.verified=false`. Ca valid cùng `child-rss-ceiling` khi chạy mã base từ cwd server như candidate. |

I1e cần dọn đúng hai fixture con 88436/88461 của selector để kết thúc file và chạy tiếp. Trước SIGTERM đã kiểm chain 50595 → 50599 → 79336 → 86166 → 88436 → 88461 và cwd trong worktree. Đối chứng base cũng dọn riêng cây con của Popen sau khi xác minh ancestry/cwd. Không signal tiến trình job khác. Log đối chứng cuối: `qa/base-selector-reds-final.tap`, `qa/base-i1e-smoke-final.tap`, `qa/base-nx07-migration.tap`, `qa/base-nx75-lifetime.tap`, `qa/base-i1a-midnight.tap`, `qa/base-i1e-internal.tap`, `qa/base-nx140-fuzz.tap`, `qa/base-nx140-valid-same-cwd.tap`, cùng hai JSON cleanup. Giữ nguyên các gate ngoài nhiệm vụ.

NX140: lượt base trong cwd snapshot đạt ca valid, với OS peak sát ngưỡng 1 GiB. Để giữ môi trường so sánh đúng, chạy lại cùng tham số từ cwd `server/` của candidate nhưng truyền đường dẫn test **mã base** tuyệt đối: base cũng đỏ cùng `child-rss-ceiling`, không có lỗi handler/rejection hay stderr. Candidate chạy riêng cũng đỏ cùng mã lỗi. Không nới trần bộ nhớ và không sửa oracle. `qa/nx140-memory-comparison.json` ghi bốn lượt; `qa/base-nx140-fuzz.tap`, `qa/base-nx140-valid-rerun.tap`, `qa/base-nx140-valid-same-cwd.tap`, `qa/candidate-nx140-valid-rerun.tap` giữ cả lượt xanh và đỏ. Toàn bộ `server`, `js/shared`, `js/net` không đổi so với base.

Thêm **12 ca đỏ base** cùng xuất phát từ ba sink có sẵn tại `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41` (source-context UI text). Không sửa nguồn vase hoặc bộ kiểm chữ để bỏ qua chúng:

| Tệp | Số ca | Lỗi trên cả candidate và base |
| --- | ---: | --- |
| tests/pages/build_pages.test.mjs | 2 | Plan từ HEAD có ba sink; kiểm dry-run/stub dừng ở gate chữ (exit 1 thay vì 2). Không phát hành hay gọi tài khoản thật. |
| tests/pages/glb_parts.test.mjs | 1 | Plan từ HEAD có cùng ba sink. |
| tests/pages/cifix111_rgclean3c_integration.test.mjs | 1 | Census thực có 3 thay vì 0. |
| tests/pages/rgclean3b_slice.test.mjs | 1 | Census thực có 3 thay vì 0. |
| tests/pages/rgclean3c_slice.test.mjs | 1 | Census thực có 3 thay vì 0. |
| tests/pages/rgclean3d_slice.test.mjs | 1 | Cùng ba diagnostic ngoài ledger. |
| tests/pages/rgclean3e_slice.test.mjs | 1 | Cùng ba diagnostic ngoài ledger. |
| tests/pages/rgclean3n_slice.test.mjs | 2 | Cả phocang và haiphong3d gặp cùng diagnostic ngoài ledger. |
| tests/nq/nq13_integration.test.mjs | 1 | Release gate của NQ gặp cùng ba sink. |
| tests/nq/nqtt2_vase.test.mjs | 1 | Release gate của vase gặp cùng ba sink. |

Đối chứng: `qa/base-pages-selector-reds.tap`, `qa/base-nq-release-reds.tap`; Git HEAD/index riêng của snapshot trỏ base ghim, đọc object lịch sử bằng alternates chỉ đọc, không thay config Git chung. `qa/base-pages-unchanged-sources.json` xác nhận các test/nguồn gate liên quan nguyên byte so với base.


## Gói chủ dự án và GPU

`owner/index.html` gom bốn khung có chú thích tiếng Việt bằng HTML. `owner/tom_tat.txt` có 8 dòng; có PNG tải thật của cả hai lượt ở PC/phone.

- `owner/anh_lop_luot_hai_pc.png`: 1280×900.
- `owner/anh_lop_luot_hai_phone.png`: 390×844, DPR 2.
- `owner/dui_trong_n1_pc.png`: N1 có dùi trong tay, procedural mesh invisible.
- `owner/dui_trong_n1_phone_ngang.png`: 844×390, DPR 2; pad top/bottom 255/311 px, cao 56 px, panel overflow 0.

Chạy `node tools/qa/gpulock.mjs run -- node E/capture_owner.mjs` qua timeout 90 phút và TMPDIR của job. Renderer xác nhận: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**, TIER 3; không dùng SwiftShader/D3D11. Đã xem trực tiếp cả bốn ảnh. `qa/owner-capture.json` ghi 0 lỗi JS, 2 lần tải ảnh mỗi viewport, N1 compatibility=false và mọi ancestor dùi visible.

Harness dùng builder campus/yard, classphoto/stage/drum/N1 thật và GLB được ghim ở `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` (`assets_lite/N1_Nam.glb`, `assets_lite/n2/nq_hs_male.glb`). TIER 3 là cấu hình renderer; GLB của ảnh là bản lite từ pin đó. API trả enabled:false cục bộ để kiểm fallback, không gọi dịch vụ thật. Không đo/chứng nhận perf trong gói này. Mã harness và manifest bằng chứng ở qa/.

## Test oracles updated

Quyết định được viện dẫn đều ở task NQFIX1 của owner/orchestrator, không tự đổi hành vi để chiều test:

| File:line hiện tại | Trước → sau | Quyết định |
| --- | --- | --- |
| tests/nq/nqtt3_classphoto.test.mjs:124 | search:'' → search:'?nq2011sync=0' | Mục 2: default sync ON, fixture countdown này muốn solo. |
| tests/nq/nqtt3_classphoto.test.mjs:138 | search:'' → search:'?nq2011sync=0' | Mục 2: fixture offline/solo phải OFF tường minh. |
| tests/nq/nqtt3_classphoto.test.mjs:181 | search:'' → search:'?nq2011sync=0' | Mục 2: fixture ceremony lock trong countdown muốn solo. |
| tests/nq/trong1_play.test.mjs:85 | stick.parent === foreR → stick.parent === scene | Mục 4: worldRoot thay rig thủ tục N1 bị ẩn. Giữ kiểm lease, prop cũ và vị trí dùi trả lại. |

## Ngoài WRITE_SET (cần thiết)

Không có.

## Incidental

Không có.

Mã và báo cáo được commit cục bộ trên mac/NQFIX1; E/ không được stage/commit. Không push/deploy/release, không child agent, không đọc credentials hoặc sửa cấu hình Git chung.

STATUS: GO
