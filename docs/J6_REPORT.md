# J6 — độ bền máy chủ khi tắt, purge bia mộ, bot vào lại

Đã hoàn thiện phần mã J6 trong phạm vi cho phép. Kiểm thử J6 **34/34 đạt**, client takeover/rejoin **4/4 đạt**. Suite máy chủ có **944 ca: 926 đạt, 3 trượt, 15 bỏ qua**. Cả ba lỗi còn lại tái hiện trên mã WIP đầu vào; chi tiết và cách xử lý bên dưới. Chưa đủ điều kiện GO vì suite chưa xanh và không có commit gốc để chứng minh trước/sau chính xác.

Bằng chứng ở `/work/evidence/J6/`; log được gzip, số đếm tập trung trong `results.json`. Không push/deploy, không cài dependency, không tạo tác tử con, không dùng Chrome; chỉ dùng fixture/PGlite.

**Đầu vào thực tế.** Git hộp chỉ có `fed5a3e base` trên `main`, đã chứa mã WIP J6. `git show 28932882 --stat` và `git cat-file -t 3df64070` đều thất bại vì thiếu object (`environment.txt`). Đã giữ phần WIP đúng và thêm commit, không viết lại lịch sử. Không gọi các lượt kiểm ở đây là chạy trên `3df64070`.

## Thay đổi theo lỗi

| Lỗi | Nguyên nhân và bản sửa | Kiểm thử trước/sau |
|---|---|---|
| Shutdown save | Một lần flush rồi stopped có thể bỏ hàng chưa ghi. Giữ lô bất biến và receipt `(writer_id, sequence)` cùng giao dịch `flushRows` của WIP. Bắt đầu lưu ngay ở sự kiện stop; tối đa 8 lần, backoff 25–400 ms, ngân sách DB 1.500 ms. Sau đó spool JSONL 0600, fsync/rename/fsync thư mục nếu hỗ trợ. Sửa lỗi WIP bỏ qua EIO khi fsync thư mục, sót tệp tạm và cache promise thất bại. Gửi BACKOFF trước close. Replay trước listen/HELLO, giữ spool nếu DB chưa hồi phục; quarantine cả JSON sai và giá trị SQL không hợp lệ như năm 0000/pose vượt float32. | Trên WIP, kiểm thử mở rộng bắt lỗi fsync/tệp tạm/thử lại sau lỗi đĩa; hook stop treo không tạo spool; `core_session` timeout vì thiếu BACKOFF. Sau sửa tất cả 15 ca shutdown đạt, ca core_session đó đạt. Negative control một lần flush làm 2/2 ca chọn trượt. |
| Purge bia mộ | WIP xoá mọi hàng có FK, kể cả hàng người khác đáng ra SET NULL; thiếu kiểm reporter, thời gian đóng báo cáo và phân loại chế tài. Nay `TOMBSTONE_PURGE_DAYS` mặc định 0/OFF. Khi N > 0: qua N ngày sau deleted_at và sau từng resolved_at, thiếu mốc thì giữ. Giữ báo cáo mở ở cả hai vai trò và ban/mute/shadow chưa thu hồi/chưa hết hạn, kể cả lịch tương lai. Khoá account/report/sanction rồi kiểm lại; xoá reports/sanctions/deletion_requests trước account. FK CASCADE/SET NULL dọn đúng hàng phụ thuộc. Job start + mỗi 6 giờ, mỗi transaction tối đa 100 tài khoản, log chỉ số đếm kể cả lỗi. | WIP mở rộng: 1/6 đạt, 5 trượt. Sau sửa 8/8 đạt: default OFF, các hold, thời hạn, idempotence, log không có id/tên, quét information_schema của 113 FK gốc cùng bảng fixture mới, con gián tiếp, SET NULL, nâng cấp và runtime game/hp_game. Negative control không purge làm ca xoá trượt. |
| Bot rejoin | Ngưỡng giữ 12 m không phù hợp takeover không có bonus. WIP đã dùng đúng `REJOIN_KEEP_M=0.5` từ shared constants và reset corrEpoch trước mọi nhánh; giữ nguyên mã này. Bổ sung kiểm 0.3/0.5/0.6/5/20 m, lệch chéo, yaw và WELCOME → STATE codec → Validator thật. | Bot 11/11, client 4/4. Negative control khôi phục ngưỡng 12 m làm 4 ca bot trượt; STATE đầu lệch 5 m bị SPEED. Mã đúng nhận đủ 10 mẫu/ca, không có correction. |

Shutdown còn kiểm mất ACK COMMIT, COMMIT muộn, DB treo, replay một phần/trùng/reordered, gộp tài khoản/ngày VN, quarantine và replay trước admission. Fixture VN midnight của WIP gán giây ngày mới trước khi đổi ngày session; đã sửa thứ tự fixture, không sửa luật gộp ngày. Fixture đóng app/DB trước khi xoá thư mục tạm.

Ba commit theo lỗi:

- `d42ab9f` — giữ hàng lưu khi tắt máy và khôi phục spool an toàn.
- `cc77d3b` — purge bia mộ mặc định tắt, migration 212.
- `4ff0c93` — xác nhận bot vào lại theo ngưỡng nửa mét của client.

Commit nghiệm thu cuối bổ sung validation miền SQL, thứ tự dọn fixture và báo cáo này. Các thay đổi mã/kiểm thử đều có KNOWLEDGE.md và SERVER.md cùng commit, trailer Co-Authored-By theo yêu cầu. Không sửa gateway, chat, package/manifest, .env, bản đồ, asset hoặc dependency. Các test cũ ngoài danh sách “May touch” chỉ có patch đề xuất trong bằng chứng, chưa sửa trong repo.

## Migration

Thêm đúng một tệp **`212_tombstone_fks.sql`**. Trước khi thêm, số lớn nhất trong cây và `git log --all --name-only -- server/src/db/migrations` là **211** (`migration-history.txt`, `migration-choice.txt`). Migration 211 có sẵn được giữ nguyên từng byte và checksum (`scope-audit.json`).

212 sửa ba FK party/party_invite trỏ `public.accounts` mà 147 chỉ sửa cho `game.accounts`, đồng thời thêm chỉ mục reporter/status/resolved_at. Đã kiểm DB public mới, toàn bộ chain 211→212, chạy lại không áp lần hai, và DB game mới với RLS/quyền `hp_game`; persist receipt và purge đều chạy được dưới role đó. 212 không trùng bất kỳ số nào trong cây/lịch sử được cung cấp. Không có lịch sử các nhánh host nên Claude cần đối chiếu chúng trước gộp.

## Lệnh và bằng chứng

| Lệnh/kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| `cd server && npm test` | 944 ca: **926 đạt / 3 trượt / 15 skip**, exit 1 | `after-npm-test.log.gz` |
| `node --test server/test/j6_*.test.js` | **34/34**, exit 0; cũng đạt 34/34 trong full suite | `final-j6.log.gz`, `j6-in-full.log.gz` |
| `node --import ./tests/net/register.mjs --test tests/net/takeover_rejoin_snap.test.mjs` | **4/4**, exit 0 | `after-client.log.gz` |
| Migration 212 trên chain cũ | **1/1** | `after-migration.log.gz` |
| Fresh game schema + restricted role | **1/1** | `after-game-schema.log.gz` |
| WIP core_session BACKOFF → bản sửa | timeout → **đạt** | `wip-core-session.log.gz`, `after-core-session.log.gz` |
| Input J6 lúc nhận hộp | 13/14; lỗi fixture VN midnight nêu trên | `before-j6.log.gz` |

Ba lỗi của full suite được giữ nguyên trong số liệu:

| Test | Kết quả và đối chiếu WIP | Cách xử lý đã kiểm/chờ host |
|---|---|---|
| `ops_netprobe.test.js:42` — `/probe answers PING, closes on anything else, enforces the per-socket limits` | Dòng 62 kiểm bộ đếm server ngay sau close phía client: **1 !== 0**. WIP tái hiện cùng lỗi (`wip-probe.log.gz`). | Cần chờ callback close phía server với timeout có giới hạn. Đề xuất `probe-close-followup.patch` trong bằng chứng; thử bằng loader đạt **1/1** (`reviewed-probe.log.gz`). Chưa sửa test ngoài allowlist trong repo. |
| `pre_c2b_ops.test.js:17` — `VPS dry-run validates compose without building or starting any service` | **126 !== 0**, giống WIP (`wip-vps-dry-run.log.gz`). `/tmp` có noexec nên tệp Docker giả không được thực thi; `vps-environment-proof.json` ghi stderr Permission denied. | Chạy với `TMPDIR=/work/evidence/J6/tmp-exec` đạt **1/1** (`after-vps-exec-temp.log.gz`), không thay mã. Tệp này thuộc phạm vi cấm sửa/J8. |
| `riders_regress.test.js:67` — `bots: fresh session after a server restart → corrEpoch 0, moved to the server spawn when > REJOIN_SNAP_M` | Dòng 87–89 đòi giữ vị trí khi lệch **11 m**, trái tiêu chí J6 >0.5 m phải snap. WIP cũng trượt: **-898.6 !== -909.6** (`wip-riders-rejoin.log.gz`). | Đề xuất `riders-rejoin-followup.patch`: giữ offset ≤0.5 m, snap 5 m, vẫn giữ kiểm RESUME. Thử đề xuất bằng loader đạt **1/1** (`reviewed-riders-rejoin.log.gz`); chưa áp dụng vào tệp ngoài allowlist. |

`unmodified-failing-paths.json` xác nhận các test/đường mã liên quan ba lỗi trên giống từng byte với đầu vào fed5a3e. Đây là bằng chứng lỗi có sẵn trên **WIP hộp**, không chứng minh chúng trượt trên `3df64070` thật. Đặc biệt test riders cũ có kỳ vọng của hành vi cũ; không thể vừa giữ nguyên kỳ vọng đó vừa đáp ứng ngưỡng mới.

`wip-loader.mjs` giữ source import/migrations đầu vào trong `wip-source/`. Lượt full WIP chỉ chạy một phần rồi dừng; không báo nó như một suite hoàn tất. Một child channels từng bị OOM khi chạy nhiều lượt PGlite đồng thời; full suite cuối chạy riêng không tăng số OOM và nhóm channels đạt. Lượt kiểm channels WIP riêng đạt **11/11** (`wip-channels-isolated.log.gz`). Log sửa trung gian được lưu riêng, không dùng làm số liệu bản cuối.

`negative-controls.mjs` chỉ kiểm độ nhạy theo mô tả lỗi (một flush, không purge, giữ 12 m); không thay working tree và **không thay thế** yêu cầu đối chiếu commit gốc. Không có PostgreSQL/Docker thật trong hộp (`host-tools.json`), nên `pg_run.mjs` được để lại cho host theo LANE CHANGE. Các skip của full suite cũng gồm nhánh uWebSockets.js không khả dụng.

**Câu hỏi chủ dự án:** How many days after deletion, and after reports close? Bao nhiêu ngày sau xoá và sau khi báo cáo đóng; có cần hai thời hạn riêng không? Hiện cùng N cho cả hai mốc; `TOMBSTONE_PURGE_DAYS` **mặc định OFF (unset/0)** cho đến khi được chốt.

**Giới hạn:** spool chỉ chứa vị trí/giây chơi/idle/ngày VN và receipt; tiền/XP dùng các giao dịch khác. Spool/quarantine là 0600 nơi OS hỗ trợ. Đĩa phải ghi được; deadline DB không giới hạn fsync của OS và không bảo đảm SIGKILL trước khi kịp ghi spool. Lỗi đĩa được báo ra, queue không bị đánh dấu đã lưu. Không dùng số đo trong hộp để kết luận hiệu năng.

## Host checks for Claude

- Chạy bộ J6 và các ca lỗi trên object **3df64070** thật; đối chiếu WIP **28932882** nếu cần. Hộp không có hai object này nên chưa hoàn thành bằng chứng trước/sau bắt buộc.
- Đối chiếu số migration **212** với mọi nhánh/lịch sử host; không sửa migration 211 đã có.
- Áp dụng/duyệt hai patch test đề xuất, dùng thư mục tạm cho phép thực thi khi chạy VPS dry-run, rồi chạy lại full suite. Phạm vi “May touch” của J6 chỉ cho các test mới `server/test/j6_*.test.js`; `pre_c2b_ops` còn bị cấm sửa rõ ràng.
- Chạy `node server/test/pg_run.mjs` / `npm run test:pg` trên PostgreSQL thật; kiểm race reopen report/extend sanction, pool timeout và shutdown với DB outage. PGlite đã kiểm SQL/transaction/schema/role, không thay thế kiểm đồng thời trên PostgreSQL.
- Chốt thời hạn trước khi bật purge. Optional 10-bot live restart check chưa chạy; đã kiểm codec/Validator thật và các ca reconnect của full suite.

STATUS: NO-GO: full suite còn 3 lỗi đã tái hiện trên WIP; thiếu object 3df64070 để chứng minh trước/sau chính xác.
