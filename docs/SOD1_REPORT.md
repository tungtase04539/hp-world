SO_FLAGOFF: IDENTICAL

# SOD1 — Sổ Đồ Sơn sau ?doson=1

Base ghim và HEAD trước sửa: `b7f925934f9b4da9f634fa4f67edb824efaefef8`. Nhánh: `mac/SOD1`. E: `/Users/macstudio/hp-world-work/jobs-out/SOD1`. Commit code: `5b9f8d26d37193e3f7b0ba2ab2f4130586e8d76e`. Commit báo cáo cuối được ghi vào `E/commit.txt` sau commit. Không push/deploy/release, không gộp nhánh.

HOLD_MERGE: chỉ gộp sau rel1711 cut (16/11 12:00) và sau G0ds theo D9 SPEC:311. Online giữ catalog BASE, kể cả `?doson=1`; SOD2 phải gộp phần server trước wave-2 flip. Báo cáo này không xác nhận chủ dự án đã duyệt các điểm NEED_OWNER bên dưới.

## Kết quả OFF / ON

| Thuộc tính | OFF / online | Solo ON |
|---|---|---|
| Hàng catalog | 362 | 364 |
| Khóa tiến độ địa danh | 27 | 27 = 23 nội đô + 4 Đồ Sơn |
| Tổng Sổ | 281 | 281 |
| Hàng bị ẩn | 0 | Cát Bà, passport_quanhoa, tour_quanhoa |
| Mốc so_landmarks_24 | 24 | 23 |
| Variant request | Không | Dynamic JS + JSON, chỉ khi doson đúng 1 |

OFF SHA-256 tổng: `c7ee216d8ca20e5304ed0034aed095a5bf0800f2170ffbbde712e2fc67347bd1`, giống worktree detached BASE. `E/flagoff.json` đối chiếu catalog và hash tiến độ/thưởng/presentation VI+EN cho cả bảy fixture. Bao đóng import tĩnh `index.html`: BASE = HEAD = 15 tệp, không có doson_variant; `E/static_closure.json`.

I1 nạp sẵn catalog BASE; boot kiểm variant của catalog nạp sẵn và chỉ dùng lại khi khớp cờ. Solo ON nạp lại qua loadContent({signal,variant:'doson'}); OFF/online tiếp tục dùng BASE, không thêm request. Regression riêng kiểm cả preloaded BASE và preloaded ON.

`E/on_table.json` giữ bảng đủ 27 khóa, ba hàng ẩn và thưởng của từng fixture. Các hàng gộp vẫn có place và vẫn tính theo khóa opera; overlay tour_quanhoa được đổi trước build để overlay BASE không khôi phục khóa cũ.

| Mục đại diện | Khu | Chờ | Khóa |
|---|---|---|---|
| Ga Hải Phòng | K5 | false | `so.landmarks.passport_station` |
| Nhà hát lớn Hải Phòng | K1 | false | `so.landmarks.passport_opera` |
| Tượng đài Nữ tướng Lê Chân | K1 | false | `so.landmarks.passport_lechan` |
| Hồ Tam Bạc | K3 | false | `so.landmarks.passport_lake` |
| Chợ Sắt | K3 | false | `so.landmarks.passport_market` |
| Nhà thờ chính tòa Hải Phòng | K2 | false | `so.landmarks.passport_cathedral` |
| Bưu điện trung tâm | K2 | false | `so.landmarks.passport_postoffice` |
| Bảo tàng Hải Phòng | K2 | false | `so.landmarks.passport_museum` |
| Cầu Hoàng Văn Thụ | K2 | false | `so.landmarks.passport_bridge` |
| Cảng Hải Phòng (Cảng Hoàng Diệu) | K6 | false | `so.landmarks.passport_port` |
| Đền Nghè | K1 | false | `so.landmarks.passport_dennghe` |
| Đình Hàng Kênh | K7 | false | `so.landmarks.passport_dinhhk` |
| Chùa Dư Hàng | K7 | false | `so.landmarks.passport_chuahang` |
| Cầu Bính | K4 | false | `so.landmarks.lm_binhbridge` |
| Bãi biển Đồ Sơn | DS | false | `so.landmarks.lm_doson` |
| Hải đăng Hòn Dấu | DS | false | `so.landmarks.lm_hondau` |
| Trường THPT Ngô Quyền | K1 | false | `so.landmarks.lm_thptnq` |
| Trường THCS Ngô Quyền | K1 | false | `so.landmarks.lm_thcsnq` |
| Trường THCS Trần Phú | K3 | false | `so.landmarks.lm_thcstp` |
| Đền Tam Kỳ | K3 | false | `so.landmarks.lm_dentamky` |
| Ngân hàng Nhà nước | K2 | false | `so.landmarks.lm_nhnn` |
| UBND thành phố Hải Phòng | K2 | false | `so.landmarks.lm_ubnd` |
| Rạp Tháng Tám | K1 | false | `so.landmarks.lm_rap78` |
| Nhà Kèn | K5 | false | `so.landmarks.lm_nhaken` |
| Bệnh viện Hữu nghị Việt Tiệp | K8 | false | `so.landmarks.lm_bvviettiep` |
| Biệt thự Bảo Đại | DS | false | `so.landmarks.lm_baodai` |
| Tháp Tường Long | DS | false | `so.landmarks.lm_tuonglong` |

| Fixture | OFF địa danh | ON địa danh | Opera ON |
|---|---:|---:|---|
| all-24.json | 24 | 23 | open |
| baodai.json | 0 | 1 | unseen |
| none.json | 0 | 0 | unseen |
| opera+quanhoa.json | 2 | 1 | open |
| opera+tour_quanhoa.json | 2 | 1 | open |
| quanhoa.json | 1 | 1 | open |
| tour_quanhoa.json | 1 | 1 | open |

Save đủ 24 giữ toàn bộ titles/frames OFF khi bật ON, gồm so_landmarks_24. Dấu Bảo Đại đi qua ON→OFF→ON có tiến độ 1→0→1, DTO OFF hợp lệ và hash byte kho lưu luôn `a54c7ddb10b92acf5d717e0f90e5b3a1561263f19ec874210f84e2b14093c881`. OFF ghi thêm dấu Quán Hoa vẫn giữ nguyên entry Bảo Đại. Receipt cũng được chiếu khi replay, không ghi lại receipt/entry cũ. Xem `E/save_proof.json`, hai regression save/replay trong test SOD1.

## Điểm check-in và tranh

| Điểm | x | z | ground BASE | h | y = ground + h/2 (3 dp) |
|---|---:|---:|---:|---:|---:|
| Hòn Dấu, bờ Khu 3 (b) | 12891 | 19586 | -4 | 22.7 | 7.350 |
| Bảo Đại, 12 m đông tâm trên sân đá | 11601 | 18790 | 33.859843 | 14.581 | 41.150 |
| Tường Long, tâm khu D9 | 9206 | 15833 | 10.010711 | 37.14 | 28.581 |

`node tools/v2/sod1_flagoff.mjs --places` dùng groundHeightNoDeck thật. h Bảo Đại ước tính từ basement + hai tầng + mái 30°, ghi rõ trong src. Điểm Đồ Sơn giữ nguyên place BASE, chỉ mở waiting/DS. Hòn Dấu dùng đúng tọa độ bờ theo task; chưa chứng minh đi bộ ngoài thế giới ở BASE, nơi ground hiện là -4. Không sửa terrain/world hay tạo đường lên đảo.

Bốn SVG tự vẽ từ massing D9 §7.2/§7.3: plate 720×480 và tile 480×480; 2.7–3.9 KB/tệp, không text/tspan/image/script/href, không dùng ảnh/phác theo ảnh. Briefs giữ đúng từng chữ TASK 1, VI/EN đều NFC. Text mới trong DOM đi qua contentTable → contentText → setUiText; test audit setter kiểm stack cho tên/brief/nhãn DS qua cả journal và adapter điện thoại thật. ON giữ body D6/UiText đã vẽ để adapter I1 không chép lại tên qua string model. OFF tiếp tục đường body BASE.

NEED_OWNER: so_landmarks_24 dùng threshold 23 ở ON để giữ danh hiệu save đủ 24; chính sách này được triển khai theo task, không suy thành phê duyệt riêng của chủ dự án.

NEED_OWNER: xác nhận check-in Hòn Dấu tại bờ Khu 3 (b) [12891,19586], không trên đảo; phối hợp địa hình Đồ Sơn trước khi lật wave-2.

## Gate và phạm vi

A0 PASS: đã đọc CLAUDE.md, phần KNOWLEDGE.md về tọa độ/terrain/G16, D9 §5.2/§7/§14; toàn bộ REQUIRES/REQUIRES_NOT khớp git show BASE. `E/requires.json`, `E/base_counts.json`. A1 census được ghi trước sửa: `E/census.txt`.

A2 PASS: test đầu đỏ đúng `SOD1 applySoDoson missing` (1 fail, không skip), `E/base_red.tap`; bản cuối 15/15, 0 fail/skip, cả preload và plain Node (`E/final.tap`, `E/plain.tap`). Không SyntaxError/timeout ở test mới.

A3 PASS: flag OFF identical trên detached BASE; static closure identical. A4 PASS: bảng ON 27 khóa và fixture folds/rewards, `E/on_table.json`.

A5 PASS: check_i18n_content --ci, ci_brand_grep; check_i18n_js --ci có 0 newFindings, 0 growth. `E/i18n_content.log`, `E/brand.log`, `E/i18n_js.json`. Không có tests/doson_*.test.mjs ở checkout này.

A6 danh sách bắt buộc 154 test + 12 test I1d Apps PASS 166/166, 0 fail/skip: `E/regression_final.tap`. Lỗi purity ở lượt đầu đã sửa bằng parser query thuần thay URLSearchParams trong shared; đã chạy lại nguyên danh sách.

SELECTOR_FULL_SKIPPED: fixture mới được 45 test quét tới (>40), nên selector ban đầu quyết định FULL; task cấm full suite. Dùng chính graph/reach/modes/stem của selector để lấy hợp test theo từng tệp trước chính sách FULL (564/1664), kiểm khớp selectedBeforeFull. Gọi attachment test_select --base b7f925934f9b4da9f634fa4f67edb824efaefef8 --run --no-cache --files-from E/selector_inputs.txt --concurrency 1 --test-timeout 120000: selector mở rộng thành 589/1664, full=no. `E/selection.json`, `E/selection_per_file.json`, `E/selected_run.log`. Không chạy full suite.

`TEST_SELECT pass=6852 fail=44 files=589 ms=5136432 skip=23`

Selector đã chạy đủ 589 tệp; 18 tệp đỏ được phân loại đầy đủ trong `E/regression_classification.json`: 16 tệp base/env, NX188 flaky đã chạy lại xanh 4/4 trên mỗi cây, và NX112 yêu cầu source Git sạch đã xanh 6/6 sau commit code. Không có lỗi ở test SOD1. 23 skip là fixture có sẵn; test mới 0 skip.

Lượt dl 2400 trả 124: khi hết hạn, guard ancestry/cwd từ chối signal cả nhóm, nên giữ cây tiến trình có thể xác minh và để selector hoàn tất (footer thật ở trên, 5.136.432 ms). Không signal tiến trình không có bằng chứng sở hữu. Shard server bổ sung 1800 giây bị ngắt ở nx151; toàn bộ 245 tệp server đã chạy đủ ở lượt chính. Đây là giới hạn controller được ghi nguyên trạng, không được tính là lượt selector xanh.

Các regression browser có sẵn được gọi headless như selector chọn, dùng gpulock/Metal; NXJc ở BASE và HEAD đều hết hạn chờ lease trước khi launch. Không phục hồi khóa GPU hay can thiệp job khác. Build/deploy guard test chỉ dùng stub_wrangler và --dry-run.

| Nhóm lỗi gốc | Đối chứng / kết quả cuối |
|---|---|
| FIX2FU, I1e client/server, I1a, NX07/NX75/NX86 | base/env: /proc, /work hoặc prctl/supervisor Linux; logs BASE tương ứng trong E |
| NX08/NX76, NX81 | base/env: thiếu /opt/box/game-shot.mjs hoặc không thấy allocation barrier; BASE cùng lỗi |
| NX20/G5b | base/env: số thực arm64 lệch cuối chữ số; BASE cùng diff |
| Pages build/GLB, NX83 | base/env: source-context/reference debt; NX83 chạy lại deadline gốc có cùng 1 pass/3 fail ở BASE và HEAD |
| NXJc | base/env: GPU lease busy, cả hai cây trước launch |
| NX140 | base/env: handler observation/RSS ceiling; BASE tái hiện |
| NX188 | flaky: 4 BASE + 4 HEAD rerun xanh, không đổi source |
| NX112 | pre-commit fixture yêu cầu tracked Git blobs sạch; sau commit code 6/6 xanh |

50 test I1 liên quan boot/preload cũng xanh (`E/i1_preloaded_regression.tap`). Probe riêng preloaded BASE đỏ trên BASE với 0 loader calls, xanh HEAD với variant doson/364 rows (`E/preload_base.json`, `E/preload_head.json`). Lượt audit adapter I1 đỏ trước sửa với hai untyped writes Bảo Đại (`E/i1_ui_red.tap`), final 15/15 xanh.

A7 PASS: 22 tệp thuộc write set, 0 ngoài phạm vi; Provides đủ 4, diff --check sạch. Code đã commit 21 tệp; report là tệp thứ 22. Composite SHA-256 của 21 tệp code/test/asset: `c44b565f9096e04ff2c09f65348a95606510161c01195eb4aca15e8ab99ba05b`; manifest `E/code_sha256.json`. Worktree BASE và các symlink dependency riêng đã được dọn (`E/base_removed.exit=0`).

Incidental: không có. server/**, so.js, api/rewards/places và mọi nội dung BASE ngoài write set giữ nguyên. KNOWLEDGE.md là read-only theo task; bài học được ghi trong mục SOD1 bên dưới.

## Wave-2 pages_manifest cần thêm

- `js/shared/v2/so16/doson_variant.js`
- `content/v2/so16/doson_variant.json`
- `assets/v2/d6/vista_ds/baodai.svg`
- `assets/v2/d6/vista_ds/baodai.tile.svg`
- `assets/v2/d6/vista_ds/tuonglong.svg`
- `assets/v2/d6/vista_ds/tuonglong.tile.svg`

pages_manifest hiện read-only; công việc này chỉ bàn giao danh sách, không sửa hoặc deploy.

## SOD1 (2026-11-13)

Catalog I1 nạp sẵn cần kiểm variant trước khi dùng lại; tile đã có UiText cần giữ body qua adapter. Projection phải chạy ở mọi lối trả DTO, kể cả receipt replay. Khi ghi, chỉ chuẩn hóa phần entries thuộc catalog hiện hành rồi merge vào kho gốc để dữ liệu vùng đang tắt giữ nguyên byte. Fold progressKey phải sửa cả overlay chạy sau index; alias mở tile cần ưu tiên confirmed trước pending. Pure shared code dùng parser query xác định, không dùng ambient URLSearchParams.

Self-review cuối và SHA commit: `E/self_review.md`, `E/commit.txt`.

STATUS: GO
