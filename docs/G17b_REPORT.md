# G17b — giải Hội tuần và Hội mạnh nhất (2026-11-06)

Base hộp: `2a27c5d1f02867333d91c9800618c371ee7a09f9` (snapshot `base`, không có lịch sử noibo đầy đủ). Đọc `/work/attach/primer/PROJECT_PRIMER.md` đầu tiên, sau đó các hợp đồng bắt buộc và GDD §13/16/17, BUILD_PLAN §0/G17, quyết định #11/#12/#23/Q2. Không dùng tác tử con, mạng ngoài, cài phụ thuộc, sửa G0/G2/G17a, push hay deploy. Bằng chứng: `/work/evidence/g17b/`.

Đã triển khai và commit luật thuần, migration 237, máy chủ đăng ký/tiếp sức/chốt thưởng, ba giải cờ tướng, API có cờ, bảng Hội cộng dồn + phong độ, và tab Hội khối xám. **35 kiểm mới và bộ Hội 59/59 đều đạt.** Ba suite cuối đã hoàn tất; mọi file lỗi đều được chạy lại trên base và tái hiện cùng tên lỗi, không có lỗi mới. GO cho phạm vi G17b; API/transport/build manifest cần I1 nối, câu cá chờ nguồn cân nặng authoritative từ G6 như fallback đã giao.

## Contracts used

| Nguồn | Export / dữ liệu dùng đúng tên |
|---|---|
| G0 `js/shared/v2/rep.js` | `WEEKLY_CUPS` (`divisions`, `googleLinkRequired`, `rows[].weekdays/rotation/fishCount/legs`, `rewards`); `cupForDay`, `cupReward`, `weekKey`; `BOARDS` hàng `strongest_club.formWeeks`. `CUP_REWARD_SCHEMA` được giữ nguyên thông qua `cupReward`, không tự tạo bảng thưởng khác. |
| G0 `econ.js` | `freezeData`, `ruleFunction`, `ruleError`: kết quả/export luật bất biến, lỗi có mã và không NaN. |
| G0 `clock.js` | `vnWeekday`; mốc bắt đầu tuần lấy từ `weekKey` rồi đổi 00:00 VN sang UTC+7, không dùng ngày game để đặt lịch. |
| G0 `bus_events.js` | `validateBusEvent`, loại `v2.cup.updated` đúng bốn trường `accountId,kind,weekKey,revision`, chỉ phát sau commit. |
| G0 server registry/bus | `parseBool`, `v2bus`; cùng thứ tự ưu tiên opts/config/env, chỉ boolean true bật. Không tự bind singleton. Đã đọc `loadV2Features`/`V2_FEATURE_FILE`/`v2FeatureDir`; adapter thư mục feature nằm ngoài allowlist. |
| G0b client | `game.v2.getV2Enabled()` được main lưu sau init; không import accessor hoặc shared v2 tĩnh trong `club_app.js`. Test dùng `createV2Registry`, `isV2Enabled`, sáu query và buildFlag true. |
| G0 migration 220 | Dùng runner/search_path, FK tài khoản CASCADE và RLS theo cùng quy ước. Không sửa migration 220 hay danh sách bảng của test G0. |
| G2 migration 221 | Đọc `v2_jobs4_task`: `id,account_id,job_id,status,quality,valid,flags,accepted_at,finished_at`. Chỉ status done, chuyển numeric chuỗi sang Number ở adapter. Không đọc wage/XP/result của client để chấm giải; không ghi bảng G2. |
| G2 API/client | Cách gate `server/src/api/jobs4.js`; mẫu authenticated `createHttpTransport` mà `js/phone/jobs4.js` dùng (`baseUrl,authHeaders,fetch,current`); `mount(host,ctx,params)` không nhận chọn job bằng jobId. |
| Luật Hội/thiên phú có sẵn | `weekAt`, `WEEK`, `CLUB_EPOCH`; `CLUB_BRACKETS`, `tournamentFixtures`; `rankFor`, `partyRank`; adapter `rankSnapshot`/Google identity giống API clubs. |
| Máy chủ Hội | Hoist nguyên thân `entry` thành `clubLedgerEntry`; proof byte trong `static_proofs.json`. `createClubTournaments`/`validateLife`/`recordLife`/command result được dùng lại; không thêm host cờ mới. |

`ids.js`, `index.js`, G0a2/G0b/G2 reports và hooks main/apps đã được đọc; không nhập alias nghề cũ hoặc tạo export G0 mới. Sổ/board người chơi/votes/app rep thuộc G17a, hoàn toàn ngoài diff.

## Contract gaps

- **Nguồn khối lượng cá:** G6 đã có tài liệu `docs/v2/G6_SERVICE_CONTRACTS.md` và dải thiết kế `weightG` trong fish_river; không có bảng catch-mass authoritative được tài liệu hóa. Không lấy xác suất FISH_WEIGHTS hoặc dải thiết kế làm cân nặng đã bắt. `fishCatches:null`, API fishing `available:false`, UI `Sắp mở`; test dùng nguồn giả đã xác nhận và fishCount lấy từ G0. I1/G6 nối adapter đọc thật sau.
- **Đăng ký server:** G0c có loader, G2 có `features/jobs4.js`; thêm adapter `features/cups.js` sẽ sửa đường dẫn ngoài allowlist. Đã xuất `server/src/api/cups.js.register(app,opts)` có cờ và kiểm HTTP thật, để I1 gọi với `{enabled:ctx.enabled,bus:ctx.bus}`. Không route/timer/subscriber khi tắt; mặc định hiện chưa tự nối vào main.
- **Transport client:** dùng `ctx.net.cups(path,body)` nếu được tiêm; fallback `ctx.cups` hoặc `game.cups` nhận cùng callback xác thực như G2. Phone context hiện chưa cung cấp transport này; I1 phải nối cùng phiên tài khoản. Không tạo phiên hoặc đọc token từ storage.
- **Chọn nghề khi mở jobs4:** G2 mount chưa nhận jobId để chọn nghề. Nút Vào thi và đội tiếp sức mở `jobs4` thường; I1 có thể thêm điều hướng nghề sau khi chủ G2 mở hợp đồng đó.
- **Bus:** loại và schema đã có, không có gap; thông báo điểm/chốt thưởng phát sau commit, revision của entry tăng đơn điệu. Không thêm subscriber: timer đọc nguồn bền vững mỗi phút.
- **G0 acceptance:** `tests/v2/migration_220.test.mjs` ghim current=231 và một danh sách bảng đã thiếu cả nhiều bảng feature trên base; sau thêm 237, assertion phiên bản cũng cần chủ test cập nhật. `server/test/v2_features.test.js` còn kỳ vọng thư mục feature không thêm route dù G2 đã có jobs4 trên base. Không chỉnh file G0/test hiện có để che lỗi. Kết quả đối chiếu đầy đủ ghi dưới đây.

## Luật và authority

Tuần VN là thứ Hai tới hết Chủ nhật, cửa sổ nửa mở. Ca thi phải được nhận sau đăng ký; relay nhận ca sau start và bàn giao sau khi chặng trước hoàn tất. Invalid/flags không đóng góp điểm nhưng khoảng chờ vẫn nằm trong đồng hồ relay. Mỗi thành viên đặt entry cùng team; xếp hạng dùng một hàng đội. Khi chốt, thành viên đã rời/vào lại hoặc đổi Google identity không có thưởng; đội chỉ còn hạng nếu creator vẫn hợp lệ.

Mọi cup mutation dùng `db.tx`, cùng advisory key `90101737`, khóa accounts theo UUID tăng dần trước khóa Hội. Chốt có marker `(week,kind)` và award PK; chỉ award vừa INSERT mới cấp item/ghi điểm. Khóa Hội trước kiểm continuity để không chốt qua một giao dịch giải tán. PGlite kiểm logic/rollback; chưa chứng nhận tranh khóa PostgreSQL nhiều process.

Thưởng nghề/cá/cờ dùng key `cup:<week>:<kind>:<division>:<accountId>`. Relay dùng teamId ở cuối, chỉ creator nhận points, thành viên khác có points=0 và danh hiệu riêng. Mọi dòng cup `club_ledger` có currency points; không gọi sổ ví, không cấp fund hay merit. Danh hiệu dùng `cup-<kind>-<place>-title`, gắn tài khoản, trang bị qua title slot hiện có. Decoration null từ G0 được giữ nguyên chờ DESIGN.

Hội mạnh nhất chỉ cộng các ledger amount>0, currency points, của Hội chưa giải tán, tất cả nguồn. Không đọc club_seasons. Cache 60 s và đổi mốc form ngay tại đầu tuần. Bảng Mùa 2 tuần và giải/đua hiện có giữ nguyên. Kết quả tuần trước đọc award đã chốt nên người thắng rời Hội sau đó không làm biến mất lịch sử giải.

## Base failure lines — mọi test mới

Bản test hoàn chỉnh đã được chép như probe không tracked sang worktree `/work/base`; tất cả file tracked của base nguyên vẹn. Cả năm đều exit 1 trước khi có implementation:

```text
tests/v2/g17b_rules.test.mjs:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/cups/rules.js' imported from /work/base/tests/v2/g17b_rules.test.mjs
tests/v2/g17b_cups_tab_dom.test.mjs:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/cups_tab.js' imported from /work/base/tests/v2/g17b_cups_tab_dom.test.mjs
server/test/club_cups.test.js:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/club_cups.js' imported from /work/base/server/test/club_cups.test.js
server/test/club_cups_chess.test.js:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/club_cups.js' imported from /work/base/server/test/club_cups_chess.test.js
server/test/club_cups_flag.test.js:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/api/cups.js' imported from /work/base/server/test/club_cups_flag.test.js
```

Bản nguyên văn gồm importer/stack: `base_final_*.txt`, bảng `base_new_tests.json`. Import-only probes đầu lượt cũng được giữ riêng.

## Proof chốt thưởng, ví, mùa và cờ

| Kịch bản PGlite | Sau chốt lần 1 | Sau chốt lần 2 |
|---|---:|---:|
| Một người thắng thi nghề còn continuity | 1 award / 1 ledger / 1 title | 1 / 1 / 1 |
| Đội relay hai người, Chủ nhật → thứ Hai 00:16 VN | 2 awards / 1 ledger / 2 titles | 2 / 1 / 2 |
| Cờ năm Hội, byes + recordLife/result tới chung kết | places 1,2,3,3; 4 awards / 4 ledger / 4 titles | giống nguyên vẹn |

Điểm mỗi award thông thường = `cupReward(...).reputationPoints` (hiện 25 từ G0); relay creator 25, người còn lại 0. `clubs.points` chỉ tăng một lần; title item không nhân đôi. Test nghề còn seed merit=17, một dòng club_seasons và một ranked race club_event rồi so nguyên vẹn trước/sau. Ví có **0 dòng trước và 0 dòng sau** mọi chuỗi cup; mọi ledger cup points-only; không chạm giải đua/mùa cũ. Các diagnostic JSON nằm trong `cups_final.txt`, `chess_flag_final.txt` và `server_cups.txt`.

Qua ranh giới mùa 2 tuần (16/11/2026 00:00 VN), allTime của Hội thử vẫn 60; form 60 → 50 vì 10 điểm vừa rơi khỏi bốn tuần. Có đủ nguồn weekly_job, weekly_goal, activity, tournament, talent_group, cup; bỏ debit, fund và Hội giải tán. Test đổi formWeeks từ dữ liệu sang 2; pure tests nhân đôi reward, fishCount=2, legs=3 đều thay kết quả.

Cờ: tick tạo đúng ba tournament một lần/tuần, register sai bảng → wrong_division; 00:00 thứ Sáu systemDraw tự chia nhánh, bảng <2 người cancelled; recordLife và tournament_result thật lưu/tiến vòng; chốt completed, claim → cup_reward_auto. Giải thường vẫn cần officer của Hội tổ chức, systemDraw bị từ chối và champion claim như cũ.

## Kiểm thử và suite results

Đã có kết quả riêng: luật/flag 10 pass; model/auth-fetch/DOM 3 pass; PGlite cup 13 pass; cờ 7 pass; API flag 2 pass. Tổng 35 kiểm mới, 0 skip. DOM dùng duy nhất một page/context trong mỗi lượt, serviceWorkers block, không WebGL/boot game; qua flag off/on, rewards/gate, ranking trước mùa, register nghề/cờ, create/join/start relay, giữ draft khi poll, unavailable fishing và solo card. Không dùng số đo CPU Chromium để kết luận hiệu năng.

Hai suite toàn bộ đã bắt đầu nền sau commit server/API đầu tiên lúc 07:50 UTC. Lượt cuối bắt đầu 08:28 UTC sau commit implementation cuối, không thay mã trong lúc đo; log giữa chừng không thay cho kết quả cuối. Commit báo cáo 6ec3c08 chỉ bổ sung tài liệu.

Lệnh suite cuối (Node 24.21.0; client gốc rồi v2 nối tiếp để chỉ có một Chromium tại một thời điểm):

```sh
CHROME_PATH=/usr/bin/chromium node --import ./tests/net/register.mjs --test --test-concurrency=1 'tests/*.test.mjs'
CHROME_PATH=/usr/bin/chromium node --test --test-concurrency=1 'tests/v2/*.test.mjs'
cd server && npm test
```

- Client toàn bộ **lượt cuối** (`tests_final.txt`, exit 1): 2168 tests, **2053 pass / 9 fail / 105 skip / 1 TODO**, 0 cancelled. Chín tên lỗi khớp nguyên vẹn với base (77 pass / 9 fail / 1 TODO khi chỉ chạy lại các file lỗi, `client_base_failures.txt`); không có lỗi mới trong suite này.
- V2 **lượt cuối** (`v2_final.txt`, exit 1): 812 tests, **783 pass / 22 fail / 7 skip**, 0 cancelled. Cả 22 tên lỗi khớp với base (6 pass / 22 fail khi chạy lại từng file lỗi, `v2_base_failures.txt`); tất cả 13 kiểm G17b trong suite này đạt, không có lỗi mới. `client_comparison.json` lưu đối chiếu tên, file và số đếm cho cả hai suite client.
- Server toàn bộ **lượt cuối** (`server_final.txt`, exit 1): 1644 tests, **1625 pass / 3 fail / 16 skip**, 0 cancelled. Cả ba tên lỗi tái hiện trên base; `server_base_failures.txt` đạt 14 pass / 2 fail, `server_base_features.txt` đạt 2 pass / 1 fail. `server_comparison.json` xác nhận không có tên lỗi mới và mọi file lỗi đã đối chiếu.
- Bộ Hội đúng glob yêu cầu trên cây cuối: `cd server && node --test --test-concurrency=1 'test/club*.test.js'` → **59/59 pass**, 0 fail/skip/cancelled (`clubs_final_current.txt`, exit 0), gồm mọi `club_*`, `clubs*` cũ và 22 kiểm server G17b. Lượt 56/56 cũ trước ba case bổ sung được giữ riêng, không dùng thay cho số cuối.
- `node tools/waterbfs.mjs`: đạt, các bến tới được; ảnh debug chuyển ra evidence, không nằm trong diff.
- `diag.mjs: run on host after merge`.

Chín lỗi client kế thừa (đã chạy lại từng file trên base): `a9_trees` (J5 placement contract), `d5_brand` (VI/EN text completeness), `e10_hermetic_census` (environment declarations), `e15_vehicle_lamps` (shader pin), `e3b_buildings` (hero keep evidence), `gfx_capture_gate` (capture parity), `gfx_patch_audit` (shader targets), `j11_phone_fit` (desktop CSS exclusion), `j12b_spots` (generator hashes). File `a16a_facade` còn một TODO kế thừa, không tính là fail. Tên test/stack nguyên văn và đối chiếu tên nằm trong evidence.

V2 kế thừa: các file `g16a_catalog`, `g16b_content`, `g1_clock`, `g3a_props`, `g3b_mount`, `g3b_props`, `g3d_mount`, `g3e_mount`, `g4b_geometry`, `g4b_hud`, `g4b_isolation`, `g5b_geometry`, `g5b_integration`, `g5b_trailer`, `g5f_geometry`, `g5f_isolation`, `g5f_resources` thiếu gói `three` khi import trong Node trên cả hai cây; `g3c_layout` lỗi bố trí; `g5a_frame`/`g5c_ride` lỗi parity; `migration_220` có hai assertion lỗi. Riêng migration: base dừng ở danh sách bảng thiếu các feature đã có, candidate dừng sớm hơn ở current=237 so với pin=231. Đây là boundary G0 lỗi sẵn có thêm một pin cần cập nhật cho migration 237, không phải bằng chứng toàn bộ suite xanh. Không sửa G0/G2 hoặc test có sẵn. Probe của năm test mới được đối chiếu SHA với bản cuối, chạy rồi xóa khỏi base; worktree base có `git status --short` rỗng khi đối chiếu tiếp.

Server kế thừa, đủ ba file: `f2_anticheat_port.test.js` → `F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops` (hash catalog pin cũ); `ops_netprobe.test.js` → `/probe answers PING, closes on anything else, enforces the per-socket limits`; `v2_features.test.js` → `G0c shipped feature directory adds no routes to the full enabled server` (bảy route jobs4 của G2 đã có trên base, không có route cups trong diff của lỗi). `integ.test.js` đạt trong lượt cuối và lượt đối chiếu base; không dùng native crash/cancellation của lượt bị ngắt để đếm lỗi cuối.

G0/G2 và mọi test có sẵn giữ nguyên byte. Không có lỗi mới so với base, nhưng ba suite rộng vẫn exit 1 vì các lỗi kế thừa đã liệt kê; không báo chúng là pass. Các lượt đầu và lượt server đã hủy còn được giữ làm nhật ký, không thay kết quả cuối. Mã runtime/test không đổi từ commit a348980 lúc bắt đầu suite cuối; các commit sau chỉ bổ sung report/KNOWLEDGE (`static_proofs.json`).

## G17 proposals

Các số owner/G0 không đổi. Các lựa chọn G17 được công khai:

- Rotation index = modulo dương `weekAt(weekStartMs) % rotation.length`, epoch Hội giữ nguyên 19/10/2026 00:00 VN.
- Discipline: bánh đa cua→cooking, giao_hang→relay, chup_anh→photo, lai_cau→club_mixed; fishing→club_mixed, chess→chess, delivery_relay→relay. Party division = max qua partyRank, đóng băng khi start.
- Relay nghề giao_hang; tổng thời gian từ start tới finish chặng cuối (kể cả khoảng chờ/ca lỗi), mean quality các chặng hợp lệ; score=totalS/meanQuality, nhỏ hơn tốt hơn. Số chặng lấy table (hiện 4); ≥2, ≤4 thành viên, tuần một đội/account. Creator void loại cả đội; mate void chỉ mất award của mate. Sau xóa account, compact thứ tự người còn lại rồi append người mới.
- Hội cup value = điểm entrant tốt nhất trên mọi division; relay là một đội. Tie quality/catch/relay → atMs sớm rồi UUID; chỉ chess đồng hạng. Cờ đếm vòng thắng, bye là một vòng, dense levels 1–3 cả khi nhánh chưa xong; không tự tạo thắng vì vắng mặt.
- Fish bag chưa đủ fishCount vẫn cộng số cá hợp lệ đã có; tie mass chọn bắt sớm. Duplicate catch id không tính lại; chỉ nguyên gram dương.
- Settle delay 15 phút thật; tick xét cả tuần hiện tại và tuần trước. Numeric score lưu đúng numeric(12,4), làm tròn 4 chữ số trước so monotonic.
- Title theo kind/place như trên, cùng title tuần sau không tạo thêm item. Decoration ID null giữ từ G0; points hiện 25 đọc data, không hardcode 25 vào authority.
- Form start = đầu tuần hiện tại trừ `(BOARDS.strongest_club.formWeeks−1)*WEEK`; hiện 4 tuần, không literal 4 trong phép tính.
- Một người/Hội/giải cờ/division theo UNIQUE hiện có; đăng ký cờ đóng thứ Sáu 00:00 VN. Ba giải được tạo đầu tuần, bảng thiếu hai người cancelled; giải đã cancelled giữ trạng thái đó khi settle.
- Advisory key 90101737; cache standing 60 s theo yêu cầu. Các giới hạn UI top 20 / top 50 và targets 44 px theo task.

## Disagreements và lựa chọn đã theo

1. BUILD_PLAN G17 dùng migration 229 và gộp boards/cups; task tách G17a/G17b, dùng 237 và không đụng file G17a. Theo task.
2. BUILD_PLAN §0 thường đòi solo adapter cho feature; GDD §16 và task yêu cầu giải/bảng online-only. Theo ngoại lệ cụ thể, solo chỉ D1 card và giữ tiến độ trên máy.
3. Primer có anchors/snapshot cũ nói chưa có G2; base thực có G2 và G0c discovery. Dùng export/column thật và allowlist mới, không tự sửa main/registry/features.
4. Nội dung G6 thiết kế cá đã xuất hiện; chưa có catch-mass table. Theo task fail-closed available=false; không bịa cân nặng.
5. G0 reward title/decoration null; task yêu cầu generated place titles. Generated titles lưu feature-owned; không sửa bảng G0, decoration để DESIGN.
6. Không có bản D1 attachment riêng; dùng đúng copy và ≤4 primary tabs trong task, CSS token có sẵn, không vẽ art/SVG mới. Visual hoàn chỉnh thuộc D1/G14.
7. G2 không có auth session tự tạo hoặc deep-link chọn job; dùng callback tiêm, mở app thường, ghi gap I1.
8. Các test G0 ghim latest/version/tables và một số test fixture/assets có lỗi sẵn. Không sửa test ngoài phạm vi hoặc giảm assertion để xanh.
9. Task vừa yêu cầu bảng cờ thiếu người `cancelled`, vừa nói chốt các tournament thành `completed`. G17 hiểu `completed` áp dụng cho bảng đã chia nhánh; bảng đã hủy giữ `cancelled`, không có thưởng. Quy ước này được công khai ở G17 proposals.

## Diff và isolation

Output `git diff --name-status 2a27c5d1f02867333d91c9800618c371ee7a09f9` (nội dung report cuối không đổi danh sách này):

```text
M	KNOWLEDGE.md
A	css/v2/cups.css
A	docs/G17b_REPORT.md
M	js/club_app.js
M	js/club_pending.js
A	js/shared/v2/cups/rules.js
A	js/v2/cups_tab.js
A	server/src/api/cups.js
A	server/src/db/migrations/237_weekly_cups.sql
A	server/src/game/club_cups.js
M	server/src/game/club_tournaments.js
M	server/src/game/clubs.js
A	server/test/club_cups.test.js
A	server/test/club_cups_chess.test.js
A	server/test/club_cups_flag.test.js
A	tests/v2/fixtures/g17b_server.mjs
A	tests/v2/g17b_cups_tab_dom.test.mjs
A	tests/v2/g17b_rules.test.mjs
```

Chỉ A trong allowlist; M đúng bốn file cho phép + append cuối KNOWLEDGE. `club_app.js`: 13 thêm + 7 xóa = đúng 20 changed lines; không import tĩnh v2.

Live-import grep theo nguyên lệnh task hiện chỉ có một dòng:

```text
js/club_app.js:73: function renderCups(mode=tab){if(!cupsEnabled)return;const host=make('section');host.dataset.cupsHost=mode;(cupsLoad??=import('./v2/cups_tab.js')).then(module=>{if(disposed||!host.isConnected||mode!=='offline'&&tab!==mode)return;cupsTab??=module.createCupsTab(ctx,{showTournaments:()=>{tab='tournaments';render();}});cupsTab.show(host,mode);}).catch(()=>{if(host.isConnected)host.textContent=tr('Sắp mở','Coming soon');});}
```

Bản nguyên văn lưu `live_imports.txt`; lệnh grep đúng danh sách exclude trong task. Helper fixture tiêm factory nên không tạo importer ngoài phạm vi grep. `scope_audit.json`: không lỗi allowlist, prefix KNOWLEDGE gốc nguyên vẹn, đúng một section G17b ở cuối, mọi commit có co-author yêu cầu; base sạch. Bằng chứng khoảng 1,5 MB, dưới trần 20 MB. Không sửa file dependency/asset/symlink/hook/config bị cấm.

## Left for later

- I1: feature adapter server + authenticated client transport, build manifest cho module/CSS mới; không sửa main trong gói này.
- G6/I1: adapter catch-mass thực, rồi mới bật fishing.
- DESIGN: decoration IDs; D1/G14: visual cuối.
- Chess: xử lý no-show forfeits theo quyết định/lifecycle tiếp theo; không bịa kết quả trận chưa chơi. Tab Tournaments cũ vẫn có copy/claim của giải thường, cup claim trả giải thích auto.
- Chủ G0/I1: cập nhật boundary test migration và xử lý các lỗi suite ngoài allowlist; host chạy diag và kiểm PostgreSQL concurrency thật.

STATUS: GO
