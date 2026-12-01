CIFIX26 — sửa hồi quy hợp đồng tài nguyên của runner OPS3 mặc định.

Base trong hộp: `7a83b5c2bfc955030401c05a6ea045837978d093`, cây sạch trước khi làm. Tái hiện bằng đúng lệnh CI từ gốc repo, không đặt `OPS3_CI_MODULE`: 23 test, 22 đạt / 1 hỏng / 0 skip, exit 1. Ca hỏng là `local and remote fixtures emit identical CI_FAIL/CI_SKIP/CI_OK and CIFIX protocol text`: thiếu `CI_TIMEOUT`, thay vào đó có `CI_OK ... fail=3`. Không có tệp được giao nào đã xanh trên base này. Toàn bộ log được giữ tại `/work/evidence/CIFIX26/`.

Candidate là bản sửa trong commit CIFIX26 này; SHA-256 của `jobs-out/OPS3/noibo_ci.next.mjs`: `23497ea7a0a5a2fc82226432409090e1bc3cc1475cacb8e3472b863f7bb043a5` (base: `5478222bb850295ae6a581b44d8b76e1ed780fbf64f820a408f4fda33c9e7bbd`).

Nguyên nhân gốc nằm ở việc đồng bộ thiếu một runtime trong NXUaF. `/work/attach/CIFIX26-in/culprit.diff:172` đổi assertion OPS3 từ có `CI_OK` thành có `CI_TIMEOUT` và không có `CI_OK`, nhưng phần resource chỉ được đưa vào `phaseD/noibo_ci.mjs`, không vào `jobs-out/OPS3/noibo_ci.next.mjs`. Test tại `jobs-out/OPS3/noibo_ci.next.test.mjs:8` mặc định import bản cùng thư mục; override chỉ dùng khi có `OPS3_CI_MODULE`. `docs/NX89_REPORT.md:119` ghi kiểm với live candidate bên ngoài, nên kết quả đó không bao phủ lệnh CI mặc định.

Trong runner OPS3 cũ, `collect` chỉ ghi lý do timedOut mà không tạo resource evidence, `finishSuite` không trả resource map, và `cycle` xử lý timeout như lỗi mã thường. Từ vòng sau, timeout nằm trong `still`, không còn `newFail`; điều kiện phát `CI_OK` bỏ sót resource còn lại. Rerun thành công còn có thể biến SIGKILL/timeout thành flaky pass. Đây là thiếu xử lý ở mã chạy, không phải kỳ vọng test sai.

Căn cứ giữ nguyên expectation: F3 của `/work/attach/CIFIX26-in/orig_spec.md` yêu cầu nguyên văn: “CI_OK must NOT be emitted while a TIMEOUT/OOM resource row remains; assert CI_TIMEOUT/absence of CI_OK”, đồng thời thêm ca không có resource vẫn phát `CI_OK`. Vì vậy CIFIX26 không sửa kỳ vọng hay assertion nào của test cũ; cả 23 ca OPS3, fixture và các fixture NX89 đều giữ nguyên byte. Thay đổi `CI_OK` cũ → `CI_TIMEOUT` + absence of `CI_OK` là thay đổi đã duyệt của NXUaF, được mã chạy trong lượt này thực hiện.

Các thay đổi hẹp, dùng lại đúng phần xử lý kết quả đã có của tracked runner:

| Tệp:dòng | Sửa gì và mục đích |
| --- | --- |
| `jobs-out/OPS3/noibo_ci.next.mjs:61` | Nhận deadline/SIGKILL có cấu trúc; ưu tiên TIMEOUT, không suy OOM từ chuỗi tùy ý; classify xét resource trước/sau. |
| `jobs-out/OPS3/noibo_ci.next.mjs:229` | Giữ code/exitCode/signal TAP tại đúng cấp YAML, không phân tích lại TAP bên trong AssertionError. |
| `jobs-out/OPS3/noibo_ci.next.mjs:537` | Collect giữ resource là fail và kiểm báo cáo hoàn tất; finishSuite tại dòng 580 trả resource map chung cho local/remote. |
| `jobs-out/OPS3/noibo_ci.next.mjs:840` | Review/flush pending loại resource-only khỏi việc sửa mã và vòng follow-up. |
| `jobs-out/OPS3/noibo_ci.next.mjs:897` | Rerun resource riêng ở concurrency 1, giữ fail khi rerun pass/mất kết quả, cho assertion thực đi tiếp, log mọi resource còn lại, lưu state và chặn `CI_OK`. |
| `jobs-out/OPS3/noibo_ci.resource.test.mjs:17` | Thêm 11 chứng nhân chạy trên runtime OPS3 mặc định; dùng lại các contract/fixture NX89 hiện hữu, không sửa chúng. |
| `KNOWLEDGE.md:1` | Ghi bẫy override so với lệnh mặc định và quy tắc giữ resource qua rerun; thêm nhật ký §10. |

Lệnh kiểm đã chạy (đạt / hỏng / skip; mỗi tệp chạy riêng):

| Lệnh từ gốc repo | Trước sửa | Sau sửa | Log trong `/work/evidence/CIFIX26/` |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 jobs-out/OPS3/noibo_ci.next.test.mjs` | 22 / 1 / 0, exit 1 | 23 / 0 / 0, exit 0 | `before.ops3.tap`, `final.ops3.tap` |
| `node --test --test-concurrency=1 jobs-out/OPS3/noibo_ci.resource.test.mjs` | 1 / 10 / 0, exit 1 (test mới, runtime chưa sửa) | 11 / 0 / 0, exit 0 | `before.resource.tap`, `final.resource.tap` |
| `node --test --test-concurrency=1 phaseD/noibo_ci.test.mjs` | 35 / 0 / 0, exit 0 | 35 / 0 / 0, exit 0 | `before.phaseD.tap`, `after.phaseD.tap` |

Các chứng nhân mới kiểm cả baseline/still, mẫu lớn, kết quả rerun bị mất, resource chuyển sang assertion/skip, pending/creating/follow-up, bisect/CIFIX với Git giả, và phân bố 33 structured kill / 2 AssertionError chứa TAP cháu / 1 timedOut / 12 lỗi thường. Ca rerun pass vẫn giữ 34 resource fail và không `CI_OK`; 14 lỗi thường giữ đường flaky cũ. Mọi assertion đều nằm trong fixture NX89 hiện có. Một control đã đạt trước sửa, 10 chứng nhân còn lại đỏ rồi xanh. Hai đường local/remote và no-resource vẫn được 23 test OPS3 gốc kiểm.

Tự soát nguồn: `review.json` xác nhận sáu khối classifier/parser/collect/review/flush/cycle được dùng lại trùng byte với tracked runner và `OPS3_CI_MODULE` không được đặt. SHA-256 của test OPS3 gốc trước/sau đều là `0a53c02cd1a6945d79e58096df4a90735ca9bfbad741b3534467e5237d17b5f4`. `unchanged-sources.json` ghi hash sáu tệp nguồn/test/fixture không đổi. Phiên Node: `v24.21.0`.

Selector chạy bằng `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`, chỉ chọn 23/1404 tệp (`full=no`), exit 1. Kết quả nguyên văn: `TEST_SELECT pass=314 fail=5 files=23 ms=560618 skip=11`, lưu trong `test-select.log`; đồ thị chọn tệp nằm trong `selection.json`. Năm lỗi đều ở `tests/qa/nx153_telemetry.test.mjs`, dừng khi xác minh Git object ghim `63f855fcbf65622f42e717c4e9eb816a7bc91f84` không có trong snapshot của hộp.

Đối chứng riêng bằng `node --test --test-concurrency=1 tests/qa/nx153_telemetry.test.mjs` trên worktree snapshot base `7a83b5c` và trên candidate: cả hai cùng 12 đạt / 5 hỏng / 0 skip, exit 1, trùng chính xác năm tên test và lỗi thiếu object. Xem `base.telemetry.final.tap`, `after.telemetry.tap`, `preexisting-telemetry.json`; worktree đối chứng đã được gỡ. Đây là lỗi có sẵn, không sửa ngoài phạm vi. Lượt gọi trước khi checkout worktree hoàn tất báo thiếu tệp, được giữ riêng ở `base.telemetry.before-checkout.txt` và không tính vào kết quả test.

11 skip của selector gồm một ca cần `R0_OV`, bốn ca cần các Git storage commit asset/audio, sáu ca host dành cho Mac; tên/lý do nguyên văn ở `selected-skips.txt`. Các bộ OPS3/resource/phaseD có 0 skip. Tổng 69 kiểm trực tiếp đều đạt; không có lỗi mới trong các tệp được chọn. `git diff --check` đạt; `scope-audit.json` xác nhận đúng bốn tệp thường trong phạm vi. Các thay đổi tới asset, ASSETS_SHA, tools/ai và các đường cấu hình bị cấm đều bằng không.

Acceptance sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX26 --out /work/evidence/CIFIX26/accept-check.json`; nhật ký đầy đủ ở `accept-check.log`, kết quả máy ở `accept-check.json`. Chỉ kiểm chức năng bằng IO/transport/Git giả; không có kết luận về Docker/SSH thật hay hiệu năng.

STATUS: GO
