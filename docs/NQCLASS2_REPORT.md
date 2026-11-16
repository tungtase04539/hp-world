# NQCLASS2 — Ảnh trường và bảng Hoàng Thế Thiện

Ngày 16/11/2026. Nhánh `mac/NQCLASS2`; base ghim `2d971731e5d553a2c8fa40e8f2f037a32c7eae5b`. Implementation và các build kiểm ở `b6717e9eb` (sáu commit tiếng Việt kể từ base); commit báo cáo bổ sung mô tả kiểm ảnh chính xác hơn trong provenance, không đổi byte JPEG. E = `/Users/macstudio/hp-world-work/jobs-out/NQCLASS2`.

Đã thay toàn bộ 10 tranh thủ tục chung ở tường sau lớp 11: tám khung ảnh trường và hai bảng thông tin danh nhân. Code, regression mới, disposal và ngân sách đều đạt. **Owner package chưa đủ điều kiện chốt**: MAC_ATTACH không có ảnh N049 hoặc bảy tham số camera đã fit của NQCLASS1. Sheet tường ảnh hiện có ghi rõ đây là góc tạm và cột ảnh N049 còn thiếu.

## Inventory và nội dung cuối

`E/frames.json` kiểm kê trên đúng base, gồm room/id/kích thước/nội dung cũ và replacement. Trường `placeholder` mô tả base, không phải trạng thái sau sửa.

| Phòng / loại | Kiểm kê và xử lý |
|---|---|
| Lớp 11, `gallery_00`…`gallery_09` | 10 khung gỗ ngoài 0,34 × 0,44 m, mặt ảnh 0,29 × 0,39 m; đã điền kín nội dung |
| `gallery_00`, `gallery_04` | N062 toàn cảnh nhà trường |
| `gallery_01`, `gallery_05` | N062 góc cửa sổ |
| `gallery_02`, `gallery_06` | N062 cửa tầng dưới |
| `gallery_03`, `gallery_07` | N062 mái hiên |
| `gallery_08` | Bảng thông tin Hoàng Thế Thiện trên giấy kem |
| `gallery_09`, liền cạnh bảng chính | `namesakePhoto: null`, hiện vẽ cùng kiểu bảng thông tin đầy đủ; chờ ảnh được phép sử dụng |
| Lớp 11, các mặt có khung khác | Giữ chân dung Hồ Chí Minh đã được NQCLASS1 cho phép (0,40 × 0,55 m) và bảng Góc học tập. Hai mặt đồng hồ vẫn hoạt động; ô tròn 0,27 m là đồng hồ, không phải emblem trống |
| Hành lang | Hai bảng thông báo có nội dung tự viết và một dedication plaque mang tên Hoàng Thế Thiện; giữ nguyên, không có khung ảnh placeholder |
| Phòng truyền thống | Giữ đủ 15 mốc lịch sử trên 12 panel, ba bảng thông tin tên danh nhân/nguồn/lời tri ân; inventory liệt kê từng nội dung hiện có |
| Hội trường | Không có khung ảnh: sáu cửa sổ kính có khung và hai cửa đi là kiến trúc; không thay chúng bằng ảnh |

## Ảnh, bản quyền và đóng gói

Chỉ phát hành `assets/nq/school_photos/N062.jpg`, từ `N062_original_nopeople.jpg` trong MAC_ATTACH (ảnh chủ dự án tự chụp ngày 14/11/2026). Crop gốc `[595, 0, 1487, 1200]` theo `[left, top, right, bottom]`, rồi xuất 380 × 512 px, JPEG q80, **34.306 byte**, bỏ EXIF/GPS/IPTC. SHA-256 `979212fc12137ee65198bdbd094cd4343c28705448946fb4c7e4e0997076a6b0`. `PROVENANCE.json` ghi nguồn/crop/kích thước/chất lượng/quyền dùng và hash.

Đã mở crop cuối và kiểm bốn góc cắt trên khung: chỉ có nhà trường, cửa sổ, mái, cửa và hiên; không thấy người, brand đọc được, biển số hoặc slogan. Banner ở phần trái ảnh gốc nằm ngoài crop. Giữ màu nguyên gốc, dùng cover-crop đúng tỷ lệ; không kéo giãn. Bốn crop chuẩn hóa lần lượt là `[0,0,1,1]`, `[0,.2,.6,.6]`, `[0,.43,.57,.57]`, `[.42,.18,.58,.58]`.

Dùng một JPEG với bốn góc cắt để tuân thủ đúng **một include row** và ngoại lệ raster theo tên tệp của build checker hiện hành. Manifest thêm đúng một row N062; hai slice test chỉ trừ đúng row này, và PHOTO_OK thêm đúng tên JPEG. Không sửa build checker, source-text classifier hay sign baseline. `planBuild` và build thật cho cả default/phocang đều `errors=[]`; JPEG có trong cả `E/dist-default-final` và `E/dist-phocang-final`, byte/hash khớp tệp nguồn (`E/build-delivery.json`). PROVENANCE ở repo để audit, không phát hành vào dist.

## Bảng danh nhân và vòng đời atlas

Nội dung vi/en nằm trong `content/nq/rooms/lop_hoc.json:139`, đăng ký bằng `contentTable`, lấy bằng `contentText`, wrap bằng `uiWrap` và vẽ qua `drawUiText`:

- “Thiếu tướng Hoàng Thế Thiện (1922–1995)” / “Major General Hoàng Thế Thiện (1922–1995)”;
- “Tên khai sinh Lưu Văn Thi; lớn lên ở Hải Phòng” / “Born Lưu Văn Thi; grew up in Hải Phòng”;
- “Anh hùng Lực lượng vũ trang nhân dân” / “Hero of the People’s Armed Forces”.

Không dùng ảnh web hoặc tác phẩm chưa có quyền. Ngôi sao/ribbon là các đa giác và hình chữ nhật tự vẽ, không sao chép quân hiệu. Hai bảng đều có đủ nội dung; slot dự phòng không hiện một nền trống.

Giữ atlas 4 × 4 và kích thước 1024/2048 như base. Một `Image` ảnh trường (ngoài Image chân dung cũ), chỉ tạo khi `typeof Image === 'function'`; vẽ vào bốn tile có sẵn, không tạo Three texture riêng và không nối Image vào `ready`. Tracker sở hữu bộ dọn Image; dispose xóa handler/src và reference, callback muộn có guard. Test thực thi cả callback đã giữ trước disposal để bắt repaint/leak.

## Ngân sách không đổi

Các số kit trước và sau khớp từng giá trị (`E/budgets-base.json`, `E/budgets-after.json`):

| TIER | Calls trước → sau | Tris trước → sau | Texture cấp phát | Texture byte ước tính | C3 hard gate calls / tris |
|---|---:|---:|---:|---:|---:|
| T0 | 22 → 22 | 8.886 → 8.886 | 3 → 3 | 7.405.568 → 7.405.568 | 28 / 9.600 |
| T1 | 22 → 22 | 10.550 → 10.550 | 3 → 3 | 7.405.568 → 7.405.568 | 43 / 16.000 |
| T2 | 23 → 23 | 13.078 → 13.078 | 17 → 17 | 29.425.712 → 29.425.712 | 58 / 28.000 |
| T3 | 23 → 23 | 13.878 → 13.878 | 17 → 17 | 29.425.712 → 29.425.712 | 78 / 40.000 |

Capture GPU thật dùng trang riêng cho mỗi base/candidate/tier, dưới `tools/qa/gpulock.mjs`: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Cùng góc tường sau: calls **21/21/23/23**, triangles **8790/10454/13498/14298**, texture resident **3/3/9/9**, đều bằng base. Texture resident chỉ tính các texture đã upload trong góc chụp; cột kit tính toàn phòng. Không đổi C3 hoặc gate `nq02_rooms`.

## Kiểm thử

- Bộ cuối chạy **plain và preload, mỗi lượt 59 đạt / 0 lỗi / 0 bỏ qua**: nqclass2, nqclass1, nqclass1f, nq02_rooms, nq02_readability, nq02_blackboard, nq14_tour. Bao gồm validateCell/validateLinks, toàn bộ texture-count/disposal của nq02_rooms và interaction của NQCLASS1. Logs `E/focused-delivery-{plain,preload}.log`. Sau chỉnh câu mô tả provenance, chạy lại ca JPEG/provenance đạt 1/0 ở mỗi chế độ (`E/provenance-final-{plain,preload}.log`).
- Test mới có bảy ca: từng frame/UV, JPEG/provenance/metadata, hai ngôn ngữ, load/cover/dispose, geometry/atlas/texture budget, nội dung phòng truyền thống và Pages plan/dist. Statement đầu tự load register, repo imports đều dynamic. Ba primary assertions chạy lại bằng test bytes cuối trên detached base đều **0 đạt / 3 lỗi**, cả plain và preload, vì base thiếu gallery assignments/JPEG/bảng danh nhân (`E/regression-base-{plain,preload}.log`).
- Hai oracle manifest bị bảo vệ đạt 2/0 (`E/manifest-oracles.log`). i18n content exit 0: 408 tệp, 167 finding baseline; i18n JS exit 0: 9.036 finding baseline. Brand exit 0, zero hits, content scan 50 tệp. Không sửa baseline để làm xanh.
- `tools/check_assets.mjs` exit 0, đủ cặp asset; không đổi ASSETS_SHA. Water BFS đạt cả năm đích. `tools/diag.mjs` Metal chạy cho base và candidate đều exit 1 với cùng bảy resource 404 có sẵn ở checkout (`E/diag-{base,candidate}.log`); không có chênh lệch do JPEG mới.
- Native room capture không có page error; ảnh N062 load thành công ở mọi tier. Tiếng click `/assets/audio/sfx/sfx-button.ogg` thiếu trên cả base và candidate khi bật đèn; không liên quan nội dung khung.

## Selector và phân loại lỗi

Đã chạy `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2d971731e5d553a2c8fa40e8f2f037a32c7eae5b --run --test-timeout 600000`, bọc `timeout 5700` (95 phút), với `--import E/selector_force_exit.mjs`. Preload này chỉ thêm `--test-force-exit` vào các tiến trình `node --test` của selector để thoát fixture giữ event loop; giữ grouping, semaphore, reporters và thứ tự nguyên bản. Không thay test bodies hoặc bỏ test browser. Test browser do selector chọn chạy headless; GPU native dùng gpulock/Metal theo preamble.

```text
TEST_SELECT_INFO base=2d971731e5d553a2c8fa40e8f2f037a32c7eae5b changed=15 selected=525/1912 full=no graph_ms=534 parsed=5443 reparsed=0
TEST_SELECT pass=5139 fail=29 files=524 ms=3270517 skip=35
```

Plan chốt gồm cả report: 13 tệp đổi, chọn 525/1912, `full=no`, thêm/bớt **0 test** so với tập đã chạy (`E/selector-final-plan.json`, `E/selector-final-delta.json`); không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo host rule, CI Linux chạy lại. Logs/plan/delta tại E.

| Selector file / ca lỗi | Phân loại và đối chứng |
|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` / 4 | base/env: cùng pool/supervisor assertions, base 2 đạt / 4 lỗi (`selector-base-nx86.log`); supervisor fixture yêu cầu Linux |
| `tests/v2/i1e_activation.test.mjs` / 1 | base/env: detached-grandchild cleanup đọc `/proc`; base cũng 10 đạt / 1 lỗi (`selector-base-preload-i1e.log`) |
| `tests/v2/nx07_migration_scope.test.mjs` / 2 | base/env: hai target yêu cầu Linux supervisor; base cùng dependencies đạt 1 / lỗi 2 (`selector-base-nx07-linked.log`) |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` / 4 | base/env: cùng lifetime/supervisor refusals, base 2 đạt / 4 lỗi (`selector-base-preload-nx75.log`) |
| `tests/pages/build_pages.test.mjs` / 1 | base/env: assertion cũ `D_portrait_man_ga.webp`, byte thực 10650 so với pin 42648. Base 33 đạt / 1 lỗi đúng assertion này (`selector-base-build-pages.log`); JPEG N062 mới build và byte-compare đều đạt |
| `tests/pages/cifix102_school_metadata.test.mjs`, `cifix111_rgclean3c_integration`, `cifix112_registered_school_oracles`, `cifix76_rg4a_oracles`, `cifix78_rg4e_policy` | OWN-FIXED: ENOBUFS do dist tạm của test mới; toàn bộ năm file đạt khi chạy lại sau sửa (`selector-affected-retry.log`) |
| `tests/pages/rgclean3g_slice.test.mjs` / 2 cancelled | base/env: cùng “Promise resolution is still pending but the event loop has already resolved”, base cũng cancelled đúng hai ca (`selector-base-rgclean3g.log`) |
| `tests/nq/nqname_identity.test.mjs` / 2 cancelled | base/env: cùng hai ca Promise/event-loop cancelled trên current và base (`selector-{candidate,base}-nqname.log`); không sửa identity |
| `tests/qa/nx265_d13_evidence.test.mjs` / 1 | Transient shared-host timeout 20 s trong selector; chạy lại toàn file current **64/0**, base **64/0** (`selector-{candidate,base}-nx265.log`) |
| `server/test/i1a_economy.test.js` / 1 | base/env: cả current/base không có Linux path `/work/i1a-restart-*`; base 6 đạt / 1 lỗi (`selector-base-i1a-economy.log`) |
| `server/test/i1e_internal.test.js` / 1 | base/env: cả current/base không có `/proc/self/task/<pid>/children`; base 6 đạt / 1 lỗi (`selector-base-i1e-internal.log`) |
| `server/test/nx140_gateway_seq_fuzz.test.js` / 3 | base/env: current và base đều 0 đạt / 3 lỗi: hai assertion minimized replay và `child-rss-ceiling` ở resource-baseline (`selector-{candidate,base}-nx140.log`). Không đổi server, fuzz harness hoặc memory threshold |

Detached base không đổi production source; chỉ chép regression mới để chứng minh fail-on-base và nối đúng dependencies có sẵn của checkout vào `base/server/node_modules` để đối chứng server công bằng. Không cài/fetch dependency. Các lần đối chứng sớm chưa nối dependencies có thêm một lỗi thiếu pglite; bảng dùng lượt `nx07-linked` cuối.

Lỗi tự gây `git ENOBUFS` ở lượt selector đầu: test build mới đã tạo dist tạm trong checkout, làm các census đọc danh sách untracked quá lớn. Đã sửa tại `b6717e9eb`: scratch dùng HPW_DEBUG_DIR (E trong các lệnh của job) hoặc tmpdir, dọn đúng directory sở hữu bằng finally. Chạy lại đủ bảy file bị ảnh hưởng: **57 đạt / 1 lỗi cũ / 2 cancelled cũ**, không còn ENOBUFS; các file CIFIX102/111/112/76/78 đều xanh. Lỗi còn lại là build_pages và rgclean3g đã đối chứng base. Helper dựng hai dist liên tiếp từng chạm heap V8 mặc định; tách target sang process mới và kiểm byte dist cuối, không đổi production hoặc tăng budget.

## Test oracles updated

Không dùng ngoại lệ sửa assertion ngoài WRITE_SET. Các sửa oracle được task cho phép:

| File:line | Trước → sau | Căn cứ |
|---|---|---|
| `tests/nq/nqclass1.test.mjs:123` | Một Image chân dung → đúng một chân dung + một ảnh trường; lưu callback trước dispose rồi gọi cả hai → atlas vẫn không đổi | Owner NQCLASS2: thêm ảnh trường, cleanup theo room tracker; NQCLASS1 C2 giữ chân dung |
| `tests/pages/rgclean3b_slice.test.mjs:338` | Không có ngoại lệ N062 → đúng một regex khớp row N062 và vị trí trước nhahat_portrait | Task cho phép một exact subtraction regex; mọi protected byte khác vẫn ghim |
| `tests/pages/rgclean3d_slice.test.mjs:224` | Tương tự → cùng regex exact N062 | Cùng quyết định owner |
| `tests/pages/build_pages.test.mjs:223` | PHOTO_OK chỉ có nhahat_portrait → thêm đúng N062.jpg | Task cho phép build allow-list entry cạnh portrait; không mở rộng thư mục |

## Incidental

Không có sửa census/registry/snapshot ngoài WRITE_SET. Mọi thay đổi code và test nằm trong WRITE_SET; KNOWLEDGE thêm một bullet trong phần NQ interior.

## Owner package và đầu vào còn thiếu

Đã mở trực tiếp hai JPEG cuối, crop nguồn và capture vi/en (`E/visual-self-check.json`):

- `E/owner/K_tuong_anh.jpg`: 2172 × 740, cột ảnh N049 thiếu được ghi rõ, hai cột Metal T3/T1 từ góc tạm `[6.65,1.4,.8] → [2.9,1.9,7.45]`, horizontal FOV 93°. **Không tuyên bố đây là camera N049 đã fit.**
- `E/owner/K_can_canh.jpg`: 2172 × 1012, bốn khung ảnh và hai bảng thông tin, hai cột T3/T1; chữ Việt qua HTML, không SVG text. Capture dùng production room builder, không tuyên bố full-city/N1.
- `E/owner/K_tom_tat.txt`: đúng tám dòng tiếng Việt; mô tả ảnh, bảng và slot dự phòng. Raw ảnh/atlas và ledger native tại `E/native/`, `E/native-capture.json`.

Báo cáo NQCLASS1 trong MAC_ATTACH chỉ cho N049: tám ties, RMS 39,66 px, eye 1,4 m; không có camera position/target/FOV/roll hay pixel ảnh. Tìm trong worktree cũng chỉ có report NQCLASS1/NQCLASS1F, không có N049/capture.json. Cần bổ sung ảnh N049 và record camera fit NQCLASS1 để thay cột thiếu và chụp lại đúng pose yêu cầu. MAC HOST RULES giới hạn đọc vào worktree và đúng các attachment đã cấp; không tự đọc thư mục job NQCLASS1 khác ngoài danh sách đó.

Không push/deploy/release/restart/repin, không child agent, không đọc credential hoặc auth home, không gửi tín hiệu thủ công cho process. Lệnh dài có timeout; GPU chỉ dưới gpulock. Hai bản report trong docs và E có nội dung giống nhau.

STATUS: NO-GO: thiếu ảnh N049 và camera fit NQCLASS1 để hoàn tất owner package bắt buộc
