# SRVIMG — ảnh máy chủ phát hành 2 (2026-11-17)

**NO-GO: Docker không truy cập được.** Đã sửa closure nguồn và kiểm thử; chưa chứng nhận image, endpoint trong container hoặc tải 50. Không push/deploy/release, không khởi động production, không đọc bí mật thật và không ghi DB production.

Base ghim: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`; nhánh công việc `mac/SRVIMG`; IMG_REF: `aa2a0ef4aa271442093135c5bb0f83375d497eb8`. E: `/Users/macstudio/hp-world-work/jobs-out/SRVIMG`. Báo cáo này và bản E giống từng byte.

## A0 — hướng dẫn và điều kiện nền

Đã đọc CLAUDE.md, phần liên quan của KNOWLEDGE.md, docs/multiplayer/MAC_SERVER.md, docs/SRVMAC1_REPORT.md và PLAN.md qua MAC_ATTACH, gồm O4–O7. Không có AGENTS.md trong cây được giao. Không dùng child agent.

Host: Darwin/arm64, Node v24.22.2. Với DOCKER_CONTEXT=orbstack và PATH theo spec, `docker info`/`docker version` đều không tới được daemon; không có bằng chứng kiến trúc Docker server. Lỗi gốc:

```text
failed to connect to the docker API at unix:///Users/macstudio/.orbstack/run/docker.sock; check if the path is correct and if the daemon is running: dial unix /Users/macstudio/.orbstack/run/docker.sock: connect: no such file or directory
```

REQUIRES: 16/16 symbol đạt trên BASE. Hai marker log `^NOIBO_MERGED NQ15[cFUB0-9]*\s` và `^NOIBO_MERGED SRVMAC1[cFUB0-9]*\s` không có trong đầu vào được cung cấp hoặc Git message. Không tạo marker giả. Các commit NQ15 `83890dc30` và SRVMAC1 `03c522b76`, cùng fd821f40/1995c3693/6f01789e7, đều được kiểm ancestor của BASE. Xem requires.json.

Một GET public duy nhất đúng lệnh `curl -s -m 10 https://play.phocang.app/healthz`: curl exit 0, body `error code: 1033`. Không phải health JSON `{ok:true}`; không suy diễn quyền bật server từ kết quả này.

## Closure và bản sửa

Bộ duyệt AST dùng parser Acorn đã có hoặc parser đi kèm Node; không import/chạy application code, không Git/Docker trong test. Đi từ main.js/container-main.mjs, theo import/export tĩnh, import động literal, JSON attributes, new URL/read helpers, mảng hữu hạn, registry V2, npc_facts và index NPC/story. Nhánh bật cờ vẫn được duyệt. RegExp từ parser VM được nhận diện qua intrinsic tag; đối chứng thư mục yêu cầu theo tệp khớp mẫu và loại schema không được đọc.

Có 498 module được duyệt, 438 tệp ngoài server/, 225 tệp thiếu trước sửa. Dockerfile thêm 66 dòng COPY theo nhóm thư mục; dockerignore thêm đúng 225 dòng !path, không mở toàn js/ hoặc content/. Hiện 438/438 đường dẫn đạt mô hình COPY + whitelist, unresolved=0. Archive thật của IMG_REF chứa đủ 438/438 tệp, kích thước 165795840 byte (archive-audit.json). Đây là chứng minh source/build context; image_closure.json còn GAP, mọi exists/imported trong ảnh là null. Đặc biệt /app/js/v2/flag.js và /app/content/v2/economy.json chưa được kiểm trong ảnh.

Một import tùy chọn đã thiếu ngay trong source: `server/src/game/match4v4/modes/index.js:13` → `server/src/game/match4v4/modes/penalty.js`, catch tường minh trả null. Được ghi riêng, không tạo tệp hoặc giả là đã copy.

Bảng đầy đủ nằm cuối báo cáo; closure.mjs và closure.json ở E tái tạo cùng phép duyệt với regression.

## Image, image-check và tarball

| Arch | Tag dự kiến | Thời gian lần thử | Build / image-check | ID / size | Tarball / sha256 |
| --- | --- | --- | --- | --- | --- |
| arm64 | hpmac-game:aa2a0ef4aa27-arm64 | 2.76 s (bound 2400 s) | GAP: docker unreachable | null / null | không yêu cầu save |
| amd64 | hpmac-game:aa2a0ef4aa27-amd64 | 1.7 s (bound 3600 s) | GAP: docker unreachable | null / null | /Users/macstudio/hp-images/phocang-game_aa2a0ef4aa27_amd64.tar.gz; chưa tạo, size/sha256=null |

Cả hai build dùng `srvmac build --ref aa2a0ef4aa271442093135c5bb0f83375d497eb8 --platform linux/<arch>` từ git archive. Cả hai lỗi ở Docker build, trước npm ci hoặc tạo image. image-check riêng cho cả hai cũng lỗi kết nối Docker. Bản amd64 được yêu cầu --save đúng đường ~/hp-images; không có tarball image trong repo hoặc E. Không có image ID/size/tar hash thật để ghi; manifest dùng null + status GAP, tuyệt đối không dùng dữ liệu fake-runner làm kết quả build. in-image-check.mjs đã chuẩn bị kiểm mọi path và import các module .js/.mjs qua scoped bridge resolver; lần docker run --network none đã thử nhưng không tới daemon.

Lỗi build đầy đủ: build_arm64.json/build_amd64.json; thời gian: các tệp .stderr; image-check-*.json; image_closure.json.

## Smoke OFF / ON / V2 + 4v4 / amd64

Đã gọi smoke.mjs cho cả năm lượt (OFF, năm NQ flags ON, thêm V2_ENABLED=true + HPW_LT4V4=1, amd64 --no-bots, load50 OFF). Tất cả dừng ở lần `docker ps` đầu tiên. CLI đã chấp nhận các tên env; không có UsageError từ tên cờ. Hook chưa chạy, không có guest/token/bot được tạo trong các lượt này.

| Lượt | Health / bots | Endpoint / hook | Restart / module errors | Cleanup |
| --- | --- | --- | --- | --- |
| arm64 OFF | GAP | GAP | chưa quan sát | không tới create/up |
| arm64 ON (5 NQ) | GAP | GAP | chưa quan sát | không tới create/up |
| arm64 V2+4v4+5 NQ | GAP | GAP | chưa quan sát | không tới create/up |
| amd64 --no-bots | GAP / không yêu cầu bot | health chưa chạy | chưa quan sát | không tới create/up |

| Endpoint | OFF theo hợp đồng nguồn | ON theo yêu cầu | OFF / ON / V2 quan sát |
| --- | --- | --- | --- |
| /v1/nq/board | GET enabled:false; POST503 nq_board_off | GET enabled:true, POST2xx; clientId hai lần = 1 row | GAP / GAP / GAP |
| /v1/nq/look | GET enabled:false; POST503 nq_look_off | GET enabled:true, POST2xx | GAP / GAP / GAP |
| /v1/nq/flowers | GET enabled:false; POST503 nq_flowers_off | GET enabled:true, POST2xx; GET không PII | GAP / GAP / GAP |
| /v1/nq/classphoto | GET enabled:false; POST503 nq_classphoto_off | GET enabled:true; start rồi leave 2xx | GAP / GAP / GAP |
| /v1/nq/id | GET enabled:false; POST503 nq_id_off | GET enabled:true, POST2xx | GAP / GAP / GAP |
| /v1/shuttle | không token401; guest state200 | luôn bật; migration262 | GAP / GAP / GAP |
| /v1/match4v4/history | ghi nhận status | ghi nhận status | GAP / GAP / GAP |

Unauthenticated POST401 cho cả năm NQ, OFF không ghi hàng, privacy GET board/flowers, idempotency board, classphoto leave, restart=0 và log module error=0 đều **chưa được xác minh trong container**. Endpoint hook dùng một guest qua bot-path từ loopback, các body từ test chỉ định, WS thật và DB cục bộ thuộc project; không thay thế kiểm tra bằng session giả. Hook và load50 script chỉ được kiểm cú pháp trong phiên này.

Transcript smoke-*.json chỉ có docker ps; phiên tạo 0 container/volume/network. Không thể xác nhận inventory/leftovers toàn Docker khi daemon không truy cập được, nên không ghi leftovers=0 như một kết quả inspect. cleanup.json lưu giới hạn này.

## Tải nhẹ 50 bot

| n / dur | accept | errors | RTT p50 / p95 | RSS / CPU |
| --- | --- | --- | --- | --- |
| 50 / 120 s | null — chưa chạy | null — chưa chạy | null / null | null / null |

Lệnh đã chuẩn bị trong load50.mjs: `server/bots/run.mjs --scenario smoke --n 50 --dur 120`, URL loopback của stack, --admin cùng URL, --strict; lấy RTT từ bot report, Docker stats trong lượt và process RSS trong container. Smoke load50 không boot được nên hook chưa chạy. Không có kết luận CCU/soak hoặc GPU.

## Migration pending cho chủ dự án

So `listMigrations()` tại IMG_REF với source fd821f40, prodMax=209, imageMax=262, có **30 migration pending**. Đây là inventory source theo mốc prod được giao, không phải truy vấn DB thật.

```text
210_anticheat_log.sql
211_robustness.sql
220_v2_core.sql
221_jobs4.sql
222_homes_v2.sql
223_shop4.sql
224_fleet.sql
225_needs.sql
226_services.sql
227_npc_rel.sql
228_so.sql
229_rep_boards.sql
230_events.sql
231_origin_story.sql
232_talent_v2.sql
233_v2_migrate.sql
237_weekly_cups.sql
238_jobs4_port.sql
239_fish_catch.sql
240_fleet_running.sql
241_kite_feats.sql
242_rare_items.sql
243_street_help.sql
244_player_rep.sql
245_nq_board.sql
247_life2_gear.sql
248_life2_rod_compensation.sql
249_match4v4.sql
250_nq_flowers.sql
262_shuttle2.sql
```

**262_shuttle2 mới hơn cách ghi “210→250” trong OWNER_APPROVED BACKLOG_Q6.** Không có 246 và không có 263. verifyMigrations ở server/src/db/migrate.js:100 từ chối khởi động nếu danh sách ảnh chưa được áp; do đó chủ dự án phải duyệt backup và migrate DB production trước lần khởi động ảnh release 2. Không migration production nào được chạy trong job.

Các dòng cần review phá hủy/đổi dữ liệu (migrations.json):

| Tệp:dòng | Loại | SQL | Ngữ cảnh |
| --- | --- | --- | --- |
| server/src/db/migrations/210_anticheat_log.sql:105 | DELETE | `DELETE FROM anticheat_events WHERE occurred_at < cutoff_raw; GET DIAGNOSTICS e = ROW_COUNT;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/210_anticheat_log.sql:106 | DELETE | `DELETE FROM anticheat_features WHERE ended_at < cutoff_score; GET DIAGNOSTICS f = ROW_COUNT;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/210_anticheat_log.sql:107 | DELETE | `DELETE FROM anticheat_traces WHERE hour < cutoff_raw; GET DIAGNOSTICS t = ROW_COUNT;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/210_anticheat_log.sql:124 | DELETE | `DELETE FROM %1$I.anticheat_events WHERE account_id=NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/210_anticheat_log.sql:125 | DELETE | `DELETE FROM %1$I.anticheat_features WHERE account_id=NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/210_anticheat_log.sql:126 | DELETE | `DELETE FROM %1$I.anticheat_traces WHERE account_id=NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/211_robustness.sql:27 | DROP | `EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', f.tbl, f.conname);` | DO block executed by migration; foreign key constraint replaced with ON DELETE CASCADE |
| server/src/db/migrations/228_so.sql:77 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_claim WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/228_so.sql:78 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_album WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/228_so.sql:79 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_receipt WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/228_so.sql:80 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_told_story WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/228_so.sql:81 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_reward WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/228_so.sql:82 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_evidence WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/228_so.sql:83 | DELETE | `EXECUTE format('DELETE FROM %I.v2_so_entry WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/241_kite_feats.sql:63 | DELETE | `EXECUTE format('DELETE FROM %I.v2_kf1_kite_feat WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/241_kite_feats.sql:64 | DELETE | `EXECUTE format('DELETE FROM %I.v2_kf1_kite_model WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/241_kite_feats.sql:65 | DELETE | `EXECUTE format('DELETE FROM %I.v2_kf1_kite_flight WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |
| server/src/db/migrations/242_rare_items.sql:32 | DELETE | `EXECUTE format('DELETE FROM %I.v2_kf1_rare_receipt WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` | function/trigger body: review invocation and WHERE |

Tổng 18 witness: 1 DROP CONSTRAINT trong DO block 211 (tái tạo FK ON DELETE CASCADE), 17 DELETE trong function/trigger; các body đó được khai báo bởi migration, không đồng nghĩa toàn bộ DELETE đã chạy khi apply. Không tìm thấy TRUNCATE hoặc UPDATE không WHERE trong pending. UPDATE backfill 240:10 có WHERE ở dòng12. ON DELETE trong REFERENCES không được tính nhầm là lệnh DELETE.

## PROTO và release 1

| Ref | PROTO_VERSION |
| --- | --- |
| aa2a0ef4aa271442093135c5bb0f83375d497eb8 | 1 |
| fd821f40 | 1 |
| 1995c3693 (release/rel1-1511) | 1 |

PROTO cả ba bằng 1; điều này không chứng minh tương thích feature/schema. `git show --stat 6f01789e7` chỉ có KNOWLEDGE.md, js/post.js và tests/gfx_post_identity.test.mjs, không đổi server (hotfix-stat.txt). Các ref đều là ancestor của BASE.

release-2 server image must be built from the release-2 cut (server tree differs from release 1 by 61 files)

Diff dùng đúng `git diff --stat 1995c3693 aa2a0ef4aa271442093135c5bb0f83375d497eb8 -- server/ <mọi COPY path ngoài server>`; rel1_diff.txt và rel1_inventory.json lưu command/pathspec đầy đủ, 61 tệp server khác release 1. Ảnh phát hành 2 phải dựng từ cut phát hành 2; không dùng cut web release 1 thay thế chỉ vì PROTO trùng.

## Bảng cờ runtime — chủ dự án quyết định giá trị

| Tên | Default | Endpoint / phạm vi | Giá trị production |
| --- | --- | --- | --- |
| NQ_BOARD_ENABLED | OFF | /v1/nq/board | chưa chọn; chủ quyết định |
| NQ_LOOK_ENABLED | OFF | /v1/nq/look | chưa chọn; chủ quyết định |
| NQ_FLOWERS_ENABLED | OFF | /v1/nq/flowers | chưa chọn; chủ quyết định |
| NQ_CLASSPHOTO_ENABLED | OFF | /v1/nq/classphoto | chưa chọn; chủ quyết định |
| NQ_ID_ENABLED | OFF | /v1/nq/id | chưa chọn; chủ quyết định |
| V2_ENABLED | OFF | /v1/jobs4, /v1/shop4, /v1/fleet, /v1/world/state, /v1/world/buy, /v1/v2/needs (and registered V2 features) | chưa chọn; chủ quyết định |
| HPW_LT4V4 | OFF | /v1/match4v4/history and 4v4 protocol | chưa chọn; chủ quyết định |

HPW_LT4V4 chỉ bật khi chuỗi đúng `1`; các cờ NQ và V2 mặc định OFF. POST /v1/shuttle không có cờ tắt trong nhóm này, luôn cần Bearer + quest3 eligibility, dùng bảng 262; duo source là shuttle_duo. Bộ ON trong smoke là cấu hình kiểm thử được spec yêu cầu, không phải lựa chọn runtime production.

## Kiểm thử và bộ chọn

| Gate | Kết quả | Bằng chứng |
| --- | --- | --- |
| Detached BASE, cùng byte, plain | 2 pass / 2 fail đúng: missing content/v2/economy.json cùng closure, manifest missing; 0 skip | base-final-plain.tap |
| Detached BASE, cùng byte, preload | 2 pass / 2 fail đúng; 0 skip | base-final-preload.tap; base-regression-bytes.json |
| Archive regression trên BASE | đỏ SRVIMG archive missing lib | archive-base-final-red.tap |
| SRVIMG cuối, plain và preload | 4/4 + 4/4, 0 fail/skip | new-final-plain.tap; new-final-preload.tap |
| Named server command (8 tệp) | 110 pass, 0 fail, 2 skip Windows nguyên trạng / 112 | regression.tap |
| tests/v2/v2defr_public.test.mjs | 3/3 plain; cùng 3 ca cũng xanh ở preload | v2-public-plain.tap; new-preload-and-v2.tap |
| ESM syntax mọi JS/MJS thay đổi | đạt node --input-type=module --check < file | syntax.log |

Lệnh named đúng yêu cầu:

```sh
cd server
node --test --test-concurrency=1 test/srvimg_image.test.js test/srvmac.test.js test/ops_static.test.js test/nq15_board.test.js test/nq_classphoto.test.js test/nq_flowers.test.js test/nqod4_look.test.js test/shuttle2.test.js
```

Bộ chọn ban đầu (`--base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json --no-cache`) quyết định FULL: server/test/fixtures/srvimg/closure.mjs được 89 test dùng (> 40).

```text
SELECTOR_FULL_SKIPPED: server/test/fixtures/srvimg/closure.mjs được 89 test dùng (> 40); spec cấm full suite; dùng per-file dependency/name matches + named regressions.
```

per-file-selection.json ghi đủ từng tệp thay đổi, union 109 test. Darwin quarantine được áp theo changed thật để không coi test Linux là một tệp vừa sửa. CLI chính với --files-from mở rộng thành 142/1991 test (không FULL), trong đó một Darwin skip có sẵn; không chạy toàn bộ suite. --base vẫn được truyền theo spec; CLI báo base=files vì --files-from ghi đè detectChanged, còn việc lấy thay đổi gốc dùng đúng BASE ghim.

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json --no-cache
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --files-from "$E/affected-tests.txt" --run --no-cache
```

```text
TEST_SELECT pass=1786 fail=13 files=141 ms=1637895 skip=22
```

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

| Tệp | Candidate | BASE | Phân loại |
| --- | --- | --- | --- |
| tests/entry1_release.test.mjs | 1 fail; AssertionError [ERR_ASSERTION]: include | 1 fail cùng tên/lỗi; base-root-red.tap | base/source: oracle manifest cũ không chấp nhận hai include shuttle/copy.json và match4v4 đã có sẵn |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 fail; prctl): symbol not found | 4 fail cùng tên/lỗi; base-root-red.tap | base/env: Darwin không có Linux prctl |
| tests/v2/i1e_activation.test.mjs | 1 fail; ENOENT: no such file or directory, scandir '/proc' | 1 fail cùng tên/lỗi; base-v2-red.tap | base/env: Darwin không có /proc; cùng processRows:285:13 |
| tests/v2/nx07_migration_scope.test.mjs | 2 fail; NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | 2 fail cùng tên/lỗi; base-v2-red.tap | base/env: NX75 supervisor từ chối Darwin trước khi chạy target |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 fail; real migration 220 startup must be held; NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | 4 fail cùng tên/lỗi; base-nx75-red.tap | base/env: cùng assertion startup chưa được giữ và ba lỗi supervisor Linux từ chối Darwin |
| tests/pages/build_pages.test.mjs | 1 fail; 10650 !== 42648 | 1 fail cùng tên/lỗi; base-pages-red.tap | base/source: cùng asset D_portrait_man_ga.webp 10650 byte khác provenance ghim42648, cùng dòng263:14 |

## Đối chứng lỗi kế thừa và vệ sinh tiến trình

Đối chiếu từng tên ca lỗi và chuỗi chẩn đoán, đồng thời băm các test/helper/source liên quan: candidate và detached BASE giống từng byte. Tổng đã phân loại 13 lỗi, 0 chưa phân loại. base-pristine.json chứng minh đã bỏ các probe SRVIMG của failing-first trước khi chạy các test kế thừa; HEAD vẫn đúng BASE ghim. Không sửa các oracle ngoài phạm vi.

Selector chọn142/1991, loại1 tệp Darwin quarantine và thực chạy141 tệp (mapdata chạy hai mode theo runner). Dòng skip=22 gồm21 skip +1 TODO có sẵn; cancelled=0 trong cả5 nhóm. selector-skips.txt giữ21 ca skip, TODO là ring terrain data stale. Không tải thêm OSM/Pillow/gltfpack để thay đổi môi trường.

Không loại tệp selector vì có mã browser. NX125/NX142 được chạy theo node --test của selector; lane --gpu là opt-in riêng nên không bật. Các launch được khai báo headless:true; selected-browser-modes.json ghi inventory nguồn, không dùng nó để tuyên bố Chromium/GPU đã chạy. Không có phép đo GPU trong SRVIMG.

I1e trên candidate và BASE đều lỗi ENOENT scandir /proc tại processRows:285:13. Hai PID fixture của mỗi lượt còn chờ; đã kiểm live ancestry về shell riêng và cwd trong worktree/E trước từng SIGTERM, ghi owned-tree-*.json và owned-fixture-cleanup.jsonl. Chỉ bốn PID đã xác minh được dọn; không signal theo tên, dòng lệnh, cổng hoặc SHA. Chẩn đoán lỗi gốc được giữ nguyên.

image-ref-integrity.json: 444 pathspec runtime không có khác biệt so với IMG_REF; các thay đổi sau commit ảnh chỉ là test/metadata/report. Docker được kiểm lại bằng docker info với timeout20 s, vẫn lỗi socket không tồn tại (docker-recheck.exit=1, docker-recheck.stderr).

## Ngoài WRITE_SET (cần thiết)

Ngoại lệ công cụ SRVMAC1 được spec cho phép, gồm đúng hai tệp:

| Tệp:dòng | Trước | Sau / lý do |
| --- | --- | --- |
| server/ops/mac/srvmac.mjs:239 | git archive chỉ server/js/content/css/talent.css/assets/talent | thêm lib, tools, assets/ui3/icons.svg; nếu thiếu, các COPY closure mới không có trong archive dù nguồn repo có |
| server/test/srvmac.test.js:118 | chưa có assertion về ba source path mới | thêm một assertion vòng lặp bắt thiếu lib/tools/icon; đỏ trên BASE, xanh sau sửa |

`git diff` của srvmac là thay một dòng archive; test thêm đúng một dòng. Không sửa lib.mjs, smoke.mjs hoặc cơ chế owner gate. Không sửa tools/source_text_context.mjs; chỉ đóng gói nguyên tệp đó do import runtime của validator quà tặng. Incidental census: không có. Không cập nhật oracle ghim hành vi cũ, không nới assertion khác. KNOWLEDGE.md chỉ append mục SRVIMG, 6 dòng.

Thay đổi dự kiến đúng 9 tệp: Dockerfile, Dockerfile.dockerignore, helper closure, test SRVIMG, manifest, báo cáo, KNOWLEDGE, srvmac và test srvmac. E không được commit. Tệp srvmac.test.js vốn CRLF, dòng thêm giữ CRLF; whitespace check dùng core.whitespace=cr-at-eol cho lượt kiểm riêng, không đổi Git config.

## Lệnh điều phối O4–O7 — chưa thực hiện

O4, sau khi Docker sẵn sàng và chốt release-2 cut, dựng/smoke lại; thay ref/tag bằng SHA thực tế. Đây là lệnh BUILD/SMOKE, không bật production:

```sh
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
export DOCKER_CONTEXT=orbstack
RELEASE2_REF='<release-2-cut>'
RELEASE2_SHA=$(git rev-parse "$RELEASE2_REF^{commit}")
RELEASE2_SHORT=${RELEASE2_SHA:0:12}
timeout 2400 node server/ops/mac/srvmac.mjs build --ref "$RELEASE2_SHA" --platform linux/arm64 --json
timeout 3600 node server/ops/mac/srvmac.mjs build --ref "$RELEASE2_SHA" --platform linux/amd64 --save "$HOME/hp-images/phocang-game_${RELEASE2_SHORT}_amd64.tar.gz" --json
node server/ops/mac/srvmac.mjs image-check "hpmac-game:${RELEASE2_SHORT}-arm64" --json
node server/ops/mac/srvmac.mjs image-check "hpmac-game:${RELEASE2_SHORT}-amd64" --json
node server/ops/mac/smoke.mjs --image "hpmac-game:${RELEASE2_SHORT}-arm64" --project hpmac-release2-off --json
node server/ops/mac/smoke.mjs --image "hpmac-game:${RELEASE2_SHORT}-arm64" --project hpmac-release2-on --env NQ_BOARD_ENABLED=true --env NQ_LOOK_ENABLED=true --env NQ_FLOWERS_ENABLED=true --env NQ_CLASSPHOTO_ENABLED=true --env NQ_ID_ENABLED=true --json
```

Các lệnh smoke ngắn trên chỉ kiểm harness health/bots; phải lặp endpoint/image/load hooks trong E với đúng ref/project tương ứng để đóng A1/A3/A4.

O5, **chỉ trên laptop khi chủ duyệt**, backup mã hóa OPS1 và kiểm receipt/verify trước; cấu hình riêng DB_ADMIN_URL_FILE, DB_ROLE_URL_FILE, DB_CA_FILE do chủ giữ, không chuyển vào job/Mac. Supabase provision không có --apply: lệnh không --dry-run chính là ghi DB.

```sh
node server/ops/prod/backup.mjs plan --config "<cấu hình OPS1 riêng của chủ>"
# Chỉ khi chủ duyệt backup thật:
node server/ops/prod/backup.mjs run --config "<cấu hình OPS1 riêng của chủ>"
node server/scripts/supabase-provision.mjs --dry-run
# Chỉ sau khi chủ duyệt kế hoạch pending và backup đã verify:
node server/scripts/supabase-provision.mjs
```

O6, start luôn còn cổng chủ dự án: O1–O3, migration đủ, chỉ một connector, preflight đạt, nguyên văn lời chủ, HPW_SRV_EXECUTE=1. Không chạy các lệnh dưới trong SRVIMG:

```sh
node server/ops/mac/srvmac.mjs preflight --prod --env-file "$HOME/.hp-prod/compose.env" --public https://play.phocang.app --json
node server/ops/mac/srvmac.mjs plan-up --image "hpmac-game:${RELEASE2_SHORT}-arm64" --json
# OWNER_SAID phải là lời chủ thực sự cung cấp cho phiên này, ít nhất 8 ký tự:
HPW_SRV_EXECUTE=1 node server/ops/mac/srvmac.mjs up --execute --owner-said "$OWNER_SAID" --env-file "$HOME/.hp-prod/compose.env" --json
node server/ops/mac/srvmac.mjs health --prod --public https://play.phocang.app --origin https://phocang.app --expect-build "$RELEASE2_SHORT" --expect-proto 1 --json
```

O7, chủ chọn từng giá trị trong bảng cờ bằng editor riêng; điều phối theo O3/O6 và kế hoạch down/up, kiểm build/proto cùng endpoint sau thao tác. Không có lệnh chọn giá trị cờ production trong job:

```sh
"$EDITOR" "$HOME/.hp-prod/runtime.env"
node server/ops/mac/srvmac.mjs plan-down --json
node server/ops/mac/srvmac.mjs plan-up --image "hpmac-game:${RELEASE2_SHORT}-arm64" --json
```

Không suy diễn owner approval từ việc build, smoke, commit hoặc runbook này.

## Tự duyệt A0–A7 và gap còn lại

| Gate | Kết quả | Bằng chứng / giới hạn |
| --- | --- | --- |
| A0 | FAIL | Docker unreachable; 16/16 symbol; thiếu 2 marker log gốc |
| A1 | FAIL (source PASS) | closure.json + archive-audit PASS; image_closure GAP |
| A2 | FAIL | arm64 chưa dựng; amd64 GAP; image-check chưa chạy được |
| A3 | FAIL | a/b bắt buộc chưa boot; c/amd64 GAP; inventory leftovers chưa xác minh |
| A4 | FAIL | load50 chưa chạy, accept=null |
| A5 | PASS (pure reads) | migrations/proto/rel1_diff/flags/public_now đầy đủ |
| A6 | PASS phần thay đổi; lỗi kế thừa đã đối chứng | new tests BASE-red/final-green; named xanh; xem TEST_SELECT và đối chứng |
| A7 | PARTIAL | phạm vi 9 tệp + ngoại lệ SRVMAC1; không có image thật để giữ |

self_review.md ở E chốt từng TASK1–6/A0–A7 bằng command và evidence. Required FAIL chưa giải quyết cấm GO; kết luận giữ NO-GO vì Docker unreachable, không vì chờ slot hoặc lỗi base/env.

## Bảng closure đầy đủ

| Path ngoài server/ | Reader đầu tiên | Trước (COPY + whitelist) | Sau (COPY + whitelist) |
| --- | --- | --- | --- |
| assets/ui3/icons.svg | server/src/game/v2/npc_gift.js:36 | THIẾU | có |
| content/match4v4/quick.json | server/src/game/match4v4/index.js:30 | THIẾU | có |
| content/nq/board_templates.json | server/src/api/nq_board.js:13 | có | có |
| content/nq/name_policy.json | server/src/api/nq_id_rules.js:8 | có | có |
| content/nq/wall_seed.json | js/nq/tex/wall_tex.js:1 | có | có |
| content/talent/group/catalog.js | server/src/game/talent/group/index.js:3 | có | có |
| content/tour/stamps.json | server/src/api/tour_stamps.js:6 | có | có |
| content/v2/collectibles/kite_policy.json | server/src/api/kite_feats.js:15 | THIẾU | có |
| content/v2/collectibles/kite_rewards.json | server/src/game/kite_feats.js:12 | THIẾU | có |
| content/v2/economy.json | server/src/game/quest3_store.js:45 | THIẾU | có |
| content/v2/events.json | server/src/game/quest3_world.js:27 | THIẾU | có |
| content/v2/fleet_running.json | server/src/game/fleet.js:16 | THIẾU | có |
| content/v2/fleet.json | server/src/game/shop4.js:29 | THIẾU | có |
| content/v2/foods.json | server/src/api/needs.js:19 | THIẾU | có |
| content/v2/furniture.json | server/src/game/homes.js:13 | THIẾU | có |
| content/v2/gifts.json | server/src/game/v2/npc_gift.js:31 | THIẾU | có |
| content/v2/gifts.schema.json | tools/v2/check_gifts.mjs:8 | THIẾU | có |
| content/v2/houses.json | server/src/game/homes.js:13 | THIẾU | có |
| content/v2/jobs_food_talk.json | server/src/game/v2/integration/providers.js:11 | THIẾU | có |
| content/v2/jobs_food.json | server/src/game/v2/venues.js:8 | THIẾU | có |
| content/v2/jobs_service.json | js/shared/v2/jobs/service/fishing.js:9 | THIẾU | có |
| content/v2/jobs_transport.json | server/src/game/v2/integration/jobs.js:13 | THIẾU | có |
| content/v2/jobs.json | server/src/game/v2/venues.js:8 | THIẾU | có |
| content/v2/needs.json | server/src/api/needs.js:19 | THIẾU | có |
| content/v2/npc_index.json | server/src/game/quest3_world.js:27 | THIẾU | có |
| content/v2/npc_vendors.json | server/src/api/world_v2.js:29 | THIẾU | có |
| content/v2/npc/n01_linh.json | content/v2/npc_index.json:807 | THIẾU | có |
| content/v2/npc/n02_chi_thao.json | content/v2/npc_index.json:1591 | THIẾU | có |
| content/v2/npc/n03_bac_truc.json | content/v2/npc_index.json:2381 | THIẾU | có |
| content/v2/npc/n04_chi_mai.json | content/v2/npc_index.json:3191 | THIẾU | có |
| content/v2/npc/n05_co_ba.json | content/v2/npc_index.json:4001 | THIẾU | có |
| content/v2/npc/n06_anh_phuc.json | content/v2/npc_index.json:4791 | THIẾU | có |
| content/v2/npc/n07_bac_toan.json | content/v2/npc_index.json:5575 | THIẾU | có |
| content/v2/npc/n08_minh.json | content/v2/npc_index.json:6365 | THIẾU | có |
| content/v2/npc/n09_co_nu.json | content/v2/npc_index.json:7181 | THIẾU | có |
| content/v2/npc/n10_bac_tu.json | content/v2/npc_index.json:7965 | THIẾU | có |
| content/v2/npc/n11_bac_nghiem.json | content/v2/npc_index.json:8775 | THIẾU | có |
| content/v2/npc/n12_chi_hong.json | content/v2/npc_index.json:9565 | THIẾU | có |
| content/v2/npc/n13_anh_quang.json | content/v2/npc_index.json:10366 | THIẾU | có |
| content/v2/npc/n14_co_dieu.json | content/v2/npc_index.json:11167 | THIẾU | có |
| content/v2/npc/n15_ong_son.json | content/v2/npc_index.json:11955 | THIẾU | có |
| content/v2/npc/n16_hieu.json | content/v2/npc_index.json:12730 | THIẾU | có |
| content/v2/npc/n17_chi_lan.json | content/v2/npc_index.json:13505 | THIẾU | có |
| content/v2/npc/n18_chu_tam.json | content/v2/npc_index.json:14280 | THIẾU | có |
| content/v2/npc/n19_vy.json | content/v2/npc_index.json:15068 | THIẾU | có |
| content/v2/npc/n20_ba_quynh.json | content/v2/npc_index.json:15843 | THIẾU | có |
| content/v2/npc/n21_chi_yen.json | content/v2/npc_index.json:16608 | THIẾU | có |
| content/v2/npc/n22_chu_loc.json | content/v2/npc_index.json:17421 | THIẾU | có |
| content/v2/npc/n23_co_thoa.json | content/v2/npc_index.json:18209 | THIẾU | có |
| content/v2/npc/n24_co_ngan.json | content/v2/npc_index.json:19001 | THIẾU | có |
| content/v2/npc/n25_bao.json | content/v2/npc_index.json:19808 | THIẾU | có |
| content/v2/npc/n26_di_hanh.json | content/v2/npc_index.json:20587 | THIẾU | có |
| content/v2/npc/n27_chu_dung.json | content/v2/npc_index.json:21366 | THIẾU | có |
| content/v2/npc/n28_chi_nga.json | content/v2/npc_index.json:22158 | THIẾU | có |
| content/v2/npc/n29_ong_mui.json | content/v2/npc_index.json:22965 | THIẾU | có |
| content/v2/npc/n30_thu.json | content/v2/npc_index.json:23758 | THIẾU | có |
| content/v2/npc/n31_bac_hai.json | content/v2/npc_index.json:24537 | THIẾU | có |
| content/v2/npc/n32_anh_cuong.json | content/v2/npc_index.json:25316 | THIẾU | có |
| content/v2/npc/n33_co_hoa.json | content/v2/npc_index.json:26100 | THIẾU | có |
| content/v2/npc/n34_tien.json | content/v2/npc_index.json:26894 | THIẾU | có |
| content/v2/npc/n35_ba_lieu.json | content/v2/npc_index.json:27672 | THIẾU | có |
| content/v2/npc/n36_chu_phong.json | content/v2/npc_index.json:28450 | THIẾU | có |
| content/v2/npc/n37_ong_khai.json | content/v2/npc_index.json:29244 | THIẾU | có |
| content/v2/npc/n38_ngoc.json | content/v2/npc_index.json:30037 | THIẾU | có |
| content/v2/npc/n39_chu_tho.json | content/v2/npc_index.json:30815 | THIẾU | có |
| content/v2/npc/n40_ba_nam.json | content/v2/npc_index.json:31602 | THIẾU | có |
| content/v2/npc/n41_co_man.json | content/v2/npc_index.json:32423 | THIẾU | có |
| content/v2/npc/n42_anh_hien.json | content/v2/npc_index.json:33218 | THIẾU | có |
| content/v2/npc/n43_chi_binh.json | content/v2/npc_index.json:34013 | THIẾU | có |
| content/v2/npc/n44_chu_lam.json | content/v2/npc_index.json:34809 | THIẾU | có |
| content/v2/npc/n45_anh_dat.json | content/v2/npc_index.json:35618 | THIẾU | có |
| content/v2/npc/n46_chi_hue.json | content/v2/npc_index.json:36426 | THIẾU | có |
| content/v2/npc/n47_kien.json | content/v2/npc_index.json:37234 | THIẾU | có |
| content/v2/npc/n48_co_oanh.json | content/v2/npc_index.json:38042 | THIẾU | có |
| content/v2/npc/n49_ong_luan.json | content/v2/npc_index.json:38836 | THIẾU | có |
| content/v2/npc/n50_xuan.json | content/v2/npc_index.json:39673 | THIẾU | có |
| content/v2/npc/n51_chu_thang.json | content/v2/npc_index.json:40491 | THIẾU | có |
| content/v2/npc/n52_bac_bay.json | content/v2/npc_index.json:41308 | THIẾU | có |
| content/v2/npc/n53_anh_manh.json | content/v2/npc_index.json:42089 | THIẾU | có |
| content/v2/npc/n54_chi_trang.json | content/v2/npc_index.json:42897 | THIẾU | có |
| content/v2/npc/n55_anh_vinh.json | content/v2/npc_index.json:43691 | THIẾU | có |
| content/v2/npc/n56_chi_duyen.json | content/v2/npc_index.json:44472 | THIẾU | có |
| content/v2/npc/n57_tung.json | content/v2/npc_index.json:45253 | THIẾU | có |
| content/v2/npc/n58_co_bich.json | content/v2/npc_index.json:46040 | THIẾU | có |
| content/v2/npc/n59_ong_long.json | content/v2/npc_index.json:46877 | THIẾU | có |
| content/v2/npc/n60_sang.json | content/v2/npc_index.json:47700 | THIẾU | có |
| content/v2/npc/n61_co_kim.json | content/v2/npc_index.json:48508 | THIẾU | có |
| content/v2/npc/n62_ong_nam_dinh.json | content/v2/npc_index.json:49298 | THIẾU | có |
| content/v2/npc/n63_ha.json | content/v2/npc_index.json:50100 | THIẾU | có |
| content/v2/npc/n64_bac_bang.json | content/v2/npc_index.json:50874 | THIẾU | có |
| content/v2/npc/n65_my.json | content/v2/npc_index.json:51718 | THIẾU | có |
| content/v2/npc/n66_anh_quoc.json | content/v2/npc_index.json:52506 | THIẾU | có |
| content/v2/npc/n67_chi_tra.json | content/v2/npc_index.json:53350 | THIẾU | có |
| content/v2/npc/n68_hung.json | content/v2/npc_index.json:54182 | THIẾU | có |
| content/v2/npc/n69_ba_sen.json | content/v2/npc_index.json:55014 | THIẾU | có |
| content/v2/npc/n70_cu_thinh.json | content/v2/npc_index.json:55874 | THIẾU | có |
| content/v2/npc/n71_chi_phuong.json | content/v2/npc_index.json:56718 | THIẾU | có |
| content/v2/npc/n72_hoang.json | content/v2/npc_index.json:57523 | THIẾU | có |
| content/v2/npc/n73_ong_trung.json | content/v2/npc_index.json:58311 | THIẾU | có |
| content/v2/npc/n74_hau.json | content/v2/npc_index.json:59099 | THIẾU | có |
| content/v2/npc/n75_co_dao.json | content/v2/npc_index.json:59931 | THIẾU | có |
| content/v2/npc/n76_khang.json | content/v2/npc_index.json:60789 | THIẾU | có |
| content/v2/npc/n77_chi_loan.json | content/v2/npc_index.json:61577 | THIẾU | có |
| content/v2/npc/n78_tri.json | content/v2/npc_index.json:62365 | THIẾU | có |
| content/v2/npc/n79_ong_bon.json | content/v2/npc_index.json:63209 | THIẾU | có |
| content/v2/npc/n80_khoa.json | content/v2/npc_index.json:63997 | THIẾU | có |
| content/v2/npc80/anchors.json | server/src/game/quest3_world.js:27 | THIẾU | có |
| content/v2/npc80/paths.json | server/src/game/quest3_world.js:27 | THIẾU | có |
| content/v2/objects.json | server/src/game/v2/features/street_help.js:10 | THIẾU | có |
| content/v2/origin/origins.json | server/src/game/origin.js:25 | THIẾU | có |
| content/v2/origin/story_files.json | server/src/game/origin.js:25 | THIẾU | có |
| content/v2/places.json | server/src/game/shop4.js:29 | THIẾU | có |
| content/v2/ranks.json | server/src/game/origin.js:25 | THIẾU | có |
| content/v2/recipes.json | server/src/game/v2/integration/providers.js:11 | THIẾU | có |
| content/v2/shop_world.json | server/src/game/v2/shop_world.js:25 | THIẾU | có |
| content/v2/shops.json | server/src/game/shop4.js:29 | THIẾU | có |
| content/v2/side/s_n02_chi_thao.json | content/v2/origin/story_files.json:19 | THIẾU | có |
| content/v2/side/s_n04_chi_mai.json | content/v2/origin/story_files.json:20 | THIẾU | có |
| content/v2/side/s_n05_co_ba.json | content/v2/origin/story_files.json:21 | THIẾU | có |
| content/v2/side/s_n07_bac_toan.json | content/v2/origin/story_files.json:22 | THIẾU | có |
| content/v2/side/s_n10_bac_tu.json | content/v2/origin/story_files.json:23 | THIẾU | có |
| content/v2/side/s_n11_bac_nghiem.json | content/v2/origin/story_files.json:24 | THIẾU | có |
| content/v2/side/s_n15_ong_son.json | content/v2/origin/story_files.json:25 | THIẾU | có |
| content/v2/side/s_n16_hieu.json | content/v2/origin/story_files.json:26 | THIẾU | có |
| content/v2/side/s_n19_vy.json | content/v2/origin/story_files.json:27 | THIẾU | có |
| content/v2/side/s_n20_ba_quynh.json | content/v2/origin/story_files.json:28 | THIẾU | có |
| content/v2/side/s_n21_chi_yen.json | content/v2/origin/story_files.json:29 | THIẾU | có |
| content/v2/side/s_n23_co_thoa.json | content/v2/origin/story_files.json:30 | THIẾU | có |
| content/v2/side/s_n25_bao.json | content/v2/origin/story_files.json:31 | THIẾU | có |
| content/v2/side/s_n29_ong_mui.json | content/v2/origin/story_files.json:32 | THIẾU | có |
| content/v2/side/s_n30_thu.json | content/v2/origin/story_files.json:33 | THIẾU | có |
| content/v2/side/s_n31_bac_hai.json | content/v2/origin/story_files.json:34 | THIẾU | có |
| content/v2/side/s_n33_co_hoa.json | content/v2/origin/story_files.json:35 | THIẾU | có |
| content/v2/side/s_n36_chu_phong.json | content/v2/origin/story_files.json:36 | THIẾU | có |
| content/v2/side/s_n37_ong_khai.json | content/v2/origin/story_files.json:37 | THIẾU | có |
| content/v2/side/s_n38_ngoc.json | content/v2/origin/story_files.json:38 | THIẾU | có |
| content/v2/side/s_n45_anh_dat.json | content/v2/origin/story_files.json:39 | THIẾU | có |
| content/v2/side/s_n46_chi_hue.json | content/v2/origin/story_files.json:40 | THIẾU | có |
| content/v2/side/s_n47_kien.json | content/v2/origin/story_files.json:41 | THIẾU | có |
| content/v2/side/s_n49_ong_luan.json | content/v2/origin/story_files.json:42 | THIẾU | có |
| content/v2/side/s_n50_xuan.json | content/v2/origin/story_files.json:43 | THIẾU | có |
| content/v2/side/s_n52_bac_bay.json | content/v2/origin/story_files.json:44 | THIẾU | có |
| content/v2/side/s_n54_chi_trang.json | content/v2/origin/story_files.json:45 | THIẾU | có |
| content/v2/side/s_n56_chi_duyen.json | content/v2/origin/story_files.json:46 | THIẾU | có |
| content/v2/side/s_n59_ong_long.json | content/v2/origin/story_files.json:47 | THIẾU | có |
| content/v2/side/s_n60_sang.json | content/v2/origin/story_files.json:48 | THIẾU | có |
| content/v2/side/s_n61_co_kim.json | content/v2/origin/story_files.json:49 | THIẾU | có |
| content/v2/side/s_n62_ong_nam_dinh.json | content/v2/origin/story_files.json:50 | THIẾU | có |
| content/v2/side/s_n63_ha.json | content/v2/origin/story_files.json:51 | THIẾU | có |
| content/v2/side/s_n69_ba_sen.json | content/v2/origin/story_files.json:52 | THIẾU | có |
| content/v2/side/s_n70_cu_thinh.json | content/v2/origin/story_files.json:53 | THIẾU | có |
| content/v2/side/s_n71_chi_phuong.json | content/v2/origin/story_files.json:54 | THIẾU | có |
| content/v2/side/s_n73_ong_trung.json | content/v2/origin/story_files.json:55 | THIẾU | có |
| content/v2/side/s_n74_hau.json | content/v2/origin/story_files.json:56 | THIẾU | có |
| content/v2/side/s_n79_ong_bon.json | content/v2/origin/story_files.json:57 | THIẾU | có |
| content/v2/side/s_n80_khoa.json | content/v2/origin/story_files.json:58 | THIẾU | có |
| content/v2/so_index.json | server/src/game/jobs4/service.js:16 | THIẾU | có |
| content/v2/so/am_thuc.json | server/src/game/v2/features/svc_tour.js:17 | THIẾU | có |
| content/v2/so/chuyen_cu.json | server/src/game/v2/features/svc_tour.js:17 | THIẾU | có |
| content/v2/so/cong_trinh.json | server/src/game/v2/features/svc_tour.js:17 | THIẾU | có |
| content/v2/so16/art.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/flowers.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/frames.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/kites_extra.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/layout.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/missions_src.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/overlay.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/rewards.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/so16/rows.json | server/src/game/so.js:16 | THIẾU | có |
| content/v2/story/ch0_bep_que.json | content/v2/origin/story_files.json:9 | THIẾU | có |
| content/v2/story/ch0_dan_chai.json | content/v2/origin/story_files.json:6 | THIẾU | có |
| content/v2/story/ch0_sinh_vien.json | content/v2/origin/story_files.json:5 | THIẾU | có |
| content/v2/story/ch0_tai_xe.json | content/v2/origin/story_files.json:10 | THIẾU | có |
| content/v2/story/ch0_tho_cang.json | content/v2/origin/story_files.json:8 | THIẾU | có |
| content/v2/story/ch0_van_phong.json | content/v2/origin/story_files.json:7 | THIẾU | có |
| content/v2/story/ch1.json | content/v2/origin/story_files.json:11 | THIẾU | có |
| content/v2/story/ch2.json | content/v2/origin/story_files.json:12 | THIẾU | có |
| content/v2/story/ch3.json | content/v2/origin/story_files.json:13 | THIẾU | có |
| content/v2/story/ch4.json | content/v2/origin/story_files.json:14 | THIẾU | có |
| content/v2/story/ch5.json | content/v2/origin/story_files.json:15 | THIẾU | có |
| content/v2/story/ch6.json | content/v2/origin/story_files.json:16 | THIẾU | có |
| content/v2/street_help.json | server/src/game/v2/features/street_help.js:10 | THIẾU | có |
| content/v2/tasks/viec_pho_K1.json | content/v2/origin/story_files.json:61 | THIẾU | có |
| content/v2/tasks/viec_pho_K2.json | content/v2/origin/story_files.json:62 | THIẾU | có |
| content/v2/tasks/viec_pho_K3.json | content/v2/origin/story_files.json:63 | THIẾU | có |
| content/v2/tasks/viec_pho_K4.json | content/v2/origin/story_files.json:64 | THIẾU | có |
| content/v2/tasks/viec_pho_K5.json | content/v2/origin/story_files.json:65 | THIẾU | có |
| content/v2/tasks/viec_pho_K6.json | content/v2/origin/story_files.json:66 | THIẾU | có |
| content/v2/tasks/viec_pho_K7.json | content/v2/origin/story_files.json:67 | THIẾU | có |
| content/v2/tasks/viec_pho_K8.json | content/v2/origin/story_files.json:68 | THIẾU | có |
| content/v2/transit_geo.json | server/src/game/v2/features/street_help.js:10 | THIẾU | có |
| content/v2/transit.json | server/src/api/world_v2.js:25 | THIẾU | có |
| content/v2/world_copy.json | server/src/game/v2/features/street_help.js:10 | THIẾU | có |
| content/v2/world_v2.json | server/src/game/quest3_world.js:27 | THIẾU | có |
| js/brands.js | js/shared/textfilter.js:45 | có | có |
| js/bridges.js | server/src/game/v2/shop_world.js:33 | THIẾU | có |
| js/buildings_data.js | js/shared/footprints.js:5 | có | có |
| js/buildings_real.js | server/src/main.js:20 | có | có |
| js/coach/catalog.js | server/src/game/resident.js:2 | có | có |
| js/coach/progress.js | server/src/game/resident.js:1 | có | có |
| js/game_time.js | server/src/game/worldclock.js:11 | có | có |
| js/hobby/kite_pose.js | js/shared/v2/collectibles/kite_feats.js:3 | THIẾU | có |
| js/hobby/kite_sim.js | js/shared/v2/collectibles/kite_feats.js:2 | THIẾU | có |
| js/i18n_weather.js | js/weather.js:5 | có | có |
| js/interior/special/data_chosat.js | js/shared/v2/world/shop_catalog.js:5 | THIẾU | có |
| js/interior/special/data_nhahat.js | js/interior/special/layout.js:3 | THIẾU | có |
| js/interior/special/layout.js | server/src/game/v2/shop_world.js:9 | THIẾU | có |
| js/interior/special/places.js | server/src/game/v2/shop_world.js:10 | THIẾU | có |
| js/landmark_polys.js | server/src/main.js:21 | có | có |
| js/mapdata.js | server/src/game/quest3_world.js:9 | có | có |
| js/nq/board/rules.js | server/src/api/nq_board.js:9 | có | có |
| js/nq/site.js | server/src/api/nq_classphoto.js:6 | có | có |
| js/nq/tex/wall_tex.js | js/nq/wall/wall.js:5 | có | có |
| js/nq/wall/wall.js | server/src/api/nq_board.js:10 | có | có |
| js/onboarding3.js | js/shared/quest3.js:7 | có | có |
| js/passport3_core.js | js/passport3.js:1 | có | có |
| js/passport3.js | server/src/game/quest3_engine.js:6 | có | có |
| js/quest_mapbridge.js | server/src/game/quest3_world.js:3 | có | có |
| js/quest3_adapters.js | js/onboarding3.js:23 | có | có |
| js/rbdata.js | js/shared/interior.js:2 | có | có |
| js/roadgraph.js | server/src/game/v2/shop_world.js:15 | THIẾU | có |
| js/roadmarks.js | server/src/game/v2/shop_world.js:13 | THIẾU | có |
| js/roadnet.js | server/src/game/v2/shop_world.js:16 | THIẾU | có |
| js/shared/address_street_names.js | js/shared/textfilter.js:46 | có | có |
| js/shared/badges.js | server/src/api/badges.js:17 | có | có |
| js/shared/benches.js | server/src/api/life.js:5 | có | có |
| js/shared/board_text.js | js/nq/board/rules.js:1 | có | có |
| js/shared/channels.js | server/src/game/gateway.js:39 | có | có |
| js/shared/clock.js | server/src/main.js:16 | có | có |
| js/shared/club_headquarters.js | server/src/game/club_headquarters.js:3 | có | có |
| js/shared/club_tournament.js | server/src/game/club_tournaments.js:2 | có | có |
| js/shared/club.js | server/src/api/talents.js:1 | có | có |
| js/shared/codec.js | server/src/game/aoi.js:9 | có | có |
| js/shared/constants.js | server/src/main.js:18 | có | có |
| js/shared/content4.js | server/src/game/quest3_engine.js:11 | có | có |
| js/shared/economy.js | server/src/social/appearance.js:6 | có | có |
| js/shared/emotes.js | server/src/social/emote.js:23 | có | có |
| js/shared/entry-name.js | server/src/api/supabase.js:7 | có | có |
| js/shared/fish_spots.js | js/shared/life2.js:25 | có | có |
| js/shared/footprints.js | server/src/main.js:19 | có | có |
| js/shared/gear_shops.js | js/shared/life2.js:2 | có | có |
| js/shared/grid.js | server/src/game/aoi.js:10 | có | có |
| js/shared/home.js | server/src/game/homes.js:1 | có | có |
| js/shared/interior.js | server/src/game/interiors.js:1 | có | có |
| js/shared/jobs3.js | server/src/game/jobs3.js:3 | có | có |
| js/shared/kite_spots.js | server/src/game/life2.js:7 | có | có |
| js/shared/kite.js | server/src/game/life2.js:7 | có | có |
| js/shared/life.js | server/src/game/life.js:1 | có | có |
| js/shared/life2_gear.js | js/shared/life2.js:1 | có | có |
| js/shared/life2.js | server/src/game/life2.js:3 | có | có |
| js/shared/match4v4/autotap.js | server/src/game/match4v4/runtime.js:7 | có | có |
| js/shared/match4v4/consts.js | server/src/game/match4v4/index.js:16 | có | có |
| js/shared/match4v4/engine.js | server/src/game/match4v4/runtime.js:3 | có | có |
| js/shared/match4v4/field.js | server/src/game/match4v4/index.js:17 | có | có |
| js/shared/match4v4/npc.js | js/shared/match4v4/tug.js:3 | có | có |
| js/shared/match4v4/rng.js | js/shared/match4v4/tug.js:2 | có | có |
| js/shared/match4v4/tug.js | server/src/game/match4v4/modes/tug.js:1 | có | có |
| js/shared/match4v4/wire.js | server/src/game/match4v4/runtime.js:6 | có | có |
| js/shared/move.js | js/shared/footprints.js:8 | có | có |
| js/shared/n1.js | server/src/game/gateway.js:1 | có | có |
| js/shared/nq_look_wire.js | server/src/api/nq_look.js:6 | có | có |
| js/shared/nq_looks.js | js/shared/nq_look_wire.js:2 | có | có |
| js/shared/person_name.js | server/src/api/nq_id.js:8 | có | có |
| js/shared/policy.js | server/src/api/supabase.js:8 | có | có |
| js/shared/protocol.js | server/src/main.js:17 | có | có |
| js/shared/quan.js | server/src/game/quan.js:2 | có | có |
| js/shared/quant.js | js/shared/codec.js:46 | có | có |
| js/shared/quest3_catalog.js | server/src/game/quest3_world.js:11 | có | có |
| js/shared/quest3.js | server/src/game/quest3_store.js:3 | có | có |
| js/shared/quickchat.js | server/src/chat/index.js:34 | có | có |
| js/shared/roleplay.js | server/src/game/persist.js:14 | có | có |
| js/shared/safety.js | server/src/game/playtime.js:27 | có | có |
| js/shared/school_year.js | server/src/api/nq_flowers.js:6 | có | có |
| js/shared/shop4_food_data.js | js/shared/shop4_room.js:1 | có | có |
| js/shared/shop4_retail_data.js | js/shared/shop4_room.js:3 | có | có |
| js/shared/shop4_room.js | server/src/game/interiors.js:9 | có | có |
| js/shared/shop4_service_data.js | js/shared/shop4_room.js:2 | có | có |
| js/shared/shuttle_flight.js | js/shared/life.js:2 | có | có |
| js/shared/shuttle_judge.js | js/shared/shuttle_sim.js:2 | có | có |
| js/shared/shuttle_levels.js | server/src/game/shuttle2.js:4 | có | có |
| js/shared/shuttle_rewards.js | server/src/game/shuttle2.js:7 | có | có |
| js/shared/shuttle_score.js | server/src/game/shuttle2.js:6 | có | có |
| js/shared/shuttle_sim.js | server/src/game/shuttle2.js:5 | có | có |
| js/shared/shuttle_skins.js | server/src/game/shuttle2_ext_c.js:1 | có | có |
| js/shared/spawns.js | js/shared/footprints.js:7 | có | có |
| js/shared/stand_zones.js | js/shared/move.js:54 | có | có |
| js/shared/story2.js | server/src/game/quest3_world.js:4 | có | có |
| js/shared/story3.js | server/src/game/quest3_engine.js:8 | có | có |
| js/shared/story30.js | server/src/game/tutorial3_ride.js:3 | có | có |
| js/shared/talent/branches-a.js | server/src/api/talents.js:27 | có | có |
| js/shared/talent/branches-b.js | server/src/api/talents.js:28 | có | có |
| js/shared/talent/core.js | server/src/api/talents.js:10 | có | có |
| js/shared/talent/text.js | server/src/game/talent/core.js:1 | có | có |
| js/shared/talent/v2.js | server/src/api/talents.js:19 | có | có |
| js/shared/textfilter.js | server/src/chat/index.js:33 | có | có |
| js/shared/tour_anchors.js | server/src/game/quest3_world.js:6 | có | có |
| js/shared/tour_rides.js | server/src/game/tutorial3_ride.js:4 | có | có |
| js/shared/tour_steps.js | server/src/game/quest3_world.js:5 | có | có |
| js/shared/trust.js | server/src/game/session.js:25 | có | có |
| js/shared/tutorial3_practice.js | server/src/game/tutorial3_world.js:2 | có | có |
| js/shared/ui_text.js | js/nq/wall/wall.js:2 | có | có |
| js/shared/v2/bus_events.js | js/shared/v2/push_wire.js:2 | có | có |
| js/shared/v2/clock.js | server/src/game/worldclock.js:10 | có | có |
| js/shared/v2/collectibles/ids.js | js/shared/v2/bus_events.js:3 | có | có |
| js/shared/v2/collectibles/kite_feats.js | server/src/game/kite_feats.js:10 | có | có |
| js/shared/v2/collectibles/proof.js | server/src/game/kite_feats.js:8 | có | có |
| js/shared/v2/collectibles/rare_items.js | server/src/game/rare_items.js:3 | có | có |
| js/shared/v2/cups/rules.js | server/src/game/club_cups.js:7 | có | có |
| js/shared/v2/econ.js | server/src/game/quest3_store.js:5 | có | có |
| js/shared/v2/events.js | js/shared/v2/world/street.js:2 | có | có |
| js/shared/v2/fleet.js | server/src/game/v2/service_repair.js:3 | có | có |
| js/shared/v2/goals.js | server/src/game/v2/goals.js:1 | có | có |
| js/shared/v2/ids.js | server/src/game/quest3_store.js:6 | có | có |
| js/shared/v2/index.js | js/shared/v2/world/shop_catalog.js:1 | có | có |
| js/shared/v2/jobs_api.js | js/shared/v2/jobs/host.js:1 | có | có |
| js/shared/v2/jobs/food/authority.js | server/src/game/v2/integration/providers.js:7 | có | có |
| js/shared/v2/jobs/food/banh_da_cua.js | js/shared/v2/jobs/food/index.js:4 | có | có |
| js/shared/v2/jobs/food/banh_mi_que.js | js/shared/v2/jobs/food/index.js:5 | có | có |
| js/shared/v2/jobs/food/ca_phe.js | js/shared/v2/jobs/food/index.js:7 | có | có |
| js/shared/v2/jobs/food/catalog.js | server/src/game/v2/integration/providers.js:4 | có | có |
| js/shared/v2/jobs/food/common.js | js/shared/v2/jobs/food/counter.js:5 | có | có |
| js/shared/v2/jobs/food/counter.js | server/src/game/v2/integration/providers.js:6 | có | có |
| js/shared/v2/jobs/food/index.js | server/src/game/v2/integration/providers.js:5 | có | có |
| js/shared/v2/jobs/food/nem_cua_be.js | js/shared/v2/jobs/food/index.js:6 | có | có |
| js/shared/v2/jobs/food/phu_bep.js | js/shared/v2/jobs/food/index.js:2 | có | có |
| js/shared/v2/jobs/food/recipes.js | js/shared/v2/jobs/food/counter.js:6 | có | có |
| js/shared/v2/jobs/food/tra_da.js | js/shared/v2/jobs/food/index.js:3 | có | có |
| js/shared/v2/jobs/host.js | server/src/game/v2/features/svc_photo.js:3 | có | có |
| js/shared/v2/jobs/port/common.js | js/shared/v2/jobs/port/ship_shift.js:6 | có | có |
| js/shared/v2/jobs/port/crane_physics.js | js/shared/v2/jobs/port/ship_shift.js:8 | có | có |
| js/shared/v2/jobs/port/crane.js | js/shared/v2/jobs/port/ship_shift.js:7 | có | có |
| js/shared/v2/jobs/port/design.js | server/src/game/jobs4/port.js:6 | có | có |
| js/shared/v2/jobs/port/index.js | server/src/game/v2/integration/jobs.js:3 | có | có |
| js/shared/v2/jobs/port/pilot_physics.js | js/shared/v2/jobs/port/pilot.js:6 | có | có |
| js/shared/v2/jobs/port/pilot.js | js/shared/v2/jobs/port/index.js:4 | có | có |
| js/shared/v2/jobs/port/ship_settle.js | server/src/game/jobs4/port.js:5 | có | có |
| js/shared/v2/jobs/port/ship_shift.js | server/src/game/jobs4/port.js:4 | có | có |
| js/shared/v2/jobs/port/stevedore.js | js/shared/v2/jobs/port/ship_shift.js:9 | có | có |
| js/shared/v2/jobs/port/truck_physics.js | js/shared/v2/jobs/port/ship_shift.js:10 | có | có |
| js/shared/v2/jobs/port/weld_physics.js | js/shared/v2/jobs/port/welder.js:5 | có | có |
| js/shared/v2/jobs/port/welder.js | js/shared/v2/jobs/port/index.js:5 | có | có |
| js/shared/v2/jobs/rank.js | server/src/game/v2/story_facts.js:2 | có | có |
| js/shared/v2/jobs/score_util.js | server/src/game/shop4.js:18 | có | có |
| js/shared/v2/jobs/service/common.js | js/shared/v2/jobs/service/mechanic.js:4 | có | có |
| js/shared/v2/jobs/service/design.js | server/src/game/jobs4/service.js:12 | có | có |
| js/shared/v2/jobs/service/fish_catch.js | server/src/game/jobs4/service.js:14 | có | có |
| js/shared/v2/jobs/service/fishing.js | server/src/game/jobs4/service.js:13 | có | có |
| js/shared/v2/jobs/service/guide.js | server/src/game/jobs4/service_tour.js:8 | có | có |
| js/shared/v2/jobs/service/index.js | server/src/game/v2/integration/jobs.js:4 | có | có |
| js/shared/v2/jobs/service/market_sim.js | js/shared/v2/jobs/service/market.js:5 | có | có |
| js/shared/v2/jobs/service/market.js | js/shared/v2/jobs/service/index.js:5 | có | có |
| js/shared/v2/jobs/service/mechanic.js | server/src/game/v2/features/svc_repair.js:3 | có | có |
| js/shared/v2/jobs/service/musician.js | js/shared/v2/jobs/service/index.js:1 | có | có |
| js/shared/v2/jobs/service/photo_geom.js | server/src/game/v2/service_photo.js:10 | có | có |
| js/shared/v2/jobs/service/photo.js | server/src/game/jobs4/service_tour.js:9 | có | có |
| js/shared/v2/jobs/service/rhythm.js | js/shared/v2/jobs/service/fishing.js:8 | có | có |
| js/shared/v2/jobs/service/tour_sim.js | server/src/game/v2/service_tour_g11.js:5 | có | có |
| js/shared/v2/jobs/transport/common.js | js/shared/v2/jobs/transport/index.js:8 | có | có |
| js/shared/v2/jobs/transport/congestion.js | server/src/game/jobs4/transport.js:5 | có | có |
| js/shared/v2/jobs/transport/giao_hang.js | js/shared/v2/jobs/transport/index.js:5 | có | có |
| js/shared/v2/jobs/transport/index.js | server/src/game/jobs4/transport.js:2 | có | có |
| js/shared/v2/jobs/transport/route.js | server/src/game/jobs4/transport.js:3 | có | có |
| js/shared/v2/jobs/transport/taxi.js | js/shared/v2/jobs/transport/index.js:4 | có | có |
| js/shared/v2/jobs/transport/trailer.js | js/shared/v2/jobs/port/truck_physics.js:3 | có | có |
| js/shared/v2/jobs/transport/xe_om.js | js/shared/v2/jobs/transport/index.js:3 | có | có |
| js/shared/v2/jobs/transport/xe_tai.js | js/shared/v2/jobs/transport/index.js:6 | có | có |
| js/shared/v2/jobs/venues.js | server/src/game/v2/venues.js:2 | có | có |
| js/shared/v2/jobs/weather_ctx.js | js/shared/v2/needs.js:3 | có | có |
| js/shared/v2/needs.js | server/src/game/v2/food_proofs.js:8 | có | có |
| js/shared/v2/needs/daily_costs.js | server/src/api/needs.js:8 | có | có |
| js/shared/v2/npc_schedule.js | js/shared/v2/story/npc_targets.js:1 | có | có |
| js/shared/v2/npc.js | js/shared/v2/story/convert.js:2 | có | có |
| js/shared/v2/npc80/convert.js | server/src/game/quest3_world.js:16 | có | có |
| js/shared/v2/npc80/rel.js | server/src/game/v2/story_facts.js:4 | có | có |
| js/shared/v2/npc80/shelter.js | server/src/game/quest3_world.js:17 | có | có |
| js/shared/v2/npc80/tri_ky.js | server/src/game/shop4.js:9 | có | có |
| js/shared/v2/npc80/vendor.js | server/src/api/world_v2.js:14 | có | có |
| js/shared/v2/own.js | server/src/game/homes.js:8 | có | có |
| js/shared/v2/push_wire.js | server/src/game/gateway.js:41 | có | có |
| js/shared/v2/receipt_flags.js | js/shared/v2/rep.js:3 | có | có |
| js/shared/v2/rep.js | server/src/game/v2/abuse.js:4 | có | có |
| js/shared/v2/rep/boards.js | server/src/api/rep.js:5 | có | có |
| js/shared/v2/rep/player_rep.js | server/src/game/shop4.js:16 | có | có |
| js/shared/v2/services.js | js/shared/v2/shop_sim.js:109 | có | có |
| js/shared/v2/shop_sim.js | server/src/game/v2/venues.js:3 | có | có |
| js/shared/v2/so.js | server/src/game/so.js:2 | có | có |
| js/shared/v2/so16/api.js | server/src/game/so_album.js:2 | có | có |
| js/shared/v2/so16/catalog.js | server/src/game/so.js:4 | có | có |
| js/shared/v2/so16/missions.js | server/src/game/so.js:7 | có | có |
| js/shared/v2/so16/places.js | server/src/game/so.js:5 | có | có |
| js/shared/v2/so16/rewards.js | server/src/game/so.js:6 | có | có |
| js/shared/v2/story/convert.js | server/src/game/quest3_world.js:14 | có | có |
| js/shared/v2/story/flags.js | server/src/game/quest3_engine.js:16 | có | có |
| js/shared/v2/story/gates.js | server/src/game/quest3_engine.js:14 | có | có |
| js/shared/v2/story/ids.js | js/shared/v2/story/convert.js:4 | có | có |
| js/shared/v2/story/npc_targets.js | server/src/game/quest3_world.js:19 | có | có |
| js/shared/v2/story/origins.js | server/src/game/origin.js:12 | có | có |
| js/shared/v2/story/places.js | js/shared/v2/story/convert.js:5 | có | có |
| js/shared/v2/story/side_arcs.js | server/src/game/quest3_world.js:15 | có | có |
| js/shared/v2/world/geo.js | js/shared/v2/world/street.js:3 | có | có |
| js/shared/v2/world/objects.js | server/src/game/shop4.js:17 | có | có |
| js/shared/v2/world/schedule.js | js/shared/v2/world/objects.js:3 | có | có |
| js/shared/v2/world/shop_catalog.js | server/src/game/v2/shop_world.js:5 | có | có |
| js/shared/v2/world/shop_demand.js | server/src/game/v2/features/shop4.js:8 | có | có |
| js/shared/v2/world/street_help.js | server/src/game/v2/street_help.js:7 | có | có |
| js/shared/v2/world/street.js | js/shared/v2/npc80/shelter.js:2 | có | có |
| js/shared/xiangqi.js | server/src/game/life.js:2 | có | có |
| js/sidewalks.js | server/src/game/v2/shop_world.js:14 | THIẾU | có |
| js/signal_corridors.js | js/signal_plan.js:2 | THIẾU | có |
| js/signal_display.js | js/roadnet.js:26 | THIẾU | có |
| js/signal_plan.js | js/roadnet.js:25 | THIẾU | có |
| js/skymodel.js | js/shared/v2/jobs/service/photo_geom.js:3 | THIẾU | có |
| js/talent/group/rank.js | server/src/game/talent/group/index.js:4 | có | có |
| js/terrain.js | js/shared/footprints.js:9 | có | có |
| js/traffic_boxes.js | js/signal_plan.js:3 | THIẾU | có |
| js/traffic_cache.js | js/traffic_movements.js:5 | THIẾU | có |
| js/traffic_control.js | js/signal_display.js:5 | THIẾU | có |
| js/traffic_lanes.js | js/signal_display.js:4 | THIẾU | có |
| js/traffic_movements.js | js/traffic_control.js:4 | THIẾU | có |
| js/traffic_path.js | js/traffic_movements.js:3 | THIẾU | có |
| js/traffic_rules.js | js/traffic_control.js:3 | THIẾU | có |
| js/v2/flag.js | js/game_time.js:1 | có | có |
| js/v2/shop_geometry_data.js | server/src/game/v2/shop_world.js:7 | THIẾU | có |
| js/v2/shop_geometry.js | server/src/game/v2/shop_world.js:8 | THIẾU | có |
| js/v2/solo/jobs4.js | js/v2/solo/service_tour.js:3 | THIẾU | có |
| js/v2/solo/service_tour.js | server/src/game/jobs4/service_tour.js:4 | THIẾU | có |
| js/weather.js | server/src/api/life2.js:5 | có | có |
| js/xsection.js | js/shared/move.js:52 | có | có |
| lib/jsm/utils/BufferGeometryUtils.js | server/src/game/v2/shop_world.js:34 | THIẾU | có |
| lib/three.core.js | lib/three.module.js:6 | THIẾU | có |
| lib/three.module.js | server/src/game/v2/shop_world.js:35 | THIẾU | có |
| tools/ci_brand_grep.mjs | tools/v2/check_gifts.mjs:5 | THIẾU | có |
| tools/data/brand_denylist_extra.json | tools/ci_brand_grep.mjs:10 | THIẾU | có |
| tools/data/brand_grep_allow.json | tools/ci_brand_grep.mjs:241 | THIẾU | có |
| tools/data/brand_grep_baseline.json | tools/ci_brand_grep.mjs:239 | THIẾU | có |
| tools/gfx/patch_audit.mjs | tools/source_text_context.mjs:3 | THIẾU | có |
| tools/source_text_context.mjs | tools/ci_brand_grep.mjs:7 | THIẾU | có |
| tools/v2/check_gifts.mjs | server/src/game/v2/npc_gift.js:30 | THIẾU | có |

## Machine lines

```text
SRVIMG_IMAGE: ref=aa2a0ef4aa271442093135c5bb0f83375d497eb8 arm64=hpmac-game:aa2a0ef4aa27-arm64 GAP amd64=GAP
SRVIMG_CLOSURE: FAIL /app/js/v2/flag.js /app/content/v2/economy.json
SRVIMG_PENDING_MIGRATIONS: 30 210_anticheat_log.sql..262_shuttle2.sql
TEST_SELECT pass=1786 fail=13 files=141 ms=1637895 skip=22
```

STATUS: NO-GO: docker unreachable
