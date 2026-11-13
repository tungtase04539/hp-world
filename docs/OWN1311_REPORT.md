# OWN1311 — ghi quyết định chủ dự án 13/11/2026

Base ghim: `d05b30ab25d4f1cdb481c4381459d480289bbbba`; nhánh `mac/OWN1311`. Mã commit chứa báo cáo được ghi sau commit tại `/Users/macstudio/hp-world-work/jobs-out/OWN1311/commit.txt`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/OWN1311`. Toàn bộ kiểm tra chạy trên macOS arm64 với deadline; chỉ chạy các test được chỉ định/chọn, full=false.

OWN1311_INERT: PASS
`unstamp(final)` deep-equals BASE và canonical bytes khớp BASE cho cả hai payload. Ảnh, params, builder, D9 data/assets, KNOWLEDGE.md, js/**, server/**, css/**, content/v2/**, index.html và sw.js không đổi. Bằng chứng: `stamp_diff.json`, `scope.json`, `census.txt`.

## Quyết định và SHA

Nguồn: owner (chat 13/11/2026), ngày 2026-11-13. Quyết định nguyên văn: “Bản đồ vành 10 km XD7 được duyệt như đề xuất; số liệu chỉnh được sau chơi thử”. Chỉ ghi quyết định này và mười câu trả lời D9; consumers held R1e/R2e/XB8c2 tiếp nhận riêng. Những số liệu/quota/tuyến còn PARTIAL trong audit XD7 giữ nguyên.

Record: `content/gfx/xd7/approval.json`, schema `hp.xd7.approval/1`, approved=true, approvedBy=`owner (chat 13/11/2026)`, approvedAt=`2026-11-13`.
Record SHA-256: `efcf2c89443684b0021c287e7f5fc2d9be08b0fc5807a5632e7e49b1fa859918`.
Map: `docs/XD7_MAP.png`, SHA-256 `2aad9fcf3ad73df077f07420e9f5db9679084e2c5f2302359d523680d85b4361`, byte-identical BASE; không rebuild hoặc render ảnh.

| Payload | SHA-256 BASE / unstamp(final) | SHA-256 final |
|---|---|---|
| district_mix | `158ea1506760042c86dfcf3d835e6689a2fbdb946480977d06418790ded88d35` | `accc77fce0e87b45910d02a7fbd8e4b8ad7b6d18b706d65b5873fdee1c7437f6` |
| placement | `320de56c412022fbcc489e8fe59bd07a536563e8af89b96bbca5690808b7d570` | `c5d522ac5d981e466a4dd2690ba7f5b6f618fc87a04a464fc681ab29033d3ebd` |

D9 SPEC SHA-256: `89e90d4ec1512001148f4b5af83e3d2be9e6150d67266ae66371762828bf3d9a`.
D9 SHA256SUMS SHA-256: `b59fdb4255d26ea9ef8439572a38e1ea7e75534a825bd8d3d809a98e72bebba4`.
D9 OWNER_ANSWERS_1311.md SHA-256: `bb5aff3ac3051c1284f63f7bb3cc6a1cd36e061b68416fec6a9dee7bc4006d06`.
SHA256SUMS chỉ thay dòng SPEC.md; PROVENANCE có 7 dòng. SPEC giữ nguyên phần trước §14 và nguyên văn cả mười câu hỏi. Mọi data/ và assets/ giữ nguyên byte.

## D9 — đáp án đã ghi

Bản tiếng Anh đầy đủ (24 dòng LF) tại `docs/v2/design/D9/OWNER_ANSWERS_1311.md`, nguồn “owner, chat 13/11/2026”; SPEC §14 thêm cột answer 13/11 và câu override yêu cầu.

| # | Quyết định | Consumers |
|---|---|---|
| OQ1 | waiting4: Bãi biển Đồ Sơn, Hòn Dấu, Bảo Đại, Tường Long; Cát Bà rời Sổ, Quán Hoa gộp Nhà hát lớn, 23 + 4 = 27. Chỉ khi flag ON; OFF giữ Sổ hiện tại. Không thêm ba hàng Sổ phụ; không dựng Đền Bà Đế chưa có vị trí. | M2, G16, D6, G13d |
| OQ2 | Duyệt capture 194 điểm để đối chiếu nội bộ; không làm texture, commit hoặc công bố. Job này ghi quyết định, không thực hiện capture. | owner, M1, M2 |
| OQ3 | Khu labels đúng §5.2; confidence là ghi chú, giữ QA khu3_a. | M2, H4 |
| OQ4 | Biển tĩnh y 0 và painted wet band; không tide. | M2, G6b |
| OQ5 | Sạp/xe đẩy người chơi trên bãi biển sang wave 3; lot id pattern giữ nguyên. | G0, M2 |
| OQ6 | Km post nắp xanh; game tự vẽ “Đồ Sơn + km”. | M1 |
| OQ7 | Bia Bến Nghiêng chỉ có tên địa danh + 13/5/1955 do game vẽ; không sao chép văn bia. | M2, landmark builder |
| OQ8 | Skiff, trawler, passenger mang quốc kỳ đỏ, sao vàng năm cánh do game vẽ; không số/tên/cờ khác; cọc lưới giữ pennant cam. | G6b, M2, D7 |
| OQ9 | Mộ đồng ruộng OFF. | M1, M2 |
| OQ10 | Sân/lễ hội chọi trâu OUT. | M1, M2 |

## A0–A5 và kiểm tra

| Gate | Kết quả / exit | Lệnh và evidence |
|---|---|---|
| A0 | PASS, 14/14 requires; map SHA đúng | `node E/audit_base.mjs`; `requires.json`, `base.txt` |
| A1 | PASS: XD7 runtime grep exit 1 (0 hits), D9 grep exit 0 (chỉ d9i_ingest) | Hai lệnh git grep trên BASE đúng pathspec; `census.txt` |
| A2 red | PASS failing-first, exit 1; lỗi đầu `XD7 placement not approved`, false !== true, không SyntaxError/timeout/skip | `node --test --test-concurrency=1 tests/gfx_xd7_approval.test.mjs`; `approval_base_red.tap`. Chép cùng test vào detached BASE: `detached_base_red.log/json`, 17 fail / 1 pass, exit 1 |
| A2 final | PASS, exit 0; 18 pass / 0 fail / 0 skip | Cùng lệnh plain Node; `approval_final.log/json`. Selector chạy lại qua register, không lỗi test này |
| A3 | PASS, --check exit 0; unstamp equality và ảnh/data/assets bất biến | `node tools/gfx/xd7_approve.mjs --approval content/gfx/xd7/approval.json --dir content/gfx/xd7 --check`; `approval_check.log/exit`, `audit_final.mjs`, `stamp_diff.json` |
| A4 regression | PASS, exit 0; 63 pass / 0 fail / 0 skip | Đúng tám tệp yêu cầu với `--import ./tests/net/register.mjs --test --test-concurrency=1`; `regression.log/json` |
| A4 plain D9 | PASS, exit 0; 12 pass / 0 fail / 0 skip | `node --test tests/v2/d9i_ingest.test.mjs`; `d9_plain.log/json` |
| A4 brand / i18n | PASS, exits 0 / 0 / 0 | `node tools/ci_brand_grep.mjs`, `node tools/check_i18n_js.mjs --ci`, `node tools/check_i18n_content.mjs --ci`; `brand`, `i18n_js`, `i18n_content` logs/json. Existing i18n findings remain within CI ratchets |
| A4 selector plan | PASS, exit 0; selected=86/1661, full=false | MAC_ATTACH `test_select.mjs --base d05b30ab25d4f1cdb481c4381459d480289bbbba --json --no-cache`; `selection.json`, `selection.exit` |
| A4 selector run | Exit 1; 18 failures matched on detached BASE; 4 precommit HEAD failures resolved after commit | Same selector `--base d05b30ab25d4f1cdb481c4381459d480289bbbba --run --no-cache`; `selector_run.log/json`, `base_env_comparison.json` |
| A4 postcommit | PASS, exit 0; ba tệp server đỏ do HEAD đã chạy lại toàn bộ sau commit | `node --test --test-concurrency=1 test/nx111_ride_cadence.test.js test/nx111_social.test.js test/nx112_u18_cohort.test.js` (cwd server); `postcommit_server.log/json`, `postcommit_source_tree.sha256` |
| A5 | PASS; exactly 18 files in WRITE_SET; Provides 9/9; diff whitespace clean | `scope.json`, `provides.json`, `git diff --cached --check`, `diff.stat` |

`TEST_SELECT pass=1040 fail=22 files=86 ms=1408067 skip=10`

Bốn lỗi raw selector ở nx111_ride_cadence, nx111_social và nx112_u18_cohort do HEAD chưa chứa approval.json hoặc content còn staged. Commit mã trước rồi chạy lại đúng ba tệp (toàn bộ test, không sửa assertion); tất cả pass. Amendment cuối chỉ đổi báo cáo ngoài content/js/shared/server/src; source tree của lần rerun giữ nguyên.

10 skip trong selector là điều kiện có sẵn: 2 thiếu R0 attach và 8 thiếu Python/Pillow; bộ test mới và hồi quy bắt buộc không skip.

Không chạy full suite. JSON selection và selector run đều dùng bản đọc-only qua MAC_ATTACH, cùng base ghim; không dùng ref noibo cục bộ.

## Đối chứng lỗi kế thừa

| Tệp | Số fail | Phân loại / nguyên nhân | Detached BASE evidence |
|---|---:|---|---|
| `tests/fix2fu_watchdog.test.mjs` | 3 | base/env: Linux-only process supervisor unavailable on macOS | `base_environment.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: Linux-only process supervisor unavailable on macOS | `base_environment.log` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | base/env: shared Apple GPU lease unavailable | `base_browser.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: Linux-only process supervisor unavailable on macOS | `base_i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Linux-only process supervisor unavailable on macOS | `base_migration.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: Linux supervisor cannot hold real NX07 startup on macOS | `base_migration.log` |
| `tests/pages/build_pages.test.mjs` | 2 | base/inherited: Inherited source-context findings on unchanged Pages input | `base_pages.log` |

`compare_base.mjs` so cùng tên test, tệp, lỗi đầu; riêng Pages so cả danh sách source-context cùng số lần xuất hiện. Các lỗi này là base/env hoặc base/inherited theo quy tắc Mac, không sửa gate hoặc nguồn read-only. Test browser hiện có được chạy theo selector trên đường headless + gpulock; cả hai cây bị shared Apple GPU lease timeout, không có GPU/visual/performance claim. Test Pages hiện có dùng stub_wrangler kiểm cổng từ chối; không phát hành hay truy cập tài khoản.

Các fixture Linux bị lỗi cleanup được dừng chỉ khi còn xác minh được chuỗi cha và CWD thuộc job; bằng chứng `owned_fixture_cleanup.jsonl`, `owned_exit_cleanup.jsonl`. Đối chứng watchdog/I1e dùng --test-force-exit và hook cleanup chỉ trong E sau khi ghi kết quả, giữ nguyên mã test và lỗi /proc. Một diagnostic chạy sai CWD đã được loại khỏi bằng chứng; proof hợp lệ là detached_base_red.json (cwd E/base).

## Phạm vi và gaps

Incidental: none. 18 tệp: 3 JSON XD7, 5 tool, 2 tài liệu XD7, 4 tài liệu D9, 3 test, 1 báo cáo. Không sửa js/server/css/v2/runtime, params, builder, ảnh, D9 data/assets hoặc KNOWLEDGE.md; không push/deploy/install/download/API trả phí; không tác tử con.

PNG vẫn mang footer đề xuất cũ vì quyết định ràng buộc đúng byte ảnh; HTML footer mới có literal duyệt 13/11/2026 theo quyết định đã ghi. Không đưa thêm string từ content/player vào sink DOM/canvas. KNOWLEDGE.md:12931 còn dòng cũ; host cập nhật riêng (read-only trong job).

HOST_FOLLOWUP: PID 19051 (/Users/macstudio/hp-world-work/jobs-out/OWN1311/base, tạo Fri Nov 13 12:39:01 2026); PID 87600 (/Users/macstudio/hp-world-work/macq/wt/OWN1311, tạo Fri Nov 13 12:35:09 2026); PID 87612 (/Users/macstudio/hp-world-work/macq/wt/OWN1311, tạo Fri Nov 13 12:35:09 2026) là các fixture còn lại sau lần đối chứng force-exit, đã bị reparent. Không signal khi thiếu chuỗi cha đang sống; cần host xử lý theo MAC HOST RULES. Chi tiết `orphan_fixture_followup.json`; yêu cầu cho phép dừng hai PID 87600 và 87612 đã gửi trong phiên, chưa có phản hồi. Đây là gap vận hành fixture; kết quả TASK/A0–A5 của deliverable được ghi riêng ở trên.

## OWN1311 (2026-11-13)

Đóng dấu lên payload canonical hiện có và ràng buộc SHA-256 ảnh cùng SHA-256 nguồn; unstamp phải phục hồi byte gốc. Rebuild luôn xuất approved:false, cần approval mới. D9 quyết định nằm riêng khỏi nguồn; chỉ sửa §14 và checksum SPEC. Trên Mac, đối chứng fixture Linux phải giám sát chuỗi cha/CWD liên tục trước khi force-exit để tránh fixture bị reparent; không kill theo tên/port hoặc đụng lock/tệp của job khác.

STATUS: GO
