NXLdFU — Xác minh provenance G4b (2026-11-11)

Snapshot được giao đã chứa đúng bản sửa cần thiết. Kiểm tra nội dung lúc bắt đầu, khi working tree sạch: chuỗi `lotKind:row.kind,kitMaxLevel` xuất hiện đúng 1 lần trong `js/shared/interior.js`; SHA-256 thực tế và `content/v2/jobs_food_look.json:source.roomSourceHash` cùng bằng `1a6bc3f31f765f17ffb8bc061217f29578c726a70312de0f6f6bd3f704bd76ac`. Giá trị cũ trong đề là `a483192c7302a96ed80f65858aca7c4a93f52731eb0209cf9a430f100945fdfc`. Kết luận dựa trên byte của tệp, không suy từ lịch sử Git.

JSON có 0 dòng thay đổi so với snapshot, khác dự kiến 1 dòng trong đề vì hash đã đúng từ đầu. Lỗi 4 pass / 1 fail không tái hiện: lệnh bắt buộc đạt 5/5 ngay trên nội dung nguyên trạng. Thay đổi của lượt này chỉ là báo cáo; không thêm fixture hay sửa test.

Nguồn gốc được kiểm qua `resolveNx20Inputs('g4b')` trong `tests/helpers/nx20_inputs.mjs`: kiểm manifest ghim hash, byte nén/giải nén, SHA-256 raw/LF/semantic rồi cấp thư mục tạm cho generator. Đủ 18 đầu vào, từng hash đều khớp `source.hashes`. Lệnh `node tools/v2/gen_g4_look.mjs --input <verified-NX20-g4b-originals> --check` thoát 0; cả `content/v2/jobs_food_look.json` và `assets/v2/food/food-glyphs.svg` khớp nguyên byte với output tái sinh, byte và mtime đều giữ nguyên. Không cần chế độ ghi.

Kiểm thử:

- `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4b_data.test.mjs`: 5 pass, 0 fail, 0 skipped, 0 todo; exit 0. Bao gồm hai lần generator `--check`, kiểm byte/mtime và reproduction chính xác.
- `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`: chọn 16/1.301 tệp, không chạy full suite; exit 0. Dòng tổng: `TEST_SELECT pass=213 fail=0 files=16 ms=429472 skip=11`. Có 1 skip thiếu R0_OV, 4 skip thiếu Git object asset và 6 skip môi trường host/Mac; các phần này không được coi là đã đạt.

Rà Task 2 bằng `rg -n 'interior[.]js' tests/v2/*.test.mjs`: có `g4b_geometry`, `g7_scene`, `g8_client`, `nx50_food_interiors`, `nx51_service_interiors`, `nx52_retail_interiors`, `nx53a_shop_room` (đều là `.test.mjs` dưới `tests/v2/`). Chúng import quy tắc/budget, không kiểm SHA-256 của `interior.js`; phần hash trong `nx52_retail_interiors` kiểm các JSON D3 (`layouts`, `props`, `materials`, `furniture`), còn `nx51_service_interiors` chỉ có chú thích về hash nguồn. `g4b_data.test.mjs` là consumer duy nhất của `gen_g4_look.mjs` trong các test v2 và kiểm provenance gián tiếp qua generator. Không tìm thấy JSON nào khác dưới `content/v2/` có `roomSourceHash`.

`js/shared/interior.js`, `js/shared/shop4_room.js` và `server/src/game/interiors.js` được giữ nguyên byte; đối chiếu SHA-256 trước/sau nằm trong bằng chứng. Không cài phụ thuộc, không push.

Bằng chứng ngoài repo: `/work/evidence/nxldfu/initial-state.json`, `final-state.json`, `generator-check.json`, `generator-check.log`, `g4b-data.log`, `g4b-data.exit`, `hash-readers.json`, `test-select.log`, `test-select.exit`. Kiểm nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag NXLdFU --out /work/evidence/nxldfu/accept-check.json`; kết quả được lưu trong `accept-check.json` và `accept-check.log` cùng thư mục.

STATUS: GO
