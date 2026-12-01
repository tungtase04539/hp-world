# X0aFFUFUFU — kiểm khô capture / bàn giao host

Phạm vi: công cụ đo, fixture và tài liệu. Không có phép đo GPU hoặc ảnh game mới trong lượt này.

## Đầu vào

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác khác. Hai lần đọc `docs/X0aFFUFU_REPORT.md` và `docs/gfx/X0aFFUFU_HANDOFF.md` xác nhận **không có tệp** trên cây được cấp. `tools/qa/gfx/x0a_pairs.mjs` cũng không có. Baseline là `f7d488f` (`base`), cây sạch, lịch sử chỉ một commit, không có merge X0a hoặc first-parent r160 thật. Không tự dựng ancestor hoặc đoán `<X0A_MERGE_SHA>`.

Nguồn thay thế chỉ để hiểu công cụ hiện hữu: `docs/X0aF_REPORT.md`, `docs/gfx/X0a_HANDOFF.md`, `tools/qa/gfx/x0a_shots.mjs`, `x0a_compare.mjs`, và KNOWLEDGE §8e/§10. Đây **không phải** xác nhận đã đọc hay kiểm được implementation X0aFFUFU bị thiếu.

## Phần đã làm trong hộp

- Thêm `tools/qa/gfx/x0a_capture.mjs`, dùng chung giữa fixture Node và capture hiện hữu. Probe import namespace động của `/js/world.js`, `/js/terrain.js`, `/js/horizon.js`, kiểm `surfaceY`, `groundHeightNoDeck`, `updateHorizon`, và đọc an toàn `hp.dayNight.clearAirFogDensity`/`hp.pState.vy`.
- Thiếu export, module, trường số hoặc truy vấn bị lỗi được ghi tên, đường module và nguyên nhân trong cảnh báo `[x0a r160] … unavailable … capture degraded, excluded from parity`. Giá trị thiếu lưu `null`; số 0 thật giữ nguyên. Probe chỉ đọc; không gọi `updateHorizon`, không sửa vị trí/vận tốc/fog hoặc chính sách horizon của game.
- `x0a_shots.mjs` phục vụ helper của công cụ tại `/__x0a_capture.mjs` khi chụp cả cây cũ; không đòi thêm tệp vào cây r160. Snapshot mới có `captureSupport` và `projection`; protocol mới là `X0aFFUFUFU-1`. Không thêm launcher GPU hoặc chế độ exact giả cho công cụ SwiftShader này.
- `x0a_compare.mjs` từ chối capture degraded; so matrix camera và projection với sai số tuyệt đối tối đa `1e-6`. Sai projection có nguyên nhân đọc được, ví dụ `projection differs: element[10] base=0 other=0.000002, |delta|=0.000002 > 0.000001`. Thiếu/sai chiều/NaN/Infinity không lọt gate. Snapshot cũ thiếu projection không chứng minh được gate mới; không sửa kết quả lịch sử.
- Chỉ nạp `sharp` lúc thực sự decode ảnh, để chạy kiểm hợp đồng mà không cần gói ảnh. Không đổi công thức ΔE, gate raw mean≤1/p95≤3, noise mean<1 hoặc trừ noise.

Fixture là namespace module **tổng hợp** mang nhãn r160, import thực bằng Node; không chứa vendor, asset hoặc mã game tái dựng. Nó kiểm từng export thiếu, từng import lỗi, tệp horizon không tồn tại, hai trường thiếu, giá trị không hữu hạn, getter/query lỗi, dữ liệu đầy đủ và zero hợp lệ. Fixture gọi comparator thật với camera giữ nguyên và projection đổi quanh biên `1e-6`; capture degraded bị từ chối dù hai matrix bằng nhau. Đây là kiểm chức năng của code đo đang có, **không chứng minh capture path của `x0a_pairs.mjs` bị thiếu hoặc game r160 thật**.

## Kiểm chứng

`node --test --test-reporter=tap tests/x0a_capture.test.mjs`: **33 pass / 0 fail / 0 skip**. Kiểm cú pháp ba công cụ và fixture; kiểm phạm vi diff trước commit. Log và mẫu JSON thông báo nằm dưới `/work/evidence/x0affufufu/`. Không chạy whole-suite vì không sửa sản phẩm hoặc hợp đồng gameplay.

Chạy thêm `/work/evidence/x0affufufu/dry-compare.mjs` với `sharp` đã có sẵn ở `server/node_modules` (không cài gói): **4/4 trường hợp PNG tổng hợp đúng kỳ vọng**. Metadata đầy đủ cho PASS; cùng pixel nhưng đổi riêng projection cho FAIL; capture degraded cho FAIL; thiếu projection cho FAIL. Mỗi trường hợp lỗi có đúng nguyên nhân tương ứng, camera giữ nguyên. `dry-check.json` lưu cảnh báo và từng kết quả; `synthetic-comparator/` lưu fixture/đầu ra, đều ghi `hardwareProof=false`. Không phải ảnh game.

## Những việc không chạy / giới hạn bằng chứng

| Việc | Trạng thái |
|---|---|
| `x0a_pairs.mjs --merge <X0A_MERGE_SHA> --plan` trên lịch sử thật | **NOT RUN** — thiếu runner, merge SHA và Git ancestor; fixture không thay thế plan thật. |
| RTX 4060, first-parent r160 so candidate, T2/T3 ×24 view ×10h/21h, full asset exact | **NOT RUN** — chỉ làm trên host dưới gpulock; 96 cặp raw và noise riêng từng tier vẫn chưa được chứng minh. |
| Phone r160 fresh A/B, 844×390, NPC ẩn, cùng điều kiện | **NOT RUN** — đã bổ sung dòng kế hoạch host trong [HANDOFF](gfx/X0aFFUFUFU_HANDOFF.md). |
| Box T3 làm bằng chứng thẩm mỹ | **KHÔNG DÙNG** — ảnh X0aF lịch sử có alias full→lite và HTTP404 body N1, `assets/horizon/land.png`, audio. Không phải cảnh full đầy đủ. |
| Re-aim market, port, thcsnq, thcstp, rap78, bvviettiep | Không thực hiện: lượt này không dùng tour làm visual evidence. Nếu host dùng tour, phải chụp và kiểm lại sáu góc trước khi nhận. |
| Allowlist secscan URL whatwg | Tùy chọn, **NOT RUN** trên host; chỉ ghi URL chính xác trong HANDOFF, không sửa cấu hình scan hoặc tắt cảnh báo rộng. |

Đường bàn giao: [docs/gfx/X0aFFUFUFU_HANDOFF.md](gfx/X0aFFUFUFU_HANDOFF.md). Các trạng thái PARTIAL/lỗi/noise/cặp trượt trong X0aF cũ giữ nguyên. Không dùng kết quả fixture để đóng nghiệm thu GPU, full-asset aesthetics, phone noise hoặc toàn tour. Activities tabs, chess Board host API v1, fishing/kite hold split không có thay đổi.

STATUS: PARTIAL
