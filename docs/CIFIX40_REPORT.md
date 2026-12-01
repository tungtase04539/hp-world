# CIFIX40 — kiểm lại NX131 sau CIFIX27

**Đã xanh trên `a88e870e969717af9639cbc01bb06585802d4c17`.** Cây đầu lượt sạch, Node `v24.21.0`. Chạy nguyên lệnh CI hai lần đều đạt **13 đạt / 0 hỏng / 0 skip / 0 todo**, exit 0. Theo mục 1 của việc, giữ nguyên runtime và test đã xanh; CIFIX40 chỉ ghi nhận kết quả và kiến thức.

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác, rồi `CLAUDE.md`, phần KNOWLEDGE liên quan, `docs/CIFIX27_REPORT.md`, đặc tả NYAa và tư liệu CIFIX40. Không tìm merge thủ phạm trong Git hoặc dựng lại tổ tiên noibo.

## Nguyên nhân và tình trạng bản sửa cũ

`/work/attach/CIFIX40-in/culprit.diff:337` thêm trực tiếp biển `ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG` qua `k.sign(...)`. Quét đúng dòng nguồn này như dữ liệu tĩnh trả một `unpaired-vietnamese`, fingerprint `c48379fab839c0f56b1edff50adae9a8834b5a7cc08a92ed843867757fb97fc4`, trùng nguyên nhân lỗi inventory mà CIFIX27 đã xác minh. Ratchet không miễn mọi biến thể tên địa danh: bản chữ đầy đủ/viết hoa cần cặp dịch được chứng minh.

Trên base được giao, `js/lm/ubnd.js:203` đã có `signName = {vi, en}`; `:204` truyền `signName.vi` làm dòng chính và `signName.en` qua tùy chọn `sub`. Quét riêng toàn bộ module hiện tại trả **0 finding**. Test nguyên vẹn còn quét inventory thực hai lần, kiểm byte deterministic, đầy đủ owner và baseline version 1; ca này đạt trong cả hai lượt. Bằng chứng đối chiếu: `/work/evidence/cifix40/ubnd-sign-diagnostic.json`; script tái lập chỉ đọc dòng diff và source hiện tại, không dựng cây lịch sử.

Log CI đính kèm ghi **0 đạt / 1 hỏng / 0 skip**, exit 1, lỗi bao ngoài với `signal: SIGKILL` sau khoảng 15,7 giây; không có assertion inventory hỏng. **Không tái hiện hoặc xác định được nguyên nhân SIGKILL.** Chẩn đoán literal không chứng minh nguyên nhân tín hiệu này. Báo cáo CIFIX27 cũng tách riêng hai vấn đề và đã chốt NO-GO vì nghiệm thu 444 tệp quá giờ; không coi kết quả nghiệm thu cũ là GO, không lặp lại bản sửa cũ hay suy luận OOM từ bisect.

Ý định NYAa vẫn được giữ: đặc tả TASK 2 yêu cầu “Preserve the colonial facade, SLATE mansard, lawn and fence” và “keep official landmark lettering only”. CIFIX40 không đổi builder hoặc chữ biển. Cặp dịch đã có giữ nguyên tên Việt và thêm bản dịch tên cơ quan; không có thay đổi hình học, mái, footprint, collision, suppression hoặc đăng ký landmark trong lượt này.

## Thay đổi trong CIFIX40

- `docs/CIFIX40_REPORT.md:1`: ghi nhận base đã xanh, đối chiếu nguyên nhân đã biết và giới hạn chứng cứ SIGKILL.
- `KNOWLEDGE.md:2381`: thêm đầu nhật ký §10 về kết quả kiểm lại NX131 và bẫy suy nguyên nhân tín hiệu từ lỗi literal.

Không tệp test nào được thêm/sửa/xóa; không đổi kỳ vọng, ngưỡng, skip/todo, scanner, baseline hoặc allowlist. Không áp dụng ngoại lệ “test sai”. `git diff --exit-code a88e870e969717af9639cbc01bb06585802d4c17 -- js tests tools server package.json package-lock.json` đạt exit 0: các mã chạy và kiểm thử ở những cây này giữ nguyên byte. Không đổi asset/ASSETS_SHA, dependency, tools/ai hoặc cấu hình bị cấm; không push/deploy.

## Lệnh và bằng chứng

Chạy từ `/work/repo`; Đ/H/S = đạt / hỏng / skip. Không đặt lại env hoặc đổi lệnh CI.

| Lệnh kiểm trực tiếp | Trước thay đổi | Sau kiểm lại | Nhật ký trong `/work/evidence/cifix40/` |
|---|---|---|---|
| `node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs` | **13/0/0**, todo 0, exit 0; 100.548,348 ms | **13/0/0**, todo 0, exit 0; 73.980,309 ms | `before-nx131.tap`, `after-nx131.tap` |

Đây là hai lượt của cùng tệp, không cộng thành 26 ca độc lập. Runtime/test giữ nguyên trong cả hai lượt. Không cần chạy browser/đo hiệu năng cho thay đổi tài liệu này; thời lượng test không phải số đo hiệu năng game.

Lệnh chẩn đoán `node /work/evidence/cifix40/sign-diagnostic.mjs` đạt exit 0: dòng biển trong diff có 1 finding, source UBND hiện tại có 0. `git diff --check` đạt. `baseline-context.json` lưu SHA đầu lượt, Node, SHA-256 của primer/spec/diff/log và những tệp chính; `memory-during.json` lưu bộ đếm cgroup trong lượt kiểm, không có sự kiện OOM/oom_kill được ghi nhận tại thời điểm lấy mẫu. Những số này không giải thích được SIGKILL lịch sử của CI.

Plan ban đầu của `node /work/attach/primer/test_select.mjs --base a88e870e969717af9639cbc01bb06585802d4c17 --json --no-cache` chọn 23/1.421 tệp, `full=false`, do thêm KNOWLEDGE; lưu `selection-initial.json`. Sau khi thêm báo cáo, plan cuối chọn **24/1.421 tệp**, vẫn `full=false`; `selection-final.json` ghi từng tệp và lý do. Không chạy cả bộ. Tệp thêm là `tests/v2/nx48_asset_manifest.test.mjs`, đọc tài liệu qua scanner.

Đã commit `5a61d1f9f4a7b489c319056f8a7c600ad98608aa`, rồi chạy trên cây sạch:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX40 --out /work/evidence/cifix40/accept.json
```

Nghiệm thu dùng selector mặc định `test_select.mjs --base a88e870e969717af9639cbc01bb06585802d4c17 --run`, không bỏ test, không đổi timeout/concurrency. Kết quả tập được chọn sau thay đổi: **401 đạt / 5 hỏng / 11 skip qua 24 tệp**, exit selector 1. Không chạy toàn tập này trước thay đổi; nghiệm thu tự chạy lại tệp hỏng trên đúng base để phân loại. Dòng tổng nguyên văn:

```text
TEST_SELECT pass=401 fail=5 files=24 ms=659664 skip=11
ACCEPT_SUMMARY ok=1 status=GO fails=-
```

`accept.json` xác nhận `new=[]`, `unknown=[]`, `preexisting=["tests/qa/nx153_telemetry.test.mjs"]`: cả năm ca hỏng thuộc một tệp và chính tệp này cũng hỏng khi công cụ chạy lại trên base; không sửa lỗi ngoài phạm vi này. Có 11 skip trong tập bổ sung; không coi chúng là ca đạt hoặc do CIFIX40 tạo ra. Nhật ký mặc định chỉ giữ đuôi tổng, không giữ đầy đủ lý do từng skip; không suy ra tên/lý do còn thiếu. Kết luận GO của nghiệm thu có cảnh báo `tests_preexisting`, không tuyên bố 24 tệp đều xanh. Nhật ký: `accept.log`, kết quả máy đọc `accept.json`; `integrity.json` xác nhận chỉ hai tệp tài liệu đổi, mọi hash đầu vào đã ghi giữ nguyên và cây sạch tại lượt nghiệm thu.

Sau khi ghi kết quả trên, commit tài liệu chốt và chạy lại nghiệm thu mặc định trên cây sạch; kết quả lưu riêng `accept-final.log/json` để giữ nguyên bằng chứng lượt đầu.

STATUS: GO
