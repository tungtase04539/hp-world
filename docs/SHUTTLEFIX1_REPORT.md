# SHUTTLEFIX1 — báo cáo sửa đá cầu, 17/11/2026

Base ghim: `d89a30d9bfaa4bc7da7ff8646b8c2753dc867665`; nhánh `mac/SHUTTLEFIX1`.

Đã sửa đủ bốn phát hiện nhóm `shuttle` trong `AUDIT_1711.json` nhận qua MAC_ATTACH. Chưa push/deploy/release; bằng chứng nằm ngoài Git.

## Thay đổi

| Phát hiện | Sửa và hành vi sau sửa |
| --- | --- |
| Input bị ghi trước kiểm tra, auto-pause tua lùi | Chỉ append sau `run.press` thành công; kẹp timestamp theo thời gian sim/input trước/trần 30 phút. Pause không lùi quá thời gian đã nhận. Event bị từ chối không vào nhật ký. |
| L1/L2 idle vượt 30 phút văng `bad_time` | `tick` bão hòa ở `MAX_SIM_MS`, trả kết quả ended/incomplete thay vì văng lỗi; rAF vẫn được lên lịch. Validator input mạng vẫn giữ trần cứng. |
| Mọi từ chối thành lỗi mạng | Ánh xạ riêng lượt sai/đã đóng/hết hạn, giới hạn ngày, chưa mở bậc/tài khoản, đăng nhập, offline, mạng, máy chủ bận và rate-limit; copy VI/EN qua UiText. Chỉ nhóm có thể phục hồi mới có Thử lại, giữ cùng body/requestId. Ladder online chờ tiến độ server và không fallback sao solo. |
| Receipt không được dọn | Timer `shuttle_cleanup` hằng ngày gọi `pruneRuns`, xóa đúng hàng có `finished_at` cũ hơn 30 ngày. Giữ lượt mở, receipt đúng biên 30 ngày và mọi bảng progress/ledger/daily. |

Gateway trả `canPlay=false` cùng `dailyLimitReached=true` khi hết giờ; route xét cờ giới hạn trước để trả đúng `daily_limit`, tách khỏi `not_eligible`.

## Hồi quy mới và đối chứng BASE

Hai tệp tự import register ở câu đầu, mọi import repo sau đó đều động:

- `tests/shuttle/fix1.test.mjs`: 11 ca — hitch có input rồi resume và hoàn thành qua service máy chủ thật/PGlite; queued timestamp và input bị từ chối; press vượt trần; L1/L2 tick/rAF vượt trần; lỗi start/finish VI/EN, quyền thử lại và body idempotent; ladder online không nhận sao solo.
- `server/test/shuttle_retention.test.js`: 3 ca — PGlite giữ biên/open/recent receipt và finish idempotency, sao không trả hai lần, trần thưởng ngày VN/daily attempts còn nguyên; route thực nối timer và phân biệt giới hạn ngày/eligibility; oracle census nhận đúng `daily_limit` nhưng vẫn bắt write/control sai.

| Cách chạy cùng byte test | BASE ghim | Sau sửa |
| --- | --- | --- |
| `node --test tests/shuttle/fix1.test.mjs server/test/shuttle_retention.test.js` | 0 pass / 14 fail | 14 pass / 0 fail |
| Thêm `--import ./tests/net/register.mjs` | 0 pass / 14 fail | 14 pass / 0 fail |

Không skip/todo/cancel trong hồi quy mới. BASE dùng checkout detached từ đúng SHA ghim trong thư mục kết quả, chỉ chép hai test mới để chạy; không sửa source BASE. Log: `logs/base-plain.tap`, `base-preload.tap`, `final-plain.tap`, `final-preload.tap` tại `jobs-out/SHUTTLEFIX1`.

## Regression selector

Lệnh đã chạy với timeout 5400 giây, cho phép chờ suất Mac tối đa 20 phút:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d89a30d9bfaa4bc7da7ff8646b8c2753dc867665 --run
```

Chọn 478/1989 tệp, `full=no`; sau quarantine Darwin chạy 477 tệp. Không chạy full suite. Tổng kết nguyên văn:

```text
TEST_SELECT pass=4746 fail=32 files=477 ms=3810837 skip=24
```

Lượt đầu phát hiện oracle route census chưa nhận mã `daily_limit` mới: báo hai auth gap giả cho shuttle ở hai chế độ cờ, kéo theo bốn fail reporter trong NX102/NX211. BASE không có lỗi này. Đã bổ sung đúng mã từ chối (xem mục Test oracles updated), giữ kiểm tra control/status/write, và chạy selection tăng dần cho hai tệp vừa đổi:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d89a30d9bfaa4bc7da7ff8646b8c2753dc867665 --files server/scripts/route_census.mjs,server/test/shuttle_retention.test.js --run
TEST_SELECT pass=1209 fail=10 files=97 ms=1526040 skip=8
```

Selection tăng dần chọn 98 tệp, `full=no`, chạy 97 sau quarantine Darwin; bao gồm ba kiểm thử OPS1 ngoài selection đầu. NX102/NX211 đạt sau cập nhật oracle. Hai ca NX112 ở lượt đầu đỏ vì gate `worktree sources must equal the tracked Git blobs`: source đang sửa chưa commit. Lượt tăng dần bắt đầu một capture trước commit, nên còn một lỗi provenance sau khi HEAD đổi. Sau commit mã `231d92423`, chạy riêng toàn bộ NX112 bằng `runTests` của primer (cùng group/cwd/cờ Node, timeout 5400 giây), đạt cả 6 ca và không sửa assertion:

```text
TEST_SELECT pass=6 fail=0 files=1 ms=86951
```

Các lỗi còn lại được đối chứng trên checkout BASE ghim với cùng nhóm/cwd/preload (riêng I1e dùng log đầy đủ đã lưu), cùng tên và nguyên nhân. Lỗi nguồn UiText đã có sẵn được ghi `base/pre-existing`, tách khỏi lỗi môi trường macOS `base/env`. Không còn lỗi mới do SHUTTLEFIX1.

| Tệp đỏ được chọn | Lượt đầu / BASE | Phân loại và kết quả cuối |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 / 1 fail | base/env: Fixture dùng /work/i1a-restart-XXXXXX; thư mục Linux /work không có trên Mac. |
| `server/test/i1e_internal.test.js` | 1 / 1 fail | base/env: Fixture đọc `/proc/self/task/<pid>/children`; macOS không có `/proc`. |
| `server/test/nx102_route_census.test.js` | 4 / 0 fail | fixed-oracle: Oracle chưa nhận daily_limit; thêm đúng mã theo yêu cầu 3. Lượt bổ sung chạy lại đạt, 0 fail. |
| `server/test/nx112_u18_cohort.test.js` | 2 / 0 fail | fixed-provenance: Gate yêu cầu source/blob khớp Git; commit mã 231d92423, chạy riêng sau commit đạt 6/6, không sửa test. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 / 3 fail | base/env: Native Darwin/arm64 vượt child-rss-ceiling; hai replay injected không verified, cùng BASE. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 / 4 fail | base/env: macOS thiếu `prctl`, supervisor Python dừng trước fixture. |
| `tests/pages/build_pages.test.mjs` | 2 / 2 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/cifix111_rgclean3c_integration.test.mjs` | 1 / 1 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/glb_parts.test.mjs` | 1 / 1 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/rgclean3b_slice.test.mjs` | 1 / 1 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 / 1 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/rgclean3d_slice.test.mjs` | 1 / 1 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/rgclean3e_slice.test.mjs` | 1 / 1 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/pages/rgclean3n_slice.test.mjs` | 2 / 2 fail | base/pre-existing: Ba diagnostic UiText có sẵn tại js/nq/vase/overlay.js:52:20,54:41,55:41. |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1 fail | base/env: macOS không có `/proc`; cùng ca timeout/cleanup. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 / 2 fail | base/env: NX75 supervisor bắt buộc Linux `/proc` + `prctl`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 / 4 fail | base/env: Supervisor chỉ hỗ trợ Linux; startup không được giữ và ba ca từ chối host. |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env `/proc` trên macOS; CI Linux chạy lại. Mọi browser test có trong selection đã chạy headless theo selector. Log đầy đủ: `logs/test-select.log`, `logs/test-select-delta.log`, `logs/test-select-committed-nx112.log`; đối chiếu: `failure-comparison.json` và `logs/base-*.log` tại thư mục kết quả. Không áp dụng `SELECTOR_FULL_SKIPPED` vì cả hai selection không chọn FULL.

Ca I1e cũ thất bại vì `ENOENT ... scandir '/proc'`, đồng thời để hai fixture interval giữ worker. Chỉ dọn hai PID do chính lượt selector này sinh, sau khi kiểm lại từng chuỗi tổ tiên đến shell đã khởi chạy và cwd chính xác trong worktree; không dừng worker/runner/selector. Bằng chứng lượt đầu: `i1e-owned-cleanup.json`; lượt tăng dần lặp lại cùng lỗi nền và dọn hai fixture riêng theo cùng kiểm chứng, lưu `i1e-delta-owned-cleanup.json`. Chạy cùng tệp trên BASE cũng cho 10 pass/1 fail, cùng tên ca và lỗi `/proc` (`logs/base-tests__v2__i1e_activation.test.mjs.log`). Helper đối chứng dừng khi một fixture đã biến mất, không gửi tín hiệu cho PID chưa xác minh; log Node vẫn có tổng kết đầy đủ. Không sửa test cũ hoặc cơ chế supervisor dùng Linux.

## Bằng chứng GPU và kiểm tra tĩnh

- `E/owner/` có sáu PNG kèm chú thích tiếng Việt bằng HTML và `tom_tat.txt` 7 dòng; bản bàn giao ở `/Users/macstudio/hp-world-work/jobs-out/SHUTTLEFIX1/owner/`.
- `timeout 2400s node tools/qa/gpulock.mjs run -- node E/owner_capture.mjs`: 7 kịch bản đạt, 0 page error; `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, TIER 1. Chrome headless, HTTP cổng 0, chặn mạng ngoài, đóng context/browser/server của job.
- Ảnh đã xem trực tiếp: tiếp tục sau hitch, replay nhận 3 sao, lượt không hợp lệ VI/EN chỉ còn quay lại, giới hạn ngày trên điện thoại và offline có Thử lại. Đây là controller/HUD/sân cầu production trong fixture local với clock và phản hồi lỗi được điều khiển; không chứng nhận toàn thành phố hay hiệu năng. Replay máy chủ/PGlite được chứng minh riêng bằng test Node.
- Syntax ESM các JS/MJS thay đổi đạt với `node --input-type=module --check` qua stdin. Cổng release UiText của `controller.js`, `errors.js`, `index.js` và `copy.json` đạt; không sửa scanner/build tool. `git diff --check` đạt.

## Ngoài WRITE_SET (cần thiết)

- `content/shuttle/copy.json`: bổ sung 11 thông báo VI/EN trong bảng copy đã được phát hành, cần cho yêu cầu thông báo trung thực và loading online; dùng nguyên `contentTable`/`contentText`/`setUiText` hiện hữu, không thêm sink raw từ JSON.
- `server/src/api/shuttle.js`: nối service retention vào timer có lifecycle của app, và tách `daily_limit` từ cổng eligibility để đáp ứng phát hiện 3/4. Không đổi quyền chơi hoặc limiter.
- `server/scripts/route_census.mjs:19`: oracle u18 chỉ nhận các mã cũ, khiến phản hồi 403 `daily_limit` mới bị nhận nhầm thành auth gap. Bổ sung đúng mã từ chối mà yêu cầu 3 của SHUTTLEFIX1/AUDIT_1711 đòi hỏi; giữ nguyên phép kiểm HTTP status, control và mọi write.

## Test oracles updated

- `server/scripts/route_census.mjs:19`: trước `['playtime_over', 'not_eligible', 'NOT_ELIGIBLE', 'NO_SESSION']`; sau `['playtime_over', 'daily_limit', 'not_eligible', 'NOT_ELIGIBLE', 'NO_SESSION']`. Căn cứ: SHUTTLEFIX1 §3 và phát hiện `shuttle` thứ ba trong `AUDIT_1711.json` yêu cầu phân biệt từ chối giới hạn ngày với chưa đủ điều kiện. Đây là danh sách mã của oracle, không phải sửa hoặc bỏ assertion; regression mới vẫn đòi bắt mọi write và control thất bại.

## Incidental

Không có chỉnh sửa incidental ngoài phạm vi.

## Giới hạn

Retention áp dụng sau khi lượt đã đóng; lượt mở được giữ để không làm mất lượt đang chơi. Receipt giữ tối thiểu 30 ngày, có thể còn đến lần timer ngày kế tiếp. Sao và ngân sách thưởng lấy từ bảng riêng. PGlite không chứng nhận khóa đồng thời PostgreSQL; không thay đường khóa/reward authority trong task này.

Đã hoàn tất bốn sửa lỗi, 14 kiểm thử mới plain/preload, đối chứng BASE, hai lượt regression selector và bộ bằng chứng GPU. Chỉ bổ sung mã daily_limit của oracle theo yêu cầu 3; không push/deploy/release.

STATUS: GO
