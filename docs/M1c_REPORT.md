# M1c — dừng tại hợp đồng manifest Đồ Sơn

Base ghim và HEAD trước sửa: `b47f76701bf49f783d7ac25c193c9285410450c9`; nhánh `mac/M1c`. Bằng chứng ngoài repo: `/Users/macstudio/hp-world-work/jobs-out/M1c`. Thay đổi thực tế chỉ gồm báo cáo; chưa có runtime hoàn chỉnh.

## Kết luận hợp đồng

**STOP NO-GO: `content/doson/manifest.json` thiếu ngân sách resident/admission per-TIER.** TASK, phần Interim contract, quy định: “A missing needed field ⇒ STOP NO-GO naming it (never guess or edit content/doson/**).” Vì vậy không triển khai TASK 1–4 trên dữ liệu chưa đủ hợp đồng.

Đã đọc manifest nguyên blob trên base, `docs/M1b_REPORT.md`, `docs/doson/M1_CONTRACT.md`, nguồn `tools/doson_budget.mjs`, caps D9, CLAUDE.md và phần tọa độ/địa hình liên quan trong KNOWLEDGE.md; WAVE2 PLAN đọc qua MAC_ATTACH. Mọi tệp này giữ nguyên.

Manifest có đúng các khóa gốc: `buildings`, `cells`, `corridor`, `corridorStart`, `cut`, `inputs`, `rCut`, `schema`, `seam`, `tile`. Không có ngân sách giới hạn resident hoặc liên kết đến bảng ngân sách. `cells[].tier` là chi phí đo của từng ô, không phải giới hạn. `tools/doson_budget.mjs` chỉ ghép `tier` vào `manifest.cells`; bảng giới hạn được ghi riêng vào `budget.json`.

`content/doson/budget.json` có `profiles.T0|T1|T2|T3.{residentCells,triangles,calls,bytes,radiusM,perCell}`; bảng đó không nằm trong manifest, và không có `sliceMs`. Không tự thêm fetch, ghép thuộc tính giả hoặc dùng CITYX thay cho đầu vào manifest đã bị thiếu. Cần gói dữ liệu bổ sung hợp đồng vào manifest, hoặc đặc tả tiếp nối cho phép dùng sidecar rõ ràng, trước khi tiếp tục M1c.

## Manifest field map trên base

SHA-256 manifest: `2fd7212a47487fe2b7d211190fb596305c06e7d42f73e83706eb0f8d52f0392c`; 107 ô. Chi tiết máy đọc: `manifest_fields.json`.

| Trường cần | Đường dẫn thật | Kết quả |
|---|---|---|
| key/file | `cells[].key`, `cells[].file` | Có trên cả 107 ô |
| extent | `cells[].x`, `.z`, `.size` | Có; góc tối thiểu theo mét, size 450 |
| integrity/packed bytes | `cells[].sha256`, `.bytes` | Có |
| cost per-TIER | `cells[].tier.T0…T3.{triangles,calls,bytes}` | Có |
| budget per-TIER | Không có trong manifest | **FAIL bắt buộc dừng** |
| seam point | `seam.cut` (cũng có `cut`, `corridorStart`) | `[4780,8792]` |
| mẫu hành lang | `corridor.samples[].{s,median}` | Có; không dùng làm phép đo runtime |

## API và phạm vi chưa giao

| Thành phần | Trạng thái |
|---|---|
| `dosonEnabled`, `dosonBudget`, `dosonSelect`, `dosonContains` | Chưa triển khai do A0 FAIL |
| `createDosonLoader`, abort/retry/timeout/fatal/budget lifecycle | Chưa triển khai |
| `createDoson`, grey-box build, worker bridge, dispose counters | Chưa triển khai |
| `zone()` schema `hp.zone/1`, ground adapter | Chưa triển khai |
| Probe 107 ô, maxima T0–T3, coverage 50 m, T1 ⊂ T3, determinism | Chưa đo; không thay bằng số liệu M1b |
| Fixture và bộ test final | Chưa giao; chỉ chạy chứng nhân đỏ đầu tiên theo đề |

Hook main/world chờ R1h; roads và seam thuộc M1d; GPU/hình ảnh và điện thoại thật thuộc H4. Không có GPU claim, owner approval hoặc visual approval.

## A0–A6 và kiểm chứng

- A0: `requires.json` ghi **13/13** source REQUIRES/REQUIRES_NOT đạt trên base, dùng RegExp m. REQUIRES_LOG do host kiểm; không đọc hoặc tạo final_gate.log. Kiểm field map FAIL ở ngân sách manifest như trên.
- A1: `census.txt` có 16 dòng tham chiếu trên base trong tests/tools/js. Không dòng nào buộc sửa census ngoài WRITE_SET; không incidental edit.
- Test-first: tạo tạm đúng `tests/doson_loader.test.mjs`, tự nạp `./net/register.mjs` đầu tệp, chạy plain Node trên HEAD vẫn bằng base. Kết quả **0 đạt / 1 lỗi assertion / 0 skip**, thông báo đúng `M1c dosonEnabled missing`; không SyntaxError/timeout. Lệnh: `node "$OUT/deadline.mjs" 900 node --test --test-concurrency=1 tests/doson_loader.test.mjs`; exit 1. Nguồn chứng nhân lưu `base-red.test.mjs`, log `base-red.tap`; xóa tệp tạm do dừng hợp đồng, không commit test đỏ vào repo.
- A2 final và A3 real runtime probe: chưa chạy, bị chặn bởi A0; không ghi PASS hoặc tạo số liệu probe giả.
- A4: `pages_diff.json` xác nhận selected set **1.499 → 1.499**, thêm/bớt = `[]`, không có `content/doson/**`; diff sáu tệp boot exit 0 và SHA-256 từng tệp khớp. Đây là bằng chứng payload giữ nguyên khi chưa thêm runtime; yêu cầu có hai tệp JS mới chưa đạt.
- A5 hồi quy chỉ định: **42 đạt / 0 lỗi / 0 skip**, exit 0 (`regression.tap`). `check_i18n_js --ci` và `ci_brand_grep` đều exit 0; JS có 9.071 finding của ratchet cũ, 0 chuỗi mới; content brand 0 hit (`i18n.log`, `brand.log`, `regression_exits.json`).
- A5 selector: `selection.json` ghi **full=false**, 31/1.676 tệp được chọn. Chạy đúng script primer host (SHA-256 giống MAC_ATTACH: `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`) với `--base b47f76701bf49f783d7ac25c193c9285410450c9 --run --no-cache --test-timeout 120000`, deadline 2.400 s. Exit 1; dòng thật: `TEST_SELECT pass=539 fail=5 files=31 ms=858070 skip=1` (`selector_run.log`, `TEST_SELECT.txt`). Không chạy full suite; skip cũ là `attached inputs and recorded CSV hash, when explicitly enabled` do `R0_OV not set`. Nhóm v2 139/0/0, other 233/0/0 và server 28/0/0.
- Base/env: **5/5 lỗi có nguyên thông báo/stack giống detached BASE**, chỉ chuẩn hóa root và thời gian; năm tệp test/tool liên quan có SHA-256 bằng nhau (`base_env_comparison.json`). Ba ca `tests/fix2fu_watchdog.test.mjs` báo `ENOENT scandir /proc`; `base_watchdog_selector.log` có `TEST_SELECT pass=0 fail=3 files=1 ms=35915`. Hai ca `tests/pages/build_pages.test.mjs` là refusal của release plan và dry-run dùng `tests/pages/stub_wrangler.mjs`; BASE đạt 32/2/0 (`base_pages.tap`), không chạy Wrangler thật hoặc đọc tài khoản Cloudflare. Dependency BASE tái dùng thư mục có sẵn trong worktree, không cài/tải thêm (`base_dependencies.json`). Các lỗi này không phải lý do NO-GO.
- Watchdog còn giữ handle sau lỗi nên `--test-timeout` không thoát tệp; dọn chỉ PID có birth/ancestry/cwd đã xác minh thuộc phiên (`owned_selector_before.json`, `owned_watchdog_finish.json`, `owned_base_before.json`, `owned_base_watchdog_finish.json`). Lượt BASE trực tiếp trước đó chạm deadline 300 s (`base_watchdog.tap`), không che giấu lần timeout. `owned_cleanup_verified.json` xác nhận không còn PID fixture đã dọn; detached BASE đã được gỡ sau đối chiếu.
- A6/Provides/self-review: diff chỉ có báo cáo; `git diff --check` đạt, không incidental (`write_set.json`, `diff_stat.txt`). `provides.json` ghi thiếu cả 7 pattern runtime/probe; `self_review.md` giữ required FAIL, nên không thể GO. Báo cáo docs và jobs-out khớp byte.

## Incidental

Không có. Thay đổi chỉ `docs/M1c_REPORT.md`; content, js, index.html, Pages manifest và KNOWLEDGE.md giữ nguyên. Không push/deploy/restart/install/download/paid API; không agent con.

## M1c (2026-11-13)

Phân biệt cost và budget ngay tại cổng hợp đồng. Một bảng sidecar hợp lệ không tự trở thành thuộc tính của manifest mà caller được phép dùng. Khi đặc tả buộc dừng vì thiếu trường, lưu blob/hash/field map cụ thể và báo giới hạn còn thiếu; không suy ra ngân sách từ CITYX hoặc đổi content ngoài WRITE_SET. KNOWLEDGE.md giữ read-only, bài học đặt tại đây.

STATUS: NO-GO: manifest thiếu ngân sách resident/admission per-TIER bắt buộc
