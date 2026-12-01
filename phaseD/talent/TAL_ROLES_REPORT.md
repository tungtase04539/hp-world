# TAL-ROLES — báo cáo triển khai

**Chưa nghiệm thu toàn bộ vòng chơi.** Mã module/contract v1 đã kiểm riêng; chưa đủ bằng chứng tám hoạt động gameplay đã nối thật. Worktree d-tal-roles, BASE tonghop 5f4ac3b5. Một commit duy nhất. SHA của bản trong Git: `git log -1 --format=%H -- phaseD/talent/TAL_ROLES_REPORT.md`; bản bàn giao ngoài worktree sẽ ghi SHA nguyên sau commit.

## Bàn giao

- roleDefinitions + createRoleModule; tám controller kiểm bằng chứng riêng, vòng draft/forming/active/settling/completed và cancelled/expired. Hỗ trợ CORE positional dispatcher và envelope.
- Store dùng schema192 qua transaction nguồn q: khoá phiên, unique active membership, lưu members/steps, reload, terminal release; SQL23505 thành active_session. Không migration, ví hay DB trong tick.
- T5 tổ chức, T3 hỗ trợ có phân công; join là consent. Lease15s, heartbeat5s, rejoin60s. Thiếu adapter trả service_unavailable, không ACK sản phẩm bằng fixture.
- Hai quán bắt buộc chung account stock/cap/NPC scope, cap18000 và nhịp>=30s qua plan từ dịch vụ; adapter QUAN2 thực chưa có. Tổ xe giữ bốn ticket riêng, mỗi lái phải đủ ba bước riêng trước settlement, workSlot10phút. Không trả lương cả tổ chỉ vì chủ hoàn tất.
- Bếp giữ bốn reservation, consume từng phần một lần. Huỷ sau phần đầu trả ba phần chưa dùng. Tour/checkpoint cần vị trí mới, epoch, tốc độ và bằng chứng toàn đường đi từ service.
- Thuyền nhẹ tự dựng, bốn ghế, integrator6m/s và dt<=250ms; strict water/route/collision verdict, kiểm epoch. Mesh và input/STATE chưa nối world.
- Tám UI entry có chuẩn bị/chia việc/nhận lời/thực hiện/checkpoint/kết thúc. Pending UUID giữ nguyên khi mất mạng/503. VI/EN có namespace; heartbeat dọn khi destroy. Âm tổng hợp ba motif tự viết, chỉ bật sau thao tác của người nghe. Bước cuối sân khấu bắt buộc D4 ownsInGame.
- Free local practice không cấp XP/tiền/rank/merit. Đây mới là luồng tập bước; mô phỏng NPC và minigame đầy đủ vẫn chưa đạt.

Tệp đổi: js/talent/roles/**; server/src/game/talent/roles/**; content/talent/roles/strings.json; tests/talent/roles/**; server/test/talent_roles_store.test.js; tools/qa/tal_roles{.sh,.html,_browser.mjs}; phaseD/talent/impl/ROLES/{manifest.json,fixtures.json,INTEGRATION.md}; docs/knowledge/10/TAL_ROLES.md và báo cáo này. Không sửa legacy, API/spec/decisions hoặc KNOWLEDGE.md gốc.

## Kiểm chứng

| Lệnh | Kết quả |
|---|---|
| node --check toàn bộ JS/MJS mới | Đạt |
| git diff --cached --check; git diff --check | Đạt |
| node --test server/test/talent_roles_store.test.js tests/talent/roles/*.test.mjs | 47 pass lần cuối; PGlite, 8 happy/failure/retry/rejoin/expiry, adapter thiếu, 4 lái riêng, kho dùng dở, bác proof chỉ trả success |
| node tools/qa/d7_tests.mjs, runner hiện có | 80 tests:79 pass,1 skip,0 fail;692144.6ms. Lần đầu thiếu esbuild; đã npm ci tools/qa và chạy lại đạt |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs | 439 tests:435 pass,3 fail,1 skip;234317.8ms |
| Kiểm riêng nametags + roadprobe qua register.mjs | 19 tests:18 pass,1 fail; nametags hết lỗi, roadprobe còn2.870µs >2µs |
| npm test tại server | 760 tests:756 pass,3 skip,1 fail SO-9 đã biết;1686463.1ms |
| gpulock igpu + bash tools/qa/tal_roles.sh | Đạt:8 vai VI/EN, chữ to,0 pageerror, retry nguyên UUID/payload, ACK khôi phục roster;8 ảnh và tờ xem nhanh. Lượt cuối01:38:58 đã sửa dấu VI |

Log ngoài Git: C:/Users/Admin/AppData/Local/Temp/tal-roles-{unit,net,net-target,server}.log. Pages runner ghi C:/Users/Admin/hp-world-work/phaseD/art-source/tests.log. Không commit log/ảnh nặng.

Ảnh/tờ xem nhanh: C:/Users/Admin/hp-world-work/phaseD/talent/roles-evidence/{trade,drive,craft,social,river,heritage,sport,arts}.png, ui-results.json, quick_review.html. Các ảnh có nhãn chỉ UI contract/testOnly, không phải tám ảnh hoạt động thực và không chứng nhận hiệu năng phố. Lượt xem ảnh đã bắt lỗi nhãn VI bị dấu hỏi do sinh tệp Windows; đã sửa nguồn UTF-8 và lần chụp sau sửa đã đọc đúng dấu. Bộ riêng có kiểm UTF-8/NFC và đối chiếu tám danh hiệu. Chưa có bằng chứng gameplay __hp.tier/__hp.gpu; gate lite/full gameplay0JS chưa đạt.

## Gate đỏ, giới hạn và repro

1. CORE còn ở base, chưa có commit nghiệm thu để ghép lúc01:39. A đã có eb36880a, B đã có ef3241ba; đối chiếu trực tiếp catalog hai commit đạt8/8 node t5, roleId và effectKey với ROLES. Đã đọc CORE working-copy core.js/bridge.js/migration192 và hỗ trợ positional dispatch/store192. Bridge còn thiếu workSlots.release. Các adapter policy rolePlan/prepare/activate/verify/close/suspend, accepted-path water/road/walk, completion source/XP/bound reward và native ghế/boat entitlement chưa nối. Chữ ký, field và đề xuất tương thích nằm trong impl/ROLES/INTEGRATION.md; manifest và tài liệu cũng đã đặt ở thư mục bàn giao chung phaseD/talent/impl/ROLES. Không tự đổi key hay legacy.
2. Chưa có real2-client online, restart/receipt/race đa process, QUAN2 race<=18k, native jobWage/no-overlap, tour pause60s, trận sân4 người và mô phỏng NPC. UI cue/timing/minigame chuyên biệt còn thiếu; UI hiện là điều khiển vòng đời và lựa chọn. Đây là phần chưa hoàn tất, không chỉ thiếu ảnh.
3. Net tests/net/traffic16_sim.test.mjs:10:40 xe không tiến>=1m quá150s, kỳ vọng0. Roadprobe.test.mjs:184:3.284µs, kiểm riêng2.870µs, ngưỡng2µs. Nametags.test.mjs:238 từng126B/frame trong suite, kiểm riêng đã pass. Không sửa/hạ assertion/tệp ngoài gói; roadprobe và D16 là blocker cụ thể, không gộp vào ngoại lệ SO-9.
4. Npm/net runner legacy tự chọn listener theo test hiện có; chưa chứng nhận mọi listener regression trong10440–10449. QA ROLES tự tạo chỉ127.0.0.1:10440, có trap HTTP và Chrome finally. Giới hạn cổng này cần điều phối giải quyết; không mở listener ROLES ở dải gói khác.
5. CORE phải khoá account của roster theo thứ tự UUID trước instance/resource. Repro nguy cơ: owner finish giữ instance, member respec giữ account; đảo thứ tự có thể deadlock khi trả lương thành viên. Chưa kiểm native deadlock/retry; không che bằng DB query ngoài q.

## Thời gian, chi phí và quyền

Bắt đầu khoảng00:59 ngày26/10/2026 giờ máy (UTC+7); chốt khoảng01:42, khoảng43phút wall-clock gồm chờ GPU và các runner chạy song song. Thời gian runner thực ghi trong bảng; chưa thực hiện đủ ước tính8–10giờ công. Không có dữ liệu billing API để xác nhận chi phí tiền. Không push/phát hành/deploy/production DB, đăng nhập/tạo tài khoản hay đưa khoá vào Git. Nội dung, mesh và motif tự viết; không tải asset không rõ quyền. Không tạo/gọi tác tử con.

Npm test chốt lỗi duy nhất: server/test/fix1_regress.test.js:454 SO-9, script quản trị không có Exit-Ops/Wait-Dong/Read-Host. Không sửa script ngoài phạm vi. Test ROLES mới được chạy riêng trực tiếp cùng unit/contract; không chạy lại regression đã đạt khi chỉ thêm module tách biệt. Startup recovery và lọc metadata bằng chứng cũng đã có kiểm riêng.

Kiểm cuối bổ sung: thuyền/tour chỉ dành workSlot trả lương cho chủ lái/người dẫn, khách không nhận lương vai. Bốn lái được phân ticket có slot riêng; không đổi mức lương D1. Startup recovery hết phiên dở, giữ phần đã consume và trả phần chưa dùng. Lỗi5xx/không rõ vẫn giữ nguyên request; không tự tạo UUID mới. Listener10440 đã dọn sau QA.
