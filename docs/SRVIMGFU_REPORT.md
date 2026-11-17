# SRVIMGFU — kiểm chứng ảnh máy chủ phát hành 2 (2026-11-17)

**NO-GO: docker unreachable.** Sau một lần `open -a OrbStack` và 115.01 giây chờ, Docker vẫn không truy cập được. Chưa build hoặc chứng nhận image, smoke endpoint hay tải 50 bot. Giữ nguyên manifest null/GAP của SRVIMG.

Base ghim và IMG_REF được giao: `a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c`; nhánh `mac/SRVIMGFU`. E: `/Users/macstudio/hp-world-work/jobs-out/SRVIMGFU`. Báo cáo repo và E có cùng nội dung. Commit của job chỉ lưu báo cáo và 4 dòng KNOWLEDGE; không phải commit ảnh đã build.

## A0 — quy định, precondition và Docker

Đã đọc CLAUDE.md, KNOWLEDGE.md (quy định, DB/OPS1, SRVIMG), docs/multiplayer/MAC_SERVER.md, docs/SRVMAC1_REPORT.md, docs/SRVIMG_REPORT.md, primer và hai đầu vào PLAN.md/SRVIMG.md qua MAC_ATTACH; đã đọc lại TASK 2–6, A0–A7 và HARD LIMITS. Không dùng child agent.

Precondition nội dung: economy COPY=1, icons.svg trong archive=1; test ảnh, fixture manifest và báo cáo SRVIMG đều tồn tại. REQUIRES symbol 16/16 đạt (`preconditions.json`, `requires.json`). Hai marker NOIBO_MERGED của spec gốc không do dispatch cung cấp; follow-up dùng precondition nội dung theo yêu cầu, không dựng marker giả.

Lệnh đầu tiên và các lần kiểm lại đều dùng `DOCKER_CONTEXT=orbstack PATH=/opt/homebrew/bin:/usr/local/bin:$PATH docker info`. Docker client 29.8.2; không quan sát được server/arch. `open -a OrbStack` gọi đúng một lần, exit 0; 23 lần poll đều exit 1, tổng thời gian chờ dưới 120 giây. Lỗi cuối nguyên văn:

```text
failed to connect to the docker API at unix:///Users/macstudio/.orbstack/run/docker.sock; check if the path is correct and if the daemon is running: dial unix /Users/macstudio/.orbstack/run/docker.sock: connect: no such file or directory
```

Bằng chứng: docker_info_initial.txt, orbstack_open.txt, docker_info_final.txt, docker_reachability.json. Host Node là darwin/arm64, v24.22.2 (host.json). Đã dừng các bước phụ thuộc daemon theo TASK 1; không restart dịch vụ hoặc sửa cấu hình chung của host.

## TASK 2–5 — image và các cổng runtime còn mở

| Kiến trúc | Tag dự kiến | Build / image-check | ID / size / thời gian build | Tar sha256 |
| --- | --- | --- | --- | --- |
| arm64 | hpmac-game:a3cca6a968a1-arm64 | chưa chạy: A0 FAIL | null / null / chưa đo | không yêu cầu save |
| amd64 | hpmac-game:a3cca6a968a1-amd64 | chưa chạy: A0 FAIL | null / null / chưa đo | null, chưa có tarball |

Lệnh cần chạy lại sau khi điều phối bảo đảm daemon truy cập được:

```sh
gtimeout 2400s node server/ops/mac/srvmac.mjs build --ref a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c --platform linux/arm64 --json
gtimeout 3600s node server/ops/mac/srvmac.mjs build --ref a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c --platform linux/amd64 --save ~/hp-images/phocang-game_a3cca6a968a1_amd64.tar.gz --json
gtimeout 180s node server/ops/mac/srvmac.mjs image-check hpmac-game:a3cca6a968a1-arm64 --json
gtimeout 180s node server/ops/mac/srvmac.mjs image-check hpmac-game:a3cca6a968a1-amd64 --json
```

Đây là lệnh giao lại, không phải transcript đã chạy. Khi chạy lại cần đặt E, HPMAC_TMP_DIR/TMPDIR trong thư mục tạm riêng và giữ thư mục ~/hp-images mode 0700. Phiên này không tạo thư mục hp-images hay tarball; không có ID/size/hash thật để điền fixture. SHA trong manifest vẫn là SHA SRVIMG cũ, tuyệt đối không đổi thành SHA job khi chưa build.

Closure nguồn chạy lại tại IMG_REF: **438/438 đường dẫn ngoài server**, 498 module, unresolved=0 (`closure.json`). Mỗi row có path, reader:dòng, loại tham chiếu, copied/whitelisted/included đều true. Không có đường dẫn thiếu được chứng minh để sửa Dockerfile/dockerignore/archive. Import penalty.js tùy chọn vẫn được source catch trả null như SRVIMG, ghi ở optionalImports.

**Closure trong image chưa kiểm được.** `image_closure.json` ghi ok=false, status=BLOCKED, exists=null cho 438 path và imported=null cho module JS/MJS; riêng `/app/js/v2/flag.js` và `/app/content/v2/economy.json` cũng chưa có bằng chứng trong container. Source walk xanh không thay thế probe image.

| Lượt theo spec | Health / bots | Endpoint / DB / log |
| --- | --- | --- |
| a: arm64 mặc định OFF | chưa chạy | GET enabled:false; POST503/code; no-write; shuttle401/guest200; match4v4 status đều chưa chứng minh |
| b: năm NQ flags ON | chưa chạy | GET enabled:true; POST2xx; auth401; board idempotent; classphoto start/leave; privacy đều chưa chứng minh |
| c: V2+4v4+năm NQ flags | chưa chạy | restart=0 và module/ENOENT errors=0 chưa quan sát |
| amd64 --no-bots | chưa chạy | health chưa quan sát |
| load50 OFF, n=50 dur=120 | chưa chạy | accept/errors/p50/p95/RSS/CPU đều null |

Không có guest, token thử hoặc tài nguyên Docker được tạo trong phiên. Số tài nguyên phiên đã tạo=0; **leftovers từ Docker chưa inspect được**, không tuyên bố leftovers=0. `runtime_gates.json` lưu rõ giới hạn này. A1 image/A2/A3/A4 vẫn FAIL.

## TASK 6 — migration, protocol và cờ

`listMigrations()` so source fd821f40 (max209) với IMG_REF có đúng 30 pending tới max262; checksum và đối chiếu tên ở migrations.json. Không truy vấn hoặc migrate DB thật. Phần migrations trong fixture không đổi.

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

**262_shuttle2 mới hơn cách ghi “210→250” trong OWNER_APPROVED BACKLOG_Q6.** Không có 246 hoặc 263. `verifyMigrations()` yêu cầu schema ảnh được áp trước khi khởi động; backup và migration production vẫn thuộc cổng chủ dự án.

Các dòng cần chủ review (18 witness: 1 DROP CONSTRAINT trong DO block; 17 DELETE trong function/trigger body, không đồng nghĩa 17 DELETE chạy khi apply):

| Tệp:dòng | SQL |
| --- | --- |
| server/src/db/migrations/210_anticheat_log.sql:105 | `DELETE FROM anticheat_events WHERE occurred_at < cutoff_raw; GET DIAGNOSTICS e = ROW_COUNT;` |
| server/src/db/migrations/210_anticheat_log.sql:106 | `DELETE FROM anticheat_features WHERE ended_at < cutoff_score; GET DIAGNOSTICS f = ROW_COUNT;` |
| server/src/db/migrations/210_anticheat_log.sql:107 | `DELETE FROM anticheat_traces WHERE hour < cutoff_raw; GET DIAGNOSTICS t = ROW_COUNT;` |
| server/src/db/migrations/210_anticheat_log.sql:124 | `DELETE FROM %1$I.anticheat_events WHERE account_id=NEW.id;` |
| server/src/db/migrations/210_anticheat_log.sql:125 | `DELETE FROM %1$I.anticheat_features WHERE account_id=NEW.id;` |
| server/src/db/migrations/210_anticheat_log.sql:126 | `DELETE FROM %1$I.anticheat_traces WHERE account_id=NEW.id;` |
| server/src/db/migrations/211_robustness.sql:27 | `EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', f.tbl, f.conname);` |
| server/src/db/migrations/228_so.sql:77 | `EXECUTE format('DELETE FROM %I.v2_so_claim WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/228_so.sql:78 | `EXECUTE format('DELETE FROM %I.v2_so_album WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/228_so.sql:79 | `EXECUTE format('DELETE FROM %I.v2_so_receipt WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/228_so.sql:80 | `EXECUTE format('DELETE FROM %I.v2_so_told_story WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/228_so.sql:81 | `EXECUTE format('DELETE FROM %I.v2_so_reward WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/228_so.sql:82 | `EXECUTE format('DELETE FROM %I.v2_so_evidence WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/228_so.sql:83 | `EXECUTE format('DELETE FROM %I.v2_so_entry WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/241_kite_feats.sql:63 | `EXECUTE format('DELETE FROM %I.v2_kf1_kite_feat WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/241_kite_feats.sql:64 | `EXECUTE format('DELETE FROM %I.v2_kf1_kite_model WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/241_kite_feats.sql:65 | `EXECUTE format('DELETE FROM %I.v2_kf1_kite_flight WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |
| server/src/db/migrations/242_rare_items.sql:32 | `EXECUTE format('DELETE FROM %I.v2_kf1_rare_receipt WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;` |

Không thấy TRUNCATE hoặc UPDATE không WHERE trong pending; backfill 240_fleet_running.sql:10 có WHERE ở dòng12. Không tính CREATE TRIGGER ... UPDATE hoặc REFERENCES ... ON DELETE là lệnh xóa/cập nhật độc lập.

PROTO_VERSION tại IMG_REF, fd821f40 và 1995c3693 đều bằng 1 (`proto.json`); không suy ra tương thích feature/schema từ PROTO trùng. `rel1_diff.txt` dùng đúng 1995c3693→IMG_REF với server/ và mọi nguồn COPY ngoài server; pathspec và 66 tệp server khác nhau ở rel1_inventory.json. `git show --stat 6f01789e7` xác nhận hotfix chỉ đổi KNOWLEDGE, js/post.js và test client (hotfix-stat.txt), không đổi server.

release-2 server image must be built from the release-2 cut (server tree differs from release 1 by 66 files)

| Cờ | Mặc định | Endpoint / phạm vi |
| --- | --- | --- |
| NQ_BOARD_ENABLED | OFF | /v1/nq/board |
| NQ_LOOK_ENABLED | OFF | /v1/nq/look |
| NQ_FLOWERS_ENABLED | OFF | /v1/nq/flowers |
| NQ_CLASSPHOTO_ENABLED | OFF | /v1/nq/classphoto |
| NQ_ID_ENABLED | OFF | /v1/nq/id |
| V2_ENABLED | OFF | registry V2 và API gameplay V2 |
| HPW_LT4V4 | OFF, chỉ chuỗi 1 bật | match4v4/history và 4v4 |

Không chọn giá trị production. /v1/shuttle luôn cần Bearer+eligibility, dùng bảng262; nguồn thưởng duo=shuttle_duo. Một GET public duy nhất theo HARD LIMITS: `curl -s -m 10 https://play.phocang.app/healthz`, exit0, body `error code: 1033` (`public_now.txt`), không phải health ok=true và không cấp quyền bật server.

## Kiểm thử và failing-first

| Gate / tệp bằng chứng .tap | Exit | Pass / fail / skip | Thời gian |
| --- | --- | --- | --- |
| named-server | 0 | 110 / 0 / 2 | 23.681 s |
| image-tests-preload | 0 | 40 / 0 / 2 | 2.078 s |
| v2-public-plain | 0 | 3 / 0 / 0 | 0.385 s |
| v2-public-preload | 0 | 3 / 0 / 0 | 0.382 s |
| release-base-plain | 1 | 0 / 2 / 0 | 0.106 s |
| release-base-preload | 1 | 0 / 2 / 0 | 0.134 s |
| release-candidate-plain | 1 | 0 / 2 / 0 | 0.111 s |
| release-candidate-preload | 1 | 0 / 2 / 0 | 0.137 s |
| manifest-host-rejection | 1 | 0 / 1 / 0 | 0.141 s |

Named-server chạy đúng 8 tệp của SRVIMG, gồm srvimg_image/srvmac/ops_static; preload kiểm lại ba tệp bắt buộc. Hai skip Windows có sẵn được giữ nguyên. v2defr_public cũng chạy plain và preload. checks.json lưu lệnh, cwd, exit và thời gian; không chạy full suite.

Regression mới `E/srvimgfu_release.test.mjs` đòi metadata image thật cho cả hai kiến trúc. Cùng byte test chạy với blob manifest từ **base ghim** và fixture candidate, cả plain/preload: đều đỏ đúng hai assertion `SRVIMGFU <arch> real image missing (GAP/null is not build proof)`, không SyntaxError/timeout/skip. Đây là required FAIL của deliverable, không phân loại thành base/env để bỏ qua. Test mới nằm E theo WRITE_SET; chưa có build thật để làm xanh.

Đã chạy thêm cùng regression trực tiếp trên checkout sạch đúng base, plain và preload, vẫn 0 pass/2 fail mỗi lượt (base-clean-release-checks.json, release-base-clean-*.tap). Không chỉ dựa vào blob fixture để nhận là fails-on-base.

Probe host-path chỉ thay dữ liệu đọc trong bộ nhớ bằng `/Users/example/forbidden-host-path`; test manifest hiện hữu từ chối đúng `SRVIMG manifest contains host identity`. Exit1 là kỳ vọng của phép thử âm, không sửa fixture hoặc assertion để ép xanh.

Lệnh selector (deadline 5400 giây, cho phép chờ slot tới 20 phút):

```sh
gtimeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c --run --no-cache
```

```text
TEST_SELECT_INFO base=a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c changed=2 selected=66/2004 full=no graph_ms=1733 parsed=5689 reparsed=5689
TEST_SELECT pass=873 fail=41 files=65 ms=550631 skip=8
```

## Đối chứng các lỗi selector

Selector chọn 66/2004 tệp, full=false; Darwin quarantine bỏ 1 tệp nên files=65. Đã chờ slot 1200 giây rồi công cụ tự chạy theo TEST_SELECT_WAIT_OVERFLOW; không thay cấu hình slot. Không có SELECTOR_FULL_SKIPPED vì không chọn FULL.

Đã lưu patch hai tệp của job ở owned-docs.patch, đưa chính checkout về cây sạch đúng HEAD/base a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c (git status rỗng), chạy lại chỉ sáu tệp đỏ và khôi phục nguyên patch. base-checks.json ghi HEAD, trạng thái sạch, lệnh/exit/thời gian và patch SHA256; không cần ref noibo hoặc checkout ngoài phạm vi.

| Tệp | Khối lỗi spec candidate | Khối lỗi spec base |
| --- | --- | --- |
| tests/pages/build_pages.test.mjs | 1 | 1 |
| tests/v2/g3a_isolation.test.mjs | 2 | 2 |
| tests/v2/g3c_isolation.test.mjs | 2 | 2 |
| tests/v2/g4d_isolation.test.mjs | 1 | 1 |
| tests/v2/i1e_activation.test.mjs | 1 | 1 |
| tests/v2/nx21_port_isolation.test.mjs | 33 | 33 |

base-comparison.json so cùng vị trí, tên test và toàn phần thông điệp/diff assertion trước stack, chỉ chuẩn hóa prefix đường dẫn và duration_ms trong TAP con; kết quả exactErrorCoreMatch=true. Tổng fail event của reporter: candidate=41, base=41 (spec in 40 khối lỗi chi tiết, gồm các ca lồng nhau). I1e là base/env: scandir /proc ENOENT trên Darwin. G3a/G3c/NX21 là base/source: NX21_UNKNOWN_EDGE qua js/lm/index.js; G4D cũng đỏ trên base bởi closure import; Pages đỏ cùng assets/art/cde/D_portrait_man_ga.webp và 10650 != 42648. Không sửa các test hoặc nguồn ngoài phạm vi để ép xanh. Các lỗi selector này không phải regression của thay đổi hai tệp tài liệu; NO-GO vẫn do deliverable Docker/image chưa được chứng minh.

TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs được giữ nguyên là base/env; laptop CI chạy lại trên Linux. Tám skip trong dòng selector là 1 R0_OV chưa đặt và 7 thiếu attachment GLTFPACK_MODULE của NQOC/NQOCQ2; ngoài quarantine này. Không tải thêm input để né skip. Các test được chạy đúng nhóm/preload/headless/fixture do selector chọn; không có tuyên bố GPU. Những kiểm tra deploy dùng stub, không deploy thật.

Để giữ nguyên lỗi /proc mà tránh rò fixture trên host chung, cả candidate và base dùng preload E/owned_process_guard.mjs. Chỉ khi ENOENT /proc, guard kiểm lại ancestry về process owner phiên và cwd thuộc worktree/E ngay trước từng SIGTERM; log ở owned-process-cleanup.jsonl. Không signal process job khác, không group-kill/kill theo tên/cổng/SHA; exception gốc vẫn được báo. Guard fixture riêng cũng chứng minh child/grandchild đã thoát.


## Phạm vi, Incidental và bàn giao

Thay đổi repo chỉ `docs/SRVIMGFU_REPORT.md` và 4 dòng append EOF của `KNOWLEDGE.md`. Manifest, Dockerfile*, srvmac/lib/smoke và test repo giữ nguyên. Incidental: không có. Test oracles updated: không có. Không có sửa ngoài WRITE_SET; E chứa script, JSON và log, không commit E.

Không push/deploy/release, không production start/stop, không đọc/in/copy credential thật, không cài dependency hoặc tải ảnh, không kill/signal process khác, không GPU. Docker không tạo tài nguyên trong phiên. Thư mục tạm riêng dưới hp-world-work/tmp được dọn sau kiểm thử; bằng chứng giữ ở E.

O4 cần build+image-check+closure+smoke thật từ cut release2 sau khi OrbStack truy cập được; lệnh build/check ở trên chỉ định chính xác IMG_REF phiên này. O5 giao chủ dự án backup và `node server/scripts/supabase-provision.mjs --dry-run` trên laptop trước apply30 migration. O6/O7 chỉ điều phối thực hiện theo lời chủ; các lệnh dưới là tham chiếu chưa chạy, không phải phê duyệt:

```sh
node server/ops/mac/srvmac.mjs plan-up --image hpmac-game:a3cca6a968a1-arm64 --json
HPW_SRV_EXECUTE=1 node server/ops/mac/srvmac.mjs up --execute --owner-said '<lời chủ dự án>' --env-file '<compose.env được chủ cấp>' --json
```

O7 chủ chọn runtime flags trong bảng trên; NQ_BOARD_ENABLED=true và recreate game chỉ sau lệnh tương ứng. Không tự chọn năm flag ON cho production từ cấu hình smoke. Bước cần điều phối xử lý trước dispatch tiếp: **OrbStack daemon/socket phải chạy và truy cập được bởi cùng user/process Codex**. Gọi open thành công không đủ.

Đã đối chiếu TASK 1–6/A0–A7 trong self_review.md: closure nguồn, inventory và named server/public tests đạt; 41 fail của selector tái hiện trên base. Docker+image+smoke+load và regression metadata còn required FAIL; chưa chứng nhận release2 image.

SRVIMG_IMAGE: ref=a3cca6a968a1df91cb30346a196fd6fdd6e7fb0c arm64=hpmac-game:a3cca6a968a1-arm64 GAP amd64=GAP
SRVIMG_CLOSURE: FAIL /app/js/v2/flag.js,/app/content/v2/economy.json,+436_unverified_paths
SRVIMG_PENDING_MIGRATIONS: 30 210_anticheat_log.sql..262_shuttle2.sql

STATUS: NO-GO: docker unreachable
