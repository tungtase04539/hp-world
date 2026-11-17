# NQFIX2 — Rời ảnh lớp trả chỗ máy chủ

Ngày 17/11/2026. Nhánh `mac/NQFIX2`; base ghim `03218dd528e88f30a4d509e901e70c6fb5858b0f`. Commit mã: `d8f862f83`.

## Kết quả

- Nhánh Leave ở done đặt lại idle, xóa phiên cục bộ và tăng generation ngay; đồng thời gửi POST leave best-effort cho ảnh online đã xử lý. Không chờ mạng, bỏ qua phản hồi lỗi/404/409 và rejection/throw.
- Giữ nguyên handled theo id/shootAt và hạn shootAt+60 giây. GET cũ và GET đang bay không tái kích hoạt ảnh. SOLO, fallback server tắt/offline và giao diện không đổi.
- Start/Join nhận đúng 409 session_exists chỉ dọn phiên có id nằm trong handled chưa hết hạn, rồi thử lại một lần. Phiên còn mở hoặc ảnh của host khác không bị rời. Không có vòng lặp.
- Máy chủ không đổi: leave ảnh chụp xong đã xóa own bằng remove, giữ ảnh của người còn lại. Hạn Start một lần/phút giữ nguyên; hồi quy host thử lại ở +61 giây từ Start, vẫn trước shootAt+60 giây.

## Hồi quy bắt buộc

`tests/nq/nqfix2_classphoto_leave.test.mjs` tự nạp register ở statement đầu; mọi module repo được import động sau đó. Harness ghép createRouter + register máy chủ thật, nguyên method nqClassPhotoApi production và createClassPhotoSession thật. Không mock hành vi lưu phiên máy chủ; các lỗi mạng được chèn riêng để kiểm best-effort/retry.

| Lượt | Đạt | Hỏng | Bỏ qua |
| --- | ---: | ---: | ---: |
| Base, plain | 3 | 11 | 0 |
| Base, preload | 3 | 11 | 0 |
| Bản sửa, plain | 14 | 0 | 0 |
| Bản sửa, preload | 14 | 0 | 0 |
| Nhóm ảnh lớp + server, plain | 62 | 0 | 0 |
| Nhóm ảnh lớp + server, preload | 62 | 0 | 0 |

Base được chạy trước khi sửa runtime và chạy lại trong checkout detached tại đúng SHA ghim. Ba tệp session.js, net.js và handler máy chủ được đối chiếu byte với git show; biên nhận SHA256 ở base-regression-inputs.json. Cùng byte test mới đỏ ở host Start lại/guest Join tiếp và các nhánh phục hồi; bản sửa xanh. Log `base-new-{plain,preload}.log`, `new-{plain,preload}.log`, `classphoto-{plain,preload}.log` trong jobs-out/NQFIX2.

Nhóm bắt buộc gồm nqfix2, nqfix1f_classphoto, nqfix1ffu_preview_layout, cifix129_classphoto_lifecycle, nqtt3_classphoto, nqtt3f_classphoto và server/test/nq_classphoto.test.js. Test preview hiện có chạy Chromium headless, CPU layout (`--disable-gpu`), đủ VI/EN × ba viewport; không dùng kết quả này chứng nhận GPU.

Các tệp JS/MJS thay đổi qua `node --input-type=module --check < file`; `git diff --check` đạt.

## Selector

Đã chạy đúng selector được giao, timeout 5400 giây (90 phút), kết thúc bình thường với exit 1 do các ca đỏ dưới đây:

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 03218dd528e88f30a4d509e901e70c6fb5858b0f --run`

`TEST_SELECT pass=5155 fail=20 files=508 ms=3201351 skip=24`

Phạm vi: 509/2062 tệp, full=no; thêm báo cáo vẫn chọn cùng 509 tệp (selection-with-report.json). Thực chạy 508 tệp sau một TEST_SELECT_DARWIN_SKIP là tests/fix2fu_watchdog.test.mjs, base/env theo cấu hình host. Skip=24 gồm 23 ca test tự bỏ qua và tệp Darwin này. Không chạy toàn bộ suite. Hồi quy NQFIX2 trong selector đạt 14/14.

Đối chứng các lỗi đã xuất hiện (nguồn base và fixture được lấy từ Git SHA ghim, cùng gói phụ thuộc cài sẵn; chỉ bỏ media audit không liên quan trong checkout đối chứng):

| Tệp | Số đỏ đã thấy | Kết quả base | Phân loại |
| --- | ---: | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 2 đạt/4 hỏng, base-nx86-full.log | base/env: prctl không tồn tại trên Darwin, lỗi trước khi spawn fixture |
| tests/v2/g5b_integration.test.mjs | 1 | 4 đạt/1 hỏng, base-g5b.log | base/env: snapshot số thực arm64, ví dụ -0.7253087079993067 so với -0.7253087079993069 |
| tests/v2/i1e_activation.test.mjs | 1 | 10 đạt/1 hỏng, base-i1e.log | base/env: ENOENT scandir /proc |
| tests/v2/nx07_migration_scope.test.mjs | 2 | 1 đạt/2 hỏng, base-nx07.log | base/env: supervisor yêu cầu Linux, từ chối darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 2 đạt/4 hỏng, base-nx75.log | base/env: chờ startup không thể chạy và supervisor yêu cầu Linux |
| tests/pages/build_pages.test.mjs | 1 | 1 đạt/1 hỏng ở hai ca khớp pattern HEAD, base-build-pages.log | base: ảnh CDE 10.650 byte, oracle 42.648 byte |
| tests/nq/nqname_identity.test.mjs | 1 | 6 đạt/1 hỏng, base-nqname.log | base: đồ thị OFF có thêm js/nq/board/rules.js so với oracle chỉ flag.js |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 1 | Ca riêng 1/1; cả tệp 4/4; ca riêng dưới worktree 1/1 | host/flake: kill EPERM tại cleanup; chưa tái hiện cùng lỗi trên base |
| server/test/fix_auth_refresh_growth_own.test.js | 1 | 2 đạt/1 hỏng, base-auth-refresh.log | base: oracle mong limiter nhận n=0 nhưng limiter trả false |
| server/test/i1a_economy.test.js | 1 | 6 đạt/1 hỏng, base-i1a-economy.log | base/env: ENOENT mkdtemp /work/i1a-restart-XXXXXX |
| server/test/i1e_internal.test.js | 1 | 6 đạt/1 hỏng, base-i1e-internal.log | base/env: ENOENT đọc /proc/self/task/<PID>/children |
| server/test/nx140_gateway_seq_fuzz.test.js | 2 | Cả tệp 1 đạt/2 hỏng; chạy riêng seeded 0 đạt/1 hỏng | base/env: ca throw hỏng minimizedReplay.verified tại dòng 18 như base; seeded hỏng child-rss-ceiling như base ở lượt chạy lại |

Mười chín diagnostic lỗi nền ở bảng trên đã so sánh khớp sau khi chuẩn hóa đường dẫn, PID trong /proc và thư mục evidence NX140 (base-comparison.json; compare_server_diagnostics.py). Riêng NX83 giữ nguyên lỗi selector `kill EPERM`; chạy lại candidate ca này đạt 1/1, base đạt cả ca riêng và cả tệp. Test, harness, rel1_headers và proc_tree nguyên byte base (nx83-source-parity.json). Đây là lỗi dọn process group trên host xuất hiện không ổn định; không nhận là đã tái hiện đỏ trên base, không sửa/nới guard hoặc oracle của nó.

NX140 có dao động RSS quanh trần 1 GiB của test. Base cả tệp hỏng ca throw và reject ở assertion verified; seeded đạt. Chạy riêng seeded thêm một lần trên mỗi nhánh đều hỏng cùng child-rss-ceiling tại resource-baseline, cùng assertion dòng 44; không nới trần. Nguồn test/harness nguyên byte base (nx140-source-parity.json); log base-nx140.log, base-nx140-clean-replay.log, candidate-nx140-clean-replay.log và số liệu nx140-results-summary.json. Lượt thử đối chứng ban đầu thiếu thư mục evidence riêng đã được sửa setup và chạy lại; log setup-error không tính là đối chứng.

I1e hiện có để lại hai fixture đang sống khi /proc gây lỗi. Ở candidate và base, đã xác minh lại PID/start time, chuỗi cha tới shell/runner riêng và cwd trong worktree hoặc jobs-out/NQFIX2 trước từng SIGTERM; dừng từ lá lên, giữ nguyên lỗi test rồi cho selector tiếp tục. Biên nhận: i1e-candidate-cleanup.json, i1e-base-cleanup.json và runner đối chứng replay_i1e.py. Không signal PID ngoài cây tiến trình do phiên này tạo.

## Ngoài WRITE_SET (cần thiết)

- `js/net/net.js:2058`: giữ trường id dạng chuỗi của phản hồi lỗi classphoto. Trước đây adapter bỏ id nên nhánh phục hồi không thể xác định phiên xung đột ở production; không đổi endpoint, schema request hoặc auth.
- `KNOWLEDGE.md:1`: ghi hợp đồng Leave, retry và giới hạn Start/TTL mới.
- `docs/NQFIX2_REPORT.md`: báo cáo bàn giao theo yêu cầu; bản E và jobs-out cùng nội dung.

## Test oracles updated

- `tests/nq/nqfix1f_classphoto.test.mjs:28`: trước `POST.length === 0` ("leaving a saved result is local"); sau kiểm chính xác `[{op:'leave',id:'first'}]`. Căn cứ: NQFIX2 FIX mục 1 yêu cầu thêm POST leave trong nhánh done; quy tắc TEST ORACLES OUTSIDE WRITE_SET cho phép cập nhật assertion ghim đúng hành vi cũ. Giữ nguyên mọi assertion idle, TTL, số lần chụp, phiên mới và cleanup còn lại.

## Incidental

Không có thay đổi census/registry ngoài phạm vi.

## Bằng chứng và giới hạn

Đã đọc CLAUDE.md, mục NQFIX1F/NQTT3 trong KNOWLEDGE.md và finding fixes/classphoto trong AUDIT_1711B.json qua MAC_ATTACH. Không thay đổi UI nên theo SPEED RULE chỉ có E/owner/tom_tat.txt (7 dòng), không tạo gói GPU. E bị ignore và không commit. Không push/deploy/release, không dùng child agent, không đọc credential hoặc signal tiến trình khác.

Báo cáo này được chép giống byte tới `E/NQFIX2_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/NQFIX2/NQFIX2_REPORT.md`.

GO cho deliverable NQFIX2: hồi quy mới đỏ trên base và xanh sau sửa ở cả hai cách nạp; toàn bộ nhóm ảnh lớp/máy chủ bắt buộc xanh. Selector có 20 ca đỏ được ghi nguyên trạng: 19 khớp base và một host/flake ngoài thay đổi đã chạy lại xanh. Không nhận selector là xanh. Checkout đối chứng và thư mục test tạm riêng của job được dọn sau khi hoàn tất, log/biên nhận giữ trong jobs-out/NQFIX2.

STATUS: GO
