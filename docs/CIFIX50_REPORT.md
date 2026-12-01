# CIFIX50 — oracle số người thật trong test NXZCAP

Base noibo của hộp: `03ad4e2fa8c7253efb943627e770751077b43592`. Đã đọc primer trước khi khảo sát, tái hiện đúng lệnh CI trên base này và đối chiếu `/work/attach/CIFIX50-in/culprit.diff` cùng `orig_spec.md`. Không có tệp đích nào đã xanh trước sửa. Bằng chứng thô được lưu dần ở `/work/evidence/CIFIX50/`.

Nguyên nhân là oracle lỗi trong **test mới được merge NXZCAPF thêm vào**, không phải lỗi tính tiền của runtime. `culprit.diff` thêm `server/test/nxzcap_port_room.test.js` với chú thích “Normal HELLO does not populate session.deviceId on this base” và hai đầu vào/kỳ vọng `groupRealPlayers: 0`. Trên base hiện tại, NXZDEV đã chủ đích nạp danh tính thiết bị cho Session: `server/src/game/v2/integration/jobs.js:130` dùng `readDeviceKey`, chờ cùng một pending read rồi kiểm tra đúng Session tại `:169`; `server/src/game/jobs4/port.js:98` băm tiếp khóa, lưu vào thành viên vòng tại `:226`. Hai khách thật có thiết bị khác nhau do fixture tạo vì vậy được tính là 2. Test dừng tại dòng 182 cũ với `2 !== 0`, trước khi kiểm gửi lại/reconnect/cờ ngày.

Thay đổi `host.js` và `ship_settle.js` trong diff thủ phạm chỉ thêm chi tiết/cờ biên nhận sau bước xác định eligibility/crew; helper NXZCAPF cho rep/cups cũng không đổi số người hay công thức tiền. Báo cáo lịch sử `docs/NXZCAPF_REPORT.md` đã ghi nhận chính assertion này đỏ nhưng để nguyên test. CIFIX50 sửa nguyên nhân oracle đó, không gắn nhãn lỗi môi trường và không dựng lại tổ tiên Git của noibo.

## Bằng chứng ngoại lệ sửa test theo mục 3 của CIFIX50

Chỉ một test được sửa: `NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once`. Các yêu cầu chứng minh kỳ vọng mới:

- `docs/v2/CONTRACTS.md:13`: “supply trusted device IDs”; `:31`: “Verified non-NPC self required; deduplicate accounts then devices. Distinct nonempty device IDs: 1→0, 2→.10, 3→.15, 4+→.20. ... Host derives the corresponding groupRealPlayers for shiftPay.” Đây là hợp đồng ràng buộc cho số người và thưởng nhóm.
- NXZDEV chủ đích thực hiện hợp đồng đó: `docs/NXZDEV_REPORT.md:20` ghi thay đổi từ Session không có thiết bị sang khóa SHA-256 qua join thật; `:21` xác nhận HTTP create/join/start cảng lưu khóa khác nhau cho thiết bị khác nhau. Mã và `server/test/nxzdev_join_device.test.js` hiện tại kiểm lại được hành vi này.
- `orig_spec.md`, TASK 4: “Keep everything from NXZCAP unchanged (money, host.js detail, tests).” Ý định tiền SOFT được giữ: không bỏ thưởng nhóm để ép oracle cũ. Quyền sửa test sai ở mục 3 của **CIFIX50 hiện tại** áp dụng thay yêu cầu giữ test của công việc cũ. `docs/NXZCAP_REPORT.md:12` cũng nói cờ được thêm “after eligibility/group calculation, and leaves XP and money unchanged”.

| Assertion/đầu vào trong test duy nhất này | Cũ → mới | Vì sao đúng |
| --- | --- | --- |
| `first.groupRealPlayers`, dòng 188 mới | `0` → `2` | Hai khách hợp lệ, hai thiết bị thật khác nhau; kiểm thêm đủ hai thành viên và hai khóa không rỗng/khác nhau trong state đã lưu tại dòng 150–155. Kỳ vọng cố định là 2, không suy kỳ vọng từ receipt. |
| Đối chiếu tiền bằng `shiftPay`, dòng 190–192 mới | `groupRealPlayers: 0` → `groupRealPlayers: 2` | Vẫn so sánh bằng nhau chính xác với hàm G0, cùng rank/duration/quality/modifiers/AFK/history/cap. Nhóm hai thiết bị được +10%; ví dụ fixture thuần chủ/6 phút/quality 1/cap−10 cho `38000` → `41800`. Ca bắt đầu dưới cap được trả đầy đủ dù vượt cap. |

Không thay kỳ vọng nào khác, không skip/TODO/điều kiện bỏ qua, không nới ngưỡng. Bổ sung chẩn đoán **số lượng** thiết bị tại dòng 217, không ghi khóa. Toàn bộ kiểm validity/XP, `daily_cap_crossed`, replay, reconnect thật, revision, một ledger row, một completion event và payload bus giữ nguyên. Không sửa runtime: làm runtime trả 0 ở fixture này sẽ vi phạm hợp đồng thưởng nhóm và ý định NXZDEV.

## Kiểm thử và kết quả

Các số dưới là **đạt / hỏng / skip**; tất cả mã thoát và số thô nằm trong các tệp log, bảng `focused-results.json`.

| Lệnh từ gốc repo | Trước | Sau | Bằng chứng |
| --- | --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nxzcap_port_room.test.js` | **0 / 1 / 0**, exit 1, `2 !== 0` | **1 / 0 / 0**, exit 0 | `before.tap`, `after.tap` |
| `cd server && node --test --test-concurrency=1 test/nxzdev_join_device.test.js test/nxzcapf_board.test.js` | Không chạy trước sửa; các tệp này giữ nguyên | **20 / 0 / 0**, exit 0 | `server-neighbours.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nxzcap_daily_room.test.mjs tests/v2/nxzcapf_flags.test.mjs` | Không chạy trước sửa; các tệp này giữ nguyên | **22 / 0 / 0**, exit 0 | `shared-neighbours.tap` |

Tổng kiểm trực tiếp sau sửa: **43 đạt / 0 hỏng / 0 skip** trên 5 tệp. Lượt đúng lệnh CI đo `money=29181`, `groupRealPlayers=2`, `crewDeviceCount=2`, `flags=["daily_cap_crossed"]`, revision 1, đúng một ledger row, bus hợp lệ, receipt không đổi sau replay và reconnect. Tiền cụ thể phụ thuộc thời lượng task mỗi lượt; assertion luôn đối chiếu đúng các đầu vào thực tế, không ghim 29181.

Bộ chọn primer chạy `node /work/attach/primer/test_select.mjs --base 03ad4e2fa8c7253efb943627e770751077b43592 --run` trên thay đổi test, chọn 34/1473 tệp, `full=false`, exit 1:

```text
TEST_SELECT pass=477 fail=18 files=34 ms=858375 skip=11
```

Test đích tiếp tục đạt. Mười tám lỗi ngoài đích được giữ nguyên trong `selector.log`: 6 ca NX110, 6 ca NX152, 5 ca NX153 thiếu object Git ghim `63f855fcbf65622f42e717c4e9eb816a7bc91f84`, 1 ca helper NX158 đọc `/proc` gặp `ESRCH` khi tiến trình biến mất. Không coi lượt selector này là xanh. NX158 đạt trong lượt kiểm nhận cuối; giữ nguyên quan sát lỗi ở lượt đầu, không khẳng định nó đã được sửa hay có bằng chứng đối chứng lỗi này trên base.

Tài liệu/KNOWLEDGE kéo thêm ba test quét tài liệu vào tập cuối (37/1473 tệp, `selection-final.json`). Kiểm nhận sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX50 --out /work/evidence/CIFIX50/accept-check.json`, log tại `accept-check.log`, exit **0**:

```text
TEST_SELECT pass=555 fail=17 files=37 ms=924102 skip=11
ACCEPT_SUMMARY ok=1 status=GO fails=-
```

Giữ profile serial, không chạy toàn bộ suite. Cả ba tệp còn hỏng đều được checker chạy lại riêng trên snapshot base và cũng hỏng: `server/test/nx110_ownership.test.js`, `server/test/nx152_workers.test.js`, `tests/qa/nx153_telemetry.test.mjs`. `accept-check.json` ghi `new=[]`, `unknown=[]`, `preexisting` đúng ba tệp này, 0 skip/TODO thêm bởi patch, 0 tệp chưa commit. Mười một skip là điều kiện sẵn có của các test đầu vào/nền tảng ngoài đích, không sửa trong CIFIX50. Cảnh báo duy nhất là `tests_preexisting`; không sửa các khu vực đó.

Sau commit chỉ bổ sung kết quả kiểm nhận vào báo cáo, chạy lại kiểm cấu trúc bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX50 --no-tests --out /work/evidence/CIFIX50/accept-structure.json`; kết quả riêng ở `accept-structure.log`. Lượt đầy đủ và đối chứng base ở trên là bằng chứng kiểm thử, không dùng lượt cấu trúc làm bằng chứng test xanh.

Thay đổi chỉ gồm `server/test/nxzcap_port_room.test.js`, mục kiến thức và nhật ký CIFIX50 trong `KNOWLEDGE.md`, cùng báo cáo này. `git diff --check` đạt. Không đổi asset/pin/phụ thuộc/tools/ai, không cài gói, không push/deploy.

STATUS: GO
