# F1b-FOLLOWUP — kết quả trên snapshot hộp

Trạng thái **PARTIAL**. Đã sửa màu ghim mới và kiểm thử hồi quy; đã đối chiếu ảnh tuyến đường, giữ nguyên bố cục PC. Chưa thể nghiệm thu legend CVD và lần đồng bộ palette đầu vì snapshot được cấp không chứa các phần F1b đó.

Base thực tế: `74564fc90ec1c57533479caa15f1d5464b9b126c` (`base`), trước commit sửa ghim `5efe4c0`. Base không có `#map2Legend`, `syncMapPalette`, `state.paletteMode`, `tests/f1_*.test.mjs` hoặc mục `## F1b` trong KNOWLEDGE.md. Bằng chứng: `/work/evidence/f1b-followup/base-audit.json`. Không có lịch sử/patch F1b khác trong bản sao được cấp để đối chiếu.

| Mục | Kết quả |
| --- | --- |
| 1. Legend tám hàng | Chưa thực hiện: không có legend CVD gốc để thu gọn. Không có ảnh đạt nghiệm thu tám hàng ở 960×540 hoặc rộng 390 px. |
| 2. Sheet/notice che tuyến | Tái hiện ở normal/day, 960×540, trên cả base và bản cuối; hình học phone/canvas/sheet/extra controls khớp nhau. Giữ nguyên CSS và bố cục. Chưa thể quy nguyên nhân cho thay đổi F1b vắng mặt. |
| 3. Màu ghim mới | Đã sửa: `addPin()` lưu `color: ''`; `load()` giữ chuỗi rỗng qua tải lại. Nhánh vẽ hiện có tiếp tục lấy `pin.color || palette().accent`; hex tường minh từ ghim cũ vẫn hoạt động. |
| 4. Sync palette đầu | Không có hàm sync hoặc nhánh so sánh paletteMode trong base. Không thêm field chết; cần mã F1b gốc để sửa và chứng minh bỏ đúng một lần sync. |
| 5. Mục kiến thức | Base chưa có mục F1b. Đã thêm đúng một mục ở cuối, sau E15; toàn bộ nội dung base là tiền tố nguyên byte. Không coi đây là xác nhận merge của mục F1b gốc. |

## Đối chiếu tuyến đường

Chạy game thật bằng Chromium/SwiftShader, chặn service worker, quality lite, theme day, màu normal, 10:00. Mở Maps qua registry và gọi API production `setDestination()` với đích cách người chơi 140 m về tây, 100 m về nam; xác nhận route tồn tại trước khi chụp. Đối chứng base chỉ thay response của `js/map2/index.js` bằng nội dung nguyên bản; CSS và các file runtime khác trùng base.

Phone rộng 390 px, cao 508 px; canvas 386×452 px tại (552,70); sheet 386×306 px tại (552,216). Cả 13 đỉnh của tuyến 389 m nằm trong canvas và dưới sheet ở hai bản. Notice `#map2Turn` đang ẩn trong trường hợp này. Extra controls đã có trong base, nằm trong panel đang ẩn. Legend không tồn tại nên không thể kiểm tác động của `aria-describedby` mới. Kết luận giới hạn: lỗi sheet che tuyến đã có trên snapshot được cấp và bản sửa ghim không làm đổi layout; không kết luận thay cho so sánh với F1b gốc.

Bằng chứng ngoài repo:

- `/work/evidence/f1b-followup/base-map-day-route-960.png`
- `/work/evidence/f1b-followup/final-map-day-route-960.png`
- `/work/evidence/f1b-followup/maps-qa.json` — route thực, toạ độ chiếu, kích thước, `layoutMatchesBase: true`, 0 pageerrors/console errors/lỗi response JS hoặc GLB ở cả hai bản.
- `/work/evidence/f1b-followup/maps-qa.mjs` và `maps-qa.log` — harness và nhật ký tái hiện.

## Kiểm thử và boot

Test mới `tests/f1_map_pins.test.mjs` thực thi các hàm production tạo/lưu/tải/vẽ ghim qua VM, với palette thay đổi. Kiểm sentinel sau lưu/tải, màu hex cũ, huỷ prompt và màu thực sự truyền tới hàm vẽ qua bốn giá trị accent. Cả hai test đỏ khi đọc mã base qua `F1_MAP_INDEX`, xanh với bản sửa. Đây là kiểm hợp đồng màu động; không thay thế nghiệm thu UI CVD của F1b đang thiếu.

```sh
node --test tests/f1_*.test.mjs tests/j11_phone_fit.test.mjs tests/map2_dom_perf.test.mjs tests/ui3_apps4.test.mjs tests/preship_fixset.test.mjs tests/map2.test.mjs
```

Kết quả: **44 test, 42 pass, 0 fail, 2 skip**. Hai skip là kiểm phục hồi rollback cần PowerShell (`pwsh` không có trong hộp). Riêng nhóm bắt buộc không kèm `map2.test.mjs`: 36 test, 34 pass, 0 fail, 2 skip. Glob F1 trong snapshot cuối chỉ gồm test mới; không tuyên bố đã chạy các test F1b gốc vắng mặt. Nhật ký: `final-tests.log`, `acceptance-tests.log`, `pins-before-final-test.log` dưới `/work/evidence/f1b-followup/`. Kiểm cú pháp và `git diff --check` đạt.

Boot bản cuối bằng công cụ hộp:

```sh
node /opt/box/game-shot.mjs --name f1b_pin_final_boot --path '/index.html?quality=lite&time=10&timefreeze=1&qa=1' --time 10 --shots 1 --w 640 --h 360 --settle-s 8 --hud off --root /work/repo
```

Exit 0; `pass: true`; đã vào game, **0 pageerrors, 0 console errors**, 0 lỗi JS/GLB cùng origin theo bộ kiểm, 0 asset có lần tải cuối lỗi; ảnh gameplay không trống. Raw log có một fetch GLB bị huỷ, nhưng asset hoàn tất thành công. Bằng chứng: `/work/evidence/shots/f1b_pin_final_boot/{summary.json,title.png,01.png}` và `/work/evidence/f1b-followup/final-boot.log`. Không dùng thời gian SwiftShader để kết luận hiệu năng.

## Phạm vi bàn giao

Chỉ đổi `js/map2/index.js`, thêm test ghim mới, nối mục kiến thức cuối và thêm báo cáo này. Audit so byte 810 file được bảo vệ với base: 0 sai khác, không có đường dẫn thay đổi ngoài danh sách trên. Toàn bộ test có sẵn (cả client/server), `js/phone/*`, file cấm và `js/mapdata.js` giữ nguyên; `css/map2.css` nguyên byte. Activities/chess/fishing/kite không có thay đổi. Script và kết quả: `/work/evidence/f1b-followup/verify-scope.py`, `scope.json`.

Thử nghiệm legend dựng tạm đã bị loại bỏ hoàn toàn khỏi bản bàn giao. Ảnh và boot của thử nghiệm được đánh dấu không dùng nghiệm thu trong `/work/evidence/f1b-followup/rejected-legend-experiment/`; chỉ ảnh tuyến đường và boot `f1b_pin_final_boot` nêu trên phản ánh runtime cuối.

Phần còn thiếu để hoàn tất toàn bộ yêu cầu: mã/test/đoạn kiến thức F1b đã merge trong base đúng. Khi có chúng, cần thu gọn legend gốc và chụp đủ hai kích thước, khởi tạo paletteMode theo nguồn palette gốc, chạy các test F1b gốc và đối chiếu layout trước/sau F1b.
