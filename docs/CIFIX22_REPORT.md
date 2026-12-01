# CIFIX22 — kiểm tra hồi quy AI cờ sau NXHa

`tests/j13b_ai.test.mjs` **đã xanh trên `4cb6a60df22a2aa88a0bb841589d3ac3498cba72`**, snapshot noibo hiện tại của hộp. Lượt đầu chạy đúng lệnh CI: 11 đạt / 0 hỏng / 0 skip, exit 0. Theo mục 1 của nhiệm vụ, giữ nguyên mã chạy và toàn bộ test.

## Chẩn đoán và phạm vi

Đã đọc primer trước, `CLAUDE.md`, phần liên quan trong `KNOWLEDGE.md`, đặc tả NXHa và toàn bộ `culprit.diff`. Không tìm merge/khôi phục tổ tiên noibo; SHA ở trên là root snapshot cục bộ, không phải SHA merge trên máy chủ.

CI đính kèm ghi 9 đạt / 2 hỏng / 0 skip trên `ad37da5`: self-play vượt `elapsedMs <= timeCap + 16`, và ba lượt đo slice đều vượt p95 ≤ 8 ms hoặc max ≤ 16 ms. Đây là hai assertion thời gian; log không cho thấy lỗi nước đi hoặc dữ kiện story. Không sửa kỳ vọng hoặc ngưỡng nào.

Diff NXHa chỉ có bốn tệp: báo cáo NX40, hai module story phía server và test NX40. Thay đổi chạy là import/thêm reader ở `server/src/game/origin.js:15`, `server/src/game/origin.js:57`, cùng projection chỉ đọc ở `server/src/game/v2/story_facts.js:8`. Đặc tả yêu cầu "one read-only projection inside the existing account transaction", giữ null-vs-observed và v2 rank thắng legacy; các hành vi đó được giữ nguyên.

Đường import của test cờ (`tests/j13b_ai.test.mjs:1`) gồm luật cờ, AI, fixture vị trí và helper thống kê slice; AI (`js/act3d/chess-ai.js:3`) chỉ import luật cờ. Loader CI (`tests/net/register.mjs:2`, `tests/net/loader.mjs:6`) không khởi động server hoặc gọi projection NXHa. Diff thủ phạm không sửa bất kỳ tệp nào trong đường này. Vì lỗi không còn tái hiện trên base hiện tại, chưa xác lập được nguyên nhân gốc liên quan NXHa hoặc commit nào đã làm xanh; không suy ra lỗi môi trường hay bác bỏ kết quả bisect CI từ một lượt xanh.

Snapshot hiện tại đã có xử lý E9b ở `js/act3d/chess-ai.js:249`: kết thúc khi ngân sách còn lại nhỏ hơn một slice để tránh enqueue thêm pump; self-play dùng wall clock và FIFO drain tại `tests/j13b_ai.test.mjs:21`. `KNOWLEDGE.md`, mục E9b, đã ghi rõ giới hạn wall clock dưới tải. Đây là mã/kiến thức có sẵn, không phải bản sửa CIFIX22 và không đủ chứng minh nó đã giải quyết hai lỗi CI. Không có kết luận nguyên nhân gốc mới để thêm vào KNOWLEDGE.

## Kiểm thử và bằng chứng

Chạy từ `/work/repo`, riêng từng lượt, bằng đúng lệnh được giao:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13b_ai.test.mjs
```

| Mốc | Đạt | Hỏng | Skip | Exit |
| --- | ---: | ---: | ---: | ---: |
| CI đính kèm trên ad37da5 | 9 | 2 | 0 | 1 |
| Trước công việc trên 4cb6a60 | 11 | 0 | 0 | 0 |
| Kiểm tra cuối, mã/test giữ nguyên | 11 | 0 | 0 | 0 |

Lượt đầu: 33.250 s; workload 20 search đạt ngay attempt 0, 791 slice, p95 3.008790 ms, max 3.028969 ms. Đây là kết quả kiểm ngân sách nhường luồng của AI, không phải số đo render/GPU và không bảo đảm mọi lần chạy dưới tải đều đạt.

Lượt cuối: 35.206 s, 11/11 đạt. Giữ nguyên chính sách tối đa ba attempt có sẵn: attempt 0 có p95 3.008829 ms / max 19.614960 ms, attempt 1 đạt với 815 slice, p95 3.024350 ms / max 8.362370 ms. Giữ cả attempt vượt ngưỡng trong log, không tính nó thành một lượt test đạt riêng.

Log và exit thật: `/work/evidence/CIFIX22/before-j13b_ai.tap`, `before-j13b_ai.exit`; metadata, hash SHA-256 các tệp liên quan và metric trong `baseline-summary.json`. Lượt cuối lưu tại `after-j13b_ai.tap`, `after-j13b_ai.exit`, `after-summary.json`. Hash chín tệp runtime/test/fixture liên quan đều khớp baseline. Bản sao đầu vào CI/NXHa nằm trong `inputs/` cùng thư mục evidence.

Chỉ chạy tệp được giao; không chạy cả bộ hoặc test server vì không sửa runtime. Đã chạy `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json` (exit 0): thay đổi duy nhất là báo cáo, chọn 17/1387 tệp, full=false; lưu nguyên selection và lý do trong `test-select.json`. Các dependency được suy qua quét docs/metadata/phạm vi repo, không phải thay đổi mã cờ. Theo mục 4 CIFIX22 giới hạn test được chạy, không chạy selection này; không có dòng `TEST_SELECT pass=…` để báo cáo. Không thay test, không thêm test, không skip/todo hoặc nới ngưỡng.

Nghiệm thu cấu trúc sau commit dùng lệnh dưới với `--no-tests` để giữ giới hạn chạy test của CIFIX22; hai lượt trực tiếp ở trên là bằng chứng chức năng. Output/exit lưu tại `accept-check.log`, `accept-check.exit`, `accept-check.json` trong thư mục evidence. `git diff --check` đạt.

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX22 --spec /in/task.md --report docs/CIFIX22_REPORT.md --no-tests --out /work/evidence/CIFIX22/accept-check.json
```

## Bàn giao

Thay đổi duy nhất là `docs/CIFIX22_REPORT.md:1`. Không cần bản sửa chạy trên snapshot đã xanh; giữ ý định NXHa. Không đổi asset/ASSETS_SHA, dependency, tools/ai, hay tệp cấu hình bị cấm; không push/deploy.

STATUS: GO
