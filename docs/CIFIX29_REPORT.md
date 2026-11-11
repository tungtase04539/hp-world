# CIFIX29 — pin nguồn legacy sau GBFXc

Base tái hiện: `d4e10b66b660526118be3558534978141865c97d`, Node `v24.21.0`, chạy từ `/work/repo`. Cả hai tệp được giao còn đỏ trên base này; không có tệp “đã xanh” để giữ nguyên. Bằng chứng được ghi dần tại `/work/evidence/CIFIX29/`.

Nguyên nhân là kỳ vọng hash nguồn của hai test mới còn ghim snapshot trước GBFXc. Không phải lỗi import, thiếu gói hay thay đổi hình học. `culprit.diff` được cấp xác nhận GBFXc thêm đúng ba đối số seed vào những span này: UBND mặt trước `0x55424e44`, mặt bên `0x55424e53`, Rạp Tháng Tám `0x52415038`. Test NX122 trượt một source gate, còn bốn test hành vi đã đạt. NX123 dùng cùng gate trong test legacy và trong cả hai tiến trình tier, nên một pin cũ gây ba lỗi.

Áp dụng ngoại lệ tại mục 3 của CIFIX29: sửa test sai sau thay đổi có chủ đích. Giữ runtime GBFXc để bảo toàn việc painter sở hữu RNG riêng; hoàn nguyên ba lời gọi sẽ đi ngược yêu cầu đã duyệt. Không đổi mã game, asset, ASSETS_SHA hoặc công cụ AI.

## Căn cứ cho từng kỳ vọng đổi

Đặc tả `/work/attach/CIFIX29-in/orig_spec.md:51` yêu cầu:

> “New `js/rng_local.js`: `export function localRandom(seed)` = the dirtRandom LCG … Seed = a fixed per-painter integer constant, or a function of a STABLE key … never call order or time.”

Ngay dòng 52:

> “VISUAL keys: route that painter's draws through its own `localRandom` … Same loop counts, colours, sizes, alpha formulas.”

Dòng 57:

> “No colour/LUT/density/geometry change; draw calls/triangles unchanged.”

Đây là yêu cầu CIFIX29 dẫn chiếu để xét ý định GBFXc, không phải giao lại toàn bộ nghiệm thu GBFXc. Báo cáo GBFXc vẫn ghi PARTIAL; việc này không nhận thêm kết quả parity/capture.

| Test / span đầy đủ, chuẩn hóa CRLF→LF | Kỳ vọng cũ | Kỳ vọng hiện hành |
|---|---|---|
| NX122 `buildUBND` | `4d43c6335ce27e5b092798a76c2ef8163c513a9cc41fdef22707a1422f24fc05` | `7e85614de7a552799c1f59e0f2bb1975af0e975d3e80dc0439d02b1355b4d9be` |
| NX122 block inline khuôn viên | `fcb92e3db29c814f3c288ce1d1790d9e6b626e21f418b313644cdb3a262bdb7d` | Giữ nguyên |
| NX123 block `// Rạp Tháng Tám —` tới trước `// Nhà Kèn —` | `83ffda29efe50b0b6b5f1d313271c62319a54ccfe05d82ba6c2aae5780b03f6c` | `7d351cbd675ab28cd92f1dbcb9cee9f880a1bdcbdca22547d6819c08165fa80f` |

Với **NX122**, hai dòng trong `culprit.diff:443` và `:452` tương ứng `js/world.js:19144` và `:19170` chỉ thêm `, localRandom(0x55424e44)` và `, localRandom(0x55424e53)` vào hai lời gọi speckle. Tính hash span hiện tại sau khi bỏ đúng hai đối số đó trả lại chính xác pin cũ `4d43…fc05`; hash span không sửa là `7e85…d9be`. Như vậy toàn bộ constructors, kích thước, màu, vị trí, vòng lặp và collision trong span vẫn đúng bằng nguồn đã duyệt. Block inline thứ hai cũng khớp pin cũ. Literal số đo legacy 5.500 tris / 53 mesh / 58 material draws và tám tree collider được giữ nguyên.

Với **NX123**, `culprit.diff:506` tương ứng `js/world.js:21285` chỉ thêm `, localRandom(0x52415038)` vào lời gọi speckle mặt tiền. Bỏ đúng đối số này khỏi span hiện tại trả lại chính xác pin cũ `83ff…3f6c`; hash span nguyên vẹn là `7d35…a80f`. Cả năm constructors/positions dùng dựng oracle legacy còn nguyên byte, nên inventory vẫn là 60 tris / 5 mesh / 10 material-group draws. Kỳ vọng mới chỉ ghi nhận nguồn RNG đã được yêu cầu đổi, không đổi oracle hình học hay trần thay thế 60 tris / 5 mesh.

Phép chứng minh này đọc snapshot hiện tại và các dòng +/- trong bản diff được cấp; không checkout, tìm merge hay dựng lại cây tổ tiên noibo. Script kiểm từng dòng thêm/bớt khớp `culprit.diff` và kiểm SHA-256 đầy đủ, không lọc/chuẩn hóa đối số khi chạy test thật. Xem `hash-proof.json`, lệnh tái chạy `node /work/evidence/CIFIX29/prove-pins.mjs`.

## Thay đổi

- `tests/lm/nx122_ubnd.test.mjs:20`: thêm pin tích hợp đã review; giữ nguyên `SOURCE` và `BASE` lịch sử. `:207` vẫn hash toàn span với cùng anchor, unique checks và LF. `:294` truyền pin lịch sử riêng cho `--probe-base`, giữ kiểm HEAD đúng dispatch BASE. `:578` test thường kiểm pin tích hợp và đổi tên cho đúng ý nghĩa. Callback bọc `() => sourceGate()` tránh truyền nhầm TestContext thành bảng pin.
- `tests/lm/nx123_rap78.test.mjs:23`: cập nhật đúng pin source sau review và chú thích lý do. Gate tại `:32` vẫn kiểm toàn block và đúng năm BoxGeometry; mọi assertion hành vi, footprint, số lượng, night path, determinism và ngưỡng giữ nguyên.
- `KNOWLEDGE.md:2366`: ghi bẫy pin nguồn legacy sau GBFXc và việc tách pin dispatch/probe với pin tích hợp. Không thêm/xóa/skip test, không thêm điều kiện chấp nhận nguồn cũ hoặc ngưỡng dung sai.

`guard-negative-controls.json` ghi 6/6 đối chứng âm: thay một giá trị hình học, palette hoặc seed trong từng span đều bị chính gate hiện hành từ chối. Gate lịch sử NX122 cũng vẫn từ chối span GBFXc hiện tại. `landmark-painter-proof.json` trích thực ba callback và helper speckle để replay với prefix RNG chung `[0,1,31,4500,24513]`: mỗi callback chỉ có một hash lệnh vẽ, 0 lần tiêu RNG chung; lần lượt 227/86/113 fillRect. Đây là bằng chứng lệnh canvas, không phải raster hay hiệu năng GPU.

## Lệnh và kết quả

Các test dưới được chạy cả trước và sau thay đổi, từng tệp riêng từ gốc repo bằng đúng CLI. Nhật ký giữ nguyên tại `before-*.tap`, `after-*.tap`.

| Lệnh | Trước: đạt / hỏng / skip; exit | Sau: đạt / hỏng / skip; exit |
|---|---|---|
| `node --test --test-concurrency=1 tests/lm/nx122_ubnd.test.mjs` | 4 / 1 / 0; 1 | 5 / 0 / 0; 0 |
| `node --test --test-concurrency=1 tests/lm/nx123_rap78.test.mjs` | 0 / 3 / 0; 1 | 3 / 0 / 0; 0 |
| `node --test --test-concurrency=1 tests/gfx_gbfxc_rng.test.mjs` | 22 / 0 / 0; 0 | 22 / 0 / 0; 0 |
| Tổng test liên quan | 26 / 4 / 0 | 30 / 0 / 0 |

NX122 trước/sau có kết quả build hoàn toàn giống nhau ở cả T3/T1, gồm geometry hash, canvas-command hash, 5.355/3.961 tris, 6 mesh, 11 solid và 12 collider. NX123 sau khi qua gate chạy đủ hai tier: legacy 60/5/10, candidate 60/3/3; 120 đỉnh, structuralOutside=0, nightHydrated=true. Trước sửa NX123 dừng ở gate nên không nhận đã đo hành vi tier của nó trên base.

Kiểm tĩnh bổ sung: `node /work/evidence/CIFIX29/prove-pins.mjs` thoát 0, `PIN_PROOF blocks=3 exact_seed_argument_changes=3 painters=3 prefixes=5 shared_calls=0 negative_controls=6/6`. `git diff --check` thoát 0.

Selector xem danh sách bằng `node /work/attach/primer/test_select.mjs --files tests/lm/nx122_ubnd.test.mjs,tests/lm/nx123_rap78.test.mjs,KNOWLEDGE.md,docs/CIFIX29_REPORT.md --json`: `selected=37/1408 full=no`, lưu `selection-preview.json`. Các cạnh quét repository giải thích những test phụ thuộc gián tiếp. Kiểm nhận bắt buộc sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX29 --out /work/evidence/CIFIX29/accept.json`; checker chạy `node /work/attach/primer/test_select.mjs --base d4e10b66b660526118be3558534978141865c97d --run` cho phần bị ảnh hưởng, không chạy full suite.

Kết quả thực sau commit sửa `66b043b`: `TEST_SELECT pass=425 fail=6 files=37 ms=729909 skip=20` (selector exit 1). Sáu lỗi thuộc `tests/e10_hermetic_census.test.mjs` và `tests/qa/nx153_telemetry.test.mjs`; checker chạy lại hai tệp trên chính dispatch base `d4e10b6` và cả hai vẫn đỏ. `classified.new=[]`, `unknown=[]`, hai tệp được phân loại preexisting; giữ nguyên ngoài phạm vi CIFIX29. Đây là đối chứng base của lượt sửa, không phải tìm lịch sử merge noibo.

Kiểm nhận thoát 0: `ACCEPT_SUMMARY ok=1 status=GO fails=-`, chỉ cảnh báo `tests_preexisting`; 0 todo/skip mới và 0 tệp chưa commit. Chi tiết và phần đuôi selector ở `accept.json` / `accept.log`. Sau commit bổ sung kết quả chỉ vào báo cáo này, kiểm nhận lại bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX29 --no-tests --out /work/evidence/CIFIX29/accept-final.json`: kiểm trạng thái cuối, không lặp 37 tệp đã kiểm.

Phạm vi kết luận là sửa hai hồi quy CI do pin cũ. Không chạy browser/GPU vì mã game không đổi; không coi lượt này là nghiệm thu parity, màu hoặc perf của GBFXc. CI noibo sẽ chạy toàn bộ sau gộp.

STATUS: GO
