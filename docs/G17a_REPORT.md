# G17a — Danh tiếng (2026-11-06)

Mã triển khai cuối: `daf1339` (các commit sau chỉ hoàn tất tài liệu).

Base trong hộp: `62a4a5139c693013b2b07fb09796a88703fdbcd1` (archive root, commit `base`; không có lịch sử/ref noibo của máy chủ điều phối). Đã đọc primer trước mọi thao tác khác và dùng tên hợp đồng thật sau G0/G2. Phạm vi chỉ bốn bảng người chơi, phiếu nhà đẹp và app `rep`; không làm giải tuần hoặc bảng Hội của G17b.

Bằng chứng: `/work/evidence/g17a/`. Không cài phụ thuộc, không fetch mạng ngoài, không chạy Chromium, không push/deploy, không gọi tác tử con. Base đối chứng tại `/work/base` giữ nguyên mọi tệp tracked, dùng liên kết thư mục phụ thuộc đã cấp sẵn. Các liên kết này không nằm trong patch.

## Contracts used

| Hợp đồng | Cách dùng |
|---|---|
| `js/shared/v2/rep.js`: `BOARDS` | `nice_home.voterLimit`, `minTrust`; không tự đặt lại hạn mức trong quyết định hoặc model. Không đưa `strongest_club` vào API G17a. |
| `jobBoardScore` | Toàn bộ lịch sử ca theo thứ tự cũ → mới; mẫu 20 ca hợp lệ không gắn cờ, số ca toàn lịch sử; dùng cho snapshot và `me.have`. |
| `shopBoardCount` | Đếm receipt và trọng số chất lượng, chống receipt trùng, tự mua, thiết bị chung, trust thấp, quá hai lần/khách/tuần. |
| `voteAllowed` | Quyết định hạn mức tuần, tin cậy và tự bầu; `voteCheck` gọi với `sameDevice:false`, chỉ bổ sung thiết bị/ghé nhà/receipt trùng và mã lý do. |
| `weekKey` | Tuần bắt đầu thứ Hai VN; tuần trước lấy bằng cùng hàm với clock lùi bảy ngày. Không viết lại cách tính thứ trong tuần. |
| `js/shared/v2/econ.js`: `freezeData`, `ruleError`, `ruleFunction` | Kết quả bất biến, lỗi có kiểu, đầu vào sai không sinh NaN; không dùng công thức thu nhập. |
| `js/shared/v2/bus_events.js`: `validateBusEvent` (test) | Đúng sự kiện `v2.rep.updated {accountId,board,revision}`, không thêm trường hoặc kind mới. |
| `server/src/game/v2/registry.js`: `parseBool` | Cùng thứ tự `opts.enabled ?? app.config.v2.enabled ?? env`; chỉ boolean true bật. |
| `server/src/game/v2/bus.js`: `v2bus`, `createV2Bus` (test) | Singleton G0 hoặc bus tiêm; emit sau commit, không emit replay; lỗi emit không đảo ngược phiếu. Không có subscriber của G17a. |
| `js/v2/registry.js`: `getV2Enabled` | Mount chỉ hoạt động sau quyết định v2; không đọc lại URL để bật một cổng riêng. |
| `content/v2/jobs.json`: `rows[].id`, `name`, `seaGated` | Danh sách scope nghề và tên VI/EN gửi trong `/v1/rep`. 21 nghề, bỏ một nghề biển, còn **20**. |
| Migration 221: `v2_jobs4_task` | Chỉ đọc `account_id`, `job_id`, `quality`, `valid`, `flags`, `status`, `finished_at`, `id`; `status='done'`, sắp `finished_at,id`; chuyển numeric thành number, giữ jsonb flags nguyên trạng cho G0. Không đọc cột thưởng của ca. |
| G0 harness: `seededRandom` (test) | 200 lịch sử ngẫu nhiên có seed cố định để đối chiếu trực tiếp với G0. |
| G2 `createHttpTransport` / `js/phone/jobs4.js` (hợp đồng tham khảo) | Dùng cùng callback `authHeaders`, `current`, `fetch`; không tạo session hay đọc token từ storage. Hàm G2 cố định `/v1/jobs4`, nên G17a cung cấp transport tương ứng `/v1/rep` (gap bên dưới). |

Đã đọc các root module `clock`, `bus_events`, `ids`, `index`, registry/bus, migration 220/221, API/phone jobs4 và các báo cáo G0a2/G0b/G2. Không cần gọi `vnWeekday` hoặc `validId` để tạo một luật tuần thứ hai. `isUuid` dùng từ tiện ích HTTP hiện có.

Các bảng cũ chỉ đọc: `accounts(id,status,age_band)`; `characters(account_id,display_name)`; `refresh_tokens(account_id,device_id)` kể cả revoked; `identities(account_id,provider,subject)`; `game.homes(account_id)`; `game.home_presence(account_id,owner_id,expires_at)`; `game.club_members(account_id,club_id)`; `game.clubs(id,name,dissolved_at)`. Dịch vụ trust dùng `inputs` + `trustFor`, hoặc `.trust.level` của session đang có. Migration 220 chỉ là nền được runner áp, không được sửa hoặc dùng làm kho trạng thái danh tiếng.

## Contract gaps

- **Shop source:** không có migration 223 hoặc báo cáo G8 GO trên base. `sources.shopVisits=null`, bảng `busy_shop` trả `available:false`; UI hiện `Sắp mở`. Không dùng `home_presence` làm khách quán và không suy đoán receipt.
- **Sổ source:** migration 228 và `so.collector(q)` đã có; `docs/G16c_REPORT.md` kết thúc PARTIAL. G16b GO chỉ là gói nội dung. Điều kiện task yêu cầu authority report GO chưa đạt, nên `sources.collector=null`; I1 sẽ nối adapter sau cổng G16.
- **Device:** CONTRACTS không có helper thiết bị authority. Dùng fallback bắt buộc: union refresh token (revoked hay không) và identity provider device. Chỉ SHA-256 hex được lưu vào `v2_rep_vote.voter_devices`, không trả thiết bị về client. Khi xét phiếu tài khoản khác, hợp cả hash receipt lẫn bộ thiết bị hiện biết để không mất dấu liên kết về sau.
- **Registration:** G0c discovery chỉ nhận `server/src/game/v2/features/*.js`; đường đó bị task loại khỏi allowlist. Xuất `register(app,opts)` có chặn cờ và để I1 viết adapter. Không sửa `main.js`, registry hoặc danh sách FEATURES. Test bật tắt gọi entry này trực tiếp.
- **Bus kind:** không thiếu; dùng đúng kind/payload G0. Không tạo đường bus dự phòng. Không có bus thì phiếu vẫn lưu được; thông báo chỉ là invalidation sau commit.
- **Auth client:** G2 chưa có helper HTTP dùng chung cho các endpoint; `createHttpTransport` chốt cứng prefix jobs4. `createRepTransport` giữ nguyên giao thức callback auth của nó với prefix rep. I1 tiêm session headers/transport hiện có; chưa tiêm thì `Sắp mở`. Không import graph jobs/minigame chỉ để đổi endpoint.

## Implementation

Bốn bảng riêng `v2_rep_vote`, `v2_rep_rank`, `v2_rep_refresh`, `v2_rep_visit`; RLS bật theo quy ước 220/221, guard máy chủ cung cấp FORCE/server_only khi search_path là game. FK tài khoản chỉ CASCADE. Không ALTER bảng cũ; migration chạy lần hai là no-op, checksum giữ nguyên.

Refresh mỗi scope trong một transaction dưới advisory lock; delete + insert ranks + revision cùng commit. Trước khi ghi rank, khóa KEY SHARE các tài khoản theo ID (cùng thứ tự với vote), tránh khóa FK theo thứ tự điểm gây chu kỳ chờ. Bảng nghề lấy toàn lịch sử G2, không giới hạn SQL 20 dòng trước khi loại ca bất thường. Snapshot top 100 có `me` riêng ngay cả khi ngoài top. `numeric(12,4)` lưu giá trị tổng quát; `detail.meanQuality` giữ chính xác kết quả G0 và API nghề dùng số đó để không mất parity do làm tròn DB.

`vote` khóa hàng voter và target theo thứ tự ID ổn định bằng FOR UPDATE rồi advisory target/tuần (tránh hai chủ nhà bầu chéo giữ khóa ngược nhau). Receipt `(voter,reqId)` phát lại cùng kết quả lưu từ id/target/tuần, thay target báo `idempotency_conflict`. UNIQUE voter/target/tuần bảo vệ thêm việc bầu lại. Phiếu bị moderation đánh `counted=false` trả lại allowance nhưng không xóa receipt mục tiêu: cùng nhà vẫn `already_voted`; nhà khác dùng được allowance. Sau khi insert, revision invalidation tăng cùng transaction; ranks làm mới theo chu kỳ 600 giây. Không lấy khóa snapshot trong transaction đang giữ hàng tài khoản: FK ranks của một refresh khác có thể đang chờ chính hàng đó. Sự kiện chỉ emit sau commit. Refresh ban đầu khi register giúp app có snapshot ngay.

Presence sampler là đúng một INSERT SELECT mỗi 60 giây, bỏ presence hết hạn và tự ghé, ON CONFLICT DO NOTHING. Phiếu dùng lịch sử tuần này/tuần trước hoặc presence còn hiệu lực. GET votes hợp các nhà đã ghé, lấy tối đa 20 nhà mới nhất, nên nhà chưa có phiếu có đường nhận phiếu đầu tiên.

API sao chép cổng clubs: Bearer, UUID claim, limiter theo tài khoản, active + nhóm tuổi 16–17/18+, context canPlay và chưa hết giờ ngày. Context thiếu bị chặn. Bốn route có kiểm exact-key query/body, kể cả query trùng key. Cờ tắt không truy cập DB, đăng ký service, route, timer hoặc subscriber. Cờ bật có hai timer có disposer theo onStop.

App giữ tab, scope, picker nghề, podium, hàng thường, hàng Bạn ghim, phiếu còn lại, nhà đã ghé, lý do từ chối và đường mở Hội ranking. Mount trả disposer đồng bộ cho lazy loader G0b; phản hồi cũ hoặc sau unmount bị bỏ. Retry phiếu sau lỗi mạng giữ reqId. CSS dùng biến có sẵn, target tối thiểu 44 px; không SVG, emoji hoặc tên thương mại. Pure view models được kiểm trong Node, không cần DOM; lifecycle dùng DOM giả nhỏ và transport tiêm.

## New-test failure lines on base

Cả bốn **bản test cuối** được chạy lại trên base nguyên tracked; các bản sao test untracked được xóa ngay sau đó. Log `base_final_new_client.txt` và `base_final_new_server.txt`, mỗi lệnh exit 1:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/rep/boards.js' imported from /work/base/tests/v2/g17a_rules.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/phone/rep.js' imported from /work/base/tests/v2/g17a_client.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/rep_boards.js' imported from /work/base/server/test/rep_boards.test.js
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/api/rep.js' imported from /work/base/server/test/rep_flag.test.js
```

Đã lưu cả lần đỏ ban đầu trước khi tạo implementation, không chỉ lần đối chứng cuối.

## Job-skill parity and vote matrix

`g17a_rules`: **200/200** lịch sử có seed trùng `jobBoardScore`, gồm invalid/abnormal/flags; dưới 20 hợp lệ không vào bảng. PGlite chèn 110 ca có lịch hoàn tất, ca chưa hoàn tất và jsonb flags sai kiểu; snapshot/detail khớp G0 trên toàn lịch sử. Voter có 19 ca nhận `{unranked:true,need:20,have:19}`. Tie order và competition ranks được kiểm ở cả bốn helper.

| Trường hợp | Kết quả kiểm |
|---|---|
| Đủ trust, đã ghé, thiết bị tách biệt | ok |
| Tự bầu | self_vote |
| Trust 0; dịch vụ thiếu/lỗi | trust_required |
| Chưa ghé; lịch sử quá tuần trước | not_visited |
| Không biết thiết bị voter | device_unknown |
| Voter/target chung thiết bị qua token, identity hoặc token revoked | same_device |
| Hai voter chung thiết bị bầu một target, cả đồng thời | chỉ một phiếu; phiếu sau same_device |
| Thiết bị được liên kết thêm sau phiếu đầu | same_device |
| Cùng target tuần này đã có receipt | already_voted |
| Phiếu thứ tư trong tuần | limit_reached |
| Tám yêu cầu đồng thời một voter | đúng ba hàng counted |
| Presence được lấy mẫu rồi xóa | bầu được tuần này và tuần sau; tuần kế tiếp not_visited |
| Chủ nhật 16:59:59 UTC → 17:00:00 UTC | `2026-11-02` → `2026-11-09`; allowance tuần mới |
| Cùng reqId/cùng target; đổi target | replay:true; idempotency_conflict |
| Bus sau commit; replay; bus throw | emit một lần; replay không emit; phiếu vẫn bền khi bus lỗi |

Grid 4 giá trị trust × self/nonself × 6 số phiếu = **48/48** kết quả ok giống `voteAllowed` khi đã ghé và bộ thiết bị tách biệt. Không có literal quality clamp hoặc bộ thực thi hạn mức tuần riêng. UI đọc remaining/limit từ API; số còn lại không quyết định quyền server.

## Verification

Đã chạy đúng hai whole suites ở nền ngay sau commit máy chủ đầu tiên (07:58 UTC), đồng thời tiếp tục phần phone. `suite_processes.json` ghi lệnh và thời điểm. Đối chứng từng tệp lỗi trên base sạch; không sửa test cũ. Không coi skip/TODO là pass.

| Bộ kiểm | Kết quả |
|---|---|
| `node --test tests/v2/g17a_*.test.mjs` | 15 pass, 0 fail/skip |
| `cd server && node --test --test-concurrency=1 test/rep_*.test.js` | 22 pass, 0 fail/skip |
| Whole client | 2168 total / 2052 pass / 10 fail / 105 skip / 1 TODO; 10 lỗi kế thừa, gồm một lỗi timing không ổn định |
| Whole v2 (serial theo giới hạn hộp) | 814 total / 785 pass / 22 fail / 7 skip; cả 22 tái hiện trên base |
| Whole server | 1644 total / 1625 pass / 3 fail / 16 skip; cả ba tái hiện trên base |

Log cuối của phần G17a: `client_final_verified.txt` (15/15) và `server_lock_order_final.txt` (22/22), trên mã `daf1339`. Whole suites được khởi chạy sớm theo task; thay đổi khóa FK cuối đã chạy lại toàn bộ hai tệp server G17a. G0/G2 và các tệp client mặc định giữ nguyên byte. `suite_comparison.json` đối chiếu theo đúng tên case, không chỉ đếm tổng lỗi.

Lỗi root client kế thừa, tái hiện trong `base_tests_final.txt`:

| Tệp dưới `tests/` | Case lỗi |
|---|---|
| `a9_trees.test.mjs` | J5 corridor sites / placement records / TIER 1 triangles retain base contract |
| `d5_brand.test.mjs` | all shipped VI/EN keys and text are complete and intact |
| `e10_hermetic_census.test.mjs` | every pinned Git, host or box input declares its environment contract |
| `e15_vehicle_lamps.test.mjs` | allowed shader statements pinned; interfaces and texture reads equal base |
| `e3b_buildings.test.mjs` | hero keep thiếu `audit/herokit_keep_v1.json` |
| `gfx_capture_gate.test.mjs` | parity refuses mismatched noise tier / MSAA / state / incomplete captures |
| `gfx_patch_audit.test.mjs` | all static shader targets exist |
| `j11_phone_fit.test.mjs` | every CSS rule excludes desktop HUD, selector `[data-pho-clock-well]` của CSS cũ |
| `j12b_spots.test.mjs` | two generator runs byte-identical to checked-in outputs |

Case thứ mười `j13b_ai.test.mjs` — `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms` — đạt ở lần base đầu, nên kiểm thêm ABBA: **base fail → final pass → final fail → base pass** (`timing_rechecks.json`, `timing_1_base.txt` … `timing_4_base.txt`). Đây là lỗi timing có sẵn và không ổn định trên CPU hộp, không phải bằng chứng hiệu năng game. Không chỉnh code cờ, threshold hoặc xóa log trượt. `a16a_facade.test.mjs` có một TODO kế thừa, không được gộp vào 10 fail hoặc tính thành pass.

Whole v2 có **22 case lỗi trong 21 tệp**, đều tái hiện cùng tên trong `base_v2_final.txt`:

- **19 case thiếu package `three`:** `g16a_catalog`, `g16b_content`, `g1_clock`, `g3a_props`, `g3b_mount`, `g3b_props`, `g3d_mount`, `g3e_mount`, `g4b_geometry`, `g4b_hud`, `g4b_isolation`, `g5a_frame`, `g5b_geometry`, `g5b_integration`, `g5b_trailer`, `g5c_ride`, `g5f_geometry`, `g5f_isolation`, `g5f_resources` (tất cả là `tests/v2/<tên>.test.mjs`). G5a/G5c lỗi trong case parity do import, không phải bằng chứng thay đổi byte của G17a.
- `g3c_layout.test.mjs`: `portrait-controls corner-1 clipped outside stage`.
- `migration_220.test.mjs`: hai case public/game ghim danh sách bảng v2 trước các migration nền. Bản cuối thêm bốn bảng 229 bắt buộc vào mismatch đã có. Không sửa migration220 hoặc test G0 để làm xanh.

Whole server có ba lỗi kế thừa, đều tái hiện trong `base_server_final.txt` (15 case ở ba tệp đối chứng: 12 pass / 3 fail):

| Tệp dưới `server/test/` | Case lỗi |
|---|---|
| `f2_anticheat_port.test.js` | `F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops` |
| `ops_netprobe.test.js` | `/probe answers PING, closes on anything else, enforces the per-socket limits` |
| `v2_features.test.js` | `G0c shipped feature directory adds no routes to the full enabled server` (jobs4 của G2 đã thêm route trên base) |

Lệnh whole client là `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`; whole server là `cd server && npm test`; cả hai exit 1 vì các lỗi trên. V2 chạy `node --test --test-concurrency=1 tests/v2/*.test.mjs` để giữ RAM hộp, exit 1 vì 22 lỗi nền. Toàn bộ case lỗi đã được chạy lại trên worktree base sạch, không còn case lỗi chỉ xuất hiện ở final; một case timing có kết quả dao động được ghi riêng. Không khẳng định toàn suite xanh hoặc dữ liệu/mỹ thuật đã được duyệt phát hành.

PGlite chứng minh dữ liệu/transaction/idempotency và các yêu cầu đồng thời trong adapter; không phải bằng chứng lịch khóa của nhiều kết nối PostgreSQL thật. Test spy kiểm toàn bộ query reputation không có bảng/cột tài chính. Kiểm model/exports không có key khớp regex cấm. `git diff --check` đạt.

## Flag-off proof and scope

Lệnh grep nguyên task được lưu trong evidence và so byte với base. Có **hai dòng đã có từ base**, gồm một mốc story-content ngoài dòng lazy app mà task dự đoán:

```text
js/phone/v2_apps.js:9:  ['rep','Danh tiếng','Reputation','club','green','js/phone/rep.js','G17',false],
tests/v2/content_story.test.mjs:93:  ['own_vehicle_in_job','regulars','night_shift'], ['personal_stories','rep_boards'],
```

Không có import/route mặc định mới hoặc tệp default-path client bị sửa. Vì vậy `tools/diag.mjs` / `tools/waterbfs.mjs` dùng bằng chứng tĩnh theo acceptance 4; không chạy Chromium hoặc đo hiệu năng trong hộp. `scope_audit.json` xác nhận allowlist, không symlink và KNOWLEDGE giữ nguyên mọi byte cũ, chỉ thêm đúng một section cuối. `git diff --name-status 62a4a5139c693013b2b07fb09796a88703fdbcd1`:

```text
M	KNOWLEDGE.md
A	css/v2/rep.css
A	docs/G17a_REPORT.md
A	js/phone/rep.js
A	js/shared/v2/rep/boards.js
A	server/src/api/rep.js
A	server/src/db/migrations/229_rep_boards.sql
A	server/src/game/rep_boards.js
A	server/test/rep_boards.test.js
A	server/test/rep_flag.test.js
A	tests/v2/g17a_client.test.mjs
A	tests/v2/g17a_rules.test.mjs
```

`static_audit.json`: không tên thương mại, emoji hoặc SVG trong các source mới; kiểm rule/model/query cũng chặn các key và bảng/cột bị cấm. Evidence hiện khoảng 1,1 MB, dưới trần 20 MB.

## G17 proposals

- `minShifts=20`, `top=100`, `refreshS=600`: nhãn proposal của G17, B1 cân chỉnh; 20 bám cửa sổ GDD và câu chữ yêu cầu của task, không sửa số của owner.
- Tuần theo `weekKey` G0; scope `job:<id>`, `week:<VN Monday>`, `all` theo task.
- Visit-to-vote: sampler **60 s**, giữ điều kiện ghé **tuần này hoặc tuần trước** hoặc presence live; danh sách `Nhà bạn đã ghé` tối đa **20**, mới nhất trước.
- Bộ thiết bị union tất cả token/identity kể cả revoked; hash **SHA-256, 64 hex**; thiếu voter device từ chối, thiết bị chung target hoặc voter khác đã bầu cùng target bị chặn. Không gửi hash về client.
- Limiter theo chính sách clubs: **2 request/s**, burst **20**, tối đa **20000** key; body vote **2048 byte**. Đây là lựa chọn vận hành G17, không số owner mới.
- Refresh đầu register; revision tăng khi phiếu mới hoặc khi thay snapshot, thông báo best effort sau commit. Khóa voter+target theo ID trước advisory target/tuần; ranks giữ chu kỳ 600 giây để tránh chu kỳ chờ khóa tài khoản/snapshot. Phiếu moderation không thể tái sử dụng receipt cho cùng target/tuần.
- `Nhà bạn đã ghé` và câu rỗng `Ghé thăm nhà người khác để bầu` là copy proposal theo task; giao diện khối xám chờ D1/G14.

## Disagreements and precedence

- D1 ghi picker 19 nghề; jobs.json thật là 21, chỉ một `seaGated`. Theo task lọc seaGated nên ship **20**; không tự bỏ nghề thứ hai.
- D1 ví dụ hàng đã có hạng nhưng 12 ca xung đột minShifts 20. Giữ định dạng, dùng ví dụ **24 ca** và test đúng câu `Bạn · hạng 214 · 1,04 · 24 ca`.
- BUILD_PLAN G17 gộp cups + rep, sửa clubs và migration `229_cups_rep.sql`. Task split thắng: chỉ `229_rep_boards.sql`; G17b giữ cups/237 và mọi tệp club.
- Ground rule BUILD_PLAN đòi solo adapter/world QA chung. GDD §16 và task cho bảng chỉ online; không tạo solo rank hoặc sửa default-path/world, không Chromium.
- Primer mô tả snapshot trước G2; base thật có G2 và discovery adapter của jobs4. Định vị lại bằng tên; không dùng số dòng cũ hoặc giả định chưa có engine.
- G0c hiện có đăng ký tự động nhưng chỉ bằng tệp adapter ngoài allowlist. Theo fallback task, entry rep không được wire trong phiên này.
- G2 không có generic auth helper như task dự đoán; dùng đúng auth callback contract, nêu gap và để I1 tiêm session hiện hữu.
- Các test boundary G0 migration220 đã fail trên base vì danh sách bảng v2 ghim cũ; G17a thêm bốn bảng bắt buộc vào cùng mismatch, không sửa test/che schema. G0c enabled feature test cũng đã fail trên base sau route jobs4 của G2. Kết quả chi tiết giữ trong log đối chứng.
- Không có tệp DESIGN D1 riêng trong attachments; dùng §9 và copy D1 được task trích nguyên, không tự dựng phần thiết kế thiếu.

## Left for later

- I1: adapter gọi `register(app,{enabled:true,bus})` trong discovery, auth transport/session injection, và thêm tệp client/CSS vào build manifest. Các tệp này nằm ngoài allowlist G17a.
- G8: nguồn shop visits/receipt với trust và device authority; G16/I1: chỉ nối `so.collector(q)` sau authority GO.
- D1/G14: hoàn thiện mỹ thuật; chưa có nghiệm thu hình ảnh/trình duyệt/GPU.
- G7: event ghé nhà authority có thể thay sampler 60 giây; hiện dùng fallback đã kiểm.
- Chủ test G0/G2 và các gói nền: xử lý boundary migration/import/byte pins và lỗi suite kế thừa; G17a giữ nguyên chúng.

STATUS: PARTIAL: hoàn tất G17a, 37 kiểm thử mục tiêu đạt, không có lỗi suite mới / còn I1 wiring, nguồn G8/G16, mỹ thuật D1/G14 và lỗi suite nền
