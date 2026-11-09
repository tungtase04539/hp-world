# CIFIX10 — kết quả lịch sử và đính chính CIFIX10F

**CIFIX10 chưa sửa được lỗi CI.** Kết luận “đã xanh” và STATUS: GO của báo cáo ban đầu bị rút lại sau khi người soát tái hiện 2 đạt / 1 hỏng / 0 skip trên cây không có asset ngoài Git. Vòng sửa mã/probe được ghi riêng trong [CIFIX10F_REPORT.md](CIFIX10F_REPORT.md).

Base nguồn là **noibo `0941afee`**. `f47232acf045871e4b34cc01593807f2ed180f21` là SHA **box export**, không có trong repo chính; không dùng SHA đó như một commit noibo. CIFIX10 chỉ sửa tài liệu, giữ nguyên mã chạy, probe và test.

## Phép đo CIFIX10 đã thực hiện

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health.test.mjs
```

| Môi trường/lượt | Đạt | Hỏng | Skip | Giây |
|---|---:|---:|---:|---:|
| Hộp CIFIX10, có asset ngoài Git | 3 | 0 | 0 | 556,60 |
| Người soát, hp-box:2 --network none, thiếu asset ngoài Git | 2 | 1 | 0 | world khoảng 1111 |

Phép đo trong hộp dùng Node 24.21.0, Chromium 156.0.8078.73, playwright-core 1.48.2 và SwiftShader. Có **100 GLB lite ngoài Git**, nên không phải cùng input với CI. Báo cáo cũ chưa kê đủ các input ngoài Git khác. Inventory hộp CIFIX10F ở `/work/evidence/cifix10f/environment.json`: 100 GLB, 218 OGG, 239 KTX2, 840 tệp gzip và 2 PNG dưới `assets_lite/`, tổng 401183507 byte; đây là inventory của lượt sửa, không phải bản kiểm kê độc lập có từ CIFIX10. Ngoài ra có Chromium/Playwright/esbuild toàn cục và `server/node_modules/` được cấp sẵn; không cài dependency trong lượt sửa.

World của CIFIX10 mất 549,35 giây; reload T1/T3 ghi 7/5 hit, 0 cache/worker/GL error. Bằng chứng lịch sử được báo cáo tại `/work/evidence/cifix10/`; không coi lần đo với asset này là bằng chứng CI không asset đã đạt, cũng không có một lần “sau sửa mã” vì CIFIX10 không sửa mã.

Người soát ghi AssertionError `false !== true` ở `tests/gfx_xb2c_health.test.mjs:46`, probe trả false; thời gian world vượt watchdog CI 900 giây. Không đồng nhất watchdog toàn tệp với deadline cache 1500 ms / worker 30000 ms. CIFIX10F tái hiện lỗi phân loại optional input, bổ sung JSON stage/predicate và đo lại cùng input CI; xem báo cáo vòng sửa.

Theo luật CIFIX7, thiếu GLB/âm thanh tùy chọn vẫn phải chạy world với fallback sẵn có, giữ URL lỗi thô và chỉ loại khỏi tập lỗi bắt buộc khi thật sự thiếu và HTTP 404. Không được dùng sentinel asset để skip world; ENV skip chỉ áp dụng khi thiếu Chromium/playwright-core. Bằng chứng SwiftShader chỉ kiểm chức năng, không chứng minh hiệu năng GPU.

STATUS: NO-GO: kết luận CIFIX10 bị bác bởi CI không asset; xem vòng sửa CIFIX10F
