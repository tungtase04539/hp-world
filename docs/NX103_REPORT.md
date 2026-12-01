# NX103 / NXYc — điều kiện thành tích cờ vườn

Đã chặn SEC-M3: chỉ ghi thành tích `garden_chess` khi `(room.game.ply|0)>=2`.
Ba ván join/resign không tiến đồng hồ giả tạo 3 thành tích trên base, và 0 trên bản
sửa. Hồi quy cuối đạt 8/8; các tệp kiểm thử được chọn đã hoàn tất qua các lượt có
thời hạn. Không thêm thời lượng tối thiểu hoặc giới hạn thưởng theo cặp.

Nguồn facts: `ad37da55eb9216e1214e1d3bed643e2f106bee81`.
HEAD trước mọi chỉnh sửa và BASE_SHA phẳng: `b94af618eb20309190b359bce76c1aed799f1c54`.
Commit mã/kiểm thử: `e885891fd12d5ae45d290cab6ccc1b37731bf398`.
SHA256 life.js gốc: `f8f3365a688ad04e95af5ff5847e2be5a708d97d6c5ba74f03286b529f99e4c2`.
`initial_state.json` lưu HEAD, trạng thái sạch và hash tham chiếu; audit kiểm
checksum bộ đầu vào chỉ đọc. Mọi bằng chứng thô ở `/work/evidence/nxyc/`, ngoài Git.
Trong bảng dưới, `tên.*` chỉ bộ command/exit/thời gian trong JSON và stdout/stderr
nguyên trạng cùng tên. Lệnh chạy từ gốc repo, BASE_SHA là SHA đầy đủ nêu trên.

Chỉ một dòng sản xuất thay đổi tại life.js:137: thêm gate vào lệnh `achieve`,
vẫn luôn đặt `room.rewarded=true` khi xử lý ván kết thúc. `newGame` khởi tạo ply=0;
`play` hợp lệ đổi lượt và tăng ply, kể cả nước đáp NPC. Ngưỡng 2 vì vậy xác nhận
mỗi bên đã đi ít nhất một nước trong trạng thái do server duy trì. Không đọc số
lần thử hoặc log client để cấp thưởng. Người thắng, lý do kết thúc, receipt,
giao dịch/khóa advisory, kết quả giải đấu, xử lý NPC và hook thiên phú giữ nguyên.

Tái hiện dùng `createLife.command` thật, PGlite memory đã migrate và hai tài khoản
fixture đứng tại điểm cờ hợp lệ, theo harness life.test.js. Ba vòng
join/join/resign dùng chín requestId mới, không đổi clock. Không gọi helper cấp
thưởng giả, không chèn winner hoặc achievement trực tiếp. Số thưởng được đọc
thực từ `life_achievements` trước/sau lệnh API.

| Kiểm chứng | Base | Bản sửa | Bằng chứng |
| --- | --- | --- | --- |
| A1: ba ván không nước đi | 0 ms giả; DB 0→3; assertion `3 !== 0` | 0 ms giả; DB 0→0 | `regression_red.*`, `regression_green.*` |
| Hồi quy NX103 đầy đủ | 2 đạt / 6 lỗi điều kiện thưởng | 8 đạt / 0 lỗi / 0 bỏ qua | `regression_corrected_red.*`, `regression_green.*` |
| A2: đỏ 54→45, đen 27→36, resign | Kiểm đỏ có lỗi thưởng ở bước loại trừ ván kế tiếp | Đúng 1 thành tích cho winner; replay/poll không nhân | `regression_green.stdout` |
| NPC đi hợp lệ và người thắng thật | Đi qua cùng luật server | 20 nước người, ply 39, chiếu hết NPC, đúng 1 thưởng | `regression_green.stdout` |
| A3: LIFE/HTTP/giải đấu/thiên phú | Kiểm thử cũ nguyên byte | 25/25, không bỏ qua | `life_compatibility_300.*` |
| Board host API v1/adapter/luật cờ | Kiểm thử cũ nguyên byte | 25/25 | `board_contracts.*` |

A2 còn kiểm: đỏ đi một nước rồi bên đỏ hoặc đen resign đều không được thưởng;
nước bất hợp lệ/trái lượt không tăng ply; client gửi ply/moveLog bị từ chối;
join/poll không tạo bằng chứng. Receipt cùng requestId trả JSON cũ, nội dung khác
bị idempotency_conflict, requestId mới sau kết thúc không cấp lại. Restart service
trên cùng DB giữ ván đang chơi đủ hai ply, ván đã xong và receipt. Ván mới trở lại
ply=0/rewarded=false, không mượn điều kiện ván trước. Hai ván đủ điều kiện của
cùng cặp, cùng clock giả, vẫn nhận thưởng độc lập.

Hết giờ ở ply 0/1 giữ winner/reason timeout; poll duy trì hiện diện để thực sự
kiểm đồng hồ thay vì nhánh abandoned. Leave ở ply 0/1 giữ draw/reason left. Tất cả
đánh dấu rewarded=true, không thưởng, và giữ kết quả qua restart. NPC thắng không
cấp thành tích người; nước đáp NPC hợp lệ vẫn được tính là nước của bên đen.

Đối chứng hỏng lưu trữ được **tiêm có chủ ý**, không phải lỗi base quan sát tự
nhiên: sau nước đi API thật, xóa ply hoặc đặt null/âm/chuỗi không hợp lệ; thêm
moveLog giả khi ply vẫn 0. Restart rồi resign qua API không được thưởng. Các
fixture không chèn winner/achievement. Đây không phải job census/reference/fuzz.
`pre_implementation.json` xác nhận production còn nguyên base khi chạy đỏ;
`red_green_identity.json` xác nhận tệp kiểm thử cuối giống bản đỏ đã hiệu chỉnh.

Lượt `regression_full_red` ban đầu có một assertion kiểm thử so object chứa
undefined với JSON receipt đã lưu. Đã sửa assertion theo JSON và chạy lại toàn
bộ trên production nguyên base (`regression_corrected_red`). Log cũ được giữ;
không dùng lỗi assertion fixture này làm bằng chứng SEC-M3. Lượt SEC-M3 đầu tiên
đã thất bại đúng `3 !== 0`, không phải thiếu gói, lỗi import hoặc timeout.

| Lệnh | Exit/kết quả | Bằng chứng |
| --- | --- | --- |
| `timeout 60s node /work/attach/NXYc-in/audit.mjs base "$BASE_SHA"` | 0; REQUIRES/checksum đạt | `base_audit.*` |
| `timeout 180s node --test --test-concurrency=1 server/test/nx103_garden_chess.test.js` trên base, ca đầu | 1 dự kiến; delta 3 tại 0 ms | `regression_red.*` |
| Cùng lệnh, toàn bộ hồi quy trước sửa production | 1 dự kiến; 2 đạt/6 lỗi thưởng | `regression_corrected_red.*` |
| Cùng lệnh trên bản sửa | 0; 8/8, 45,405 s | `regression_green.*` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --json` trước chạy | 0; full=false, 171/1314 tệp | `selected_json.*`, `selection_review.json` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --run` | 124; hết 1800 s, phần server chưa xong | `selected_run.*` |
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13a_contract.test.mjs tests/j13a_xq_adapter.test.mjs tests/j13a_xiangqi_rules.test.mjs` | 0; 25/25 | `board_contracts.*` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --json` sau thêm báo cáo | 0; full=false, 172/1314 | `selected_json_with_report.*`, `selection_with_report_review.json` |
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` | 0; 54/54 | `report_selected_extra.*` |
| `timeout 180s node --test --test-concurrency=1 server/test/life.test.js server/test/life_http.test.js server/test/club_tournaments.test.js server/test/talent_review.test.js` | 124; 23 đạt, 1 hủy do deadline | `life_compatibility.*` |
| Cùng nhóm LIFE/HTTP/giải đấu/thiên phú với `timeout 300s` | 0; 25/25, 162,643 s | `life_compatibility_300.*`, `targeted_budget_reason.json` |
| `timeout 300s node --test --test-concurrency=1 server/test/core_session.test.js server/test/playtime.test.js` còn tải song song | 1; 13 đạt/2 lỗi thời gian | `timing_candidate_retry.*` |
| Cùng lệnh sau khi các nhóm khác đã kết thúc | 0; 15/15, 122,549 s | `timing_candidate_quiet.*`, `quiet_run_process_context.json` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --json` khi chốt báo cáo | 0; full=false, vẫn đúng 172 tệp | `final_selector_json.*`, `final_selection_review.json` |
| `timeout 120s node /work/attach/NXYc-in/audit.mjs final "$BASE_SHA"` | 0; fails=0 | `final_audit.*` |

Ngân sách kiểm tương thích trực tiếp được tăng từ 180 lên 300 s với số đo và lý
do trong `targeted_budget_reason.json`: lượt đầu đã đạt 23 ca nhưng bị deadline
khi scanner/fixture khác còn chiếm CPU. Lệnh NX103 bắt buộc vẫn giữ 180 s. Không
thay timeout bằng chờ vô hạn, không cài gói để sửa môi trường.

Đã đọc JSON và xác nhận full=false trước --run; không chạy full suite. Lượt
--run gốc hoàn tất bốn nhóm: 479 đạt, 0 lỗi, 12 ENV skip; không nhận phần server
đang dở là hoàn tất. Tiếp tục đúng 125 tệp server đã chọn bằng export `runTests`
nguyên trạng của selector, script ngoài Git `resume_selected.mjs`. Ba nhóm
45/45/35 cũng chạm deadline 1800 s, exit 124. Checkpoint bảo thủ chứng minh các
prefix 36/28/30 tệp đã kết thúc. Tệp đang chạy được đưa lại vào phần tiếp tục,
không tính hoàn tất nhờ bị cắt.

| Lệnh tiếp tục | Exit | Bằng chứng |
| --- | --- | --- |
| `timeout 1800s node /work/evidence/nxyc/resume_selected.mjs 1` | 124 | `selected_server_1.*`, `server_1_continuation.json` |
| `timeout 1800s node /work/evidence/nxyc/resume_selected.mjs 2` | 124 | `selected_server_2.*`, `server_2_continuation.json` |
| `timeout 1800s node /work/evidence/nxyc/resume_selected.mjs 3` | 124 | `selected_server_3.*`, `server_3_continuation.json` |
| `timeout 1800s node /work/evidence/nxyc/resume_selected.mjs 1 36` | 0; 9 tệp còn lại | `selected_server_1_tail.*` |
| `timeout 1800s node /work/evidence/nxyc/resume_selected.mjs 2 28` | 0; 17 tệp còn lại | `selected_server_2_tail.*` |
| `timeout 1800s node /work/evidence/nxyc/resume_selected.mjs 3 30` | 0; 5 tệp còn lại | `selected_server_3_tail.*` |

Các dòng nguyên văn sau thuộc ba lượt tiếp tục hoàn tất, theo thứ tự bảng;
không phải tổng tự tạo cho lượt --run hoặc nhóm đã bị cắt:

```text
TEST_SELECT pass=37 fail=0 files=9 ms=237897
TEST_SELECT pass=102 fail=0 files=17 ms=589069
TEST_SELECT pass=15 fail=0 files=5 ms=263731 skip=6
```

`coverage_plan.json`, checkpoint và `coverage_completed.json` đối chiếu đủ
172/172 tệp đã chọn, không thiếu/thừa. Thêm báo cáo chỉ kéo thêm tệp manifest
nêu trong bảng, đã chạy riêng 54/54. Không cộng lặp các lần thử thành tổng test.
Selected tests bao gồm LIFE/HTTP, tournament, talent và hành vi không phải cờ;
ba kiểm thử Board v1 được chạy bổ sung, tất cả giữ nguyên nguồn.

Hai nhóm chạy đồng thời có lỗi thời gian ở core_session/playtime; một retry
khi còn tải cũng lỗi `active !== limbo` và timeout chờ sự kiện. So sánh base bằng
loader ngoài repo trả đúng life.js BASE_SHA, các nguồn khác nguyên trạng:
`timeout 300s node --import /work/evidence/nxyc/register_base.mjs --test --test-concurrency=1 server/test/playtime.test.js`
đạt 8/8, exit 0 (`playtime_base.*`);
`timeout 180s node --import /work/evidence/nxyc/register_base.mjs --test --test-concurrency=1 '--test-name-pattern=one session per account' server/test/core_session.test.js`
đạt ca khớp 1/1, exit 0 (`core_session_base_case.*`). Hash overlay ở
`baseline_overlay.json`. Không gọi các lỗi này là lỗi base dai dẳng đã chứng
minh. Lần cuối chạy candidate tuần tự khi không còn tiến trình test khác đạt
15/15, không lỗi/hủy/skip, không đổi production hoặc sửa kiểm thử ngoài phạm vi.
Mọi lỗi trước đó vẫn giữ trong log; không còn lỗi chức năng chưa giải thích.

ENV skip là giới hạn môi trường, không tính đạt: thiếu input parity đính kèm,
Git object storage đã pin, URL PostgreSQL, native transport module và môi trường
Windows cho ACL/PowerShell. Các ca
đòi Git object thiếu cũng in fatal trong stderr; không fetch/đăng nhập hoặc giả
lập dữ liệu đó. `selected_environment_notes.json` và stdout từng nhóm giữ chi
tiết; bốn nhóm gốc có 12 skip, prefix ba nhóm server có 2/1/3 skip và phần tiếp
tục thứ ba có 6 skip (`environment_skip_census.json`). Việc restart
được kiểm bằng service mới trên cùng DB memory, không phải bằng chứng khóa đồng
thời PostgreSQL thật. Không có thay đổi thế giới/render; browser, ảnh, GPU,
diag, waterbfs không áp dụng.

REQUIRES đạt trên BASE_SHA; Provides đạt cho `createLife` và tệp kiểm thử có
nhãn `NX103`. `source_contract_check.json` xác nhận life.js chỉ khác đúng gate,
12 tệp tham chiếu/hợp đồng khác nguyên byte, gồm luật cờ, LIFE/HTTP/tournament,
Board v1 và KNOWLEDGE.md. Chỉ ba đường dẫn allowlist đổi: life.js, kiểm thử
NX103 và báo cáo này; không migration, schema, API, dependency, asset hoặc
cấu hình nào đổi. Fixtures tự tạo, không thêm tệp fixture; thô evidence dưới
32 MiB, không đưa vào Git.

Audit cuối exit 0, fails=0: kiểm cả untracked, diff/stat, checksum,
REQUIRES/Provides và scanner brand đều đạt. Có 0 BRAND_NEW, 0 BRAND_UNCHANGED và
0 BRAND_REVIEW, không có candidate cần duyệt ngữ cảnh. Stderr báo hai tệp mới
không có trên base là phép dò lịch sử được audit bắt lại, không phải lỗi gate.
`git diff --check "$BASE_SHA"` exit 0; `final_scope_check.json` xác nhận đúng ba
tệp allowlist, 12 tham chiếu nguyên byte, source/test không đổi từ commit đã
kiểm, evidence khoảng 0,5 MiB. `self_review.md` ghi riêng A1–A3, selected tests,
brand, scope và contracts. Các lỗi lệnh đọc/chẩn đoán không ảnh hưởng test
(đường dẫn suy đoán không tồn tại, parser tiến độ, poll session đã xong) được
giữ trong ghi chú diagnostic, không dùng làm bằng chứng đỏ SEC-M3.

Checker nghiệm thu đã chạy sau commit với `--no-tests` vì các tệp đã chọn
đã hoàn tất bằng các lượt có deadline kể trên: checker này chỉ chứng minh cổng
cấu trúc/commit/Provides, không thay thế bằng chứng chạy kiểm thử. Lệnh:
`timeout 120s node /work/attach/primer/accept_check.mjs --tag NXYc --spec /in/task.md --report docs/NX103_REPORT.md --no-tests --out /work/evidence/nxyc/accept_check.json`.
Exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; Provides 2/2, không thay đổi
chưa commit, không test todo/skip mới. `accept_check_command.*` và
`accept_check.json` giữ kết quả; cảnh báo `tests_skipped` phản ánh đúng tùy chọn
không chạy lặp selector, không phải bằng chứng rằng checker đã chạy test.

Giả định kỹ thuật: ply do server và luật cờ duy trì là bằng chứng tin cậy; không
đối chiếu lại toàn bộ lịch sử hoặc sửa dữ liệu tùy ý trong DB. Các dạng thiếu/
hỏng đã kiểm (missing/null/âm/chuỗi không hợp lệ) không đủ gate; log giả không
thay thế ply. Không thêm bộ đếm mỗi bên, khoảng chờ hoặc cap theo cặp. Bài học:
đánh dấu ván đã xử lý độc lập với quyền thưởng; so receipt theo JSON thực lưu;
giữ hiện diện khi thử đồng hồ; chia lượt kiểm CPU dài ở ranh giới tệp và giữ
checkpoint bảo thủ. KNOWLEDGE.md chỉ đọc; bài học được ghi tại báo cáo này.

Câu hỏi chủ dự án cho công việc sau: có muốn giới hạn thưởng theo cặp mỗi ngày
không? Đó chỉ là câu hỏi follow-up; bản sửa không áp dụng giới hạn chưa duyệt.

STATUS: GO
