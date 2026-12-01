# G9FUFU — Fleet phone, kiểm thử và T3

Follow-up G9FUFUFUFU: runner `tools/qa/g9_phone_smoke.mjs` đã chuyển vào `tools/qa/g9_phone.mjs`; CLI và test hiện chạy cả state journey lẫn shell/replay, cùng yêu cầu `CHROME_PATH`. Các lệnh/kết quả bên dưới là lịch sử G9FUFU; lệnh host hiện hành ở `docs/G9FU_GPU.md`.

Base hộp: `52d951f` (`base`), snapshot noibo được giao, sạch khi bắt đầu. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước các tệp khác. Phụ thuộc PGlite có sẵn ở `server/node_modules`; Playwright/Chromium có sẵn toàn cục. Không cài gói, không push.

## Thay đổi

- Fleet hiển thị ví, két, trần thụ động và số đã kiếm bằng các hàng `dl/dt/dd`; số tiền canh phải, chữ số tabular. Ô và hạn tài xế cùng một dòng nhỏ dùng `ink-2`; tiêu đề card giữ màu `ink`. Mọi nhãn VI/EN và hành vi giao dịch giữ nguyên.
- Thêm phone smoke có thể chạy lại: `tools/qa/g9_phone_smoke.mjs` + `tests/v2/fixtures/g9_phone.html`. Fixture dùng phone registry/tray, CSS, SoloStore, wallet và reducer Fleet thật, có giấy phép, xe đang thuê lái/đã xếp/còn trong kho, két có tiền và đủ bốn loại xe mua. Danh tính, ví khởi tạo và clock là dữ liệu QA; không giả đây là game online.
- Audit foreground lấy computed colour, composite nền từ `.phoneShell` bên trong `#phone` qua các ancestor thực của từng chữ, kể cả card/button. Fixture tải `css/style.css`, không đặt nền body tối bằng tay. Kiểm cả hai theme và half/full, nội dung không tràn ngang, controls ≥44px, dòng metadata nhỏ/muted và chrome không trôi khi cuộn.
- `g9_tier.test.mjs` của base chỉ kiểm một chỉ số sơn trong renderer. Thêm **một** test gọi admission/registry thật theo semantics noibo, kiểm đủ12 chỉ số BIKE_PAINT sau fresh admission trên bike gần/xa và car; resume/takeover giữ nguyên entity đã duyệt. Palette có hai cặp màu trùng, nên kiểm cả số lần xuất hiện. Không thêm lại tier_wire của nhánh cũ.

## T3: đã chạy, chưa có bằng chứng GPU thật

Chạy driver trích từ `docs/G9FU_GPU.md`, với mã tier noibo ban đầu:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node jobs-out/G9FU/driver.mjs
```

Driver gốc timeout120s trước khi tạo result. Bổ sung ghi lỗi khởi tạo, hash nguồn và kết quả từng ca; chạy lại cả trước/sau sửa material. Cả bốn ca `qaTier=0/2` × `v2=0/1` đều lỗi `THREE.WebGLRenderer: Error creating WebGL context`. Hộp không có `/dev/dri`. `jobs-out/G9FU/summary.json` ghi `hardwareProof:false`; **không có frame GPU thật**. Các lượt này cũng ghi GLB Lê Chân 404 vì thiếu assets full/lite được gửi.

Lượt SwiftShader bổ sung (`--software-check`, vẫn giữ gpulock) trên **mã noibo ban đầu** tìm ra lỗi thật: bật v2 làm áo người lái tier0 chuyển sang màu sơn xe, nên nửa trái không khớp đối chứng. `base.clone()` làm mất custom define `KIT_SHIRTS`: Lambert clone không còn defines; Standard clone chỉ còn `STANDARD`. Probe ở `tier-material-defines.json` và ảnh trước sửa được giữ trong evidence.

Sửa đúng một dòng trong `js/net/remote_avatars.js`: copy `base.defines` vào material clone. Không mang tier implementation từ nhánh cũ sang, không đổi admission, layout instance buffer hoặc mesh groups. Bổ sung assertion KIT_SHIRTS vào cùng test mới: trượt trên noibo ban đầu, đạt sau sửa.

Ảnh sau sửa nằm riêng tại `jobs-out/G9FU/software/`; đã xem cả bốn ảnh:

| qaTier / STD | Nửa tier0 so với v2 tắt | Nửa tier2 khi bật v2 | JS / shader errors |
| --- | --- | --- | --- |
| 0 / false | Pixel fingerprint giữ nguyên | Khác màu/vật liệu | 0 / 0 |
| 2 / true | Pixel fingerprint giữ nguyên | Khác màu/vật liệu | 0 / 0 |

Đây chỉ là kiểm chức năng CPU. Driver software **vẫn exit1** vì request GLB Lê Chân hỏng; không bỏ qua request để nhận PASS. `hardwareProof:false` luôn giữ cho software. Không suy hiệu năng hoặc draw-call acceptance phần cứng từ lượt này. Host cần đủ asset và GPU thật, chạy lại lệnh trên, xem bốn frame và giữ `tools/diag.mjs` trước release.

## Kiểm thử

Baseline bốn tệp được yêu cầu: **16/16**, không skip. Candidate sau sửa UI/material:

```sh
G9_PHONE_OUT=/work/evidence/g9fufu/phone-final node --test --test-concurrency=1 --test-reporter=tap \
  tests/v2/g9_fleet.test.mjs tests/v2/migration_220.test.mjs \
  tests/v2/g9_tier.test.mjs tests/v2/g9_phone.test.mjs
node --test --test-concurrency=1 server/test/fleet_v2_tier.test.js
```

| Tệp | Đạt | Trượt / skip |
| --- | ---: | ---: |
| g9_fleet | 7 | 0 / 0 |
| migration_220 (public/game) | 2 | 0 / 0 |
| g9_tier | 6 | 0 / 0 |
| g9_phone (gồm browser smoke) | 3 | 0 / 0 |
| server fleet_v2_tier sẵn có | 3 | 0 / 0 |

Phone smoke: **8/8** tổ hợp VI/EN × day/night × half/full; 0 pageerror/console error/request hỏng. Tương phản thấp nhất **6,11:1 day**, **6,71:1 night**, cao hơn cổng4,5:1. Có ảnh của két, xe đã có và danh sách mua trong từng tổ hợp; đã xem ảnh sáng/tối và nửa/đầy. Lost-response → unmount/remount → retry giữ requestId, ví và tier, không thu tiền hai lần. Node/browser smoke này không thay nghiệm thu full-world hoặc mạng online.

Không có lỗi trong bốn tệp baseline cần sửa; lỗi clone được tìm thêm qua ảnh và khoá bằng test trượt trước sửa. `git diff --check` và syntax check của hai driver đạt. Các lỗi fixture khi xây smoke (đường dẫn static root, API theme, selector status, cuộn cả shell) và lần assertion nhầm12 màu phân biệt đều được giữ trong evidence, đã sửa trước lượt cuối.

## Left for I1

- **Đăng ký `server/src/api/fleet.js::register(app)` trong main.js/FEATURES.** Chưa sửa hai điểm này. Probe server v2 bật thật cho GET `/v1/fleet` =404 và `app.has('fleet')=false` (`i1-boundary.json`). Không có package gameplay cần route khi boot; caller online duy nhất là app Fleet mount theo yêu cầu qua `net.fleet`, xử lý 404 bằng màn unavailable/refresh. Không nhận đây là API live trước I1.
- Giữ các việc I1 của G9FU: shared till/earnedPassive liên G8/G9/G11, hợp đồng rental24h/idempotency, nối active vehicle/tier vào gameplay và Pages packaging. Các công thức fuel/wear/repair/report_use và giá cấp đội thiếu vẫn là follow-up G0.

Không sửa Activities tabs, chess Board host API v1 hoặc fishing/kite split. Không thêm/sửa migration, protocol, main.js hay FEATURES.

Bằng chứng: `jobs-out/G9FU/{summary.json,software/}` và `/work/evidence/g9fufu/` (baseline/candidate hashes, stdout/TAP, phone ảnh/summary, driver, hardware logs, `gpu-before-tier-fix/`, `software-pairs.json`, caller audit, probe404). Mọi lỗi cũ và giới hạn T3 được giữ; không commit khoá, dependency hoặc GLB. Các PNG mới là ảnh QA.

STATUS: PARTIAL — polish, regression tests và kiểm chức năng hoàn tất; T3 GPU thật/diag chưa thể nghiệm thu trong hộp không GPU và thiếu asset.
