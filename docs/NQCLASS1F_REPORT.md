# NQCLASS1F — sửa sáu chi tiết lớp 11 theo ảnh chủ dự án

Base ghim: `a98ab89c3a75712ce3761c8d9f64d00b7a94962a`. Nhánh: `mac/NQCLASS1F`. Ngày 16/11/2026. E = `/Users/macstudio/hp-world-work/jobs-out/NQCLASS1F`.

Đã sửa đủ sáu finding của NQCLASS1F trong một vòng. Commit chính: `d398ef49aca83aa24b7d826e96a9028e4fd58d42`; ảnh chuẩn native cuối: `84da40713` + `c92b0fd19`. Kiểm tra tập trung đạt 52/0 ở cả plain và preload; sáu assertion tính năng mới đều đỏ trên đúng base. Bộ chủ dự án có sáu sheet giữ nguyên camera, ảnh trước/sau và 390 khung tương tác. Kết quả selector cuối: 4769 đạt / 16 lỗi base/env / 26 skip; 466 tệp đã chạy (một tệp Darwin do selector bỏ).

## Sáu sửa đổi

1. **Trần gần trắng:** màu JSON đã đúng, nhưng mặt trần quay xuống nhận màu ground xanh của HemisphereLight ở Lambert/Standard. Cube môi trường của kit tại T≥2 còn nhân màu vào Basic khi reflectivity mặc định. Chỉ batch trần dùng diffuse trung tính qua lớp kit `emissive` (MeshBasicMaterial, toneMapped=false), reflectivity=0; vẫn giữ lưới ô 0,6 m. Không đổi đèn, fog, tone chung hay vật liệu tường/sàn để chữa màu trần. Kết quả JPEG là `#e6e5e1`, lệch mục tiêu `#e6e5e2` một bước blue do nén.
2. **Biển hành lang:** canvas alpha-test 1024×512 vẽ outline sách mở/cuộn banner navy `#18245b`, nền/viền vàng `#e4bb61`, ngòi bút giản lược, vòng + “100” + “năm” phía trên phải. Ba dòng VI giữ đúng “PHÒNG HỌC MANG DANH” / “THIẾU TƯỚNG” / “HOÀNG THẾ THIỆN”; chữ đỏ sẫm `#861820` trên vàng đạt 5,35:1, vàng trên navy 8,03:1. Có EN từ bảng content. Biển treo cao, tâm y=2,45 m; backing chữ nhật nâu đã bỏ, chỉ còn chốt gắn nhỏ khuất sau hình sách. Không lấy pixel ảnh, không tái tạo chi tiết huy hiệu không thấy rõ; quyền `corridor_plaque_room11` theo LOGO_PERMISSION đính kèm.
3. **Hành lang cạnh lớp:** nền kem đơn sắc `#eee7d5`, texture chỉ có mạch gạch, repeat mỗi 0,6 m. Hai opening phía lớp 11 có cửa đôi xanh cao, vòm, kính và panel viền ngọc lam `#37989c` dựng bằng box/cyl kit; mở phần tường tương ứng để vòm thấy được. Link `to_lop_hoc`, collider, entry và mọi tuyến đi giữ nguyên. Phần floor/cửa trong hanh_lang.js được ủy quyền trực tiếp bởi NQCLASS1F mục 3, bổ sung giới hạn plaque/link của spec cũ.
4. **Bình nước:** thân trắng đặc `#f3f3ee`, mảng trên đen `#171b1c`, vòi đỏ `#b51f29` và xanh `#1667b5`, không nhãn/bình cyan trong suốt. Batch trung tính riêng, reflectivity=0; công tắc đèn không làm đổi màu vỏ bình.
5. **Bảng:** T≥2 hiện tám lời mới nhất ở hai hàng, dùng 68% chiều cao khi nội dung vừa; phần dưới để xanh trống. Nội dung dài vẫn có fallback tám thẻ toàn chiều cao để không cắt chữ. Giữ canvas 1536×512 / 3072×1024, font body 37 / 48 px và floors C1 ≥8,5 / ≥5,5 px trên phone 390 px. T<2 vẫn sáu thẻ, fallback ba.
6. **Đầu bàn cánh bướm:** thay khối tai vuông bằng lobe ellipse bo tròn và khe giữa là hình học thật; ván 24 mm. Vẫn sáu bàn desk_bow dùng InstancedMesh, box/cyl kit và chi tiết theo tier, không thêm primitive hay allocation vào tick.

## Pixel trần trước → sau

Đo median 9×9 trên JPEG nguồn 1448×1086, tọa độ tính từ góc trái trên. Cùng camera, ánh sáng và pixel trước/sau; raycast xác nhận hit trần, tường hoặc sàn, không chọn nhầm đèn/đồ vật. Nguồn: `E/ceiling-pixels.json`, `E/before/*`, `E/owner/*`.

| Sheet | Tier | Pixel nguồn | Trần trước → sau |
|---|---|---|---|
| C_N049 | T1 | (784, 136) | `#778379` → `#e6e5e1` |
| C_N050 | T1 | (808, 136) | `#798379` → `#e6e5e1` |
| C_N049 | T3 | (784, 136) | `#758177` → `#e6e5e1` |
| C_N050 | T3 | (808, 136) | `#778177` → `#e6e5e1` |

Mẫu kiểm soát tường/sàn không đổi; vì vậy sửa trần không làm bạc màu hai bề mặt này tại các điểm đo:

| Mẫu | Trước → sau |
|---|---|
| N049 / T1 / wall | `#a78a50` → `#a78a50` |
| N049 / T1 / floor | `#c5b697` → `#c5b697` |
| N050 / T1 / wall | `#c39e5a` → `#c39e5a` |
| N050 / T1 / floor | `#c4b597` → `#c4b597` |
| N049 / T3 / wall | `#a6894f` → `#a6894f` |
| N049 / T3 / floor | `#c6b798` → `#c6b798` |
| N050 / T3 / wall | `#c19e5c` → `#c19e5c` |
| N050 / T3 / floor | `#c1b296` → `#c1b296` |

## Ngân sách C3 và GPU native

Mọi lượt GPU qua `tools/qa/gpulock.mjs`, ANGLE Metal: `Apple M5 Ultra`; ghi `__hp.tier` và `__hp.gpu` trong before/after-budgets.json, owner/capture.json và goldens-final/shots/*.json. Không dùng renderer phần mềm. Đây là stats của cell lớp, đo cùng cảnh trước/sau; texture bytes ước lượng RGBA8 của các texture duy nhất ở mức cơ sở (cube kit 1×1: 24 bytes), không gồm mip/overhead driver.

| Tier | Draw calls trước → sau | Triangles trước → sau | Texture bytes trước → sau | C3 tối đa calls / tris |
|---|---|---|---|---|
| T0 | 21 → 22 | 8574 → 8886 | 7405568 → 7405568 | 28 / 9600 |
| T1 | 21 → 22 | 9958 → 10550 | 7405568 → 7405568 | 43 / 16000 |
| T2 | 22 → 23 | 12350 → 13078 | 29425712 → 29425712 | 58 / 28000 |
| T3 | 22 → 23 | 12870 → 13878 | 29425712 → 29425712 | 78 / 40000 |

Hành lang sau sửa T0/T1/T2/T3: 19/19/19/19 calls và 4750/4862/7818/7930 tris; trước là 18 calls và 3370/3482/5862/5974 tris. Gate cứng của nq02_rooms giữ nguyên. Native installation có actor/HUD: bốn variant t1/t2/t3/m1 × hai phòng đều pass; frameP50 15,0–16,6 ms trong 30 adopted room renders mỗi shot. Đây là mẫu phòng, không phải chứng nhận FPS toàn thành phố. `E/goldens-final/summary.json`: expected=8, actual=8, pass=true, boots=4, findings=[].

## Kiểm tra và đối chứng base

| Gate / bằng chứng E | Kết quả |
|---|---|
| nqclass1f + nqclass1 + nq02_rooms + nq02_readability + nq02_blackboard + nq14_tour; focused-final-plain/preload.log | 52 đạt / 0 lỗi / 0 skip mỗi chế độ |
| Test mới nqclass1f trên pinned base; regression-base-plain/preload.log | 1 đạt / 6 lỗi mỗi chế độ: đúng sáu sửa đổi chưa có ở base; ca routes giữ nguyên đạt |
| Toàn tests/nq/** và tests/nq*; nq-plain/preload.log | 713 ca; 702 đạt / 1 lỗi / 10 skip mỗi chế độ; lỗi pin cờ đã có ở base, chi tiết dưới |
| nq14_tour sau refresh ảnh cuối; golden-final-test-plain/preload.log | 12 đạt / 0 lỗi mỗi chế độ, đủ manifest 48 ảnh đúng byte |
| validateCell / validateLinks / walk grid | Lớp và hành lang errors=[]; reciprocal link và mọi approach/route đạt. Toàn đồ thị còn đúng base finding `nq_hoi_truong:mc_spot: unreachable point` ngoài phạm vi; test cũ đã ghi rõ |
| check_i18n_content --ci; i18n-content-final.log | exit 0; 407 files, 167 findings baseline đã duyệt |
| check_i18n_js --ci; i18n-js-final.log | exit 0; 9036 strict findings baseline, không thêm finding |
| ci_brand_grep; brand-final.log | exit 0; content 0 hits |
| planBuild HEAD phocang + default; plan-build-final.log / plan-build.json | cả hai errors=[] |
| waterbfs.log | cả năm đích tới được; ảnh debug cuối ghi trong E |
| diag.log + diag-base.log / diag-compare.json | cùng bảy lỗi 404 resource ngoài checkout trên HEAD và base; bất biến gameplay/giao thông sạch, không có lỗi mới |

Test mới tự import register ở câu lệnh đầu, mọi import repo là dynamic. Base checkout detached trong `E/base`; chỉ chép test mới để đối chứng, không thay source/content base. Body floors, hard budgets, disposal, i18n/brand checkers và ASSETS_SHA không sửa.

Pin cờ `tests/nq/nqflagfix.test.mjs:56` đòi 15275 tris nhưng thực tế 15283 ở cả HEAD và base, plain/preload; `nqflagfix-base-plain/preload.log` đều 6 đạt/1 lỗi. Phân loại base, không sửa assertion tính năng ngoài phạm vi.

## Selector

Lệnh đã chạy với HPW_NO_DEPLOY=1, HPW_DEBUG_DIR=E và timeout 95 phút (không chạy full suite):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a98ab89c3a75712ce3761c8d9f64d00b7a94962a --run
TEST_SELECT_INFO base=a98ab89c3a75712ce3761c8d9f64d00b7a94962a changed=20 selected=467/1910 full=no graph_ms=535 parsed=5440 reparsed=1
TEST_SELECT pass=4769 fail=16 files=466 ms=3211352 skip=26
```

`E/test-select.log` là log đầy đủ; lệnh exit 1 vì 16 lỗi base/env. `E/selector-result.json` đối chiếu đủ 16 tên ca, thông báo lỗi và actual/expected với base, mọi cặp đều khớp. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` thuộc base/env theo runner Mac; Linux CI chạy lại. Các test browser hiện có nếu selector chọn được chạy headless; không bỏ vì điều kiện Node của gate mới. Không có SELECTOR_FULL, không dùng ngoại lệ FULL_SKIPPED. Tính lại plan sau commit ảnh cuối vẫn changed=20, selected=467, full=false, added=[]/removed=[]; `selector-final-plan.json` và `selector-plan-diff.json`. nq14_tour được chạy lại cả hai chế độ sau đổi byte ảnh cuối. Plan sau thêm báo cáo (`selector-with-report.json`) vẫn 467 tệp, delta=0.

Các lỗi selector được đối chứng trên đúng base ghim, cùng Mac; không sửa các file ngoài phạm vi để làm xanh:

| Tệp / số lỗi HEAD | Phân loại và đối chứng |
|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` / 4 | base/env: `prctl` không có trên Darwin; selector-base-nx86.log tái hiện đủ bốn |
| `tests/v2/i1e_activation.test.mjs:153` / 1 | base/env: ENOENT scandir `/proc`; selector-base-i1e.log tái hiện đúng ca |
| `tests/v2/nx07_migration_scope.test.mjs` / 2; `nx75_migration_fixture_lifetime.test.mjs` / 4 | base/env: supervisor chỉ hỗ trợ Linux, `/proc` và subreaper; selector-base-linux-final.log có 3 đạt/6 lỗi, đúng sáu lỗi HEAD |
| `tests/pages/build_pages.test.mjs:263` / 1 | base/env: `assets/art/cde/D_portrait_man_ga.webp` 10650 ≠ 42648 bytes ở cả hai checkout; selector-base-pages.log |
| `server/test/i1a_economy.test.js:51` / 1 | base/env: mkdtemp `/work/i1a-restart-XXXXXX` ENOENT; selector-base-server.log |
| `server/test/i1e_internal.test.js:31` / 1 | base/env: đọc `/proc/self/task/<pid>/children` ENOENT; cùng log base |
| `server/test/nx140_gateway_seq_fuzz.test.js:18` và `:33` / 2 | base/env: `minimizedReplay.verified` false ≠ true ở cả hai ca fault injection; selector-base-nx140.log tái hiện |

NX140 base còn thêm một lỗi `child-rss-ceiling` ở ca seeded sequences; ca đó đạt trong selector HEAD. Không gán lỗi base-only này cho HEAD hoặc đổi giới hạn RSS. Lượt base đầu của NX07 thiếu server/node_modules, có thêm một lỗi import; đã nối đúng thư viện cài sẵn và chạy lại ra đúng 3 đạt/6 lỗi như HEAD, dùng log **-final**. Không cài hoặc tải package.

I1e fixture trên HEAD và base không tự dọn vì `/proc` vắng. Chỉ dừng hai descendant fixture của từng lệnh do phiên này tạo; ngay trước mỗi signal đã xác minh ancestry đến root shell/timeout của phiên và cwd nằm trong worktree/E. Audit: owned-fixture-stop-audit.json và base-i1e-fixture-stop-audit.json. Không signal job khác, không giải phóng port hay dọn scratch của job khác.

## Bộ chủ dự án và tự kiểm

`E/owner/C_N047.jpg` … `C_N052.jpg`: 2172×650, ảnh chủ dự án | game T3 | game T1; 12 JPEG nguồn 1448×1086. `E/owner/C_truoc_sau.jpg` có sáu hàng crop trước/sau. `C_tom_tat.txt` có chín dòng tiếng Việt. Đã mở đủ sáu sheet đối chiếu ảnh, ảnh trước/sau, 13 contact sheet phủ mọi khung 00000–00389 và ba khung toàn cỡ để kiểm form viết, cốc và thẻ ngăn bàn; `E/visual-self-check.json` ghi nhận.

Giữ nguyên chính xác bảy tham số fitted camera từ bộ NQCLASS1, không fit lại hoặc warp. `owner_fits.json` và `owner-integrity.json` kiểm đối chiếu từng camera.

| Ảnh | Ties | RMS px trên 1448×1086 | Eye m |
|---|---|---|---|
| N047 | 4 | 55.49 | 1.400 |
| N048 | 4 | 21.11 | 1.400 |
| N049 | 8 | 39.66 | 1.400 |
| N050 | 4 | 4.22 | 1.409 |
| N051 | 6 | 26.63 | 1.839 |
| N052 | 4 | 15.09 | 1.400 |

RMS trên là hiệu chuẩn cũ. N047 còn residual lớn nhất; N052 dùng bounds biển cũ nên sau khi sửa shape/độ cao, mốc đó không còn mô tả bounds mới. Giữ camera theo yêu cầu, không che sai khác bằng fit mới. Mô hình vẫn là hình học thủ tục cách điệu; không tuyên bố trùng từng pixel ảnh.

`E/owner/C_tuong_tac/`: 390 JPEG liên tiếp, 15 fps, 1280×720, q85, 26 giây. Installation/controller/room/actions thật; qua link cửa lớp từ hành lang, sit, stand (assert riêng), quạt, đèn, chớp cửa, gửi lời tri ân, TV, uống nước và ngăn bàn. Chín hành động trong ledger đều moved=true/ok=true, stand riêng đạt; page errors=[]. QA walkTo đưa actor tới approach trước mỗi action. Chỉ đoạn uống nước 320–354 dùng camera mắt 1,6 m để thấy cốc thật trên tay; metadata ghi rõ. Trang chụp riêng dùng stylesheet token của app và tắt caption khi form bảng đang mở để không đè tiêu đề.

`E/owner-integrity.json` giải mã đủ 410 JPEG, xác nhận kích thước, số thứ tự liên tục, SHA-256 từng ảnh và sáu camera giữ nguyên. 13 contact review phủ đủ 390 khung; có contact tổng 12 mốc để xem nhanh.

Native owner/golden dùng scoped host gọi createInstallation thật với procedural actor fallback có sẵn. Checkout này vẫn thiếu binary N1/clip như giới hạn NQCLASS1 đã ghi; không nhận là full-city/N1 tour hoặc âm thanh đã đạt. Không thêm asset thay thế. Diag trên pinned base và HEAD cùng lỗi 404. Shot/crop/font/UI/budget gates của tour vẫn được giữ trong adapter E; source tool không đổi.

## Test oracles updated

Các thay đổi dưới đây pin lại đúng hành vi chủ dự án yêu cầu; không giảm gate đọc chữ hoặc ngân sách. Mọi file đều thuộc WRITE_SET, không cần ngoại lệ oracle ngoài phạm vi.

| File:line | Trước → sau | Quyết định |
|---|---|---|
| `tests/nq/nq02_blackboard.test.mjs:56` | tên ca “twelve high” → “eight high” | NQCLASS1F mục 5 |
| `tests/nq/nq02_blackboard.test.mjs:70` | high-tier visibleCount 12 → 8; low-tier vẫn 6, checks newest/full text/disposal giữ | NQCLASS1F mục 5; C1 giữ floors |
| `tests/nq/nq02_readability.test.mjs:156` | hành lang [[18,3370],[18,3482],[18,5862],[18,5974]] → [[19,4750],[19,4862],[19,7818],[19,7930]]; lớp [[21,8574],[21,9958],[22,12350],[22,12870]] → [[22,8886],[22,10550],[23,13078],[23,13878]] | NQCLASS1F mục 1–4,6; C3 hard limits không đổi |
| `tests/nq/goldens/m1/nq_hanh_lang.png`; manifest:14 | 16770 → 16094 bytes; SHA-256 `64779631149d` → `a43951883cc1` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/m1/nq_lop_hoc.png`; manifest:36 | 25716 → 25712 bytes; SHA-256 `34f9390ace63` → `43aec47279c2` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/t1/nq_hanh_lang.png`; manifest:146 | 18273 → 17798 bytes; SHA-256 `d4a27299131b` → `e305b57dff40` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/t1/nq_lop_hoc.png`; manifest:168 | 28566 → 28577 bytes; SHA-256 `ee9b45a2c400` → `3e215009f07a` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/t2/nq_hanh_lang.png`; manifest:278 | 18127 → 17510 bytes; SHA-256 `93af338bc649` → `c6a7f183b284` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/t2/nq_lop_hoc.png`; manifest:300 | 29139 → 28862 bytes; SHA-256 `07f6a65f6b9f` → `4eb54a6b055e` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/t3/nq_hanh_lang.png`; manifest:410 | 18125 → 17511 bytes; SHA-256 `8c24574353c6` → `6a32c27e6782` | NQCLASS1 C6 + NQCLASS1F 1–6 |
| `tests/nq/goldens/t3/nq_lop_hoc.png`; manifest:432 | 29126 → 28873 bytes; SHA-256 `a1dd14a56922` → `8f1ed6673fb8` | NQCLASS1 C6 + NQCLASS1F 1–6 |

Manifest chỉ đổi sha256/bytes của đúng tám entry. Mọi assetsSha lịch sử vẫn `0120be106238e95d8db230ce960061a1defa15ec` theo C6/nq14_tour; không dùng metadata ghim này để nhận capture đã chạy bộ asset lịch sử. Full SHA trước/sau có ở `E/golden-refresh.json`.

## Phạm vi và Incidental

Sửa builder/content lớp + hành lang, hai canvas, ba test NQ (hai pin cũ + một regression mới), tám golden hiện có/manifest, mục NQCLASS1 của KNOWLEDGE và báo cáo yêu cầu. Không thêm file ảnh/GLB phát hành mới. Incidental ngoài WRITE_SET: không có. Không push, deploy, release, repin hoặc restart dịch vụ; chỉ commit nhánh của job.

STATUS: GO
