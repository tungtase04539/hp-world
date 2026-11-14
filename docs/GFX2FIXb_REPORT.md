# GFX2FIXb-FOLLOWUP — Mac

GFX2FIXb_FIX: FAIL

Bản follow-up bị chặn tại tiền điều kiện nội dung. Checkout được giao thiếu cả ba dấu hiệu bắt buộc của GFX2FIXb đã gộp: `setDistanceFog` trong `js/gfx/weather/fog2.js`, `gfx4a_skyLod` trong `js/gfx/sky/clouds.js`, và `tests/gfx_gfx2fixb_geometry.test.mjs`. Báo cáo GFX2FIXb trước đó cũng không tồn tại. Không dùng lịch sử Git, ancestry hay tên commit để thay thế kiểm tra nội dung.

Base đối chiếu duy nhất: `f6e1f446f64fc6706b24cb35e2c10411e7ec06ce`. Bằng chứng và bản báo cáo ngoài repo: `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbFU/`.

## Tiền điều kiện

| Nội dung bắt buộc | Checkout | Base ghim |
| --- | --- | --- |
| `fog2.js` có `setDistanceFog` | Thiếu | Thiếu |
| `clouds.js` có `gfx4a_skyLod` | Thiếu | Thiếu |
| Test `gfx_gfx2fixb_geometry.test.mjs` tồn tại | Thiếu | Thiếu |

`precondition-commands.json` lưu đúng hai lệnh `grep -n` và lệnh kiểm tra tồn tại trong spec: cả ba exit 1, stdout rỗng. `preconditions.json` lưu kết quả, SHA-256 nội dung và lỗi đọc tệp thiếu tại lúc nhận việc. `base-content/` chứa hai tệp nguồn đọc bằng `git show <base>:<path>`; đây là đối chiếu nội dung, không phải kiểm tra lịch sử. Hai tệp nguồn hiện tại khớp byte với base ghim.

Nguồn hiện tại còn giữ phép tính `distanceDensity = base * WEATHER_DATA.weather.fog.fog.densityMul` tại `js/gfx/weather/fog2.js:239`, thay vì plumbing FogExp2 đã gộp được mô tả trong spec. Không tự dựng lại thay đổi GFX2FIXb bị thiếu để giả lập snapshot đầu vào.

## Phạm vi nghiệm thu còn mở

1. Chưa sửa hoặc chứng minh hết speckles C1/C2/C7, stippled clouds C6, washout C3/C4. Chưa có witness hình ảnh BASE-red/GREEN hay xác nhận tương phản lan can C4.
2. Datum nước vẫn chưa sửa/chứng minh CPU với shader tại C3. `js/gfx/weather/fog2.js:228` khởi tạo `gfx4d_waterLevel = 0`; `js/terrain.js:412` đặt `TB_LEVEL = 1.1`, và `:418`–`:420` trả mặt nước theo vùng. Không sửa terrain ngoài WRITE_SET hoặc nhận kiểm tra nguồn này thành chứng minh CPU/GPU.
3. Chưa chứng minh temporal MAD PC C2/C6 đạt ngưỡng 0.10. `js/gfx/weather/fog2.js:245` lấy `realDt ?? dt`, và `:250` tích phân drift/evolve; đây chỉ là quan sát nguồn, chưa chứng minh nguyên nhân MAD. Không đóng băng thêm clock hoặc đổi ngưỡng.
4. Chưa có hai lượt A/A OFF, đối chiếu shader/resource digest hoặc chứng minh zero new requests.

Không chạy capture GPU khi thiếu snapshot nền bắt buộc; không nhận ảnh GATEBPREV đính kèm thành ảnh BASE/final của job này. Không có chứng nhận hình ảnh, GPU, hiệu năng hay OFF parity. Cần cấp lại snapshot chứa đủ ba tiền điều kiện trước khi thực hiện và nghiệm thu bốn mục trên.

## Kiểm thử

Witness mới ngoài Git, `gfx_gfx2fixb_prerequisites.test.mjs`, kiểm đúng ba tiền điều kiện. Kết quả: base **0 pass / 3 fail**; checkout plain **0 / 3**; checkout preload `--import ./tests/net/register.mjs` **0 / 3**. Cả ba assertion lỗi đúng điều kiện thiếu, không lỗi import/loader. Đây là witness BASE-red của đầu vào bị thiếu; không phải regression BASE-red/GREEN cho triệu chứng hình ảnh đã sửa. Không thêm một test biết chắc đỏ vào CI. Log đầy đủ: `witness-base.log`, `witness-candidate.log`, `witness-candidate-preload.log`; lệnh/exit: `witness-results.json`.

Lệnh CLI bắt buộc đã được gọi với timeout 90 phút:

```sh
timeout --foreground 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f6e1f446f64fc6706b24cb35e2c10411e7ec06ce --files-from /Users/macstudio/hp-world-work/jobs-out/GFX2FIXbFU/regression-manifest.txt --run --no-cache
```

CLI hiểu `--files-from` là danh sách tệp thay đổi, nên mở rộng 17 đầu vào thành **76/1818**, `full=no`. Đã ngắt chính tool session của job bằng Ctrl-C khi còn xếp hàng, trước dòng `TEST_SELECT_RUN`; **0 test được chạy** ở lượt này. Lý do ngắt là tập test vượt giới hạn của spec, không phải chờ slot. Giữ nguyên log và receipt `selector-expanded-aborted.*`; dòng Darwin quarantine watchdog là base/env của tập mở rộng chưa chạy.

Để giữ giới hạn, `selector-exact-manifest.mjs` gọi public API `runTests` của chính primer nguyên bản với 17 tệp đúng `regression-manifest.txt`, qua cùng `testSlotConf`/`acquireSlot` và cấu hình preload/concurrency/Darwin. Không sửa selector. Runner có timeout 90 phút; chỉ chạy `tests/gfx_xb4a_*`, `tests/gfx_xb4d_*`, `tests/gfx_xb4h_patches.test.mjs`; checkout không có test gfx2fixb kế thừa nào để thêm vào.

```sh
timeout --foreground 5400s node /Users/macstudio/hp-world-work/jobs-out/GFX2FIXbFU/selector-exact-manifest.mjs
```

```text
TEST_SELECT pass=85 fail=0 files=17 ms=11719
```

Exit 0, **85 pass / 0 fail / 0 skip**, một lượt. Chờ slot đủ 20 phút rồi runner tiếp tục theo cơ chế overflow mặc định của host; tổng wall time 1211.803 giây gồm cả chờ. Đây là kiểm thử chức năng, không phải số đo GPU/perf. Log đầy đủ: `selector-exact.log`; lệnh/exit/thời gian: `selector-exact-result.json`. Không chạy full suite hay test ngoài manifest. Các test có sẵn xanh không thay thế ba tiền điều kiện đang đỏ hoặc bốn mục nghiệm thu chưa thực hiện.

## Test oracles updated

Không có.

## Incidental

Không có. Runtime, test có sẵn, assets, flags/profile/budget, post/xb4_install, street, Activities, Board host API v1 và fishing/kite hold không đổi. gfx2 vẫn mặc định OFF. Không push/deploy/download/install, không dùng API trả phí hoặc child agents.

## Bàn giao

Chỉ `docs/GFX2FIXb_REPORT.md` được đưa vào commit trên nhánh `mac/GFX2FIXbFU`; witness và log ở jobs-out, không đưa một test biết chắc đỏ vào CI. Báo cáo được sao chép nguyên byte sang `GFX2FIXbFU_REPORT.md` tại thư mục kết quả yêu cầu. Receipt commit lưu riêng trong `commit-result.json`. Cần snapshot chứa đủ ba tiền điều kiện nội dung để tiếp tục sửa và đo GPU cho bốn mục; không có cung cấp PASS cho GFX2FIX.

STATUS: NO-GO: snapshot thiếu cả ba tiền điều kiện nội dung của GFX2FIXb đã gộp; bốn mục nghiệm thu chưa được chứng minh.
