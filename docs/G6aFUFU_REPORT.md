# G6aFUFU — đánh bóng nghệ sĩ và thanh chất lượng

BASE: `da014648e35705c8b6f1ceef95ef349d1a6abbe4` (snapshot noibo được cấp). Candidate: các hash nguồn trong `/work/evidence/G6aFUFU/visual/summary.json`. Primer đã đọc trước khi khám phá mã. Không cài gói hoặc dùng tác tử con.

## Thay đổi

1. `js/jobs4/service/musician.js` và `css/v2/service.css`: thay viên nhộng bằng SVG tự vẽ có đầu, tóc, mặt, hai tay, chân, áo, khăn, dây đeo và đàn mộc. Path/hình/màu là nội dung gốc của lượt này; không sao ảnh hoặc thêm asset. Bám bố cục HUD/token D5; D5 không có bản vẽ nghệ sĩ nên đây vẫn là đề xuất có nhãn “Bản thử”. Tư thế nghiêng người, đầu và tay đổi theo phím/nút trái/phải đã ghi nhận, trở về nghỉ sau 320 ms theo clock tiêm. Không thêm vòng lặp/timer riêng. Setting reducedMotion và media query của OS đều giữ tư thế tĩnh, kể cả khi vẫn gõ nhịp.
2. Thanh rỗng có ở **cả** double QA lẫn `QualityMeterModel` thật: công thức cũ `(q − min)/(max − min)` biến mức 0,80 thành 0%. Đổi riêng thang vẽ/ARIA sang 0→max; với max 1,25, các giá trị 0,80/1,00/1,25 tô 64%/80%/100%. Giá trị, band, economy và endpoints truyền qua G6 frame giữ nguyên. Chỉnh kit thật tại `js/ui/v2kit.js`, không thêm prop/export hoặc sửa hợp đồng. Thay đổi thang vẽ áp dụng cho các QualityMeter dùng chung.
3. Khung đứng 150px trên PC chỉ nằm trong `tools/qa/g6_stage.html`; đã đổi thành thanh ngang. Khung đo cao 40px ở phone, 50px ở PC, track 12px. Hai bóng mờ là lớp hình khối của canvas QA; ẩn canvas sau riêng nghề nghệ sĩ, vẫn giữ port/lifecycle để kiểm cleanup và không đổi cảnh các nghề khác.

`musicianPlugin`, `mountMusician`, `mount`, scoring/event log và `G6_SERVICE_CONTRACT_V1` giữ nguyên. Diff bảo vệ fish.json/life2/hobby, pure musician plugin, dữ liệu/design sinh và tệp contract rỗng; xem `protected.diff` và `protected.sha256` trong bằng chứng. Không sửa boot/main/phone hoặc nối authority mới.

## Kiểm chứng

| Kiểm | Kết quả | Bằng chứng dưới `/work/evidence/G6aFUFU/` |
|---|---|---|
| G6/G14 và legacy life2/fish/hobby | 176/176, 0 fail/skip | `final-targeted.log` |
| Shooter G6 có sẵn, keyboard và touch | 49 input trusted mỗi lượt, 240500ms clock tiêm, valid=true, quality/replay=1,25; cancel/remount/cleanup đạt | `functional/summary.json`, `functional/actual-inputs.json` |
| 390×844 và 1280×720 × ngày/đêm | 4/4, không overflow, control ≥44px/primary ≥48px, không request/pageerror/console error | `visual/summary.json`, `visual/{phone,pc}-{day,night}.png` |
| Hai tư thế và trở về nghỉ | Đạt ở cả bốn cấu hình | `visual/{phone,pc}-{left,right}.png`, `visual/summary.json` |
| Giảm chuyển động qua setting và OS | Hai tư thế gõ cho PNG nghệ sĩ giống từng pixel, cả hai cơ chế | `visual/summary.json`, `visual/phone-night-reduced.png` |
| QualityMeter thật với CSS UI3 thật | 0,80/1,00/1,25 tô 64%/80%/100%, fill cao 8px, ARIA khớp; ngày/đêm đạt | `visual/real-kit-quality-{day,night}.png`, `visual/summary.json` |
| Toàn suite v2 | 645 ca: 633 pass, 3 fail, 9 skip | `v2-all.log` |
| Tái hiện ba lỗi trên BASE | Cùng ba lỗi, 0 pass/3 fail; khôi phục candidate đúng byte sau đối chiếu | `base-three-failures.log`, `base-comparison.json` |
| Brand grep BASE/candidate | Cùng exit 1, log giống byte: hit có sẵn `js/gfx/profile.js:4` (“iPhone”), không thêm hit | `brand.log`, `brand-base.log`, `inherited-checks.json` |

Lệnh test cuối:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6a_*.test.mjs tests/v2/g14_*.test.mjs tests/life2.test.mjs tests/j12a_fish_state.test.mjs tests/act_style_b_hobby.test.mjs
node tools/qa/g6_shots.mjs --jobs musician --out /work/evidence/G6aFUFU/functional
node /work/evidence/G6aFUFU/capture.mjs --root /work/repo --out /work/evidence/G6aFUFU/visual
```

Ba lỗi rộng hơn không thuộc thay đổi này: G3c `portrait-controls corner-1 clipped outside stage`; hai case public/game của migration220 vẫn kỳ vọng danh sách bảng thiếu `v2_passive_*`, `v2_service_*`, `v2_till`. Đã chạy đúng ba ca với cả bốn tệp production trả về BASE rồi phục hồi candidate, không sửa test để làm xanh. Chín skip là các gate thiếu input/baseline của suite; không nhận là đã đạt. `node --check` và `git diff --check` đạt.

Đã xem ảnh phone/PC/ngày/đêm, hai tư thế, reduced motion và kit thật. Lượt đầu của fixture kit thật thiếu `css/ui3/components.css`, nên có width trong DOM nhưng không tô ra ảnh; đã sửa fixture, thêm kiểm width/height/màu tô thực và chụp lại. Giữ lượt cũ trong `visual-attempt1/` để không mất dấu. Shooter có sẵn cũng kiểm 844×390 và grayscale; hình nghệ sĩ tiếp tục được ẩn trên màn ngang thấp theo layout hiện có.

## Bàn giao host

**Mục 4 — secscan:** không sửa trong hộp theo yêu cầu. Host cần bổ sung miễn marker đầu tệp `// SINH TỰ ĐỘNG` vào secscan. Hộp không có mã nguồn công cụ này; chưa thực hiện hoặc xác nhận gate đó.

**Mục 5 — GPU thật:** hộp không có `/dev/dri`; renderer thực là ANGLE/SwiftShader. Bốn ảnh mới chỉ chứng minh chức năng/bố cục, không phải bằng chứng GPU hoặc hiệu năng. `hardwareProof=false`. Các ảnh reviewer `jobs-out/G6aFU/owner` không có trong clone này nên không đối chiếu hoặc thay thế chúng.

Sau khi lấy bằng chứng qua công cụ mở evidence của host, đặt `PW_PATH`/`CHROME_PATH` đúng máy và chạy từ root repo:

```sh
node tools/qa/gpulock.mjs run -- node <evidence>/G6aFUFU/capture.mjs --root . --out jobs-out/G6aFUFU/owner --gpu
```

Runner `capture.mjs` mang theo trong evidence dùng một Chrome, chụp bốn ảnh đúng kích thước/ngày/đêm, kiểm hai tư thế/reduced motion và kit thật. Nhánh `--gpu` dùng cờ chọn GPU của gpulock và từ chối renderer phần mềm; chỉ ghi hardwareProof=true khi kiểm renderer đạt. Host cần xem ảnh mới rồi bổ sung kết quả reviewer. Chưa chạy nhánh GPU trong hộp.

Kết quả lượt G6aFUFU trước: PARTIAL — mục 1–3 hoàn tất; secscan và ảnh GPU thật chờ host.

## Follow-up polish + GPU proof (06/11/2026)

BASE thực tế: `fe0f847` (snapshot noibo đã gộp G6aFUFU và rev/G6aFUFU). Bằng chứng mới: `/work/evidence/G6aFUFU-followup/`; các phần phía trên là lịch sử lượt trước.

Đo **thân nghệ sĩ trong SVG**, thay vì chỉ đo khung: PC 1280×720 trước sửa chỉ cao **158,48px** (`software-attempt-02/summary.json`). Tăng min-height khung PC 160→180px cho thân cao **162,08px** khi nghỉ, **169,67/170,04px** khi F/J. Riêng toast nghề nghệ sĩ trên PC có line-height 1, giữ top 72px: đáy toast 108px, nhãn “Bản thử…” bắt đầu 116px, cách **8px** ở cả hai theme. Phone giữ thân cao 194,50px khi nghỉ. Không sửa SVG, plugin, mount, frame JS, scoring, Activities hoặc Board API v1.

`tools/qa/g6_shots.mjs --review` thay driver riêng chỉ có trong evidence cũ: tự phục vụ repo ở loopback, dùng PW_PATH/CHROME_PATH, giữ gpulock, chỉ một Chrome, chặn service worker, nhận diện renderer WebGL2 thật, chụp đủ phone/PC × ngày/đêm × rest/KeyF/KeyJ qua input trusted và clock tiêm. Mặc định yêu cầu GPU thật; `--software` là lựa chọn CPU tường minh. Luôn tạo thư mục mới, từ chối tái sử dụng thư mục cũ và xoá summary cũ tại `jobs-out/G6aFUFU/owner/summary.json` trước lượt mới (clone này không có tệp cũ). Summary ghi hardwareRequested/hardwareProof, nguồn SHA256, renderer, input, hình học và lỗi, kể cả khi probe thất bại.

| Kiểm follow-up | Kết quả mới | Bằng chứng trong thư mục follow-up |
|---|---|---|
| 12 ảnh và kiểm bố cục | PASS trên CPU; 0 pageerror/console error/HTTP/request fail, control đạt kích thước; đã mở xem đủ 12 ảnh | `software-final-review/{phone,pc}-{day,night}-{rest,KeyF,KeyJ}.png`, `summary.json` cùng thư mục |
| GPU qua gpulock | Exit 1 trước khi chụp; renderer ANGLE/SwiftShader, hardwareProof=false, 0 ảnh GPU | `gpu-final-review/summary.json`, `gpu-final-review.log/.exit` |
| Chống dùng lại bằng chứng cũ | Từ chối thư mục đã có, exit 1; SHA256 summary trước/sau trùng | `fresh-directory-guard.json` |
| Shooter chức năng cũ | PASS; keyboard/touch đều 49 input trusted, 240500ms, quality/replay 1,25, cleanup đạt | `functional/summary.json`, `functional/actual-inputs.json` |
| G6/G14 và legacy life2/fish/hobby | 177/177, 0 fail/skip | `targeted.log`, `targeted-command.json` |
| Brand CLI | Exit 1: hit iPhone ở profile.js và cảnh báo encoded literal có sẵn; cả 5 tệp nguồn bị báo giữ nguyên byte từ BASE | `brand.log`, `brand-inherited-sources.json` |

Không gom reduced-motion trong lượt này. Kiểm raster nghiêm ngặt bổ sung có lượt lệch **2 pixel, max channel delta 3** trên SwiftShader, mặc dù các transform động đều none; giữ `software-attempt-04/reduced-pixel-diff.json` và PNG lỗi, không nới tolerance hoặc nhận kiểm pixel đã đạt. Các lượt thử trước và `software-final/` bị trượt cũng được giữ nguyên. Runner cung cấp `--motion-check` để yêu cầu gate exact-pixel riêng; lượt kiểm 12 ảnh chính ghi motionCheckRequested=false. Kết quả pixel-perfect reduced-motion ở phần lịch sử không phải kết quả được xác nhận lại trong follow-up này.

Lệnh host để hoàn tất phần còn thiếu (PW_PATH/CHROME_PATH trỏ tới bản cài đủ trên máy có GPU):

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/g6_shots.mjs --review --gpu
```

Mặc định xuất vào `jobs-out/G6aFUFU/owner-<UTC mới>/`; có thể truyền `--out <thư mục chưa tồn tại>`. Chỉ nhận gate GPU khi exit 0, pass=true, hardwareProof=true và đủ 12 ảnh; host mở xem ảnh mới. Hộp không có thiết bị `/dev/dri` hoặc NVIDIA nên không thể cung cấp bằng chứng này. Không suy ra hiệu năng từ ảnh CPU hoặc sân kit double.

Secscan vẫn bàn giao host, không sửa quy tắc/marker trong hộp. Follow-up không đổi đường dựng world nên diag/tour thế giới không áp dụng. Chỉ chạy lại nhóm hồi quy liên quan, không nhận kết quả full v2/server cũ là lượt kiểm mới. `node --check tools/qa/g6_shots.mjs` và `git diff --check` đạt.

STATUS: PARTIAL — polish và 12 ảnh chức năng đạt; ảnh GPU thật và secscan vẫn chờ host.
