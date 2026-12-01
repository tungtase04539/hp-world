# G18c — xuất thân và truyện v2 trên máy chủ

Base: `d5022129c8a35b7e9021836ddd7c4c5d99907a54` (`noibo`, G18a + G0b đã có). Ngày: 2026-11-05. Bằng chứng: `/work/evidence/g18c/`. Chỉ dùng dữ liệu kiểm thử tổng hợp; không mạng, không cài phụ thuộc, không Chromium, không sub-agent, không push. Base đối chứng ở `/work/base`, dùng lại phụ thuộc máy chủ đã được cấp.

## Kết quả triển khai

- Migration 231 tạo `v2_origin` và `v2_origin_days`; cả public/game qua kiểm tra RLS, C2, FK CASCADE, constraints và chạy migration runner lần hai không làm gì. Không sửa bảng hay dữ liệu người chơi cũ.
- Chọn một trong sáu xuất thân đúng một lần, ghi cờ canonical `v2_account.origin` trong cùng giao dịch khoá account. Cùng xuất thân trả `replay:true`; đổi xuất thân trả `409 already_chosen`. Đồ xuất thân chỉ nằm trong JSON riêng. Đóng nhập môn chưa xong qua reducer/store gốc, không gọi `grantStartMoney`.
- Bonus tính 10 giờ đã chơi từ lúc chọn, trừ thời gian đã chơi trong ngày chọn, lưu ngày cũ idempotent và lưu mốc hết hạn vĩnh viễn. Đọc playtime sống ngoài DB transaction để tránh PGlite tự khoá; thử lại nếu chờ khoá qua nửa đêm Việt Nam. Lượt lưu ngày vẫn bao gồm account bị khoá.
- Khi cờ bật, manifest G18a được đọc tại register và chuyển thành 227 quest nối vào main/side/daily cùng các đoạn thoại. Chương dùng dữ kiện snapshot trong giao dịch; cờ lựa chọn đọc đủ lịch sử theo thứ tự thời gian. Ghim định nghĩa thoại và tính loại trừ lựa chọn được giữ.
- Bước state/bus chỉ dùng dữ kiện authority, ID bền chống lặp và bộ chuẩn hoá G18a. Phát `v2.story.progress` sau commit; không phát `v2.relationship.gain`. Bằng chứng rollback không phát event đã được kiểm.
- Việc phố trả theo bậc nghề và trần ngày của G0, quote và claim chung một giao dịch. Hiệu ứng quan hệ/lựa chọn được giữ ở `choices.v2Effects` với `status:'pending'`. Dừng offer/start `daily.*` cũ dưới v2, cho active cũ kết thúc và dùng chung `dailyCount`.

## Contracts used

Không sao chép công thức G0/G18a. Những import mới trong production được liệt kê đầy đủ dưới đây (import có sẵn của engine/world giữ nguyên).

| Tệp | Nguồn import | Tên import và mục đích |
|---|---|---|
| origin.js | `node:fs/promises` | `readFile`: đọc manifest, bảng và nguồn truyện khi được bật |
| origin.js | `game/v2/registry.js` | `parseBool`: parser G0 cho duy nhất một env read của G18 |
| origin.js | `game/quest3_store.js` | `createQuest3Store`: store bọc cùng transaction để đóng onboarding |
| origin.js | `http/router.js` | `httpError`: lỗi HTTP an toàn |
| origin.js | `chat/util.js` | `isUuid`: xác thực subject như api/quest3 |
| origin.js | `js/shared/quest3.js` | `tutorialTransition`, `TUTORIAL_STEPS`: skipAll và decode skipped bits |
| origin.js | `js/shared/v2/econ.js` | `freezeData`, `rankOf`: facts bất biến, bậc nghề gốc không venue |
| origin.js | `js/shared/v2/clock.js` | `vnDay`: ngày VN cho played time |
| origin.js | `js/shared/v2/ids.js` | `LEGACY_MAPS`: namespace jobs3 → v2 |
| origin.js | `js/shared/v2/bus_events.js` | `validateBusEvent`: kiểm payload bus |
| origin.js | `js/shared/v2/story/origins.js` | `originRow`, `bonusGroups`, `starterItems`, `originBonusActive`: sáu xuất thân, mentor, đồ, bonus |
| origin.js | `js/shared/v2/story/side_arcs.js` | `chapterClaims`: ID cảnh cuối phải claimed |
| origin.js | `js/shared/v2/story/gates.js` | `factMet`, `stateEventForStep`, `busEventForStep`: chứng minh state/event facts |
| quest3_engine.js | `game/origin.js` | `readStoryFacts`, `loadOriginTables`: đọc snapshot/quote |
| quest3_engine.js | `js/shared/v2/story/gates.js` | `chapterGates`, `taskPay`: cổng và quote G18a |
| quest3_engine.js | `js/shared/v2/clock.js` | `vnDay`: ranh giới ledger ngày VN |
| quest3_engine.js | `js/shared/v2/story/flags.js` | `setV2StoryFlag`, `v2StoryFlags`: lựa chọn loại trừ và flags |
| quest3_engine.js | `js/shared/v2/bus_events.js` | `validateBusEvent`: payload progress |
| quest3_engine.js | `game/v2/bus.js` | `v2bus`: singleton do registry G0 bind; import không bật bus |
| quest3_world.js | `game/origin.js` | `v2On`, `registerOrigin`, `loadOriginTables`, `loadOriginStory`: một nguồn cờ và lifecycle |
| quest3_world.js | `js/shared/v2/story/convert.js` | `convertChapter`, `convertSide`, `convertTasks`, `contentVersion`: chuyển nguồn G13 nguyên trạng |
| quest3_world.js | `js/shared/v2/story/side_arcs.js` | `LEGACY_SIDE_ARC`: metadata truyện cũ, giữ nguyên ID/mốc |

`taskPay` gọi G0 `shiftPay` và `dailyCap`; các hàm gates gọi `validFact`/`factMatchesEvent` và `relLevel` gốc. Engine vẫn gọi `advance` gốc (nó kiểm `factMatchesEvent`). Không có reader quan hệ khi migration G12 vắng, nên không cần tự tính hoặc import lại `relLevel`. Không tái triển khai bất kỳ luật nào trong các hàm này.

Các import trong hai tệp kiểm thử mới:

- `g18_origin.test.js`: Node `fs`, `path`, `gzipSync` (`node:zlib`), `test` (`node:test`), `assert` (`node:assert/strict`); `createOrigin`, `registerOrigin`, `loadOriginTables`, `v2On`; `createDb`, `migrate`, `createQuest3Store`, `createQuest3Engine`, `loadQuest3Content`; `tutorialTransition`, `STARTER_ITEMS`; `createTalents`, `createTalentBridge`; `createRouter`, `createServices`, `createV2Bus`.
- `g18_story.test.js`: Node `test`, `assert`, `createHash` (`node:crypto`), `fs`, `path`; `readStoryFacts`, `createOrigin`, `loadOriginTables`, `registerOrigin`; `loadV2StoryContent`, `createQuest3World`, `quest3PublicPoints`, `register as registerWorld`; `createQuest3Engine`, `loadQuest3Content`, `questCycle`, `createQuest3Store`, `register as registerQuestApi`; `createDb`, `migrate`, `createServices`, `createRouter`, `createV2Bus`; G18a `chapterGates`, `v2StoryFlags`; G0 `shiftPay`, `dailyCap`, `rankOf`, `LEGACY_MAPS`, `validateBusEvent`.

Store `ledger()` giữ nguyên giới hạn G0b: claim tiền thường tối đa 1.500.000/lệnh. Việc phố trong nguồn đều thấp hơn giới hạn này. Không thay store hoặc talent bridge.

## Contract gaps for a G0 follow-up

1. Không có server accessor cho quyết định cờ cuối cùng. `v2On(app)` ở origin là nguồn duy nhất của G18: `(app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true`. Đây là nhánh gọi FEATURES không truyền opts của đúng luật registry `opts.enabled ?? config ?? env`; override `opts.enabled` riêng của registry không quan sát được từ world đăng ký trước. G0 nên cung cấp accessor nếu cần override đó. Không thêm parser/env read thứ hai.
2. Không có feature hook trong registry/CONTRACTS. Dùng fallback được giao: `quest3_world.register` gọi `registerOrigin` khi bật; API nằm trong origin.js, không tạo api/origin.js. Resolve quest3/authority/playtime/bus lười. Gắn đúng năm bus subscriber một lần khi service xuất hiện, retry startup qua `app.timers` tối đa 60 giây rồi log một lần; mỗi entry/tick vẫn thử attach. Shutdown huỷ timer/subscriber.
3. **G0 follow-up needed: migration_220 pins the latest migration.** Hai test public/game so `231 !== 220` và còn pin danh sách `v2_%`. Giữ test nguyên trạng; khi tạm chuyển riêng 231 ra ngoài bằng trap rồi chạy lại, cả hai pass. Migration của G18 chỉ assert đúng hai bảng mình sở hữu, không pin latest/full list.
4. `tests/v2/contracts.test.mjs:36` kế thừa lỗi `EISDIR` do thư mục G18a story. Base tái hiện cùng lỗi. Cần scan đệ quy từ G0; không sửa test G0.
5. Không có bus tin cậy cho fish, ride, gift, street-help, photo-mission và rent. `bus:none`, photo gate và dữ kiện null luôn đóng. `v2.so.seen` được nhận nhưng không được nâng thành confirmed. Shift payload chưa có số người cùng tổ; job ràng buộc `players` vẫn không thoả. Exact purchase chỉ chứng minh exact item ID, không tự quy thành xe/sạp/xe đẩy chung.
6. Bus G0 cho phép opaque ID rộng hơn store quest hiện có (`^[a-z0-9_.:-]{1,160}$`). G18 giữ ID được giao `bus:<kind>:<payload ID>`; ID quá dài/ký tự không hợp lệ bị đóng an toàn. G0/I1 cần thống nhất namespace/giới hạn hoặc một encoding được phê duyệt; không sửa store hay đổi hợp đồng ID trong gói này.

## Follow-ups for G18a

- Không sửa tệp G18a. Dùng `busEventForStep` để lọc `valid:false`, map jobs3 và suy category Sổ từ `entryId` theo `SO_PAGE_IDS`; không tự viết lại các bước chuẩn hoá này.
- `convertTasks` không gán `pay.jobId` cho template không có bước job/group; theo hợp đồng G18c, bậc không biết dùng `hoc_viec`. Nếu tương lai muốn suy nghề khác phải bổ sung trong shared converter/policy trước.
- `convertChapter` dùng `questDone` giữa các cảnh (done hoặc claimed theo engine gốc), còn cổng chương dùng claimed cảnh cuối qua `chapterClaims`. Giữ đúng hai ý nghĩa này, không tự viết lại gate.
- Converter chỉ mã hoá `hourRange` cho việc phố; `weather`/`needsVehicle` của template và giờ cảnh vẫn là metadata trong marker nguồn, như G18a đã báo cáo. Authority lịch NPC cũ giữ nguyên. Muốn thêm điều kiện phải nối hợp đồng shared/owner trong I1, không chèn luật server riêng khác solo.
- Những anchor/consume/fish/ride/gift/photo/group chưa có quyền vẫn là follow-up được G18a công bố; bảng online dưới đây bổ sung phần consume không được world server hỗ trợ.

## Base failure lines

Hai tệp test G18 mới được chép tạm sang worktree base rồi xoá; không chép module/migration. Chạy serial cùng Node/PGlite, exit 1, 0 pass / 2 fail. `new_base_final.txt` chứa các dòng:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/origin.js' imported from /work/base/server/test/g18_origin.test.js
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/origin.js' imported from /work/base/server/test/g18_story.test.js
ℹ tests 2
ℹ pass 0
ℹ fail 2
```

## Chọn xuất thân: dump cũ/mới và routes

Dump duyệt MỌI bảng không phải `v2_*` trong public/game, sắp xếp toàn bộ row JSON. Các tệp gzip chứa before/after tổng hợp, không dữ liệu thật:

| Ca | Kết quả | Bằng chứng |
|---|---|---|
| Account cũ đã xong tutorial, đã claim `story.2.3`, nghề shipper level 6, ví/entitlement/talent | Toàn bộ row ngoài v2 trong 141 bảng giống hệt trước/sau; `legacyAccount:true` | `origin_existing.json.gz` |
| Account mới, đã có start-money một lần | Tutorial xong, đúng bốn starter entitlement; ví giữ 150.000 và đúng một ledger start-money. Tám yêu cầu từ hai service: một lần mới, bảy replay, đúng một origin row | `origin_new.json.gz` |
| Tutorial dở nhưng đã có starter | Chỉ onboarding và `accounts.quest_cache_version` đổi; ví/progress/đồ/XP không đổi | `origin_unfinished.json.gz` |
| Bonus qua ngày VN | 35.999 giây còn 1 giây; 36.000 giây hết; archive idempotent; purge playtime sau 40 ngày không hồi bonus | `origin_bonus.json.gz` |

Không giả vờ dump mới chỉ đổi onboarding: store gốc bắt buộc cấp starter khi thiếu, và trigger gốc tăng cache stamp trong accounts. Đây là xung đột literal với yêu cầu dump; giữ nguyên trigger/entitlement thay vì reset hoặc vô hiệu hoá chúng. Dump account cũ đã hoàn tất thì thật sự bằng nhau hoàn toàn.

`GET /v1/origin` trả đúng năm trường origin/legacyAccount/mentor/items/bonus; POST chỉ nhận `{origin,reqId}` với số nguyên 0–65535. Kiểm 200, replay, 400 unknown key/bad value, 409 đổi origin, 401 token/account, 403 tuổi/quyền/thời lượng và 404 cả hai route khi tắt. Lỗi không lộ SQL/account. PGlite serial hoá tám yêu cầu; SQL dùng account `FOR UPDATE`, nhưng hộp này không có PostgreSQL thật để chứng minh lịch khoá đa kết nối.

## Việc phố: ví dụ tiền theo bậc

Task sáu phút, quality 1, minutesWorkedToday 0; kết quả so trực tiếp với G0 `shiftPay`/`dailyCap` trong test, không lấy số hardcode làm công thức:

| Bậc | Tiền khi chưa chạm trần |
|---|---:|
| hoc_viec | 19.500 |
| tho | 25.500 |
| tho_ca | 32.000 |
| chu | 38.000 |
| chưa biết | 19.500 |

Account 1 giờ tuổi, thợ, earnedToday 1.700.000 → 12.750. Account 96 giờ tuổi cùng số đã kiếm → 25.500. Account 96 giờ tuổi, thợ cả, earnedToday 3.600.000 → 16.000. Thu nhập test chia giữa `job_wage`, `job4_wage` và `quest:<acct>:v2vp.%`; quest khác và lương ngày trước không tính. Quote đọc ledger và claimed row trong cùng account transaction; claim lại không tạo tiền/effect/event. Chi tiết: `task_pay.json`.

## Per-chapter online fail-closed

World-supported chỉ nói mọi bước có nhánh adapter, không bảo đảm facts đã thoả hay chương chơi xong được. Không dựng tọa độ, không coi tour acknowledgement là bằng chứng nghề/mua hàng. `chapter_online.json` lưu từng quest/step/reason; `chapter_online.md` là bảng tổng hợp.

| Chương | Cảnh / world-supported | Bước đóng | Chờ gói/hợp đồng |
|---|---:|---:|---|
| ch0_sinh_vien | 3 / 1 | 3 | G12/D7 point; G7 room; G4/G15 consume |
| ch0_dan_chai | 3 / 0 | 5 | G12/D7 point; G7 room; G4/G15 consume |
| ch0_van_phong | 3 / 0 | 8 | G12/D7 point; G7 room; G4/G15 consume |
| ch0_tho_cang | 3 / 0 | 6 | G12/D7 point; G7 room; G4/G15 consume |
| ch0_bep_que | 3 / 0 | 4 | G12/D7 point; G7 room; G4/G15 consume |
| ch0_tai_xe | 3 / 2 | 2 | G7 room; G4/G15 consume |
| ch1 | 4 / 2 | 4 | G16 confirmed Sổ; G12/D7 point; G0/owner street-help bus; G4/G15 consume |
| ch2 | 5 / 4 | 2 | G12/D7 point; G4/G15 consume |
| ch3 | 5 / 0 | 16 | G12 relationships/points; G2 quality history; G16 photo mission; G0/owner street-help bus; G4/G15 consume |
| ch4 | 5 / 0 | 15 | G12/D7 point; G0/owner street-help/ride bus; G0/G2 crew proof; G2/G3–G6 job producer; G4/G15 consume |
| ch5 | 5 / 1 | 6 | G8 holdings; G12/D7 point; G4/G15 consume |
| ch6 | 5 / 3 | 5 | G17 reputation; G8 shop level; G12/D7 point; G0/owner street-help bus |

Reader list bất biến hiện có: canonical origin; claimed cảnh cuối của chương mới; legacy job_levels → LEGACY_MAPS/rankOf, hasVenue false và rankCap bảng nghề. Không có migration 221–230 nào ở base (đã kiểm hai glob được giao). Vì vậy `relLevels`, `qualityShifts`, `owns`, `reputation`, `shopLevel` đều null. I1 chỉ thêm reader khi kiểm được migration thật, tên cột thật và `to_regclass`; không viết SQL đoán trước.

## Chứng minh cờ tắt

Probe boot `startServer` với toàn FEATURES trên base và candidate dùng cùng test config/PGlite/ephemeral ports, rồi `cmp flag_off_base.json flag_off_final.json`: bằng nhau từng byte, gồm routes/admin routes, toàn timer/subscriber và nội dung/catalog. Cờ mặc định và env `0` cũng được kiểm trong test G18:

```text
quest3Content sha256 = ef4e1c7d81532263d0fac0552db1ec70096391cd957e24f42bcf71904e81d0a8
catalog.version     = ef4e1c7d81532263d0fac0552db1ec70096391cd957e24f42bcf71904e81d0a8
catalog.etag        = "7d2296f65280475038b4e530a8310c9f5ad9cfc92687f9d87e2ef99cf9c2dee0"
```

Không route origin, không service origin, không timer/subscriber G18 khi tắt. Probe bật toàn FEATURES xác nhận singleton G0, hai route, 227 quest và 22 listeners (=17 push G0+5 G18), gọi lại vẫn 22, stop còn 0 (`enabled_probe.json`). Import không đọc JSON/DB, không đăng ký timer/bus. Marker `data.v2` bao toàn bộ nhánh mới của engine; FILES và hash dữ liệu gốc không đổi.

## Suite results (new / inherited)

Bộ tập trung gốc quest3/story migration/talent: candidate và base cùng 76/76 test pass (`quest_story_talent_first.txt`, `quest_story_talent_base.txt`); tên kết quả gồm cả subtest đã so trong `legacy_comparison.json`. Origin 6/6, story 9/9 qua các lượt kiểm ban đầu và retry harness. Hai lỗi ban đầu của story test là harness thiếu intercept `one()` và private Symbol ở projection; đã sửa trong tệp test mới. Không che các log ban đầu.

Final focused acceptance **91/91 pass**, 0 fail/skip/TODO/cancelled, 324,61 giây (`focused_final.txt`): 15 test G18 mới và 76 test legacy. `focused_comparison.json` đối chiếu 76 tên legacy của chính lượt final với base, bằng nhau hoàn toàn. Dùng nguyên lệnh được giao:

```sh
cd server
G18_EVIDENCE_DIR=/work/evidence/g18c node --test --test-concurrency=1 test/g18_*.test.js test/quest3_*.test.js test/story*_migration.test.js test/talent*.test.js
```

Hai full suite đã khởi chạy đúng một lần sau commit pay (17:44 UTC), ghi `server_final.txt` và `tests_final.txt`. Vòng chờ duy nhất timeout 2400 giây/sleep 30 hết hạn với exit 124 khi full server chưa xong. Sau đó chờ chính tiến trình ban đầu bằng tool tới lúc kết thúc; không khởi chạy lại suite hay vòng lặp. Root đặt `CHROME_PATH` vào đường dẫn không tồn tại để thực thi yêu cầu cấm Chromium; optional browser test báo ENV skip, test browser bắt buộc fail trên cả hai cây. Lệnh full suite:

```sh
cd server && npm test > /work/evidence/g18c/server_final.txt 2>&1
CHROME_PATH=/work/evidence/g18c/browser-disabled node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs > /work/evidence/g18c/tests_final.txt 2>&1
```

Dòng thứ hai chạy từ gốc repo (hai script riêng, không chạy từ server/).

Full server đã kết thúc: **1.464 test, 1.447 pass, 1 fail, 16 skip**, 0 TODO/cancelled, 2.680,29 giây. Lỗi duy nhất là `/probe answers PING, closes on anything else, enforces the per-socket limits`. Tái chạy nguyên `test/ops_netprobe.test.js` trên base: 6 test, 5 pass, 1 fail; cùng test, cùng assertion số socket còn mở `1 !== 0`, cùng dòng 62 (`server_failures_base.txt`). Không có lỗi server mới. `suite_summary.json` so tên mọi lỗi server/root giữa candidate và base; toàn bộ trùng nhau.

V2 suite: 113 test, 110 pass, 3 fail đã nêu ở G0 gaps (contracts EISDIR + hai migration_220 pin). Test G0 không sửa. Bỏ riêng 231 tạm thời rồi khôi phục bằng trap: migration_220 pass 2/2; contracts trên base tái hiện EISDIR.

Root/net final đã kết thúc: 2.644 test, 2.512 pass, 4 fail, 120 skip, 8 TODO, 0 cancelled (810,99 giây). Tái chạy toàn bộ bốn tệp có lỗi trên base cùng env: 31 test, 27 pass, 4 fail, không skip/TODO/cancelled. `root_comparison.json` xác nhận bốn tên lỗi giống hệt; `root_failures_base.txt` giữ chẩn đoán gốc. Không có lỗi mới ở root/net:

| Tệp | Lỗi kế thừa được tái hiện trên base |
|---|---|
| tests/club_form.test.mjs | Browser bắt buộc; executable bị vô hiệu theo lệnh cấm Chromium của lượt này |
| tests/e10_hermetic_census.test.mjs | `tests/gfx_street_data.test.mjs` có box default path chưa khai báo env gate |
| tests/e15_vehicle_lamps.test.mjs | Interface/uniform snapshot shader hiện có không khớp fixture base E15 |
| tests/j13b_ai.test.mjs | Cả ba lần thử đều vượt max slice 16 ms; candidate max 38,75–44,22 ms, base 18,16–19,80 ms. Không thay code cờ; không suy kết luận hiệu năng GPU từ hộp CPU |

| Bộ kiểm | Tổng | Pass | Fail | Skip | TODO |
|---|---:|---:|---:|---:|---:|
| Final focused G18 + quest3/story/talent | 91 | 91 | 0 | 0 | 0 |
| Critical legacy trên base | 76 | 76 | 0 | 0 | 0 |
| Full server final | 1.464 | 1.447 | 1 kế thừa | 16 | 0 |
| Tệp server lỗi chạy lại trên base | 6 | 5 | 1 cùng assertion | 0 | 0 |
| Full root/net final | 2.644 | 2.512 | 4 kế thừa | 120 | 8 |
| Bốn tệp root lỗi chạy lại trên base | 31 | 27 | 4 cùng tên | 0 | 0 |
| V2 final | 113 | 110 | 3 G0 gaps đã chứng minh | 0 | 0 |
| migration_220 tạm không có 231 | 2 | 2 | 0 | 0 | 0 |

Các skip/TODO là giới hạn môi trường/hợp đồng của các test sẵn có, không tính như pass. Không sửa test cũ, không chạy lại full suite để thay kết quả xấu, không gộp các lượt retry thành một lượt xanh. Mỗi tệp có lỗi full suite đều đã được chạy nguyên tệp trên base. Bằng chứng dưới 1 MB tại thời điểm chốt, thấp hơn trần 20 MB.

## Phạm vi diff

`git diff --name-status d5022129c8a35b7e9021836ddd7c4c5d99907a54` chỉ có chín đường dẫn được phép:

```text
M KNOWLEDGE.md
A docs/G18c_REPORT.md
M docs/v2/STORY.md
A server/src/db/migrations/231_origin_story.sql
A server/src/game/origin.js
M server/src/game/quest3_engine.js
M server/src/game/quest3_world.js
A server/test/g18_origin.test.js
A server/test/g18_story.test.js
```

STORY và KNOWLEDGE giữ nguyên prefix của base (so SHA-256 trong `scope_and_dumps.json`), chỉ thêm đúng một section ở cuối. Không đổi client, content, dependency, lockfile, G0/G13/G18a, store, api/quest3, talent, main, migration/test cũ. `git diff --check` sạch. `tools/diag.mjs`/`tools/waterbfs.mjs` không áp dụng vì không sửa client/world hình học; không chạy Chromium.

## GDD / BUILD_PLAN / task disagreements

1. BUILD_PLAN G18 ban đầu gồm cả shared, solo, client và thiết kế. Lượt G18c chỉ server, theo allowlist và route contract này; G18a đã có, G18b làm độc lập, không dựa vào kết quả song song.
2. GDD §3 nói 10 giờ chơi đầu; task yêu cầu 10 giờ tính từ lúc chọn, kể cả account cũ. Dùng mốc choice và base_used_s theo task, không trừ lịch sử trước choice. Bonus chỉ XP boolean, không cộng tiền hay thay luật nghề.
3. GDD §19.2 thay nhập môn cho mọi người; dùng skipAll cho mọi tutorial chưa xong, kể cả legacy. Không chỉ xử lý account mới; không cấp lại start money 150.000.
4. Task vừa cấm ALTER vừa bắt PostgreSQL RLS như 220. RLS không có cú pháp trong CREATE TABLE. Chỉ ALTER ENABLE RLS trên HAI bảng vừa CREATE, giữ RLS/C2 an toàn; không ALTER bảng có sẵn, không data write trong migration. Đây là ngoại lệ literal chưa thể đáp ứng đồng thời, được công khai.
5. Task vừa bắt saveOnboarding cấp starter gốc vừa yêu cầu mọi non-v2 row chỉ được đổi onboarding. Store gốc có cache triggers trong accounts và starter entitlements. Giữ hành vi store bắt buộc, công khai đúng dump thay vì tắt/reset trigger hay bỏ cấp starter. Account cũ đã hoàn tất không đổi row nào.
6. GDD/Q11 gọi truyện cũ là truyện phụ dài; task yêu cầu catalog/ID/claims gốc giữ nguyên và converter chỉ nối thêm. Giữ toàn bộ quest gốc, gắn LEGACY_SIDE_ARC metadata; không đổi kind/ID catalog gốc. Claim story.2.3 vẫn đi talent milestone cũ.
7. “Mọi chương có sẵn ngày đầu” là không khoá theo ngày phát hành; không bỏ điều kiện cá nhân hoặc proof thiếu. Giữ chapterGates G18a, unknown/null đóng. Không áp đặt chương trước nếu G18a không yêu cầu nó.
8. GDD cần đồ/nhà/quan hệ thực; task chỉ ghi items và pending effects cho owner dùng về sau. Không cấp xe/wardrobe/fishing, không dùng relationship.gain như lệnh, không đoán anchor hoặc ownership từ entitlement cũ.
9. Giờ cảnh, thời tiết/xe cần có và ba NPC quen sẵn chưa có adapter owner đầy đủ. Giữ metadata/converter G18a và reader null theo task; không tự thực thi một bộ luật server khác solo.

## Left for later

- G19 nhận `v2.story.progress`/claim table và ánh xạ milestone mới/legacy qua `chapterClaims`; bridge/trial cũ không sửa.
- G12 cung cấp NPC points, quan hệ, ba contact xuất thân qua metadata gốc và API settlement; G12/I1 chỉ settle `choices.v2Effects` một lần sau claim, bao gồm rel của việc phố và side/option effects.
- I1 thêm readers thật cho G2 chất lượng/XP, G7/G8/G9 ownership/venue, G12 relationship, G15/G16 trusted evidence, G17 reputation/shop level. Không giả có bảng chưa merge.
- G2/G5/G6/G9/G16 tiêu thụ origin items/quantities; G2 dùng originBonus và chia đoạn XP tại mốc hết 10 giờ. Không có lợi thế tiền hoặc bonus vĩnh viễn.
- G0/owner giải quyết thiếu bus/crew/opaque-ID và hai test brittle. Client/solo/G18b, thiết kế, điểm NPC và toàn bộ online story thông suốt cần các gói đó; không tuyên bố hoàn tất chúng ở server session này.

STATUS: PARTIAL: xong migration/origin/routes/engine/world/facts/bus/pay, focused 91/91 và hai full suite không lỗi mới / hai ràng buộc literal không thể đồng thời thoả: no ALTER với RLS, và dump chỉ đổi onboarding với trigger/cache/starter của store gốc
