# CIFIX19 — kiểm lại hồi quy NXLd trên base hiện tại

`tests/v2/i1e_proof.test.mjs` **đã xanh trên `5bf6992e350d3f07cbf6927490201d1a7a0135d9`**: 3 đạt, 0 hỏng, 0 skip, exit 0. Cây sạch khi bắt đầu. Theo mục 1 của nhiệm vụ, giữ nguyên mã chạy và toàn bộ test; chỉ thêm báo cáo này.

## Chẩn đoán và phạm vi

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước tiên, sau đó đọc CLAUDE.md, phần KNOWLEDGE.md liên quan, đặc tả gốc NXLd, `culprit.diff` và kết quả CI. Không tìm merge hoặc dựng lại tổ tiên noibo bằng Git.

CI đính kèm ghi 0 đạt / 1 hỏng / 0 skip ở cấp tệp, `signal: SIGKILL`, sau khoảng 11,2 giây; không có assertion hay stack chỉ ra nguyên nhân gốc. Lệnh chính xác trên base hiện tại hoàn tất sau 460,48 giây. Không tái hiện được lỗi nên chưa xác định nguyên nhân của tín hiệu kill lịch sử; không coi riêng SIGKILL là bằng chứng OOM hoặc lỗi navigation. Các bộ đếm cgroup `oom`/`oom_kill` đều bằng 0 trước và sau lượt hiện tại.

Đối chiếu diff NXLd: thêm đồ thị phòng dùng chung, authority lấy cấp của holder và kiểm ghế dưới khóa phòng; `v2InteriorPlaces` thêm `lotKind`/`kitMaxLevel`; hash G4b được cập nhật theo nguồn interior mới. Cả ba tệp runtime hiện tại khớp blob mới trong diff đính kèm, được kiểm bằng `git hash-object` trên tệp hiện hành: `js/shared/shop4_room.js`, `server/src/game/interiors.js`, `js/shared/interior.js`. `content/v2/jobs_food_look.json:25` vẫn giữ `roomSourceHash` mới `1a6bc3f31f765f17ffb8bc061217f29578c726a70312de0f6f6bd3f704bd76ac`. Không hoàn nguyên ý định NXLd để làm test xanh.

Base cũng đã có cách đọc catalog của NX106 tại `tools/build_pages.mjs:649`, được mô tả trong `docs/NX106_REPORT.md`: spool Git trước khi giữ payload để giảm overhead bộ nhớ. Đây là thay đổi có sẵn; chưa có chứng cứ quy SIGKILL lịch sử của CIFIX19 cho overhead này và không nhận nó là bản sửa trong lượt này.

Thay đổi duy nhất: `docs/CIFIX19_REPORT.md:1`. Không có bản vá runtime cần liệt kê tệp:dòng. Không có kiến thức mới về nguyên nhân/bẫy đã được chứng minh để bổ sung KNOWLEDGE.md; các lưu ý giữ HEAD ổn định và planner đọc blob đã commit đã có trong sổ tay. Không đổi asset/ASSETS_SHA, tools/ai, phụ thuộc hoặc cấu hình; không push/deploy.

## Kiểm thử trước và bàn giao

Chạy riêng từ gốc repo bằng đúng lệnh được giao, giữ HEAD cố định suốt hai lần `planBuild` trong test:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_proof.test.mjs
```

| Tệp | Trước: đạt/hỏng/skip | Bàn giao: đạt/hỏng/skip | Exit |
| --- | --- | --- | --- |
| tests/v2/i1e_proof.test.mjs | 3/0/0 | 3/0/0 | 0 |

Hai cột dùng cùng một lần chạy hoàn tất trên mã không đổi; không có lần đo sau một bản vá runtime. Cancelled 0, todo 0. Cả kiểm đồ thị/guard, hash fixture shop tắt v2 và tính xác định/định danh refusal của public planner đều đạt. Planner in hai dòng `fatal: Needed a single revision` khi kiểm Git storage pin vắng; test vẫn so sánh và giữ nguyên cơ chế refusal. Kết quả này không xác nhận build đủ asset để phát hành.

Không thêm/sửa test, kỳ vọng, fixture/hash, ngưỡng, skip hoặc điều kiện bỏ qua. Không có kỳ vọng cũ → mới cần biện minh. Không chạy cả bộ hoặc test khu vực khác vì không sửa khu vực mã nào.

Lần gọi ban đầu có bọc `/usr/bin/time` không khởi động được Node (exit 127 vì thiếu tiện ích); đã chạy lại nguyên lệnh CI ở trên, không cài công cụ và không thay giới hạn test.

## Bằng chứng và nghiệm thu

Bằng chứng ở `/work/evidence/cifix19/`: `before-i1e_proof.tap`, `before-i1e_proof.exit`, `result.json`, `base-sha.txt`, `source-baseline.sha256`, `inputs.sha256`, `nxld-runtime-preservation.json`, `memory-events-before.txt`, `resource-samples.jsonl` và `progress.md`. Hash của test và các nguồn trọng tâm được kiểm lại sau lượt chạy và giữ nguyên. Mẫu RAM chỉ là quan sát một phần lượt chạy, không dùng làm số đo hiệu năng hoặc chứng minh nguyên nhân lịch sử.

Kiểm chốt sau commit:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX19 --spec /in/task.md --report docs/CIFIX19_REPORT.md --no-tests --out /work/evidence/cifix19/acceptance.json
```

`--no-tests` giữ phạm vi kiểm thử theo mục 4 của nhiệm vụ; lệnh CI bắt buộc đã thực thi riêng ở trên. Kết quả kiểm chốt lưu trong `acceptance.json` và `acceptance.log`.

STATUS: GO
