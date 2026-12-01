# CIFIX35 — hồi quy NX152 sau NYFb

Ngày kiểm tra: 2026-11-12. Base hiện tại: `74c5ecc9de7bfe337489115bec0ce0344c576443`, cây làm việc ban đầu sạch. Đã đọc primer trước khi khảo sát, quy tắc repo và đặc tả NYFb được đính kèm. Dùng `culprit.diff` của merge `685c129` để phân tích; không dựng tổ tiên hay bisect lịch sử noibo. Bằng chứng thô: `/work/evidence/CIFIX35/`.

Kết quả: đã sửa lỗi không chạy catalog trong smoke ngắn ở mã thực thi. Tệp NX152 nguyên vẹn chuyển từ **8 đạt / 7 hỏng / 0 skip** sang **9 đạt / 6 hỏng / 0 skip**. Chưa thể làm xanh sáu ca đòi native uWS thật vì binary được cấp không tương thích glibc của hộp. Không có tệp nào trong danh sách đã xanh toàn bộ trên base.

## Nguyên nhân gốc và phạm vi sửa

1. NYFb thêm `server/test/nx152_workers.test.js`; ca API/IPC chạy `seconds:1`, yêu cầu có action `catalog` thật. Trong harness, mốc `measurementStart` bắt đầu trước discovery, còn vòng điều khiển chỉ chạy nếu chưa hết ngân sách. Base ghi 17 discovery action rồi dừng ở `measurementMs:1531.71`, không thực hiện catalog dù reconciliation đạt. Đó là giả định thời gian do test mới phơi bày: vòng lặp có thể chạy **không lượt nào**. `culprit.diff` cho thấy điều kiện vòng lặp đã có trước NYFb; merge thêm test 1 giây làm lỗi trở thành hồi quy CI. Không phải lỗi tìm repo theo cwd: server root được xác định từ `import.meta.url` và các HTTP discovery trả kết quả thật.

   Sửa tại `server/bots/v2_scenarios.mjs:626` và `:691`: dùng `do/while` để hoàn thành ít nhất một lượt điều khiển thật trước khi kiểm deadline. Giữ mốc đo trước discovery, thời lượng được yêu cầu, đồng hồ thật, kiểm abort, lấy mẫu, ghi nhận HTTP và JSONL v1. Một lượt có thể vượt ngân sách ngắn; thời gian thực tế vẫn được ghi nguyên vẹn, giống các lượt đang chạy dở trước đây. Không thêm dữ liệu catalog giả, không tăng `seconds` của test.

2. NYFb phát triển/nghiệm thu trên Mac native, nhưng test mới được nhập vào CI Linux hp-box. `loadUws()` trực tiếp ở base trả `false`: `uws_linux_x64_137.node` cần `GLIBC_2.38`, trong khi Debian bookworm của hộp có glibc 2.36, Node v24.21.0, Linux x64 ABI 137. Sáu ca gồm uWS 0/2, probe-failure cleanup, malformed boot source và abort trước/sau capture đều nhận `i1g_uws_unavailable` trước khi đạt hành vi được kiểm. Đây là thiếu điều kiện admission native khi mang test vào CI; không phải lỗi `workers` trong health hay shutdown.

   Đặc tả gốc `/work/attach/CIFIX35-in/orig_spec.md:34` yêu cầu **“No skip for missing uWS.”**; dòng 35 nêu **“The Mac removes the hp-box glibc incompatibility”**; mục 2 yêu cầu **“Explicit worker mode must not fall back if loadUws fails.”** Vì vậy đổi sang ws, giả proof hoặc bỏ qua test sẽ vi phạm ý định đã duyệt. Không sửa các kiểm tra đó. Cần runner/phụ thuộc native tương thích để khép sáu ca; hộp không có mạng, cấm cài gói hoặc sửa/vendor phụ thuộc và công việc không cho thay image/lock/CI. Không có bản sửa mã thực thi hợp lệ nào khiến binary thiếu GLIBC nạp thành công trong các giới hạn này.

Kiến thức mới được ghi ở `KNOWLEDGE.md:1` và nhật ký `KNOWLEDGE.md:2377`, cùng commit với mã.

## Kiểm thử trước/sau

Các lệnh dưới chạy từ gốc repo. Không chạy cả bộ test.

| Lệnh | Trước | Sau | Bằng chứng |
| --- | --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx152_workers.test.js` | exit 1; 15 test: 8 đạt, 7 hỏng, 0 skip | exit 1; 15 test: 9 đạt, 6 hỏng, 0 skip | `before.tap`, `after.tap` |
| `cd server && node --test --test-concurrency=1 test/i1g_harness.test.js` | exit 0; 5 đạt, 0 hỏng, 0 skip | 5 đạt, 0 hỏng, 0 skip trong selector | `before-i1g-harness.tap`, `test-select.log` |
| `node --test tests/qa/nx153_telemetry.test.mjs` trên snapshot base cung cấp; cùng tệp trong selector sau sửa | exit 1; 12 đạt, 5 hỏng, 0 skip | 12 đạt, 5 hỏng, 0 skip | `base-nx153.tap`, `base-nx153-result.json`, `nx153-comparison.json` |
| `node --check server/bots/v2_scenarios.mjs` | Không chạy riêng | exit 0 | Kiểm cú pháp sau sửa |
| `git diff --check` | Cây sạch | exit 0 | Kiểm patch sau sửa |

Smoke bổ sung giữ JSONL thô để so hành vi, không suy hiệu năng từ thời gian trong hộp:

```sh
cd server && node bots/v2_scenarios.mjs --smoke --actors 2 --seconds 1 --warmup-seconds 0 --v2 1 --seed 152 --run-id cifix35_before --out /work/evidence/CIFIX35/before.jsonl
cd server && node bots/v2_scenarios.mjs --smoke --actors 2 --seconds 1 --warmup-seconds 0 --v2 1 --seed 152 --run-id cifix35_after --out /work/evidence/CIFIX35/after.jsonl
```

Cả hai exit 0. Trước: 17 HTTP, 15 snapshot, không catalog. Sau: 25 HTTP, 23 snapshot, catalog HTTP 200, reconciliation true, `aborted:false`, 0 server/bot/decode/connect errors. `before-summary.json`, `after-summary.json` lưu số thô; hai tệp `*-smoke.log` lưu stdout/stderr. Trong test NX152 sau sửa, ca ws cũng xác nhận child exit 0, không signal/leak, timer sau dừng bằng 0; không nhận worker proof cho chế độ omitted.

Selector liên quan đã được chạy với `full=no`, chọn 29/1.414 tệp:

```sh
node /work/attach/primer/test_select.mjs --files server/bots/v2_scenarios.mjs --json --no-cache
node /work/attach/primer/test_select.mjs --base 74c5ecc9de7bfe337489115bec0ce0344c576443 --run --no-cache
```

Kế hoạch ở `selection.json`; kết quả đầy đủ ở `test-select.log`, exit 1. Dòng nguyên văn:

```text
TEST_SELECT pass=352 fail=11 files=29 ms=816849 skip=11
```

Nhóm server gồm capture 7/7, harness 5/5, NX112 6/6 và NX152 9 đạt/6 hỏng; 0 skip. Năm lỗi còn lại thuộc NX153 telemetry: thiếu đối tượng Git ghim `63f855fcbf65622f42e717c4e9eb816a7bc91f84`. Đã chạy riêng đúng tệp đó trong worktree tạm của **snapshot base hiện tại `74c5ecc`**, kết quả cùng 5 tên lỗi và lỗi thiếu revision; không dựng lại revision lịch sử bị thiếu. Worktree tạm đã được gỡ. Không sửa telemetry vì đây là lỗi có trước bản sửa này; log và bảng so nằm trong `base-nx153.tap`, `nx153-comparison.json`. Test và runtime telemetry không đổi so với base.

Sau khi thêm KNOWLEDGE/báo cáo, kế hoạch cuối `selection-final.json` chọn 32 tệp, `full:false`, thêm đúng ba tệp và không bỏ tệp nào. Chạy bổ sung đúng phần tăng thêm:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e9_xq_labels.test.mjs tests/solo_public.test.mjs tests/v2/nx48_asset_manifest.test.mjs
```

Exit 0, **77 đạt / 0 hỏng / 0 skip**, log `docs-selected.tap`. Tổng selector và phần bổ sung: **32 tệp, 429 đạt / 11 hỏng / 11 skip**. Không cộng lại các lượt NX152 chạy riêng. Các skip là điều kiện đã có trong test không sửa; log giữ nguyên tên/lý do, không coi input thiếu là đã đạt. Không thêm lỗi quan sát được: 6 lỗi native NX152 và 5 lỗi NX153 đều đã tái hiện trên base.

## Test và hợp đồng được giữ

Không thêm/sửa/xóa test, không đổi kỳ vọng, ngưỡng, timeout, skip hay TODO. SHA-256 của test NX152 trước/sau đều là `6c2d063d82a7a2665ee091195a6859aa06ba45ddc5e04dd2b035fd4e3e4642db`; `identities.json` xác nhận. Do không đổi test, không có kỳ vọng cũ → mới cần miễn trừ. Fixture JSONL cố định, parser, probe và negative control missing-native vẫn đạt; sáu lỗi native được giữ hiển thị.

Chỉ sửa harness, KNOWLEDGE và báo cáo này. Không sửa transport/helper bootstrap/package/lock, asset/ASSETS_SHA, tools/ai, image, CI hoặc node_modules; không cài gói, không spawn tác tử, không push/deploy. `native.json` lưu nguyên lỗi loader; `nyfb-harness.diff` giữ phần runtime của diff thủ phạm. Không tuyên bố đã nghiệm thu uWS, hiệu năng hoặc GPU.

Nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX35`; lưu kết quả ở `/work/evidence/CIFIX35/accept-check.log`. Với báo cáo NO-GO, kiểm tra này chỉ xác nhận cấu trúc báo cáo và bàn giao; không thay thế các test còn hỏng.

STATUS: NO-GO: còn 6 test native uWS hỏng vì binary cần GLIBC_2.38 nhưng hp-box chỉ có 2.36; cần môi trường native tương thích, không được fallback/skip.
