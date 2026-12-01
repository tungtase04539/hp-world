# G3g — dịch vụ ca tàu và kho mixed

Đã triển khai service máy chủ dormant, migration238, HTTP và chứng từ trả thưởng từng
vòng. G3gFU cập nhật fixture theo G3fFU: UNLOAD tháo chốt trước pickup được replay và
trả thưởng qua service thật, gồm hai người cùng nhận đúng một payout boc_xep/người.
Chi tiết baseline, sửa lỗi và kiểm chứng hiện tại ở [G3gFU_REPORT.md](G3gFU_REPORT.md).
Các mốc, bảng suite và bằng chứng dưới đây ghi lại lượt triển khai G3g gốc;
hai kiểm migration220 pin232 thuộc G0, snapshot noibo hiện đã có migration240.

Dispatch/tag `g3-base`: `b79c795f008a54c09e985532fab9a30921038b3a`.
Packet SHA256 đạt; đọc JOB/G3_RULES/BASE_FACTS/INPUTS/APPROACH/PORT_WIRE,
CLAUDE và các bài học KNOWLEDGE về thời tiết/G0. G3f đã công bố `G3_PORT_WIRE_V1`
trước triển khai. **REQUIRES 34/34 trước DEPS_OK; Provides 5/5** đạt bằng regex và
imports/hành vi/SQL thật, không thay upstream bằng mock để qua gate.
Bằng chứng nằm ở `/work/evidence/g3g/`; lệnh và thời gian ở
`verification_commands.md`, `shared-results.json`, `finish-results.json`.

Bắt đầu 06/11/2026 10:05:55 UTC; dừng sửa tính năng/mã lúc 11:54:17, trước hạn
13:35:55 (210 phút). Focused/base-red cuối xong lúc 11:57:45, trước giới hạn 14:05:55.
Commit đã lưu: `a1f9173`, `b84c7b8`; commit kiểm chứng/báo cáo cuối được ghi ở
`git-log-final.log`. Không push, không tải/cài gói, không tác tử con.

`createPortShips` có đủ chín phương thức, named `finalizeDue(port, nowMs)` và
`register(app, opts)`; ví dụ binding, provider, schema, khóa, wire và ranh giới G6g ở
[G3_INTEGRATION.md](v2/G3_INTEGRATION.md). Không tạo timer/service khi import;
explicit `enabled:false` không chạm app/DB/route/timer, cờ thực V2 mặc định tắt.
Không thêm ordinary delegation, index, solo, lobby, loader hoặc client doc của G3h.

Migration238 tạo duy nhất `v2_jobs4_mixed_shift/member`, kind ca_tau/tour_photo,
PK/unique/FK CASCADE/index/RLS theo runner220; fresh migrate và rerun no-op đạt ở
public/game. Mọi truy cập mixed của port có parent-kind ca_tau. Fixture tour_photo
qua cả facade và tám HTTP route cùng finalizeDue giữ nguyên byte/dữ liệu.

Gates dùng party/leader hiện tại, cùng channel/cách leader tối đa40m, 2–4 vai thật ở
đầu mỗi vòng, G0 gameTime/shiftWindowOpen, bão, rank XP sau hàm seeding G2 thật,
canPlay/playtime và reservation jobs3/jobs4. Seed/device/clock/identity từ máy chủ.
Mỗi người có placeholder accepted job_id ca_tau, task.kind ca_tau_round, không group_id.
Schema thật nhận ca_tau, **không fallback**. Min duration reservation bằng accepted→expiry;
G2 /finish không thể kết thúc trước expiry và nhả slot. Actual G2 accept, finish và
/group/* không trả tiền/XP hoặc gắn/đổi evidence của reservation.

G3f thật tiến NPC/replay/milestone; presence chỉ caller, takeover >60s khóa thưởng
phần còn lại của vòng. Thứ tự log gốc được kiểm trước normalizeLog G2; body HTTP UTF-8
262.144B, kể cả metadata đa byte/khoảng trắng/punctuation, được kiểm ở biên chính xác.
Kiểm mất quyền sau submit giữ cả hai người online và log replay vẫn valid; chốt qua
GET hoặc finalizeDue đều zero tiền/XP. Crane/signaller/truck có replay thật và payout;
hai vai thật valid kiểm bonus riêng với thiết bị khác/trùng/unknown và rank riêng.

Mọi mutation/GET tiến lười khóa account tăng ID trước shift rồi task; so lại roster/
membershipRevision. Receipt terminal được lưu/đọc lại dưới khóa, chỉ receipt vòng
chứng minh đã trả. Ledger/seed+XP/level/task/member/receipt cùng transaction; replay,
restart, hai service, expiry G2 và cancelled-row race không trả lại. G2 không có API
cancel accepted task; nhánh cancelled dùng fixture DB đối kháng, không giả là API thật.
Sáu vòng giữ receipt cũ khi reuse member. SAVEPOINT cổng vòng sau giữ vòng trước đã chốt.

Chỉ planner G0/G2/G3f quyết tiền/XP/cap/AFK; history thật gồm job_wage và job4_wage,
phút done của đúng nghề. G0 cap ngày hiện là soft cap; không tự thêm hard cap. Group
bonus nằm trong G0, u18 chỉ thêm XP; không debit nhiên liệu/hư hỏng. Sau commit chỉ
kết quả valid mới phát v2.shift.done sáu field đúng G2, shiftId=taskId; validator G0 và
bus thật nhận được event. Invalid quality0 không emit; replay không emit lại; lỗi emit
không rollback tiền. Không mở rộng payload cho G19.

Nguồn tham số là PORT_DESIGN đã sinh và bảng G0. Deadline=max role shiftMinutes[1]+4
phút; expiry thêm tuning placeholderExtraSeconds=120. Lobby10phút, tối đa50.000 request
receipts và batch finalize100 là hạn mức hạ tầng kỹ thuật, không phải quy tắc kinh tế.
JSONB đổi thứ tự khóa làm scorer G3b V1 hiểu task substitution; private taskJson giữ
serialization của producer, đối chiếu canonical DATA trước khi gọi replay nguyên bản.
Service không sửa log/mốc để qua scorer. Fixture truck lập lịch raw controls đợi cẩu
đặt hàng, rồi đi qua recorder/replay thật; không sửa reactionMs của log đã ghi.

| Lệnh (cwd gốc trừ khi ghi khác) | Kết quả | Log |
|---|---|---|
| sha256sum -c SHA256SUMS (packet dir) | PASS | packet.log |
| node /work/attach/G3g-in/verify_contracts.mjs --requires /work/attach/G3g-in/JOB.md | 34/34 | requires.log, requires-final.log |
| node /work/attach/G3g-in/verify_contracts.mjs --provides /work/attach/G3g-in/JOB.md | 5/5 | provides.log |
| node /work/attach/G3g-in/run_base_red.mjs G3g /work/repo /work/evidence/g3g | 2/2 đỏ đúng feature thiếu | base-red.json, base-red-*.log |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3g_*.test.mjs | 4 đạt, 0 lỗi/skip | focused-v2-final.log |
| cd server && node --test --test-concurrency=1 test/jobs4_port_*.test.js | 27 đạt, 0 lỗi/skip | focused-server-final.log |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs | 1030 đạt, 3 lỗi, 12 skip | shared-v2.log |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs | 2074 đạt, 9 lỗi, 102 skip, 1 TODO | shared-client.log |
| cd server && npm test | 1707 đạt, 2 lỗi, 16 skip | shared-server.log |
| node tools/waterbfs.mjs | exit0, năm đích tới được | waterbfs.log, water_debug.png |
| node tools/ci_brand_grep.mjs | exit1, một hit như base | brand.log, base-brand.log |
| node /work/evidence/g3g/changed_brand.mjs | 0 hit ở sáu file mới + EOF riêng | changed-brand.log |
| node --check từng JS/MJS mới; git diff --check g3-base | PASS | syntax.log, diff-check.log |

Hai behavioral file đều đỏ trên dispatch vì **thiếu chính port.js của G3g**, không
vì thiếu dependency/loader. Bản cuối dùng PGlite, G2 API/ledger/host, G3f replay và G0
bus thật. Mọi suite/baseline chạy tuần tự, không chạy PGlite/browser đồng thời.

Mỗi tệp lỗi đã được chạy lại trên `/work/base-G3g` với cùng loader/concurrency;
`base-comparison.json` ghi nguyên lệnh/cwd/exit và tên lỗi. Phân loại theo tên:

| Suite | Tên kiểm lỗi chính xác | Đối chiếu base |
|---|---|---|
| shared-v2 | G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | Kế thừa: tái hiện cùng tên |
| shared-v2 | migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | MỚI: base PASS, candidate 238 != 232 |
| shared-v2 | migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | MỚI: base PASS, candidate 238 != 232 |
| shared-client | J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | Kế thừa: tái hiện cùng tên |
| shared-client | all shipped VI/EN keys and text are complete and intact | Kế thừa: tái hiện cùng tên |
| shared-client | E10 every pinned Git, host or box input declares its environment contract | Kế thừa: tái hiện cùng tên |
| shared-client | E15 allowed shader statements are pinned; interfaces and texture reads equal base | Kế thừa: tái hiện cùng tên |
| shared-client | E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | Kế thừa: tái hiện cùng tên |
| shared-client | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | Kế thừa: tái hiện cùng tên |
| shared-client | X0a all static shader targets exist | Kế thừa: tái hiện cùng tên |
| shared-client | every J11 CSS rule excludes the desktop HUD | Kế thừa: tái hiện cùng tên |
| shared-client | two generator runs produce byte-identical checked-in outputs | Kế thừa: tái hiện cùng tên |
| shared-server | F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops | Kế thừa: tái hiện cùng tên |
| shared-server | /probe answers PING, closes on anything else, enforces the per-socket limits | Kế thừa: tái hiện cùng tên |

**Không đạt cổng “no new suite failures”**: hai public/game migration220 pin232 qua
trên base và trượt trên238. G0 cần cập nhật kiểm version/danh sách bảng cho migration
đã duyệt; không sửa test G0 hoặc giấu bảng/version trong migration của G3g. 12 tên lỗi
khác tái hiện base. A16 facade memory là một TODO có sẵn, không phải lỗi thứ15.
Brand toàn repo có một hit tại js/gfx/profile.js:4; output giống base nguyên byte,
77 allowed/0 stale. Không thêm exception hoặc hit trong thay đổi G3g.

G3fFU đã sửa hợp đồng UNLOAD: task chang_buoc có
`unloadPins:{version:1,support:'source'}`; recorder giữ nguyên event/timestamp,
`shipStevedoreReplayTask` dựng reference chấm chốt trên support nguồn. Test G3gFU
kiểm pin1–4 trước pickup, replay thật G3b/G0, JSONB/taskJson và restart, rồi kiểm
ledger/XP/task/event đúng một lần cho từng người trong cả ca một và hai bốc xếp.
Ra hiệu dùng grade cặp trên chuyển động đã quan sát đúng một lần, không trộn lại
grade cue dự báo của G3b. Fixture planner vẫn kiểm riêng hợp đồng tham số.

| Profile G3g | Calls | Tris | Texture MiB | Particles | Lights |
|---|---|---|---|---|---|
| T3 | N/A | N/A | N/A | N/A | N/A |
| T2 | N/A | N/A | N/A | N/A | N/A |
| T2M | N/A | N/A | N/A | N/A | N/A |
| T1 | N/A | N/A | N/A | N/A | N/A |
| T0 | N/A | N/A | N/A | N/A | N/A |

G3g không renderer. Không chạy shooter/Chromium riêng, ảnh hoặc đo FPS. Shared test
G3c layout tự dùng browser trong suite và khi đối chiếu base; đó là kiểm có sẵn,
không phải shooter G3g. `tools/diag.mjs` NOT RUN: cần actual world/Chromium qua
openGame, ngoài chỉ dẫn server/pure của JOB; không thay bằng world mock. Hạn chế
chính xác ở diag-limitation.txt. H1/I1 kiểm world/anchor/GPU khi tích hợp. PGlite xác
minh transaction/SQL lock order và nhiều service; PostgreSQL nhiều kết nối cần host.

Scope đúng sáu A và một M EOF, không asset/dependency/symlink trong patch:

- server/src/game/jobs4/port.js
- server/src/db/migrations/238_jobs4_port.sql
- server/test/jobs4_port_service.test.js
- tests/v2/g3g_contract.test.mjs
- docs/v2/G3_INTEGRATION.md
- docs/G3g_REPORT.md
- KNOWLEDGE.md: chỉ nối ## G3g (2026-11-06)

`scope-stat.log`, `scope-name-status.log`, `scope-allowlist.json` và
`knowledge-eof-proof.txt` kiểm phạm vi/prefix. Không executable base nào đổi byte;
index.html/js/main.js/server boot/registry/pages manifest giữ nguyên. Các tham chiếu
G3 cũ được liệt kê từng path/line trong base-port-references-lines.log và
base-port-references.log: các module G3 port đã có, tests, shooters G3a–f và generator
G3a; không miễn trừ cả thư mục cha. `boot-isolation.json` và test disabled xác minh
static/constructor; network flag-off shot là N/A riêng G3g, không giả là đã chụp.

I1 nối opt-in register, provider authority/weather/device/playtime có q transactional,
clock G0, real bus, eventModifiers trong trần G0 và lịch gọi finalizeDue trên instance;
ordinary portPlugins truyền thẳng G2. Không có outbox event mới: crash sau commit có
thể mất event, lỗi emit không mất tiền. G3h giữ solo/lobby/client doc và consume wire
G3f hiện tại. G6g tái dùng238, chỉ kind tour_photo/namespace state riêng, không đổi
ca_tau hoặc store G2. H1 giữ GPU/anchor/clearance của cảnh client. G0 nhận hai pin
migration220; UNLOAD/cue đã được G3fFU sửa và G3gFU kiểm qua luồng trả thưởng thật.

STATUS: PASS cho kiểm riêng G3gFU; UNLOAD live payout đã được bao phủ. Hai pin migration220 thuộc G0, không nằm trong nghiệm thu focused.
