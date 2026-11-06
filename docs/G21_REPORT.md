# G21 — chuyển dữ liệu online sang gameplay v2

G21F, ngày 2026-11-06: sửa một vòng trên bản giao G21. Commit đầu vào của hộp là `e173bec1379f617c07f6e01c208e802143e167b9` (`main`, subject `base`); không có ref `rv/G21`/`box/G21` hay lịch sử gốc, nên kiểm diff bằng commit đầu vào này. G21 ban đầu dùng base `1c826f58694650ee4848cb52446aeb8dda3b9655`; các số đo G21 ban đầu ở phần lịch sử bên dưới được giữ nguyên. Chỉ sửa allowlist G21F, gồm đúng hai dòng upstream `so.js`; không cài phụ thuộc, không push/deploy.

`so_legacy` đã bật: runner gọi `importLegacySo(q, account, {now, noRewards:true})` để giữ tiến độ passport/tour/check-in/danh hiệu qua entry confirmed, không cấp reward. Fixture còn `partial` chỉ vì `no_target:ingredients` của G8. Pin `tests/v2/migration_220.test.mjs` vẫn do integration cập nhật và nằm ngoài phạm vi G21F.

## Contracts used

Sổ đối chiếu đủ file:line trên base: `/work/evidence/g21/contracts_used.md` (ghi trước khi viết mã). Dòng trong đề là snapshot cũ: phần migration ownership hiện ở CONTRACTS.md:357–368.

| Gói | Hợp đồng thực dùng |
|---|---|
| G0 | `js/shared/v2/ids.js:2` LEGACY_MAPS; `clock.js` vnDay; `so.js:41` confirmEntry chấp nhận proof legacy, chỉ kiểm gián tiếp qua G16 |
| G2 | `server/src/game/jobs4/index.js:11` seedLegacyXpSql(q, accountId, jobId, tables, nowMs); gọi với từng target từ LEGACY_MAPS.jobs, không tự tính lại XP/level |
| G7 | `server/src/game/homes.js:16` backfillLegacyApartments(q, accountId=null); G21 dùng lời gọi bulk không filter; ba bảng game.v2_home_owned/layout/active; house_id thực là apartment |
| G8 | `js/shared/v2/shop_sim.js:87` legacyQuanToShop(row); `server/src/game/shop4.js:20` loadShop4Tables(); `:21` createShop4(options={}); chữ ký đầy đủ dưới đây; cap đọc shops.limits.cart; namespace khóa :115 |
| G16 | `server/src/game/so.js:69` importLegacySo(q,accountId,{now=Date.now,noRewards=false}); G21F gọi với noRewards:true, chỉ ghi entry; caller cũ giữ hành vi cấp reward mặc định |
| G19 | `232_talent_v2.sql` game.v2_talent_free_respec; thiếu hàng nghĩa là chưa dùng quà, tuyệt đối không seed |
| G18 | `220_v2_core.sql` v2_account.origin nullable; v2_origin ở 231 chỉ đọc nếu có |
| DB | createDb, migrate chỉ dùng ở fixture/test; runner không import/call migrate; bảng thật lấy từ pg_tables của cả public/game; khóa chính lấy pg_index + attnum=ANY(indkey) |

Chữ ký G8 thực (`server/src/game/shop4.js:21–23`), dùng trong assertion DTO, không gọi `transact` mua xe:

```js
createShop4({db, position=async()=>null, now=Date.now,
  tables=loadShop4Tables(), adapter, lotDoor=()=>null, frontDoors=()=>[],
  hotspots=()=>tables.places?.cartHotspots??[], weather=()=> 'clear',
  passive:sharedPassive, capSources=[], soState=async()=>null, bus=v2bus}={})
```

| Bước | Nguồn / file:line tạo bảng trên base | Đích / file:line tạo bảng trên base |
|---|---|---|
| Chọn account | accounts (`001_base.sql:17`), schema_migrations (`migrate.js:38`) | Chỉ đọc |
| jobs_xp | job_levels (`071_dot3q_jobs.sql:2`) | v2_job_xp (`221_jobs4.sql:65`) |
| homes | game.homes (`150_homes.sql:2`) | game.v2_home_owned/layout/active (`222_homes_v2.sql:2/17/11`) |
| quan_cart | player_quan (`151_player_quan.sql:2`, mode ở `152_interiors.sql:25`); player_quan_food chỉ kiểm giữ nguyên | v2_shop4_accounts/lots/holders (`223_shop4.sql:2/8/15`); không ghi v2_shop4_storage |
| so_legacy | passport_stamps + account_entitlements (`072_dot3q_onboarding.sql:11/17`), tour_stamps (`199_tour_stamps.sql:2`), life2_stamps (`148_life2.sql:12`), economy_titles (`100_economy.sql:42`) | v2_so_entry (`228_so.sql:2`), xác nhận bằng proof legacy; không ghi v2_so_reward |
| talent_free_respec | game.talent_accounts/nodes (`190_talent_core.sql:1/7`), game.talent_respecs (`191_talent_respec.sql:1`), game.v2_talent_free_respec (`232_talent_v2.sql:2`) | Chỉ đọc |
| origin | v2_account (`220_v2_core.sql:3`), v2_origin nếu có (`231_origin_story.sql:3`) | Chỉ đọc |

Tên không có schema trong upstream theo search_path public hoặc game. G21 lấy tên vật lý từ pg_tables của cả hai schema, rồi mọi SQL riêng của runner dùng tên qualified. Các bảng game.* trong bảng trên luôn ở game, kể cả chế độ public. G9 không có helper được gọi; economy_vehicles/tier giữ nguyên, các bảng 224 chỉ nằm trong kiểm toàn bộ.

Targets được phép: v2_job_xp; game.v2_home_owned/layout/active; v2_shop4_accounts/lots/holders; v2_so_entry. Các bảng không ghi: v2_so_reward, game.v2_talent_free_respec, v2_account, v2_origin, toàn bộ legacy, economy_*, wallet_ledger và mọi bảng khác. v2_so_reward vẫn thuộc tập phải giữ nguyên count/hash và guard giao dịch; biên nhận Sổ chỉ chứa PK của v2_so_entry mới.

## Hành vi và giới hạn

233 chỉ tạo v2_migrate_run + v2_migrate_receipt, RLS, unique running và unique quan_cart/account. Không có DML chuyển người chơi trong migration; 234–236 không dùng.

Runner mặc định dry_run. Cùng mã writer chạy trong các transaction được rollback; apply kiểm digest trước mọi ghi bền vững, rồi kiểm source_digest dưới khóa account. Mỗi lô khóa UUID tăng dần, kể cả banned; lấy khóa G21 72420233. Khóa session 72420234 ngăn các runner khác và bảo vệ resume-stale; PostgreSQL dành một connection giữ khóa, các connection khác chạy lô (pool operator cần ít nhất hai connection). PGlite một session dùng khóa cùng WeakSet, không mở transaction lồng nhau.

Kế hoạch chứa script version/hash, hash mã upstream + bảng luật, nguồn chỉ ở dạng SHA256, counts và digest. Không chứa nội dung Quán hay tọa độ. Biên nhận chỉ có khóa chính của hàng mới; không snapshot cả bảng cho mỗi account. Tài khoản đã xóa bỏ qua; riêng G7 bulk nếu còn home tombstone sẽ giữ kết quả upstream và báo tombstone_by_upstream. Banned được chuyển; refusal upstream được rollback savepoint, đếm và tiếp tục.

Mỗi writer kiểm pg_stat_xact_user_tables trước khi commit; bộ PGlite được cấp có counters hoạt động. Có fallback hash bảng ngoài target nếu counters không dùng được. Hash toàn bộ public/game dùng cursor ≤10.000 hàng/chunk, hash chunk rồi ghép, statement_timeout 300s. Timeout bảng quan trọng làm run failed; bảng khác có hash_skipped và số hàng. Không gom toàn bộ bảng thành một chuỗi.

Quán indoor/mall cũng chỉ thành cart đã sở hữu, đóng, không có position; mặt tiền đi qua hàng chờ G8. Dish id và cooked stock giữ nguyên trong dữ liệu G8 đọc được qua createShop4.state; menu cần cấu hình bằng quy tắc G8. Không có tên Quán/tọa độ trong biên nhận. player_quan_food là túi thức ăn cá nhân, không chuyển; giao G10/I1.

## Upstream follow-ups

- G16 đã xử lý trong G21F: thêm opt-in noRewards=false, chỉ chặn lời gọi writeRewards khi true. Mặc định vẫn tạo 5 frame + 1 title khi nhập 14 passport. Reward được stateDto suy ra từ entry confirmed; lần sau đường Sổ bình thường chạy writeRewards sẽ suy ra và ghi lại các reward đã hoãn. G21 tuyệt đối không cấp chúng. G0 nhận proof kind legacy rồi bỏ proof khỏi DTO lưu; không thêm field/schema để lưu proof. Runner giữ mapping G16, chỉ nhận hàng mới và giữ guard từ chối thay đổi target có sẵn để rollback bằng inserted keys an toàn.
- G8: không có định danh/consumer cho đơn vị nguyên liệu thô. Không đặt tỷ lệ đổi hay tạo item/table giả; giữ nguyên player_quan.ingredients và đếm no_target:ingredients cho chủ được chuyển có lượng >0. `/work/evidence/g21/g8_storage_contract.md` đối chiếu schema/read/stock/reducer. Dish id legacy giữ trong DTO; các món không trùng shop type cần adapter G8 trước khi có menu tự động.
- G19FU / test-boundary I1: base thực tế đã sửa tests/v2/migration_220.test.mjs:22 để ghim latest=232 và whitelist chính xác mọi bảng v2. Vì G21 bắt buộc thêm 233 và hai bảng mới, suite cuối báo 233 !== 232 ở cả public/game. Đề dự đoán pin này kế thừa lỗi từ 220; snapshot thực tế khác. Không sửa file denylist; đối chứng base đạt 2/2, exit 0 (migration_pin_comparison.json). Đây là lỗi mới của test-boundary bất biến, chặn GO; cần follow-up được phép sửa expectation latest/list từ I1.
- G7: guest_limit ở hàng v2 legacy_free là NULL theo helper; runtime fallback về game.homes.guest_limit, access cũng vẫn đọc game.homes. Không tự ghi bù hay đổi rule. Nếu bulk gặp tombstone còn home thì báo riêng và giữ hàng do upstream tạo.

## Đối chiếu GDD §19.3

| Dữ liệu cũ | G21 hoặc gói chịu trách nhiệm |
|---|---|
| 8 nghề, XP đã có | jobs_xp gọi G2; giữ XP nguyên, không ghi job_levels; hàng v2 có sẵn không ghi đè |
| Tiền, trang phục, xe, tầng xe, vé quay | Không chuyển; full hash chứng minh giữ nguyên; G9 tiếp tục dùng quyền sở hữu cá nhân cũ |
| Căn hộ + nội thất | homes gọi G7; owned apartment/legacy_free/giá 0, layout/revision giữ; economy_items và home access/guest limit giữ |
| Quán, nguyên liệu, món nấu | quan_cart: cart + dish + cooked stock; nguyên liệu PARTIAL, chờ G8; túi player_quan_food giữ nguyên |
| Tem hộ chiếu, tem tour, điểm chụp, danh hiệu | so_legacy xác nhận mapping passport/tour/check-in/title vào v2_so_entry; nguồn/danh hiệu cũ và v2_so_reward giữ nguyên; id không ánh xạ được liệt kê; import client seen thuộc G16/I1 |
| Hoa và địa danh đã thấy trên máy | Không chuyển dữ liệu client bằng runner online; G16 client seen_unconfirmed/Q7, G20 solo |
| Mốc truyện cũ | Không chuyển; G19/G18 kiểm mốc cũ HOẶC mới, legacy quest không đổi |
| Thiên phú đã học + quà respec | talent_free_respec chỉ kiểm; G19 dùng row absence; không seed, không sửa thiên phú/respec đã dùng |
| Hội, bạn bè, Hội phí, công trạng | Không chuyển; tất cả bảng giữ hash |
| Tiến độ solo | G20, không thuộc online runner |
| Giờ VN/nhanh cũ | G1/G20/I1 áp dụng Giờ phố; không chuyển tiền hay tiến độ |
| NPC bỏ, thoại/nhiệm vụ và thưởng đã nhận | G18/I1 remap nội dung, giữ legacy claims/rewards; G21 không trả lại thưởng |

Origin là kiểm bổ sung: account cũ thiếu v2_account hoặc origin=NULL được đếm chưa chọn; origin đã chọn và v2_origin hiện hữu giữ nguyên. Không seed origin. BUILD_PLAN ghi free-respec flag/origin theo nghĩa khái quát; task và code đã merge quy định chỉ kiểm. GDD canho dùng house_id thực apartment của G7.

## Runbook operator (I1 cut-over)

1. Sao lưu theo OPS1 bằng `node server/scripts/supabase-backup.mjs dump <backup.hpdb>` với BACKUP_DB_URL_FILE, BACKUP_KEY_FILE và DB_CA_FILE được cấu hình qua tệp bí mật ngoài repo. Khóa mã hóa tách khỏi thư mục backup/offsite. Xác minh restore vào DB local dùng một lần theo OPS1 (RESTORE_DISPOSABLE=yes); không đưa lệnh restore của script vào DB đang phục vụ.
2. Dừng game server và các writer. Giữ V2_ENABLED tắt. Áp dụng migration máy chủ bằng luồng triển khai bình thường trước; runner G21 tuyệt đối không gọi migrate. Production game schema mặc định DB_MIGRATE=false (config.js:244), cần bước migration có quyền riêng.
3. Từ server/: `node scripts/v2_migrate.mjs --out plan.json`. Có thể chọn --steps/--batch (1–1000); giữ đúng --steps khi apply. Đọc counts, disabled, followUps, unmapped và hashSkipped. G21F không còn bước disabled; fixture còn partial vì no_target:ingredients, nên chưa dùng kết quả này để tuyên bố chuyển đủ nguyên liệu.
4. Với kế hoạch đã đọc: `node scripts/v2_migrate.mjs --apply --plan plan.json > apply.json`. Nguồn/code/bảng luật đổi thì refused, chạy thử lại. Lưu plan/apply và runId ngoài repo theo quy trình vận hành.
5. Chạy thử lần hai `--out plan2.json`; dataRows phải 0. Có thể apply lần hai để xác nhận 0 data rows/0 receipts (chỉ thêm run row).
6. Run failed có các lô đã commit: tạo dry plan mới rồi apply để tiếp tục. Running bị bỏ dở chỉ phục hồi rõ ràng bằng `--apply --plan plan.json --resume-stale <id>`; khóa session phải rảnh, run cũ được đánh failed, receipt cũ giữ. Không coi tuổi bản ghi là bằng chứng process đã chết.
7. Chỉ sau khi các phần PARTIAL được upstream/I1 xử lý và các kiểm vận hành đạt: mở lại server với V2_ENABLED. Chưa chạy cut-over/backup thật trong hộp.

## Hoàn tác

G21 chỉ thêm hàng target v2 và bookkeeping; không đổi hàng legacy. Với V2_ENABLED tắt, dữ liệu game cũ giữ chính xác như trước. Trước khi người chơi vào v2: `--rollback --run <id>` chỉ thử; thêm --apply để xóa đúng inserted keys, child trước parent, rồi receipt và đánh run rolled_back. Thiếu bất kỳ key nào thì từ chối toàn bộ. Run row lịch sử được giữ. Có thể dùng backup restore theo OPS1. Sau khi có hoạt động người chơi v2, chỉ dùng backup restore; receipt chỉ chứa khóa, không có ảnh chụp nội dung để gộp thay đổi của người chơi.

## Left for I1

Chạy ở cut-over sau backup/migration; ngừng routes jobs3/quan dưới v2; kiểm erase.js bao phủ mọi bảng v2 (account erasure là tombstone, FK cascade không tự chạy); nối G16 client seen import; xử lý G8 nguyên liệu trước khi tuyên bố chuyển toàn bộ tiến độ và cập nhật pin migration_220 trong phạm vi integration. PGlite chứng minh giao dịch/idempotence của adapter, không chứng nhận scheduling nhiều connection PostgreSQL thật. Không sửa client/world/render nên không chạy diag, waterbfs hay Chromium; ghi chú browser của suite G21 ban đầu ở phần lịch sử không phải QA browser của G21F.

## Kiểm thử và bằng chứng G21 ban đầu (trước G21F)

Phần này giữ nguyên kết quả trước vòng sửa, gồm so_legacy disabled, 24 hàng/7 biên nhận và các lỗi suite đã đối chứng. Các đường dẫn `/work/evidence/g21/` là bằng chứng của lượt G21 cũ; G21F dùng `/work/evidence/g21f/`, xem mục cuối báo cáo.

Ba tệp mới đều đỏ trên worktree base sạch trước khi có implementation (bản sao tạm của test đã được xóa sau khi lấy log):

```text
v2_migrate_schema.test.js: Error: ENOENT: no such file or directory, open '/work/base/server/src/db/migrations/233_v2_migrate.sql'
v2_migrate.test.js: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/scripts/v2_migrate.mjs'
v2_migrate_cli.test.js: Error: ENOENT: no such file or directory, access '/work/base/server/scripts/v2_migrate.mjs'
```

Log: base_new_schema.txt, base_new_v2_migrate.test.js.txt, base_new_v2_migrate_cli.test.js.txt trong thư mục evidence G21. Mỗi tệp 0 pass / 1 fail.

### CLI end-to-end

Fixture persistent: `/work/tmp/g21db`, public schema. Các lệnh fixture → --out plan1.json → --apply --plan plan1.json → --out plan2.json → --apply --plan plan2.json đều exit 0. Lệnh và thời gian trong cli_commands.json. Các JSON kế hoạch/kết quả chỉ chứa ids, hashes và số đếm; không có nội dung legacy.

### plan1

| Step | Candidates | Rows | Kept | Skips |
|---|---:|---:|---:|---|
| jobs_xp | 3 | 9 | 1 | tombstone: 1 |
| homes | 2 | 3 | 1 | 0 |
| quan_cart | 5 | 12 | 0 | cart_cap: 1, no_target:ingredients: 3, tombstone: 1 |
| so_legacy | 1 | 0 | 0 | upstream:G16:grants_rewards: 1 |
| talent_free_respec | 2 | 0 | 0 | 0 |
| origin | 14 | 0 | 0 | tombstone: 1 |

dataRows=24; receiptsWritten=0; status=partial.

### apply1

| Step | Candidates | Rows | Kept | Skips |
|---|---:|---:|---:|---|
| jobs_xp | 3 | 9 | 1 | tombstone: 1 |
| homes | 2 | 3 | 1 | 0 |
| quan_cart | 5 | 12 | 0 | cart_cap: 1, no_target:ingredients: 3, tombstone: 1 |
| so_legacy | 1 | 0 | 0 | upstream:G16:grants_rewards: 1 |
| talent_free_respec | 2 | 0 | 0 | 0 |
| origin | 14 | 0 | 0 | tombstone: 1 |

dataRows=24; receiptsWritten=7; status=partial.

### plan2

| Step | Candidates | Rows | Kept | Skips |
|---|---:|---:|---:|---|
| jobs_xp | 3 | 0 | 10 | tombstone: 1 |
| homes | 2 | 0 | 2 | 0 |
| quan_cart | 5 | 0 | 4 | already_converted: 4, cart_cap: 1, no_target:ingredients: 3, tombstone: 1 |
| so_legacy | 1 | 0 | 0 | upstream:G16:grants_rewards: 1 |
| talent_free_respec | 2 | 0 | 0 | 0 |
| origin | 14 | 0 | 0 | tombstone: 1 |

dataRows=0; receiptsWritten=0; status=partial.

### apply2

| Step | Candidates | Rows | Kept | Skips |
|---|---:|---:|---:|---|
| jobs_xp | 3 | 0 | 10 | tombstone: 1 |
| homes | 2 | 0 | 2 | 0 |
| quan_cart | 5 | 0 | 4 | already_converted: 4, cart_cap: 1, no_target:ingredients: 3, tombstone: 1 |
| so_legacy | 1 | 0 | 0 | upstream:G16:grants_rewards: 1 |
| talent_free_respec | 2 | 0 | 0 | 0 |
| origin | 14 | 0 | 0 | tombstone: 1 |

dataRows=0; receiptsWritten=0; status=partial.

Các lượt đều báo partial vì G16 bị disabled và nguyên liệu G8 chưa có đích. 0 hàng ở lần hai không có nghĩa là hai phần upstream này đã chuyển xong. Talent: 2 account có progress, 1 lần miễn phí còn khả dụng / 1 đã dùng. Origin: 13 chưa chọn / 1 đã chọn, tombstone bị bỏ qua.

### Bảng và hash

Apply đầu: 195 bảng được hash, 186 bảng giữ đúng count + content hash; 9 bảng đổi gồm đúng 7 target và 2 bookkeeping. Không có unexpected change, không hash_skipped. Chỉ số verify.unchanged=185 loại schema_migrations theo hợp đồng; schema_migrations cũng giữ nguyên. Bảng đầy đủ 195 hàng nằm trong table_counts.csv; plan1.json/apply1.json lưu cả SHA256 trước và sau. Các test dùng thêm MD5 độc lập dumpAll trên cùng DB.

| Bảng (fixture public) | Trước | Sau | Hash bằng |
|---|---:|---:|---|
| game.homes | 2 | 2 | có |
| game.talent_accounts | 2 | 2 | có |
| game.talent_nodes | 1 | 1 | có |
| game.talent_respecs | 1 | 1 | có |
| game.v2_home_active | 1 | 2 | không — target/bookkeeping |
| game.v2_home_layout | 1 | 2 | không — target/bookkeeping |
| game.v2_home_owned | 1 | 2 | không — target/bookkeeping |
| game.v2_talent_free_respec | 1 | 1 | có |
| public.account_entitlements | 31 | 31 | có |
| public.accounts | 15 | 15 | có |
| public.economy_daily | 0 | 0 | có |
| public.economy_daily_free | 0 | 0 | có |
| public.economy_items | 2 | 2 | có |
| public.economy_receipts | 0 | 0 | có |
| public.economy_spins | 0 | 0 | có |
| public.economy_titles | 1 | 1 | có |
| public.economy_vehicles | 6 | 6 | có |
| public.economy_wheels | 0 | 0 | có |
| public.job_levels | 11 | 11 | có |
| public.life2_stamps | 11 | 11 | có |
| public.ops_settings | 1 | 1 | có |
| public.passport_stamps | 14 | 14 | có |
| public.player_quan | 6 | 6 | có |
| public.player_quan_food | 6 | 6 | có |
| public.schema_migrations | 89 | 89 | có |
| public.tour_stamps | 8 | 8 | có |
| public.v2_account | 1 | 1 | có |
| public.v2_job_xp | 1 | 10 | không — target/bookkeeping |
| public.v2_migrate_receipt | 0 | 7 | không — target/bookkeeping |
| public.v2_migrate_run | 0 | 1 | không — target/bookkeeping |
| public.v2_origin | 1 | 1 | có |
| public.v2_shop4_accounts | 1 | 5 | không — target/bookkeeping |
| public.v2_shop4_holders | 2 | 6 | không — target/bookkeeping |
| public.v2_shop4_lots | 152 | 156 | không — target/bookkeeping |
| public.wallet_ledger | 9 | 9 | có |

Cả dry run đầu và dry run thứ hai đều được test exact dump không đổi ở public và game. Apply thứ hai thêm đúng một run row, 0 data rows và 0 receipts. Ví/sổ cái, XP cũ, Quán/túi đồ, nhà cũ, xe/tầng xe, tem/danh hiệu, Hội/quests/talents đều nằm trong kiểm hash toàn bộ.

### So sánh các lượt độc lập

Crash/resume và concurrent/single dùng dumpAll({stable:true}), không dùng exact dump giữa hai DB khác nhau. Stable bỏ toàn bộ v2_migrate_* và các cột có UUID/serial/identity/now default; không bỏ cột phụ thuộc thứ tự nếu không có default tự sinh. Hai schema dùng cùng quy tắc. Danh sách dưới đây là đầy đủ; các bảng không được liệt kê giữ mọi cột.

| Bảng | Cột bỏ khi stable |
|---|---|
| game.account_badges / public.account_badges | at |
| game.account_entitlements / public.account_entitlements | granted_at |
| game.account_terms / public.account_terms | accepted_at |
| game.accounts / public.accounts | id, created_at |
| game.admin_alerts / public.admin_alerts | id, first_at, last_at |
| game.admin_audit / public.admin_audit | id, at |
| game.anticheat_events / public.anticheat_events | occurred_at |
| game.anticheat_features / public.anticheat_features | id, created_at |
| game.anticheat_storage_deletions / public.anticheat_storage_deletions | next_attempt |
| game.anticheat_trace_queue / public.anticheat_trace_queue | next_attempt, created_at |
| game.anticheat_traces / public.anticheat_traces | created_at |
| game.auth_deletions / public.auth_deletions | created_at, next_attempt |
| game.characters / public.characters | id, created_at, updated_at |
| game.chat_log / public.chat_log | id, at |
| game.club_items | acquired_at |
| game.club_ledger | id, created_at |
| game.club_log | id, created_at |
| game.club_members | joined_at, active_at |
| game.club_receipts | created_at |
| game.club_reports | created_at |
| game.club_tournaments | created_at |
| game.clubs | created_at |
| game.deletion_requests / public.deletion_requests | id, requested_at |
| game.demo_consent / public.demo_consent | changed_at |
| game.demo_errors / public.demo_errors | first_at, last_at |
| game.demo_events / public.demo_events | id, at |
| game.demo_feedback / public.demo_feedback | id, at |
| game.demo_sessions / public.demo_sessions | at |
| game.demo_survey / public.demo_survey | day |
| game.demo_voice_evidence / public.demo_voice_evidence | at |
| game.economy_items / public.economy_items | acquired_at |
| game.economy_receipts / public.economy_receipts | created_at |
| game.economy_spins / public.economy_spins | id, created_at |
| game.economy_titles / public.economy_titles | granted_at |
| game.filter_audit / public.filter_audit | id, at |
| game.friend_codes / public.friend_codes | created_at |
| game.friends / public.friends | created_at |
| game.identities / public.identities | created_at |
| game.interior_messages | id |
| game.interior_rooms | id |
| game.invites / public.invites | id, created_at |
| game.job_contracts / public.job_contracts | id |
| game.job_levels / public.job_levels | updated_at |
| game.life2_receipts / public.life2_receipts | created_at |
| game.life2_stamps / public.life2_stamps | earned_at |
| game.life_achievements / public.life_achievements | updated_at |
| game.life_progress / public.life_progress | updated_at |
| game.life_receipts / public.life_receipts | created_at |
| game.life_rooms / public.life_rooms | updated_at |
| game.mail_campaign | id, created_at |
| game.meet_links / public.meet_links | created_at |
| game.netprobe_results / public.netprobe_results | id, created_at |
| game.onboarding / public.onboarding | updated_at |
| game.party | id, created_at |
| game.party_chat | id, created_at |
| game.party_invite | id |
| game.party_member | joined_at |
| game.party_reward_event | created_at |
| game.passport_stamps / public.passport_stamps | stamped_at |
| game.platform_config | revision, created_at |
| game.platform_content | updated_at |
| game.platform_grant | created_at |
| game.player_photo | id, created_at |
| game.player_quan / public.player_quan | updated_at |
| game.player_quan_receipts / public.player_quan_receipts | created_at |
| game.private_images / public.private_images | created_at |
| game.profile | updated_at |
| game.quest_progress / public.quest_progress | updated_at |
| game.race_flag | id, created_at |
| game.referral | created_at |
| game.refresh_tokens / public.refresh_tokens | id, created_at |
| game.reports / public.reports | id, at |
| game.resident_observations / public.resident_observations | recorded_at |
| game.resident_progress / public.resident_progress | updated_at |
| game.sanctions / public.sanctions | id, starts_at |
| game.schema_migrations / public.schema_migrations | applied_at |
| game.server_documents / public.server_documents | updated_at |
| game.settings | updated_at |
| game.social_blocks / public.social_blocks | created_at |
| game.storage_deletions / public.storage_deletions | next_attempt, created_at |
| game.supabase_accounts / public.supabase_accounts | created_at |
| game.talent_instances | id |
| game.talent_outbox | id |
| game.talent_respecs | id |
| game.talent_work_slots | slot_id |
| game.tour_stamps / public.tour_stamps | created_at |
| game.v2_fleet_receipts / public.v2_fleet_receipts | created_at |
| game.v2_home_owned | acquired_at |
| game.v2_job_xp / public.v2_job_xp | updated_at |
| game.v2_jobs4_group / public.v2_jobs4_group | id, created_at |
| game.v2_jobs4_task / public.v2_jobs4_task | id |
| game.v2_migrate_receipt / public.v2_migrate_receipt | * |
| game.v2_migrate_run / public.v2_migrate_run | * |
| game.v2_needs_receipts / public.v2_needs_receipts | created_at |
| game.v2_passive_credit / public.v2_passive_credit | created_at |
| game.v2_rep_vote / public.v2_rep_vote | id, created_at |
| game.v2_service_log / public.v2_service_log | created_at |
| game.v2_service_order / public.v2_service_order | id, created_at |
| game.v2_till / public.v2_till | updated_at |
| game.wallet_ledger / public.wallet_ledger | id, created_at |

Bộ kiểm đầu gặp hết /tmp do hai thư mục fixture còn sót từ lượt ngắt (657 MB); lỗi cp EIO và SQLSTATE 53100 được giữ ở new_tmp_full_failure.txt. Sau khi dọn đúng các thư mục đã hết tiến trình, việc chạy thêm đối chứng base đồng thời với hai suite và G21 gây vượt trần 5 GB (cgroup ghi 4 oom_kill); new_oom_failure.txt và oom_after_four_processes.txt giữ bằng chứng. Không tính các lượt này là pass; giới hạn số tiến trình nặng và đóng DB phục hồi trước khi mở DB chạy sạch trong test. Giữ nguyên assertions và production code; lượt chạy lại được báo riêng.

Bộ G21 cuối: `cd server && node --test --test-concurrency=1 test/v2_migrate*.test.js` đạt **39/39**, 0 fail/cancel/skip (3 schema, 32 main, 4 CLI). Cùng test đã được chạy từ root bằng đường dẫn server/test; script/hash production giống CLI evidence. new_final.txt lưu log 1075 giây, matrices/ lưu kết quả hai schema. Fixture và ba tệp test đã commit, không đổi sau lượt đạt.

| Chứng minh | Public | Game |
|---|---|---|
| Dry run, thiếu/stale plan, thiếu migration: exact dump không đổi | đạt | đạt |
| Apply 24 hàng / 7 biên nhận; lần hai 0 hàng / 0 biên nhận | đạt | đạt |
| Lỗi ở lô 2, 301 extras, batch 7; run failed; fresh-plan resume bằng clean stable dump | đạt | đạt |
| Hai apply Promise.all: 1 thành công / 1 already_running; stable dump bằng single | đạt | đạt |
| Running giả chặn apply/rollback; resume-stale đánh failed và tiếp tục | đạt | đạt |
| Rollback dry exact; apply khôi phục exact trừ run history; thiếu key từ chối toàn bộ | đạt | đạt |
| Banned được migrate; refusal upstream rollback account/savepoint | đạt | đạt |
| G7 bulk giữ + đếm home tombstone nếu upstream chuyển | đạt | đạt |
| G18 optional absent; origin và gift thiên phú chỉ đọc | đạt | đạt |
| Phát hiện upstream ghi bảng legacy / check-only, rollback trước commit | đạt | đạt |
| Timeout hash ví làm run failed, kể cả lần verify lỗi lại | đạt | đạt |

Suite v2 gốc: 1005 ca, 991 đạt, 3 lỗi, 11 ENV skip. Hai lỗi migration là 233 !== 232 (base đạt 2/2, candidate rerun 0/2). g9_fleet bị mất tiến trình trong thời đoạn OOM; rerun riêng đạt 7/7 ở cả base và candidate. root_failure_reruns.json giữ đủ bốn lượt. Không gộp rerun vào số 1005 để gọi suite xanh.

Nhóm upstream server (31 tệp jobs4_*, homes*, shop4*, fleet_v2*, talent*, so_v2, quan, jobs3, economy*) chạy riêng trên hai cây: candidate **172/172**, base **171/172**. Base trượt đúng TAL CORE HTTP account limiter khi không có response429; chạy riêng lại base đạt1/1 (base_talent_http_rerun.json), candidate đã đạt. Các test-title giống nhau; không có regression upstream trong nhóm này. upstream_comparison.json, upstream_base.txt và upstream_candidate.txt lưu số liệu, không biến lượt base trượt thành pass toàn bộ.

Suite server cuối đã kết thúc, exit1: **1737 ca, 1718 đạt, 3 lỗi, 16 skip, 0 cancel**; toàn bộ39 kiểm G21 trong suite cũng đạt. Thời gian6329 giây không phải số đo hiệu năng game. server_final.txt, server_detached_done.json và suite_summary.json giữ kết quả. Cả ba tệp lỗi được chạy riêng lại trên base sạch và candidate, cùng lỗi, cùng số pass/fail:

| Tệp / assertion | Base rerun | Candidate rerun | Phân loại |
|---|---|---|---|
| f2_anticheat_port.test.js:36 — pin OPS1 catalog a5ec1a75…, thực tế728d9341… | 5/6, cùng hash | 5/6, cùng hash | kế thừa |
| ops_netprobe.test.js:62 — `/probe` mong0, nhận1 | 5/6,1!==0 | 5/6,1!==0 | kế thừa |
| safety_filter.test.js:42 — p99<1ms | 7/8,p99=1,225ms | 7/8,p99=1,146ms | kế thừa trong hộp CPU; không kết luận perf game |

server_failure_reruns.json và sáu log base_server_rerun_*/candidate_server_rerun_* chứa bằng chứng. Worktree base vẫn sạch, chỉ dependency link có sẵn ngoài tracking. Không sửa các assertion/production ngoài allowlist. Nhóm upstream31 tệp, kết quả172/172 candidate, bao gồm toàn bộ gói được yêu cầu đối chiếu.

Lượt suite server đầu bị shell chờ1800s kết thúc, hủy phần chưa chạy (server_interrupted_1800.txt:271 pass/3 fail/183 cancel/3 skip). Không nhận lượt đó là full-suite pass. Vì lỗi chờ đã rõ, lượt cuối được tách khỏi session shell để hoàn thành; chỉ một lượt server chạy tại một thời điểm. Không chạy lại toàn bộ v2 đã kết thúc; từng tệp lỗi v2 được đối chứng riêng như bảng trên. Không có timer/watch/browser do G21 để lại.

| Cổng nghiệm thu | Kết quả cuối |
|---|---|
| 1 — ba tệp mới đỏ trên base, G21 cuối | đạt39/39,0skip |
| 2 — CLI bốn lượt | đạt24/24/0/0, receipts0/7/0/0 |
| 3 — suite server + v2, đối chứng lỗi | đã chạy và đối chứng;3 server kế thừa,2 lỗi v2 test-boundary mới,1 fleet OOM rerun đạt |
| 4 — allowlist, không live import/client/Chromium | đạt |
| 5 — ba Provides regex | đạt3/3 |

Ở G21 ban đầu, hai lỗi mới migration_220 chặn GO theo nghiệm thu3; đây là xung đột với file denylist của task, không phải lỗi được giấu là inherited. So_legacy và nguyên liệu khi đó cũng còn PARTIAL. G21F xử lý so_legacy; G8 và pin integration vẫn ngoài phạm vi vòng sửa.

## Cổng phạm vi và Provides G21 ban đầu

Ba regex trong Provides đều khớp trên cây cuối (provides.txt):

```text
PASS server/scripts/v2_migrate.mjs :: export\s+async\s+function\s+runV2Migration\b
PASS server/scripts/v2_migrate.mjs :: export\s+const\s+V2_MIGRATE_STEPS\b
PASS server/src/db/migrations/233_v2_migrate.sql :: CREATE TABLE[^;(]*\bv2_migrate_receipt\b
```

`git grep -n "v2_migrate" -- server js tests` với đúng bốn nhóm exclude của đề không có kết quả; không có game/client import. `git diff --check <base>` đạt. Diff chỉ những đường dẫn được phép; KNOWLEDGE giữ nguyên mọi byte base và nối đúng một mục G21 cuối tệp:

```text
M       KNOWLEDGE.md
A       docs/G21_REPORT.md
A       server/scripts/v2_migrate.mjs
A       server/src/db/migrations/233_v2_migrate.sql
A       server/test/fixtures/v2_migrate_legacy.mjs
A       server/test/v2_migrate.test.js
A       server/test/v2_migrate_cli.test.js
A       server/test/v2_migrate_schema.test.js
```

Commits theo mục, không squash/amend: 14397f1 (233 + schema), 193a648 (runner), d5d7854 (fixture + main/CLI). Báo cáo/KNOWLEDGE checkpoint e37e3de; số suite cuối bổ sung bằng commit mới, không viết lại lịch sử. Không client/assets/dependencies/lockfile thay đổi, không push/deploy. Evidence giữ dưới20 MB tại /work/evidence/g21/; final_checks.json lưu gate machine-readable.

Kết luận G21 ban đầu: PARTIAL — so_legacy chặn G16, nguyên liệu chờ G8, migration_220 pin 232 gây hai lỗi mới chặn GO. Kết quả vòng sửa G21F được ghi dưới đây.

## G21F (2026-11-06)

Runner `g21.2` bật so_legacy với noRewards:true. Hai dòng sửa trong so.js chỉ thêm tham số mặc định false và điều kiện bỏ qua writeRewards; tất cả caller cũ giữ hành vi. Nhánh Sổ dùng cùng dry-run transaction, guard target, source digest, receipt và rollback như các writer khác. Chỉ v2_so_entry là target Sổ; v2_so_reward luôn phải giống trước/sau.

Test mới đối chiếu 14 passport với confirmEntry dùng proof legacy, kiểm không truy cập bảng reward khi noRewards:true, replay không ghi, đường state bình thường khôi phục 5 frame/1 title và default/false vẫn cấp reward. Test migration kiểm 63 entry (passport, tour, check-in, hai nguồn title), hai id unmapped, 0 reward sau apply, receipt chỉ gồm PK entry mới, giữ entry/reward đã tồn tại, lần hai 0 hàng/0 biên nhận và rollback khôi phục dump (trừ lịch sử run được giữ theo hợp đồng). Test tiêm một write reward xác nhận guard từ chối trước commit ở cả public/game.

Đã tái hiện lỗi trước sửa bằng test mới: 1 pass / 1 fail vì importLegacySo vẫn gọi SELECT v2_so_reward trong writeRewards; log `/work/evidence/g21f/option_before.txt`.

Lệnh nghiệm thu sau sửa, chạy từ gốc repo với phụ thuộc có sẵn:

```sh
G21_EVIDENCE=/work/evidence/g21f/matrices node --test --test-concurrency=1 server/test/v2_migrate.test.js server/test/v2_migrate_cli.test.js server/test/v2_migrate_schema.test.js server/test/so_import_norewards.test.js server/test/so_v2.test.js
```

Kết quả **74/74 pass, 0 fail/cancel/skip, exit 0**, 826,525 giây. Log đầy đủ `/work/evidence/g21f/acceptance.txt`, bản tổng hợp `acceptance.json`.

| Tệp | Pass | Ghi chú |
|---|---:|---|
| server/test/v2_migrate.test.js | 34 | Public/game, 63 entry Sổ, guard reward, dữ liệu có sẵn, crash/resume 301 extras/batch 7, concurrency, replay, rollback |
| server/test/v2_migrate_cli.test.js | 4 | Dry plan có so_legacy, tham số/config lỗi không ghi hay lộ dữ liệu |
| server/test/v2_migrate_schema.test.js | 3 | Giữ nguyên file; migration233/RLS/constraints |
| server/test/so_import_norewards.test.js | 2 | noRewards true, default/false và reward được ghi lại qua đường state bình thường |
| server/test/so_v2.test.js | 31 | Giữ nguyên từng byte so với đầu vào; toàn bộ test Sổ cũ vẫn đạt |

Các dump/hash đối chiếu hai schema ở `matrices/` xác nhận cả dry run và rollback dry không đổi DB; apply thứ hai chỉ thêm run row, 0 data rows/0 receipts; rollback khôi phục toàn bộ dump trừ lịch sử run phải giữ. Không có hash_skipped hay thay đổi ngoài target/bookkeeping. Test còn giữ reward đã có sẵn và chặn reward bị tiêm vào writer trước commit, nên bảng reward được kiểm cả khi rỗng lẫn khi đã có dữ liệu.

Không chạy lại full server/v2 hay pin migration_220 ngoài nghiệm thu vòng sửa; các số full-suite G21 ban đầu ở phần lịch sử không được tính là kết quả G21F. Không sửa client/render nên không cần browser/GPU. PGlite chỉ chứng minh chức năng/giao dịch, không thay cho kiểm nhiều connection PostgreSQL thật.

CLI độc lập dùng fixture persistent public, `DB_DRIVER=pglite`, `DB_SCHEMA=public`, `PGLITE_DIR=/work/g21f-cli-db`. Script kiểm `/work/evidence/g21f/cli_check.mjs` chạy fixture → dry plan → apply → dry plan lần hai → apply lần hai → rollback dry → rollback apply; cả bảy lệnh exit 0. DB tạm được xóa sau khi lưu dump/hash và xác minh; không cần giữ bản DB để đọc bằng chứng.

| Lượt | Sổ candidates | Sổ rows | Tổng data rows | Receipts mới | v2_so_reward thực tế |
|---|---:|---:|---:|---:|---:|
| plan1 (dự kiến, rollback) | 1 | 63 | 87 | 0 | 0 |
| apply1 | 1 | 63 | 87 | 8 | 0 |
| plan2 (dự kiến, rollback) | 1 | 0 | 0 | 0 | 0 |
| apply2 | 1 | 0 | 0 | 0 | 0 |

Lần hai giữ 63 entry. Bốn lượt đều có `disabled={}`, `unmappedNotChecked=[]`, 0 refusals/hash_skipped; chỉ ba follow-up G8 cùng reason `no_target:ingredients` làm status partial. Hai id unmapped được liệt kê là `life2_stamps:g21_unmapped` và `tour_stamps:stamp.g21_unmapped`. Recipe/lệnh, timestamps và exit code ở `cli/commands.json`; JSON đầy đủ plan1/apply1/plan2/apply2, entry, receipt và tổng hợp ở `cli/summary.json` cùng thư mục.

CLI apply1 giữ nguyên count/hash **185/195 bảng**, chỉ **8 target + 2 bookkeeping** đổi; không có thay đổi ngoài phạm vi. Riêng v2_so_reward giữ count 0 và MD5 độc lập `d41d8cd98f00b204e9800998ecf8427e`; SHA256 của runner cũng giống trước/sau. Cả dry run đều giữ exact dump; apply2 chỉ thêm một run row. Rollback dry không đổi DB, rollback apply xóa đúng 87 hàng và 8 biên nhận, khôi phục dump trước apply trừ hai run row lịch sử. Bằng chứng: `cli/before.json`, `cli/after_*.json`, `cli/rollback_*.json`, `cli/so_entries.json`, `cli/so_receipts.json`.

Kiểm phạm vi cuối dùng `git diff --name-status e173bec1379f617c07f6e01c208e802143e167b9`: đúng bảy file bên dưới. Lệnh yêu cầu `git diff --name-status rv/G21` không chạy được vì ref không có trong hộp; lưu stderr ở `/work/evidence/g21f/diff_rv_G21.txt`, diff thay thế ở `diff_input_base.txt`, kiểm máy đọc ở `scope.json`. Không tự tạo ref hay dựng lại Git ancestor. KNOWLEDGE giữ nguyên toàn bộ byte đầu vào rồi nối một mục G21F; so.js chỉ 2 dòng thay thế; `git diff --check` đạt. Test Sổ cũ, fixture, migration schema test và migration_220 pin giữ nguyên byte; không sửa js/content/package/asset.

```text
M       KNOWLEDGE.md
M       docs/G21_REPORT.md
M       server/scripts/v2_migrate.mjs
M       server/src/game/so.js
A       server/test/so_import_norewards.test.js
M       server/test/v2_migrate.test.js
M       server/test/v2_migrate_cli.test.js
```

Implementation đã commit `226fb1a`; kết quả nghiệm thu được commit tiếp, không amend/push. Bằng chứng G21F khoảng 1,1 MB tại `/work/evidence/g21f/`. Vòng sửa hoàn tất; trạng thái partial của fixture chỉ phản ánh phần nguyên liệu G8 đã được loại khỏi phạm vi. Pin migration_220 vẫn để integration xử lý.

STATUS: DONE
