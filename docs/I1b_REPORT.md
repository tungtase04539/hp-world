# I1b — Attempt B, 07/11/2026

**PARTIAL — không đề nghị GO cho owner playtest.** Bản nối đã có một jobs4
engine, thời tiết/events tin cậy, adapter mixed, G11 ride và giao dịch G4/G6→G16.
Các cổng còn trượt gồm eat chưa có order chưa trả lương, đầu vào vận tải thực,
ride quality1.25, ngân sách query, isolation và toàn bộ suite. Báo cáo giữ cả lỗi
mới do tích hợp; không đổi test ngoài allowlist để làm xanh.

## Nền, phạm vi và hợp đồng

- Dispatch BASE: `00a83dc13de314bf4e79bf4b81a07048c1ac4b74` (snapshot gốc duy
  nhất trong hộp). SHA host được đề bài kiểm: `300f0e0f24be64a01473503cf4f086ef0e3829d7`.
- Bắt đầu khoảng13:30 UTC; checkpoint ghi lúc15:19 (~108phút), commit checkpoint
  `3b41cc2` lúc~112phút. Tự làm một mình, không install/push/đổi file cấm.
- Primer và COMMON/FACTS/UPSTREAM/phần APPROACH được yêu cầu đã đọc. R1–R3 của
  Opus thắng phần preflight cũ. Không sửa shop_sim, world, main, npcs hay sampler
  api/so/api/life2. V2 vẫn chỉ nội bộ; V2GATE/public release thuộc host.
- Requires32/32 và Provides3/3 đạt. Inputs13/14: chỉ PREFLIGHT_GAPS.md lệch
  SHA256SUMS vì phần resolution được nối vào attachment; giữ nguyên input.
  Chi tiết `requires_final.log`, `provides_final.log`, `inputs_final.log`,
  `input_hash_detail.json` trong `/work/evidence/i1b/`.
- Mọi file sửa đều trong allowlist; shared docs giữ I1a, KNOWLEDGE chỉ một mục
  I1b cuối tệp. Không thay G4b/c/d/e; chỉ G4a incoming-import assertion bị tripped.

## Mã đã nối

`integration/server.js` mở rộng I1a bằng các row jobs4/port/service_jobs/
service_tour/cups, đánh dấu rep/so chờ link, và liệt kê cả kiteFeats/rareItems.
Catalog/coordinator memoize, source dùng closure lazy. Registration eat/ride và
refresh rep đầu tiên hoàn tất ở ready cuối được await trước listen; start chỉ
kiểm thiếu và stop/reject. Không gọi G5 register hoặc origin registrar lần hai.

`integration/jobs.js` ghép20 ordinary plugin vào đúng một lần registerJobs4:

| Nhóm | ID |
| --- | --- |
| Cảng | boc_xep, lai_cau, hoa_tieu, tho_han |
| Món ăn | phu_bep, banh_da_cua, nem_cua_be, banh_mi_que, tra_da, ca_phe |
| Vận tải | xe_om, giao_hang, taxi, xe_tai |
| Dịch vụ | chup_anh, huong_dan, sua_xe, ban_hang_cho, ngu_dan_song, nghe_si |

ca_tau/tour_photo giữ producer controller và timer deadline1Hz riêng;
ngu_dan_bien bị sea gate. Policy gọi params thật với `{jobId}` (chữ ký thực tế
G19), producer extra ghi đè; accept/group start kiểm work-slot trong cùng q trước
lease. Không có completion subscriber thứ hai hay engine/wage/cap mới.

API context chỉ nhận weather/streetEvents sau auth/age/authority validation.
AsyncLocalStorage giữ một snapshot/request, kể cả thành viên nhóm. Schedule pho
G1 được đối chiếu full state với online client và hai sampler so/life2 tại
clear/rain/game-day/VN-day; lỗi/import/mismatch/stale thì ghi fallback khô.
G4 nhận string; G5 nhận rain; G2 nhận key; G3 nhận W; G6 nhận state/wind từ cùng
sample. Street events dùng vị trí tin cậy→zoneOf→streetEventsAt; chỉ call-site
shiftModifiers được thêm streetEvents. Group issueTask đi qua offers nên không
cần sửa groups.js. Đã kiểm cap bằng peak+night+cold+event của bảng hiện có.

`WEATHER_SAME_VALUE` và lỗi pay-rain/dry-physics của G5 được kiểm ở real task /
real offer. Snippet cũ G5 đề nghị replace quest3Authority; task I1b chỉ định thêm
opts.context nên bản này dùng cổng đó, không thay authority global. Observation
đầu ca lấy speed/heading/position từ accepted session, không bịa v/h=0.

G4 stamps gọi G16 confirm trong cùng q, receipts dùng v2_so_receipt có sẵn,
bỏ provisional emits, giữ callback tới sau outer commit. G6 catch callback cũng
cùng q và one-shot afterCommit; cards chỉ từ story/place đã confirmed. Rep/cups
đọc real G2 rows. Fish cup đọc G6 committed source và đổi tên weightG→massG đúng
đơn vị, không thêm catch giả hoặc kho Sổ thứ hai.

Ride dùng createRideProvider thật, observer actual ride.cars/session identity,
alight phải có accepted state mới; dispose xóa timer/state một lần. G11 giữ tiền,
trust/pair/age và premium. Eat đọc G8 owner/open/claim/task, G16 learned menu,
G4 score và G10 consumeTx trong q G11, nhưng từ chối evidence đã nhận wage G8.
Chi tiết API/handoff ở `docs/v2/I1_SERVER.md`, mục I1b.

## Kiểm thử và bằng chứng

Tất cả tên dưới đây ở `/work/evidence/i1b/`; không mock ledger, settlement hoặc
confirm trên đường nghiệm thu. Fixture chỉ cấp session/proof/geometry đã mô tả.
PGlite không phải bằng chứng row-lock concurrency của PostgreSQL thật.

| Lệnh | Kết quả |
| --- | --- |
| `timeout 1200 bash -c 'cd server && node --test --test-concurrency=1 test/i1b_*.test.js test/jobs4_*.test.js'` | **172 test,170 đạt,2 lỗi mới**,0skip/TODO; `required_server_final.tap` |
| `timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1b_*.test.mjs` | **2/2 đạt**,0skip; `required_client.tap` |
| `timeout 120 node --test --test-concurrency=1 server/test/i1a_coordinator.test.js` | **4/4 đạt**; `i1a_inventory_final.tap` |
| Weather + G4a/b/c/d/e isolation | **16/17 đạt**, actual offGraph còn đỏ; `weather_isolation_final.tap` |
| Các tệp mới copy riêng sang BASE rồi `node --test --test-concurrency=1 .../i1b_*.test.*` | **8 lỗi mong đợi**,7 file; boot assert thiếu provider/completeness, còn lại thiếu implementation module, không thiếu test file; `base_red_final.tap` |
| `timeout 120 node tools/waterbfs.mjs` | **5/5 tới được**; `waterbfs.log`, `water_debug.png` ngoài repo |

Các ca I1b đạt: HTTP trả tiền cả4 family hoa_tieu/phu_bep/giao_hang/sua_xe;
finish xa trả0; talent thật tới makeTask; tám accept chỉ một lease; work-slot
chặn trước phí ở cả ordinary/group; sau hết lease tám group-start chỉ một phí mới.
Rain dùng cùng snapshot qua G2/G3/G4/G5/G6, context cấm khóa khác và không gọi
trước auth. Mixed adapters chặn cạnh tranh. Real G11 ride rollback ở ledger,
eight-way replay, premium+10% đúng một lần ở quality1, reconnect và disposal.

Food G4 lesson đủ3stamp ghi qua G16; tám replay chỉ một mutation. Trigger ép lỗi
receipt **sau** stamp write chứng minh rollback cả Sổ và callback. G6 finish
thật→catch→Sổ cùng q, eight-way recorders, forced rollback, postcommit push once.
Board.me.have=1 và cup job giữ score/revision sau replay; cup cá null sau rollback,
rồi chỉ tính cá đã commit, refresh không đổi. `http_collection_final.tap`,
`group_fresh_lease.tap`, `cups_first.tap`, `fish_cups_final.tap`,
`collection_mixed_final.tap` giữ các lượt tập trung, kể cả lượt lỗi trước sửa.

Hai lỗi mới của suite bắt buộc:

1. `G6f real HTTP disabled404/enabled401, no upload route, and service stop removes its subscriber`:
   test thêm legacy `game/jobs4/service.register` sau FEATURES đã discovery
   service_jobs mới → `service jobs4Service already provided`.
2. `G6f flag off/on preserves the real hobby sale cap and service catches write no hobby inventory or sale rows`:
   boot lỗi trên chưa dọn bus → `v2bus_already_bound`.

Đối chứng đúng tệp `server/test/jobs4_service_flag.test.js` trên BASE đạt8/8
(`base_jobs4_service_flag.tap`). Đây **không phải lỗi kế thừa**. Tệp test và
producer register ngoài allowlist; không né discovery, đổi main hay nới gate.
Host/G6 cần sửa fixture đăng ký trùng sau khi chấp thuận đường dẫn đó.

Probe bổ sung qua server discovery thật + guest/JOIN/HELLO: năm GET có xác thực
`/v1/jobs4`, service/state, so, rep, cups đều200, coordinator linked trước request,
shutdown còn0timer (`live_http_probe.json`). Chưa có accepted STATE nên bốn offer
vận tải từ chối initial_observation_required; đây là kiểm HTTP/lifecycle, không
phải bằng chứng hoàn tất ca vận tải trong game.

## Full suites, giới hạn và lỗi quy trình

Đã gọi đúng runner đính kèm trên BASE rồi FINAL với timeout2700. Cả hai dừng trước
inventory vì `tests/fixtures/gfx_xb3/design/XD1/data` sâu hơn4; xem
`base_runner.log`, `final_runner.log`. Supplemental `suites_depth_fix.mjs` đặt
ngoài repo chỉ bỏ guard độ sâu, giữ inventory/glob/command/concurrency1 và timeout
1200s mỗi process. BASE857 client/269 server; FINAL858 client/274 server trong
inventory tại lúc khởi chạy. Test mixed mới thêm sau inventory, được chạy rõ trong
suite bắt buộc; không tuyên bố inventory cũ đã chứa nó.

BASE và FINAL đều timeout1200s ở cả client lẫn server; bốn status cuối nằm trong
`base_full/*.status.json`, `final_full/*.status.json`. `suite_comparison.json`
so multiset tên/outcome/skip-reason, giữ cả tên chỉ thấy ở một lượt do timeout.
Không dùng counts trước timeout làm tổng suite hoàn chỉnh. Archive BASE không có
Git metadata nên các test phụ thuộc Git có kết quả khác; không nhận đó là sửa mã.
XB2a raw BASE bỏ nhánh scan Git và đạt, FINAL trượt card_details.js; diagnostic
BASE cùng metadata Git chỉ đọc tái hiện cùng lỗi (`base_xb2a_git_diagnostic.tap`).
E10 census ở raw BASE dừng vì thiếu Git; diagnostic chỉ đọc cùng metadata trên
BASE tái hiện đúng10 external-input findings của FINAL, đều ngoài thay đổi I1b
(`base_e10_git_diagnostic.tap`,2đạt/1lỗi). Hai diagnostic không thay thế kết quả
full raw hoặc được tính là sửa lỗi.

Client ghi nhận trước timeout: BASE2.538đạt/20lỗi/172skip/2TODO;
FINAL2.553đạt/19lỗi/160skip/2TODO. Đây là các dòng kết quả TAP quan sát được,
bao gồm subtest/suite; không phải tổng số test của inventory. Tên, multiplicity,
skip-reason và các tên thiếu do timeout được giữ trong `suite_comparison.json`.
Client có22tên đổi outcome/multiplicity/skip-reason,1tên chỉ ở BASE,3tên chỉ ở
FINAL; báo cáo không nhận giảm tổng lỗi là regression pass.

Server ghi nhận BASE420đạt/1lỗi/3skip và FINAL422đạt/1lỗi/3skip,0TODO.
Các tên chung không đổi outcome; cùng lỗi `G9r migration 240: real migrate
twice, partial-DDL retry, selective backfill, constants, CHECKs and existing RLS`.
FINAL chạy thêm hai ca G18 trước timeout. Cả hai full server chưa tới nhóm I1b/
jobs4; bằng chứng của nhóm đó là suite bắt buộc172test riêng ở trên. Toàn bộ
tiến trình suite đã kết thúc, không còn process test/browser nền.

**Vi phạm No Chromium:** supplemental BASE full suite đã tự mở ba test browser
(raster canopy, club polling, E9 real-font) trước khi census được kiểm. Đây là lỗi
thực hiện của lượt này, không được coi đã tuân thủ. `browser_audit.json` ghi ba
ca BASE đạt đó. Sau khi phát hiện, preload QA `no_chromium.cjs` chặn launch;
FINAL giữ ba lỗi `I1B_NO_CHROMIUM`, không loại test/đổi thành skip. Không mở browser
thêm, không chạy diag/tour/GPU hay kết luận performance từ CPU.

## Flag-off, isolation và chi phí

`off_base_1`, `off_base_2` và `off_final_latest` là real boot inventory/legacy
scenario ở V2 unset và0. Cùng116 route,5 admin route,51 timer,19 tên subscription.
HTTP body và authenticated WS actions byte-identical. Chỉ serverT float64 của
hai PONG (byte5..12; JSON `/frames/0`,`/frames/1`) được bỏ khi so vì đúng hai BASE
đã khác trường này. Không chuẩn hóa gameplay, timer hoặc route. Xem
`off_comparison.json`; latest FINAL được đối chiếu lại sau runtime cuối.

G4a incoming rule cũ chỉ cho producer + G4 mounts/adapters; rule mới thêm đúng
`js/v2/integration/**`, `server/src/game/v2/integration/**`,
`server/src/game/v2/features/**`. Purity giữ nguyên, synthetic eager import bị
bắt. Actual offGraph vẫn trượt: hash frozen lm/index mong
`97d0156272cb6166ffac45e03ec7294fddd9d5a324253fd3d30f1e8f82e3e0de`,
BASE và FINAL thực có
`cc566e6071eb233cae95e59eee7d5b5292fb111b072740ac00043238df6c638a`.
Hai computed edges thành unknown, graph coi mọi JS reachable. Không refresh pin
hoặc đổi helper ngoài scope; `offgraph_summary.json` và canonical
`base_i1c_graph.tap`/`final_i1c_graph.tap` là bằng chứng. G4a assertion mới vẫn đỏ,
không đánh tráo thành inherited pass. Host serialize hunk này với I1f.

Query benchmark dùng cùng20 plugin và20 available IDs, cùng warmed DB, thật G19,
G16, producer policies và HTTP handler. Fresh offers137→297 (**+160**, trượt+2),
cached111→111. Mỗi params G19 gọi8 query; không proxy q/cache authority sai giao
dịch để đạt số. `query_counts.json` và `measure_queries.mjs` giữ phương pháp.
Server boot đọc economy9/jobs7/fleet6/events2 lần gồm producers; global once-read
chưa đạt (`table_read_counts.json`). I1b factory không tạo engine/counter thứ hai;
3glue timer đều1000ms, dispose. Không chứng nhận500CCU/GPU.

## Các mục bàn giao còn mở

- **G4/G8/G11:** cần trusted foodProofs và unpaid real-customer order seam. G8
  counter_submit lưu log cùng shop4_counter wage; bản nối từ chối
  food_shift_already_paid trước debit/delivery lần hai. Test đạt chất lượng1.25
  của G4/G8 nhưng **không đạt positive eat premium+20%/delivery**.
- **G5:** cần published geometry/crane/access ports cho production offers;
  `.6`/`8` và straight route chỉ là test fixture. `production_offers.json` tại
  (0,0) ghi refusal thật, không dùng fixture đạt để nhận live playtest. Ride
  verify trả cố địnhquality1; acceptance1.25 còn thiếu scorer upstream.
- **G6:** không có published repair/photo/tour G11 provider factory trong
  G6f/G6g Provides — named B1 gap, không tự dựng provider.
- **G19:** cần batch/snapshot params seam để đạt ngân sách query; giữ sole
  completion subscriber. **G6 test owner:** sửa fixture duplicate registrar.
- **I1c/host:** giải quyết frozen offGraph pin trên đúng reviewed source; không
  tự sửa trong I1b. Attachment owner sửa manifest/depth runner. Host giữ V2GATE,
  I1_PRE, refresh_dispatch và release I1soak; hộp này không thực hiện các việc đó.

Brand scan chỉ có1 hit lịch sử ngoài diff,0 changed-file hit. Diff-check/scope
đạt; không asset/migration/dependency/protected file mới. Self-review từng B1–B5
và COMMON ở `/work/evidence/i1b/self_review.md`. Không có câu hỏi quyết định cần
owner trả lời trong lượt; các thiếu hụt là seam/quyền sửa ngoài phạm vi.

STATUS: PARTIAL: eat/ride1.25 và đầu vào production chưa đủ; query budget, isolation, suite và No Chromium chưa đạt.
