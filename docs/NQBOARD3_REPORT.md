# NQBOARD3 — báo cáo hoàn tất

- Base ghim: `cebe77f81901141eff417876f2d059bac93a0ebd` (LIVE HOTFIX LINE; không dùng noibo).
- Nhánh: `mac/NQBOARD3`; commit mã: `2e39946c667f311ee37355a5f6e4a3f65d7ab96b`.
- Hoàn tất kiểm tra: 2026-11-18 15:38:00 UTC. Bắt đầu 14:53 UTC ngày 18/11; trong giới hạn 110 phút.
- Client-only. Không push/deploy/release; không đổi server, database, migration, stage/slots, role, view, yard hoặc main. Không dùng Docker hoặc child agent. `js/main.js` vẫn 1798 dòng.

## Kết quả bốn mục

1. **DONE — chữ ký khách.** Vai `guest` mặc định chọn `parent`; student/alumni giữ mặc định cũ. Nhãn dùng chung VI/EN là “Một phụ huynh hoặc khách” / “A parent or visitor”, áp dụng cho selector, danh sách và feed canvas. Body POST vẫn chỉ có `sig:'parent'`; router thật chấp nhận. Tường niên khóa giữ chữ ký alumni riêng.
2. **DONE — bài ngoại tuyến.** Board và wall có thông báo riêng khi live/server bật và khi local/solo. Tick glue gọi outbox lấy riêng hai store của thiết bị; không lấy seed/feed từ máy chủ. Bài cũ đi trước, tối đa một bài tự gửi mỗi giây trên cả hai surface. Dùng nguyên POST/clientId và bộ lọc hiện hành; ACK lưu trong `hp3d.nq.sync.v1`. Mất ACK gửi lại cùng clientId; tải lại không gửi bài đã ACK. Dừng ở daily_limit/rate_limited/invalid, giữ phần còn lại local; hạn mức/rate tự mở lại vào ngày VN sau, invalid giữ trạng thái dừng qua reload, lỗi mạng đợi kết nối lại. Không thêm timer, outbox rỗng không repaint phòng.
3. **DONE — ảnh lớp done.** Có “Chụp lại” và chọn dáng trực tiếp, có thể Join phiên mới; bỏ nút Leave khỏi footer done. Dùng nguyên recovery một lần của NQFIX2 và limiter/thông báo 60 giây của NQPHOTO2. Saved note là status trước footer. Base đã có recovery và footer NQPOLISH2; job làm rõ hành động done, giữ cơ chế đó, không viết lại stage.
4. **DONE — quyền viết tường trên client.** Role change/storage takeover, refresh, đổi ngôn ngữ và reopen đều kiểm lại vai; form cũ bị tháo listener và thu hồi khi không còn alumni. Submit kiểm lại vai lần nữa. **Server-side alumni enforcement vẫn OPEN** theo quyết định không sửa server tối nay.

## Kiểm thử

- `tests/nq/nqboard3_flows.test.mjs`: **16/16 pass plain và 16/16 pass preload**. Cùng tệp trên worktree base ghim: **15 fail / 1 pass ở cả hai chế độ**; không skip. Ca đã xanh trên base là bảo toàn Join trực tiếp của NQFIX2. Logs: `new-final-{plain,preload}.log`, `base-final-{plain,preload}.log`.
- **39 tệp tham chiếu trực tiếp/bắt buộc × 2 chế độ = 78 lượt, 1.044 pass, 0 fail**, mỗi tệp một tiến trình riêng. Có các browser test hiện hữu, chạy headless theo scope. Chi tiết cuối trong `verified-results.json`; các log lỗi phát hiện rồi sửa vẫn được giữ, log `*-final-*` là kết quả thay thế tương ứng.
- Danh sách bắt buộc đều xanh plain/preload: nq07_board (39), nq15_sync (29), nqqa2_board_wall (3), nqqa2_classphoto (2), nqphoto2_start_limit (8), nqfix1f_classphoto (9), nqfix2_classphoto_leave (14), nqpolish1_pose (2), nqpolish2_classphoto (11), nqpolish2_layout (8), nqfix3_glue (7), nqtt3_classphoto (18), nq13_integration (20), nqqa1_solo (16). Số trong ngoặc là ca mỗi chế độ.
- HTTP/PGlite cục bộ, port 0, hai tài khoản fixture: viết 2 bài board và 1 bài wall khi offline; kết nối lại, người đọc khác thấy đúng 2/1, không nhân đôi dù mất ACK lần đầu. Kiểm 1 giây giữa các POST tự gửi, ACK qua reload, quota 5 board/1 wall và không gửi tiếp sau refusal. Có kiểm riêng đường tick/reconnect qua install/glue thật.
- **Hai browser context trên stack cục bộ thật**: thao tác UI viết hai bài khi context offline, nối lại người đọc thấy đúng hai bài; POST cách nhau 1099 ms, reload không gửi trùng. Bốn lượt gửi tiếp chỉ ba bài được nhận; lượt thứ sáu bị hạn mức local chặn, máy đọc có đúng năm bài. Refusal daily_limit từ router được kiểm riêng trong regression HTTP ở trên. `two-browser.json`, `two-browser.log`, `two-client-reader.png`; ANGLE Metal, 0 page/console errors. Dùng production nqBoardApi qua cầu nối tài khoản fixture tới router HTTP/PGlite.
- Evidence hygiene: 1/1 plain và 1/1 preload sau khi stage bản docs, không có E/ được track. Worktree đối chứng và thư mục tạm riêng của job đã xóa; logs/ảnh giữ ở jobs-out. `cleanup.json`, `evidence-hygiene-{plain,preload}.log`.
- `node --input-type=module --check < file` cho mọi JS/MJS đổi: pass. JSON hợp lệ; `git diff --check`: pass. NQ13 quét provenance UiText toàn NQ: 20/20 ở cả hai chế độ. Không đổi bộ kiểm tra text để làm xanh.

## Selector và đối chiếu base

Đã chạy chế độ chỉ chọn, chưa chạy test: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cebe77f81901141eff417876f2d059bac93a0ebd --json` chọn 520/2112 tệp, `full=no` (`selection.json`, `selection.log`). Theo lệnh riêng trong spec “Do NOT run the 53-minute test selector or the full suite”, không chạy selection rộng này. Dùng danh sách 39 test tham chiếu trực tiếp và bắt buộc, không chạy full suite:

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQBOARD3 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cebe77f81901141eff417876f2d059bac93a0ebd --files-from /Users/macstudio/hp-world-work/jobs-out/NQBOARD3/references.txt --run --concurrency 1 --test-timeout 180000
```

`--files-from` làm selector ghi `base=files` (override phạm vi chọn, không đổi base đối chứng). Selector mở rộng 39 test thành 145, quarantine 1 nên chạy 144. Không có quyết định FULL; `SELECTOR_FULL_SKIPPED` không áp dụng. Slot đã chờ `TEST_SELECT_WAIT 2 slot=2/6`.

```text
TEST_SELECT pass=1804 fail=16 files=144 ms=2275374 skip=20
```

Các đỏ sau đây đã đối chứng trên worktree base ghim, cùng lỗi; phân loại **base/env**, không sửa oracle ngoài nhiệm vụ:

| Tệp | Base/env và bằng chứng |
| --- | --- |
| tests/nqo/nqoc_build.test.mjs | Cùng ca CPU skinning lỗi `remoteSoleMatrices is not defined`; test/runtime_motion nguyên byte base. `nqoc-base.log`, `extra-failure-scope.json`. |
| tests/pages/build_pages.test.mjs | Cùng ảnh assets/art/cde/D_portrait_man_ga.webp có 10650 byte, oracle ghim 42648; plan.errors đã rỗng trên base/candidate. `pages-plan-base.log`, `test-select.log`. |
| tests/e10_hermetic_census.test.mjs | Cùng bốn input chưa khai báo: nqa12_clock, nqpolish1_feedback, nqpolish1_pose, nqpolish1_shuttle. `e10-base.log`, `e10-candidate.log`. |
| tests/nx86_mackit_negative_fixture.test.mjs | Cùng bốn lỗi `prctl: symbol not found` trên Darwin. `nx86-base.log`. |
| tests/v2/i1e_activation.test.mjs | Cùng fixture timeout lỗi đọc `/proc`; đối chứng đúng ca bằng `--test-name-pattern`. `i1e-base.log`, `base-i1e-cleanup.json`. |
| tests/v2/nx07_migration_scope.test.mjs | Cùng hai ca đòi supervisor Linux `/proc`/prctl. `nx07-base.log`. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | Cùng bốn lỗi supervisor Linux/handshake timeout. `nx75-base.log`. |

`tests/qa/nx265_d13_evidence.test.mjs` có một child `spawnSync` chạm timeout 20 s trong selector (parent/subtest cùng được đếm fail). **Transient timeout**, không khẳng định đã tái hiện lỗi trên base: chạy lại nguyên tệp đạt 64/64 plain trên base, 64/64 plain và 64/64 preload trên candidate, không sửa mã. Test, reporter và probe nguyên byte base (`extra-failure-scope.json`); logs `nx265-base.log`, `nx265-candidate.log`, `nx265-candidate-preload.log`.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env theo Mac kit; Linux CI chạy lại. Fixture i1e của candidate và base để lại hai tiến trình interval mỗi lượt: chỉ SIGTERM các PID do lượt chạy này tạo, kiểm ancestry và cwd ngay trước từng signal, từ lá lên. Receipt: `owned-fixture-cleanup.json`, `base-i1e-cleanup.json`. Không signal tiến trình job khác.

## Ảnh trước/sau

12 PNG trước/sau và một PNG người đọc trong `/Users/macstudio/hp-world-work/jobs-out/NQBOARD3`, 6 ảnh mỗi bên: guest signature; offline notice; online notice; wall sau thu hồi vai; done 932×430 và 430×932. Tệp bắt đầu `before-` phục vụ đúng blob base qua overlay Git; `after-` dùng commit mã trên. Dùng module UI/stage production trong fixture cảnh cục bộ, CSS/token/font của game; đây không phải ảnh toàn bản đồ hay kiểm production.

- Chạy qua `node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQBOARD3/capture.mjs` (timeout 1200 s).
- GPU: **ANGLE Metal Renderer: Apple M5 Ultra**; không dùng software GPU cho bằng chứng.
- **0 page/console errors**; chụp thật qua stage/render target, đóng preview rồi bấm nút “Chụp lại” thành công.
- Nút footer >=44 px, hit-test được, nằm trong viewport ở cả hai hướng; saved note phía trên action row.
- `capture.json`, `capture.log`, `evidence-manifest.json` giữ số đo và hash. Những lần fixture ảnh đầu thiếu token CSS/giới hạn canvas đã được chỉnh trong runner evidence rồi chụp lại; không sửa CSS game.

## Test oracles updated

- `tests/nq/nq07_board.test.mjs:36` và `:37`: fixture JSON thô → contentTable; `:425`: seed markup thô → seed đăng ký. Theo MAC UI TEXT và NQBOARD3 yêu cầu dùng ui_text; giữ nguyên mọi assertion nội dung, XSS, trust và focus.
- `tests/nq/nq07_board.test.mjs:612` và `:613`: pin wrapper `textContent=String(...)` / 1 direct sink → import setUiText dùng chung / 0 direct sink. Theo MAC UI TEXT; assertion cấm HTML sinks giữ nguyên.
- `tests/nq/nq07_board.test.mjs:619`: guest→student đổi thành guest→parent, đúng NQBOARD3 item 1. Student/alumni/null/broken getter giữ nguyên.
- `tests/nq/nq20_wall.test.mjs:363`: tái dùng form cũ sau đổi student→alumni → refresh và nhập lại đúng lời free vào form mới. Theo NQBOARD3 item 4 phải thu hồi form khi mất vai; mọi assertion từ chối/trust/sync/event và cleanup giữ nguyên.

## Incidental

- `tests/e10_hermetic_census.test.mjs:33`: thêm **một dòng registry** khai báo input tùy chọn NQBOARD3_BASE cho tệp regression mới; không đổi logic assertion. Theo MAC CENSUS INCIDENTAL (≤10 dòng). Không sửa bốn finding base đã có.
- KNOWLEDGE.md chỉ append; tiền tố byte cũ giữ nguyên. Không đổi hash-pinned files hoặc CSS dùng chung.

## Giới hạn và bàn giao

Server vẫn chưa enforce alumni-only ở API wall. Bài bị invalid không tự retry; bài chưa ACK vẫn ở store local. Khi trình duyệt không cho lưu storage, dữ liệu/ACK chỉ tồn tại trong phiên như cơ chế cũ. Hai browser context kiểm qua UI và HTTP thật trên memory DB cục bộ; không kiểm WAN hay production. Không có mục NOT DONE trong phạm vi client được giao.

Báo cáo này được lưu giống byte ở `docs/NQBOARD3_REPORT.md`, `E/NQBOARD3_REPORT.md` và đường dẫn jobs-out được giao. Chỉ bản docs được commit; E/evidence không vào Git.

STATUS: GO
