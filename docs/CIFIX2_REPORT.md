# CIFIX2 — sửa hồi quy proof I1eFUF (2026-11-08)

Test được giao đã xanh: **2 đạt / 1 hỏng / 0 skip → 3 đạt / 0 hỏng / 0 skip** bằng đúng lệnh CI. Lỗi nằm ở bước khởi tạo môi trường Node của test. Bản sửa nạp harness sẵn có; mọi assertion, fixture và kỳ vọng giữ nguyên.

Base hộp: `c95d19b237e322e1fc1d991fab9923359824d9f9` (snapshot noibo được cấp), Node `v24.21.0`, worktree ban đầu sạch. Đã đọc primer trước, rồi CLAUDE.md, phần KNOWLEDGE.md liên quan, `orig_spec.md`, `failures.txt` và `culprit.diff`. Không tìm lại merge hay dựng tổ tiên noibo; nguồn đối chiếu thay đổi I1eFUF là diff đính kèm.

## Nguyên nhân gốc và sửa đổi

Trong `culprit.diff`, I1eFUF bỏ `baseOpts`/skip theo cây BASE khỏi test consumer cửa hàng để test chạy thực sự trong CI. Nhưng tệp proof chưa đăng ký loader/DOM dành cho Node. Lệnh CI không có `--import`; vì vậy dynamic import `js/interior/shop4.js` thất bại ngay ở `import * as THREE from 'three'`, trước khi tạo scene hoặc kiểm fixture. Lỗi tái hiện đúng là `ERR_MODULE_NOT_FOUND: Cannot find package 'three' imported from /work/repo/js/interior/shop4.js`.

`index.html:246` đã ánh xạ `three` tới `lib/three.module.js` cho trình duyệt. Node không đọc import map HTML. `tests/net/loader.mjs:7` cung cấp chính ánh xạ này tới Three.js thật trong repo; `tests/net/register.mjs:3` đăng ký loader và `:18` cung cấp canvas/DOM tối thiểu. `tests/v2/g8_client.test.mjs:4` cũng dùng harness này trước khi import cùng consumer.

- `tests/v2/i1e_proof.test.mjs:7`: thêm chú thích và `import '../net/register.mjs'` trước dynamic import shop4 tại `:40`. Không đổi mã game vì consumer/import map hiện có là đúng; đây là lỗi setup test khi chạy độc lập.
- `KNOWLEDGE.md:2339` và `:13276`: ghi nguyên nhân và bẫy khi bỏ skip nhưng quên preload.
- `docs/CIFIX2_REPORT.md:1`: báo cáo và bằng chứng.

## Test thay đổi và bằng chứng giữ nguyên hợp đồng

Chỉ tệp test `tests/v2/i1e_proof.test.mjs` thay đổi phần setup; không đổi tên test, assertion, skip, ngưỡng, kỳ vọng hay số fixture. Không thêm test mới. So sánh bỏ đúng hai dòng mới khỏi candidate khôi phục byte-for-byte tệp base, cùng SHA-256 `4686ecfcfcc3bdbe9f0aca6a97b51018140cd62f84a81bb958558623ba0ad0ff` (`/work/evidence/cifix2/assertions-unchanged.json`).

| Test | Kỳ vọng cũ → mới | Bằng chứng |
| --- | --- | --- |
| Off graph / producer hooks | Giữ nguyên mọi invariant cạnh, guard và isolation | Nội dung thân test không đổi; đạt cả trước/sau. |
| Shop consumer / lifecycle | 192 fixture, digest `56ed056732cb7e05c54a01541e1b33a0b6e2b1360d0f647ce6ad5bb61749d7ea` → chính giá trị đó | Chỉ thêm harness để chạy được; vòng template/tier/hour, update, render, dispose và assertion hash tại `:66` nguyên vẹn. |
| Public planner / tolerance | Hai lần planner cùng cây bằng nhau; chỉ nhận exact pinned refusal identities → giữ nguyên | Nội dung thân test không đổi; đạt cả trước/sau. |

Đặc tả gốc F1 yêu cầu **“DO NOT re-pin a whole-set hash at all”**; F6 yêu cầu **“Existing E1 commands must keep passing: `tests/v2/i1e_*.test.mjs`”**. Sửa setup đáp ứng yêu cầu chạy test độc lập, giữ invariant F1 và hash hành vi consumer hiện có; không ghim lại graph/plan, không nới tolerance. Không dùng ngoại lệ đổi kỳ vọng: **không có giá trị kỳ vọng nào được đổi**. Không khôi phục skip theo cây BASE và không cài gói/npm.

## Kiểm chứng

Các lệnh dưới chạy từ gốc repo, tuần tự theo từng đợt. Không chạy toàn bộ suite hay kiểm trình duyệt vì thay đổi chỉ là setup Node của một tệp test.

| Lệnh | Trước: đạt / hỏng / skip | Sau: đạt / hỏng / skip | Exit và log |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 tests/v2/i1e_proof.test.mjs` | 2 / 1 / 0 | 3 / 0 / 0 | 1 → 0; `/work/evidence/cifix2/before.tap`, `after.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | 2 / 1 / 0 | 2 / 1 / 0 | 1 → 1; `e10-base.log`, `e10-patched.log`, `e10-comparison.json` cùng thư mục evidence |

Sau đối chứng E10 và khôi phục candidate, chạy lại đúng lệnh proof vẫn **3 đạt / 0 hỏng / 0 skip**, exit 0 (`final-proof.tap`).

Chọn vùng ảnh hưởng bằng:

```sh
node /work/attach/primer/test_select.mjs --base c95d19b237e322e1fc1d991fab9923359824d9f9 --json
node /work/attach/primer/test_select.mjs --base c95d19b237e322e1fc1d991fab9923359824d9f9 --run
```

Selector chọn **15/1176 tệp, full=no** từ thay đổi tệp proof, gồm các test quét repo và các kiểm tra isolation liên quan. Kết quả thực: **`TEST_SELECT pass=125 fail=1 files=15 ms=199821 skip=14`**, exit 1. Log đầy đủ: `/work/evidence/cifix2/test-selection-run.log`; danh sách/lý do: `test-selection.json`. 14 skip có sẵn do thiếu input R0_OV/R0_ATTACH, Git object asset pin và Python+Pillow; không thêm điều kiện skip.

Failure duy nhất là `E10 every pinned Git, host or box input declares its environment contract`. Đối chứng thay tạm **chỉ** nội dung proof về byte của snapshot được cấp rồi khôi phục candidate trong `finally`: trước và sau đều 2 đạt / 1 hỏng / 0 skip, đúng cùng 11 input chưa khai báo; không có tên proof/harness trong danh sách lỗi. Danh sách đầy đủ và hash hai phiên bản lưu ở `e10-comparison.json`; lỗi nền này cũng đã được ghi ở KNOWLEDGE.md mục A2GR. Không sửa test E10 hoặc các chủ thể ngoài phạm vi CIFIX2.

Hai lượt proof trước/sau đều có thông báo Git `fatal: Needed a single revision` từ planner khi kiểm object pin không có trong snapshot; test xác minh tính xác định/refusal, không chứng nhận build asset. Kết quả proof sau sửa vẫn exit 0; không đổi xử lý refusal để che thông báo.

`git diff --check` đạt. Phạm vi cuối gồm đúng tệp proof, KNOWLEDGE.md và báo cáo này; không đổi asset/ASSETS_SHA, tools/ai, public planner, mã game hay dependency. GO ở đây dành cho hồi quy CIFIX2 đã sửa; lỗi nền E10 và các gate phát hành I1eFUF không được coi là xanh.

STATUS: GO
