# NX315a — Khôi phục đọc giờ chơi sau lỗi DB đồng bộ

**Kết quả: NO-GO cho bàn giao runtime.** A1 và A2 đạt; A3 chưa hoàn tất bao phủ consumer và phân loại mọi kết quả đỏ trong thời hạn. Bản sửa chức năng đã commit, không tự merge/release.

- BASE dispatch: `4ac91aca2b791839955ae91c9773093daa81295b`; nhánh riêng `nx315a`.
- FINAL mã nguồn/test: `174608e3b2003c6a0a73155d2bfa47eefca2e4b6`; các commit sau chỉ hoàn thiện báo cáo. HEAD bàn giao được ghi ngoài repo tại `FINAL` để tránh tham chiếu vòng trong chính commit báo cáo.
- Node `v24.21.0`, npm `11.19.0`; dùng nguyên phụ thuộc đã cấp tại `server/node_modules` (PGlite `0.5.10`, ws `8.22.0`, pg `8.23.1`). Không cài thêm gói.
- Bằng chứng: `/work/evidence/NX315a/`. Không dùng DB/tài khoản thật, mạng ngoài, trình duyệt hoặc GPU.
- Phạm vi: `server/src/game/playtime.js`, `server/test/nx315a_playtime_retry.test.js`, báo cáo này. Giữ HOLD_MERGE tới sau REL2_CUT theo điều phối; chỉ commit cục bộ.

## Vấn đề và cách sửa

Trước sửa, IIFE bất đồng bộ gọi `db.one` trước khi `loading.set(accountId, p)` chạy. Nếu DB ném lỗi đồng bộ, `finally` xoá entry khi chưa có entry, rồi promise đã bị từ chối được lưu mãi. Mọi lần đọc sau của tài khoản tiếp tục nhận lỗi cũ dù DB đã hồi phục.

Truy vấn nay bắt đầu trong microtask sau khi công bố promise. Khối `finally` chỉ xoá entry nếu `loading.get(accountId) === p`, sau khi đọc và kiểm tra/cài bản ghi hoàn tất. Lỗi vẫn truyền nguyên ra hai API; không tạo bản ghi 0 khi đọc lỗi. Cache tài khoản/ngày VN và các lần kiểm tra lại sau `await` giữ nguyên.

Chỉ thân `ensure` thay đổi. Accrual, reconnect, bộ đếm lẻ, tuổi, giới hạn mặc định 3.600 giây/ngày, nhắc/cảnh báo/đá, SQL, route và opcode giữ nguyên; `session.js` và `safety.js` chỉ đọc.

## A1 — Test trước sửa và sau sửa

Lệnh, từ `/work/repo`:

```sh
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx315a_playtime_retry.test.js
```

- BASE nguyên trạng: exit `1`, 7 test, 5 đạt/2 hỏng/0 bỏ qua/0 huỷ; `a1-base-red.log`.
- Primary đỏ tại assertion `recovery must re-read the full persisted minor budget`: kết quả quan sát vẫn là lỗi gốc thay vì `{ok:true,value:3600}`. Lỗi lần hai được bắt thành outcome, không phải unhandled rejection/import/setup/timeout.
- Control đồng thời đỏ tại `retries publish exactly one replacement read`: thực tế 1 lượt DB, kỳ vọng 2.
- Sau sửa: exit `0`, 7 đạt/0 hỏng/0 bỏ qua/0 huỷ; `a1-green.log`. `a1-identical-test.log` xác nhận test giữ nguyên SHA-256 giữa đỏ/xanh.

## Bao phủ G1–G3

| Gate | Assertion và fixture |
| --- | --- |
| G1 | Cả sync throw và async rejection: `usedTodayS` từ chối đúng Error gốc; `blocked` cùng flight cũng từ chối; accrue sau lỗi không tạo bản ghi; phục hồi đọc đúng 3.600 giây, chặn `16-17`, đúng 1 lỗi + 1 thành công và dùng lại cache. |
| G2 | 8 caller đồng thời cho lỗi đồng bộ; 8 retry và 8 follower dùng chung lần phục hồi. Ca barrier bất đồng bộ giữ riêng lần lỗi/lần phục hồi, retry ngay trong handler lỗi đầu tiên, rồi thêm follower sau khi các caller cũ kết thúc; tổng lượt đọc A=2, B=1. Tài khoản B vẫn đọc được khi A lỗi/đang phục hồi. Không truy cập Map riêng. |
| G3 | Clock tiêm đi qua `2026-11-17T17:00:00Z` (00:00 VN). Giữ truy vấn hôm qua đang chờ; cả nhánh thành công và nhánh từ chối rồi retry đều trả 3.600 giây hôm nay cho hai caller, đúng một query/ngày; blocked=true và retryAfterS=86400. |
| Cache/chính sách | Các nhóm tuổi dưới 18 và tuổi thiếu/không biết, `18+`, enforcement-off, cộng 0,75+0,5 giây và cache không đọc lại. Hồi quy phiên active/reconnect/nhắc/cảnh báo/đá chạy từ các tệp cũ nguyên trạng trong A2. |

Các barrier được giải phóng và outcome được drain trong `finally`; test mới không mở timer/port/thư mục tạm.

## A2 — Hồi quy nguyên trạng

Từ `/work/repo/server`, chạy đúng hợp của chín RO_TESTS và test mới:

```sh
timeout -k 5s 1800s node --test --test-concurrency=1 --test-timeout=900000 test/anticheat_review.test.js test/audit_playtime.test.js test/fix_dot0_playtime_midnight.test.js test/nx100_shop_notices.test.js test/nx144_gift.test.js test/nx313_rare_gate.test.js test/nxwg_work.test.js test/playtime.test.js test/age_band.test.js test/nx315a_playtime_retry.test.js
```

Exit `0`; **172 đạt/0 hỏng/0 bỏ qua/0 huỷ**, 569.374 ms. Bằng chứng `a2.command`, `a2.log`, `a2.exit`, `a2-summary.log`. Kiểm lại SHA-256 cả chín tệp cũ sau chạy: đều nguyên trạng. Bộ hồi quy bao gồm phiên active/limbo, reconnect dưới giây, attribution qua 00:00 VN, các nhóm tuổi, enforcement-off, REMINDER/WARN/OVER/KICK, purge và chặn join khi hết ngân sách.

## A3 — Selector, consumer và giới hạn offline

Đã xem trước bằng hai lệnh sau; cả hai exit `0`, `full=false`:

```sh
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base 4ac91aca2b791839955ae91c9773093daa81295b --json --no-cache
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --files server/test/nx315a_playtime_retry.test.js --json --no-cache
```

- Theo BASE: 266/2.021 tệp; theo test mới: 89/2.021 tệp. JSON/reason nguyên bản: `a3-preview.json`, `a3-new-preview.json`; không chạy FULL.
- Đã thử đúng `timeout -k 5s 1800s node /work/attach/primer/test_select.mjs --base "$BASE" --run --no-cache`. Dừng có chủ đích khi đang ở fanout scanner Pages (exit `143`, `a3-main-stop.log`); trước đó nhóm root/net hoàn tất 230 đạt/0 hỏng/1 bỏ qua, nhóm v2 152 đạt/43 hỏng/1 bỏ qua. Không nhận nhóm Pages bị ngắt là đạt.
- Đã thử đúng `timeout -k 5s 600s node /work/attach/primer/test_select.mjs --files server/test/nx315a_playtime_retry.test.js --run --no-cache`: exit `124` do fanout 88 tệp đọc/quét nguồn; nhóm root/net hoàn tất 197 đạt/0 hỏng/1 bỏ qua, không nhận nhóm v2 bị ngắt là đạt.
- Fallback theo điều khoản scanner-only của A3: dùng chính `runTests` từ selector, giữ test mới và ghi toàn bộ 88 đường dẫn/cạnh loại trong `a3-new-scanner-exclusions.json`. `timeout -k 5s 600s node /work/evidence/NX315a/run-owned-selector.mjs`: exit `0`, 7 đạt/0 hỏng, footer nguyên văn:

```text
TEST_SELECT pass=7 fail=0 files=1 ms=565
```

Đối với thay đổi runtime, không chỉ dựa trên reason ngắn nhất: dựng lại graph rồi kiểm closure chỉ gồm cạnh `import`/`run`, loại cạnh `read`/`scan`. Giữ thêm 20 tệp có đường runtime khác bị reason đọc nguồn che khuất (6 đã chạy ở nhóm hoàn tất, 14 chạy bổ sung). Tổng **206 consumer runtime/name được giữ**, **60 tệp chỉ đọc/quét nguồn được loại**. `a3-runtime-closure.json` liệt kê chính xác mọi tệp, reason, witness runtime và cạnh loại; `a3-runtime-plan.json` ghi nhóm đã hoàn tất/A2 và hai phần 76 tệp còn lại. Không bỏ consumer runtime offline.

Kiểm cú pháp 135 tệp test/tool/module nằm trên các cạnh fanout: tất cả exit `0`, `a3-all-scanner-syntax.json`. Đây là bằng chứng cú pháp/source, không thay thế việc chạy 206 consumer được giữ. Các lệnh fallback dùng concurrency=1, `--test-timeout=900000`, timeout `-k 5s 1800s` từng phần, không dùng glob thư mục/toàn bộ suite.

Kết quả hoàn tất được giữ riêng với các lượt bị ngắt. `coverage-final-partial.json` hiện ghi **122/206 tệp required có kết quả nhóm hoàn tất**, gồm cả các lỗi v2 đã đối chiếu BASE; **84 tệp còn thiếu kết quả nhóm hoàn tất/phân loại**, không có nghĩa cả 84 chưa từng bắt đầu. Danh sách chính xác và reason nằm trong JSON này. Wrapper tổng đã hết 3.100 giây, exit `124`; phần 1 thiếu footer hoàn tất, đã dừng child group lúc 09:59 UTC để dọn và chốt trong 115 phút. Phần 2 chưa chạy. Snapshot tệp đang hoạt động và tiến trình: `final-runtime-stop.json`, exit kiểm dọn `0`. Vì vậy A3 chưa đạt và không nhận readiness GO.

Các lệnh phục hồi dùng chính selector `runTests`, concurrency=1, testTimeout=900000:

```sh
timeout -k 5s 3100s bash /work/evidence/NX315a/run-serial-pieces.sh
# Mỗi phần: timeout -k 5s 1800s node /work/evidence/NX315a/run-serial-piece.mjs <0|1|2>
timeout -k 5s 1950s node /work/evidence/NX315a/replay-resource-controls.mjs
timeout -k 5s 630s node /work/evidence/NX315a/replay-final-controls.mjs
```

Phần 0 hoàn tất exit `0`, 43 tệp. Kiểm coverage bắt buộc `timeout -k 5s 180s node /work/evidence/NX315a/verify-coverage.mjs` exit `1` vì thiếu kết quả exit hoàn tất phần 1 (`coverage-strict.log`); không bỏ qua gate đỏ này. Các phần chính theo kế hoạch tuần tự; các control candidate/BASE chạy ở lane riêng, không phải một lượt toàn suite. Dự kiến phần cuối dùng lại kết quả Pages (17 assertion xanh) đã có từ control thay vì lặp build plan sáu phút. `a3-serial-resume-plan.json` giữ 38 tệp hoàn tất từ lượt cũ và liệt kê chính xác 128 tệp cần chạy lại/tiếp (43/43/42).

Footer thực tế đã ghi, không cộng các lượt lặp thành số test độc lập:

```text
# a3-serial-0.log — exit 0
TEST_SELECT pass=264 fail=0 files=43 ms=1586525 skip=1
# resource-candidate.log — exit 0
TEST_SELECT pass=62 fail=0 files=8 ms=769228
# resource-baseline.log — exit 1
TEST_SELECT pass=51 fail=2 files=8 ms=579846
# resource-baseline-retry.log — exit 0
TEST_SELECT pass=17 fail=0 files=2 ms=107576
```

Tám tệp từng lỗi do tài nguyên đều đã xanh trên candidate; sáu tệp xanh trên BASE ngay trong control, gồm Pages. Hai tệp `dm` và I1CAT bị gián đoạn trên BASE đã chạy lại riêng, 17 đạt/0 hỏng, exit `0`. Các lần lỗi/dừng ban đầu vẫn giữ nguyên log. Optional skip trong phần 0 là ca J2F cần PostgreSQL dùng một lần để chứng minh concurrent row locks; không tính PGlite là thay thế. Hai skip trong nhóm root/v2 đã hoàn tất là thiếu `R0_OV` và `G5G_BASE`, không tuyên bố các input này đạt.

Điều phối tài nguyên đã có lỗi: ba phần ban đầu chạy đồng thời với fanout khác làm cgroup `oom_kill=12`; đã dừng ba phần exit `143` và giữ `oom-runtime-stop.json`. Khi mở thêm control census quá sớm, số kill tăng thành **14**; đã dừng lane census và lưu `census-resource-stop.json`. Đây là lỗi tổ chức kiểm thử của lượt này. Không nhận tiến trình bị kill là đạt hoặc che bằng skip. Sau đó chỉ giữ main lane và một control lane; hai control BASE bị ảnh hưởng đã phục hồi như trên.

Trong phần 1, `nx102_route_census.test.js` có timeout 180 giây và các assertion liên quan `burst_setup_failure`/resolved allowance. Đối chiếu BASE riêng đã hoàn tất: exit `1`, 16 test, 13 đạt/3 hỏng/0 bỏ qua; footer `TEST_SELECT pass=13 fail=3 files=1 ms=295542`. Assertion BASE ghi `ambiguous_business_control` cho POST `/v1/interiors` ở probe burst (400/bad_request cả hai control) và `production has no resolved allowances` nhận false thay true. Candidate dưới tải có thêm timeout và `burst_setup_failure`, nên mẫu chưa trùng đủ để phân loại toàn bộ là BASE-identical: giữ **ENV-unresolved** cho phần đối chiếu NX102, không công bố GO. Log/command/exit nằm trong `census-baseline-final.*`, `final-controls.json`; lượt candidate riêng bị dừng exit `143` được giữ trong `census-candidate.log`/`census-resource-stop.json`. Không sửa oracle, fixture hoặc allowlist của việc khác.

## Các lỗi có sẵn trên BASE

Đã chạy lại **cùng lệnh, cùng phụ thuộc/fixture** trên candidate và worktree BASE tách riêng cho bảy tệp `g3a_isolation`, `g3c_isolation`, `g4a_isolation` tới `g4e_isolation` dưới `tests/v2/`. Cả hai exit `1`, 27 test: 20 đạt/7 hỏng/0 bỏ qua. Cả bảy tên test và thông điệp assertion trùng khớp (`v2-comparison.json`): `NX21_UNKNOWN_EDGE` tại import động của `js/lm/index.js`, hoặc tập module food lọt vào offGraph. Bằng chứng: `v2-replay.command`, `v2-candidate.log`, `v2-baseline.log`, `v2-replay-summary.log`. Không sửa oracle/gói khác. Worktree/phụ thuộc được tháo và dọn trong `finally`.

Tệp `tests/v2/nx21_port_isolation.test.mjs` cũng được chạy riêng bằng cùng lệnh trên candidate/BASE: cả hai exit `1`, **47 test, 11 đạt/36 hỏng/0 bỏ qua/0 huỷ**. Tên 36 test lỗi, 35 block assertion và số lượng kết quả trùng nhau (`nx21-comparison.json`, exit `0`); cùng nguyên nhân offGraph/UNKNOWN_EDGE nói trên. Lệnh/log: `nx21-replay.command`, `nx21-candidate.log`, `nx21-baseline.log`. Như vậy toàn bộ **43 lỗi của nhóm v2 hoàn tất** đều có control BASE tương ứng; phân loại **BASE-identical**, không phải lỗi mới NX315a. Worktree đã dọn.

## A4 — Nguồn, census, ownership và brand

- REQUIRES: đủ năm anchor tại dispatch và sau sửa; Provides `export function createPlaytime(` còn nguyên. `a4-static.log` và script `verify-static.mjs` kiểm trực tiếp.
- Script xác nhận prefix/suffix ngoài `ensure` trùng byte với BASE: không thêm API/event/route/opcode/SQL/schema, không đổi policy. `session.js`, `safety.js`, allowlist và chín RO_TESTS giữ nguyên SHA-256 (`readonly-dispatch.sha256`, `readonly-after-fanout.log`).
- Census scoped `git grep -n -E 'createPlaytime|game/playtime\.js|loading\.set\(accountId, p\)' -- tests server/test tools`: 18 hit dispatch đúng tám tệp trong task; tất cả Read-only. Thêm `age_band.test.js` vào hợp test bắt buộc. Hit mới chỉ thuộc test WRITE_SET của NX315a; không có module/export hit ở tools hoặc tests tại dispatch. Chi tiết từng đường dẫn/phân loại: `census-classification.md`, `census-focused-dispatch.log`, `census-ownership-checkpoint.log`.
- Đã đọc primer trước mọi thao tác, CLAUDE.md và các mục D0-4/AUDIT-SERVER lifecycle/J6 liên quan trong KNOWLEDGE.md; không sửa các tệp luật/sổ chung. Bài học append-ready ở mục cuối báo cáo.
- Hộp riêng ban đầu sạch, tạo nhánh công việc `nx315a`; chỉ ba đường dẫn WRITE_SET thay đổi. Không có incidental, không đụng ownership khác/denylist. Không có registry open-job trực tiếp trong attachments; quyền/scope lấy từ task dispatch. Việc gộp runtime do điều phối giữ tới sau REL2_CUT.
- `scanBrandText` + `validateAllowlist` của `tools/ci_brand_grep.mjs`: zero new findings, allowlist giữ nguyên; chi tiết `brand-scan.json`. Không in/commit khoá, phụ thuộc, asset hoặc evidence.
- Hai tệp JS đổi đều qua `timeout -k 5s 60s node --input-type=module --check < file`; `git diff --check "$BASE"` đạt. Kiểm xuất `a4-final.log`/`a4-final.exit` đạt exit `0`; `readonly-final.log` xác nhận chín RO_TESTS, caller, safety, allowlist và test A1 giữ nguyên SHA. Census/ownership xuất được kiểm tại `census-ownership-export.json` (exit `0`).

## Kết xuất cuối

- Kiểm tra nguồn/brand/cú pháp/census và SHA đọc lại đạt; chỉ ba WRITE_SET thay đổi. `git diff --check BASE` sạch, không incidental; diff/stat xuất trong `export-final.log`.
- Worktree BASE và tiến trình test riêng đã được dọn; chỉ còn checkout `nx315a`. Wrapper serial exit `124`, lượt census bị dừng exit `143`, và các log đỏ được giữ nguyên. Không sửa metadata/history, test cũ, fixture, allowlist hoặc gói phụ thuộc.
- `accept_check.mjs --no-tests` chỉ kiểm hợp đồng/báo cáo/xuất, không thay A3 đã FAIL. Lệnh/exit và hash HEAD cuối lưu ngoài repo (`accept.command`, `accept.exit`, `accept.json`, `FINAL`). `self_review.md` đối chiếu từng TASK/G1–G3/A1–A5, có PASS/FAIL và bằng chứng.
- Bắt đầu 08:08:38 UTC, mã/test commit 08:21 UTC; không thêm feature sau T+85. Chốt báo cáo/commit trước T+115. Trạng thái NO-GO do gate kiểm chứng rộng chưa hoàn tất; giữ HOLD_MERGE theo điều phối.

## Rủi ro và giới hạn

Phạm vi sửa chỉ khôi phục lần đọc sau lỗi; trong lúc DB còn lỗi, cả hai API vẫn từ chối. Cache sau thành công vẫn là nguồn RAM theo tài khoản/ngày, kể cả phần lẻ chưa flush. Không thay cơ chế ghi DB, retry persistence, session/gateway hoặc chính sách an toàn. Fixture DB đều tổng hợp, server test chỉ dùng DB in-process/loopback; không chứng nhận PostgreSQL row-lock thật, trình duyệt, GPU hoặc hiệu năng.

## NX315a (2026-11-17)

- Với single-flight cache, phải công bố promise trước mọi thao tác có thể ném lỗi đồng bộ. Có thể trì hoãn phần đọc bằng `Promise.resolve().then(...)`; dọn trong `finally` với kiểm tra identity để lần đọc cũ không xoá flight thay thế.
- Lỗi đọc ngân sách phải tiếp tục từ chối admission, không cài record 0. Test phục hồi cần quan sát cả rejection lặp lại của BASE và giữ nguyên dữ liệu persisted, đặc biệt đủ 3.600 giây của tài khoản dưới 18.
- Test qua nửa đêm phải giữ truy vấn cũ bằng barrier, tiêm clock UTC+7, kiểm tra lại ngày sau await và đếm query theo ngày; không phụ thuộc tốc độ DB/thời gian thực.

## Ghi chú duyệt (17/11)

- Mã duyệt: sửa đúng TASK 1/2 (đăng ký flight trước khi db.one có thể ném đồng bộ; dọn có kiểm identity). Chạy native: nx315a_playtime_retry.test.js 7/7 pass; với playtime.js của BASE test đỏ 2/7 (G1, G2 đồng bộ).
- A2 (RO_TESTS cũ: playtime, fix_dot0_playtime_midnight, audit_playtime, age_band, anticheat_review, nx144_gift), A3 test_select, A4 quét thương hiệu: CHƯA chạy được trên máy duyệt (Docker sập, thiếu gói ws → ERR_MODULE_NOT_FOUND); giao cho CI noibo VPS2 chạy lại sau gộp.

STATUS: NO-GO: mã đạt, nhưng A2–A4 chưa có bằng chứng chạy (thiếu ws/Docker); CI noibo xác nhận sau gộp
