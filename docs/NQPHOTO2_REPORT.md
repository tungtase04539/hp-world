# NQPHOTO2 — báo rõ thời gian chờ khi mở ảnh lớp liên tiếp

Kết quả: **GO cho bản sửa client**. Start nhận `429/rate_limited` ở giây +20 trả `false`, giữ `idle`, không tự thử lại và báo đúng **“Vừa chụp xong — chờ 40 giây rồi mở ảnh mới nhé.”**. Nút Start mở lại khi hết hạn; Start tại +61 giây thành công. Khách và chủ đang bị giới hạn vẫn Join ảnh của chủ khác ngay.

- Base cố định: `9d4bf7a7c1cbdb1c24f7a7627ee76c750f84395c`, dòng LIVE HOTFIX LINE; không dùng ref noibo.
- Nhánh: `mac/NQPHOTO2`; commit mã: `3a77073791dadf20d8dade3537d9f004b794c2cd` — `Ảnh lớp: báo thời gian chờ khi mở ảnh mới`.
- Máy chủ và limiter không đổi. `js/main.js` giống từng byte với base, vẫn 1798 dòng.
- Không push, deploy, release, stash, Docker hay tác tử con. Không commit thư mục `E/`.

## Thay đổi

`session.js` ghi thời điểm Start thành công theo `now()/offset`, cung cấp `startWaitSeconds` và chỉ xử lý riêng đúng lỗi Start `429/rate_limited`. Các lần bị từ chối tiếp theo không đẩy lùi hạn đã biết. Không chuyển sang SOLO khi bị giới hạn. Start hoặc Join thành công xóa thông báo chờ.

`ui.js` hiển thị bộ đếm mỗi giây, giữ thông báo khi đóng/mở bảng, khóa riêng Start và giữ Join hoạt động. Chuỗi lấy từ `content/nq/classphoto.json` qua `contentTable`, `contentText`, `uiFormat`, `setUiText`; thông báo có `role="status"`. Bản tiếng Anh là “Just finished a photo — wait {n} s before starting another.”.

Client mới không biết lần Start trước sẽ báo chờ thận trọng tối đa 60 giây kể từ lỗi. Khoảng chờ tương đối được giữ khi lần poll đầu tiên đồng bộ offset. Lịch sử này chỉ tồn tại trong phiên client; chưa có `Retry-After` từ máy chủ, nên sau tải lại có thể chờ lâu hơn thời gian còn lại thực tế.

## Kiểm thử bản sửa cuối

Tệp mới `tests/nq/nqphoto2_start_limit.test.mjs` bắt đầu bằng `await import('../net/register.mjs');`, sau đó mới import động các mô-đun. Harness dùng `createRouter`, `register`, `createClassPhotoSession` và transport thực theo mẫu NQFIX2.

| Gate | Kết quả | Bằng chứng trong gói kết quả |
|---|---|---|
| 8 ca mới trên base, Node thường | 0 pass, 8 fail | `base-plain.log` |
| 8 ca mới trên base, có preload register | 0 pass, 8 fail | `base-preload.log` |
| Bản cuối: test mới + NQFIX1F + NQFIX2 + server classphoto | 42 pass, 0 fail, 0 skip | `targeted-plain.log` |
| Bản cuối: test mới với preload register | 8 pass, 0 fail, 0 skip | `targeted-preload.log` |
| ESM syntax cho session, UI, test mới | Đạt | `node --input-type=module --check < file` |
| Whitespace và phạm vi diff | Đạt | `git diff --check`; server/main giống base |

Lệnh gate bắt buộc, chạy tại gốc worktree với timeout 180 giây:

```sh
node --test tests/nq/nqphoto2_start_limit.test.mjs tests/nq/nqfix1f_classphoto.test.mjs tests/nq/nqfix2_classphoto_leave.test.mjs server/test/nq_classphoto.test.js
node --import ./tests/net/register.mjs --test tests/nq/nqphoto2_start_limit.test.mjs
```

8 ca gồm: +20s/+61s ở ba mức lệch đồng hồ 0/−90s/+120s; khách và chủ bị giới hạn Join ngay; client mới qua lần đồng bộ đồng hồ đầu ở ba mức lệch; UI thật kiểm tiếng Việt/Anh, đóng/mở lại, bộ đếm, trạng thái nút và không tự Start. Hai ca lệch đồng hồ của client mới được bổ sung sau lượt selector: chúng đỏ trước chỉnh offset, xanh sau sửa (`clock-regression-red.log`). Cả 8 ca cuối đều được chứng minh đỏ trên base, không chỉ phiên bản test ban đầu.

## Selector và đối chiếu base

Đã chạy đúng lệnh với `HPW_NO_DEPLOY=1`, thư mục tạm riêng và timeout 5400 giây:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9d4bf7a7c1cbdb1c24f7a7627ee76c750f84395c --run
```

```text
TEST_SELECT pass=5107 fail=30 files=491 ms=3192025 skip=24
```

Kế hoạch chọn 492/2082 tệp, `full=false`; chạy 491 tệp sau một Darwin quarantine. Không chạy full suite; không có tình huống `SELECTOR_FULL_SKIPPED`. `tests/nq/nqfix1ffu_preview_layout.test.mjs` do selector chọn đã chạy headless và đạt. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env vì watchdog dùng `/proc`; CI Linux chạy lại.

Selector chạy trên bản sửa trước bổ sung xử lý lần đồng bộ offset của client mới. Sau chỉnh cuối đã chạy lại đầy đủ 42 gate bắt buộc, 8 ca với preload và gói GPU; không tuyên bố đã chạy lại toàn bộ selector trên commit cuối.

Phân loại **30 lỗi selector: 28 base/env, 2 hết sau commit; không còn lỗi chưa giải thích của bản giao**. Lượt đối chiếu đầu chỉ chạy đúng 30 tên ca đỏ trên cây base sạch, giữ nhóm/cwd/preload của selector: `BASE_REPLAY pass=4 fail=26 files=19 filtered_skip=0`. Cả 26 ca trùng thông báo lỗi với lượt nhánh; chỉ chuẩn hóa PID trong đường dẫn `/proc`. Không sửa assertion hoặc fixture để làm xanh.

| Tệp đỏ của selector | Số ca | Đối chiếu / phân loại |
|---|---:|---|
| `server/test/i1a_economy.test.js` | 1 | base/env: thiếu đường dẫn Linux `/work/i1a-restart-XXXXXX` |
| `server/test/i1e_internal.test.js` | 1 | base/env: thiếu `/proc/self/task/.../children` |
| `server/test/m4_settle.test.js` | 1 | base/env: cùng `12000 !== 10000` |
| `server/test/nx112_u18_cohort.test.js` | 2 | Đã hết: guard yêu cầu content trùng blob Git; commit JSON rồi chạy nguyên tệp đạt 6/6 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 | base/env: chạy nguyên tệp trên base tái hiện đúng `minimizedReplay.verified=false` và `child-rss-ceiling` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env: cùng assertion inventory/baseline `false !== true` tại dòng 238 |
| `tests/nq/nqoe_cert.test.mjs` | 1 | base/env: cùng hash `assets/n2/nq_hs_female.glb` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: `prctl` không có trên Darwin |
| `tests/pages/build_pages.test.mjs` | 1 | base/env: cùng kích thước `D_portrait_man_ga.webp`, 10650 thay vì 42648 |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | 3 | base/env: cùng khác biệt manifest đã pin |
| `tests/pages/cifix76_rg4a_oracles.test.mjs` | 1 | base/env: cùng hash bằng chứng world T3 |
| `tests/pages/rgclean3b_slice.test.mjs` | 1 | base/env: cùng metadata/hash SENS1 |
| `tests/ring_a_ne.test.mjs` | 1 | base/env: cùng hash `tools/gfx/kit_cost.mjs` |
| `tests/ring_a_sw.test.mjs` | 1 | base/env: cùng hash `tools/gfx/kit_cost.mjs` |
| `tests/sensitive_sites.test.mjs` | 1 | base/env: cùng hash `js/citygen.js` |
| `tests/shuttle/b_court.test.mjs` | 1 | base/env: cùng dữ liệu hình học/hash nguồn |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: thiếu `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: supervisor yêu cầu Linux `/proc` và `prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: cùng lỗi supervisor Linux và startup hold |

NX140 biến động giữa các lượt: lượt base có lọc đạt 2 ca; nguyên tệp trên nhánh đã commit đạt 2/3; nguyên tệp trên base đạt 0/3, tái hiện cả hai lỗi selector và thêm lỗi negative control đồng bộ. Không xem lượt xanh đơn lẻ là bằng chứng ổn định. `base-nx140-full.log` ghi HEAD base trước chạy và khôi phục đúng nhánh/commit sau chạy; `nx140-committed.log` giữ nguyên kết quả đỏ. NX112 nguyên tệp sau commit đạt 6/6 trong `nx112-committed.log`.

Bằng chứng phân loại: `test-select.log`, `test-select-plan.json`, `base-selected.log`, `base-case-filter.json`, `base-error-comparison.json`, `base-comparison-final.json`, `base-nx140-full.log`. Các lỗi base/env được giữ nguyên để CI Linux đánh giá lại.

## Bằng chứng cho chủ dự án

Gói `E/owner/` có 6 PNG, harness tái chạy, `measurements.json` và `tom_tat.txt` 7 dòng tiếng Việt. Bản sao giao tại `/Users/macstudio/hp-world-work/jobs-out/NQPHOTO2/owner/`.

- PC 1280×800 và viewport điện thoại 390×844, DPR tương ứng 1/2, tier 1.
- Mỗi kích thước có ảnh +20s báo chờ 40 giây, +61s mở ảnh thành công, và Join vẫn sẵn sàng khi chủ bị giới hạn.
- GPU thật qua `node tools/qa/gpulock.mjs run -- node E/owner/capture.mjs`, timeout 1500 giây; renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
- Chú thích tiếng Việt bằng HTML; thông báo không tràn theo đo `scrollWidth == clientWidth`. Hash session/UI/content của capture trùng mã cuối (`source-hashes.json`).

Phạm vi ảnh là giao diện/router thật trong cảnh Three thử nhỏ; không phải chứng nhận toàn thành phố hay đo hiệu năng thiết bị điện thoại vật lý. Lượt capture đầu lỗi đường dẫn của harness đã được sửa, log giữ ở `owner/capture-attempt1.log`; lượt cuối đạt ở `owner/capture.log`.

## Ngoài WRITE_SET (cần thiết)

- `content/nq/classphoto.json:22`: thêm đúng một dòng `labels.startWait` Việt/Anh cạnh `labels.unavailable`. Cần thiết để dùng nguyên văn thông báo yêu cầu và tuân thủ luồng `ui_text`, không nhúng chuỗi content trực tiếp vào JS.
- `KNOWLEDGE.md:1`: thêm 5 dòng ghi hành vi, giới hạn client mới và regression, theo yêu cầu cập nhật sổ tay tại `CLAUDE.md:13`.
- `docs/NQPHOTO2_REPORT.md`: báo cáo được task yêu cầu. Bản sao giống hệt ở `E/NQPHOTO2_REPORT.md` và thư mục kết quả.

## Test oracles updated

Không có. Không sửa test cũ, không nới assertion, không thêm skip/todo, không đổi server hoặc công cụ kiểm tra text/build.

## Incidental

Không có chỉnh sửa census/registry/snapshot ngoài phạm vi.

## Vận hành và giới hạn

Bắt đầu 08:24:12 UTC ngày 18/11/2026. Riêng selector mất 53 phút 12 giây, vượt mục tiêu 45 phút của job; các lượt đối chiếu và đóng gói tiếp tục để hoàn thành bằng chứng bắt buộc. Không lấy thời gian chờ hoặc lỗi base/env làm lý do bỏ kiểm thử.

Hai lượt I1e dùng `/proc` để dọn fixture bị lỗi trên Mac. Chỉ dừng các PID fixture do chính lượt kiểm thử này tạo, sau khi xác minh ancestry về shell sở hữu và cwd trong worktree; hồ sơ `owned-fixture-cleanup.json`, `base-owned-fixture-cleanup.json`. Mọi temp của job đặt dưới `/Users/macstudio/hp-world-work/tmp/NQPHOTO2` và dọn sau kiểm thử. Không can thiệp tiến trình hoặc tài nguyên của job khác.

Kiểm tra nghiệm thu metadata dùng primer `accept_check.mjs --no-tests` sau commit báo cáo, tránh chạy lại selector 53 phút; kết quả riêng ở `accept-check.json`/`accept-check.log`. Tùy chọn này không thay thế các lượt kiểm thử và đối chiếu base đã ghi phía trên.

STATUS: GO
