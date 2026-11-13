# CIFIX63 — sửa khởi động owner NX08 sau NX210

Base ghim: `30ed7506276a2fe0f24f6cb40f697b064830766e`. Nhánh: `mac/CIFIX63`. Host: macOS arm64, Node 24.22.2. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX63`.

## Nguyên nhân và bản sửa

Log CI đính kèm `failures.txt` ghi NX08 0 đạt/4 hỏng/0 skip, NX76 0/8/0, cùng thông báo `Pass userDataDir parameter to 'browserType.launchPersistentContext(userDataDir, options)'`. `culprit.diff` xác nhận NX210 thêm `--chrome-arg --user-data-dir=<profile>` nhưng game-shot dùng `chromium.launch`, API cấm cờ profile của caller. Profile riêng vẫn cần cho `DevToolsActivePort` theo TASK 3 của NX210. `tests/v2/fixtures/nx08/session.mjs:33` bỏ riêng cờ profile khỏi args game-shot; giữ `--remote-debugging-port=0` và `NX08_PROFILE_DIR`. Adapter `pipe.mjs:11` đã thay profile Playwright bằng profile riêng trước khi spawn Chromium, nên không cần đổi adapter hay readiness.

NX210 fake owner mới còn đỏ 7/10 trong CI do session ghi đường dẫn Windows dự phòng của `tools/qa/pw.mjs` khi checkout Linux không có QA dependency; bootstrap từ chối `session.real`. `session.mjs:14` nay tìm dependency cài cạnh script owner qua Node resolution, rồi `/usr/local/lib/node_modules/playwright-core/index.mjs`, đường dẫn hộp cũng được fixture NX116 dùng. `PW_PATH` tường minh và dependency QA cục bộ giữ quyền ưu tiên. Không sửa `tools/qa/pw.mjs` dùng chung.

Vòng giám sát owner, ghi exit reason, probe CDP/websocket, deadline và thứ tự drain child/health fetch trước FINISH của NX210 giữ nguyên. Default owner vẫn `/opt/box/game-shot.mjs`. Không thay child command, phone UI, asset/ASSETS_SHA, package/lock hay `tools/ai/**`.

## Kiểm thử

Mỗi lệnh dưới chạy từ gốc worktree với `TMPDIR=E/tmp`, `NX08_OUT` và `OUT` riêng dưới `E=/Users/macstudio/hp-world-work/jobs-out/CIFIX63`. Wrapper `E/run.py` giới hạn thời gian; `command.json` và `output.tap` cạnh nhau giữ lệnh thực, exit và wall time. Ba lệnh gốc chạy nguyên args trên HEAD base, trước mọi sửa runtime.

| Test | Base đạt/hỏng/skip | Sau sửa đạt/hỏng/skip | Exit trước → sau | Phân loại |
| --- | --- | --- | --- | --- |
| `nx08_phone_contract.test.mjs` | 0/4/0 | 0/4/0 | 1 → 1 | base/env: cùng thiếu `/opt/box/game-shot.mjs` |
| `nx210_owner_lifetime.test.mjs` | 10/0/0 | 10/0/0 | 0 → 0 | đã xanh trên `30ed7506276a2fe0f24f6cb40f697b064830766e`, giữ nguyên |
| `nx76_phone_fixture_ownership.test.mjs` | 0/8/0 | 0/8/0 | 1 → 1 | base/env: cùng thiếu `/opt/box/game-shot.mjs` |
| `cifix63_owner_startup.test.mjs` mới | 0/2/0 | 2/0/0 | 1 → 0 | hai hồi quy startup |

Lệnh gốc (bound 180 s/tệp):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx08_phone_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx210_owner_lifetime.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs
```

Wall time trước → sau: NX08 0,508 → 0,594 s; NX210 23,389 → 23,604 s; NX76 0,637 → 0,674 s. Chi tiết ở `base/{nx08,nx210,nx76}` và `final/{nx08,nx210,nx76}`, bảng máy đọc `focused-results.json`.

Test mới ở `tests/v2/cifix63_owner_startup.test.mjs:51` dùng `chromium.launch` thật để kiểm args rồi chạy launcher repo với adapter Node chỉ ghi args và thoát. Không có Chromium; không sinh executable trong output có thể noexec. Owner giả sau đó phục vụ CDP/WebSocket và bootstrap thật phải đạt READY, đúng port/profile, stop idempotent và không live descendant. Trên base, Playwright từ chối trước launcher với đúng lỗi `user-data-dir` của CI.

Ca `cifix63_owner_startup.test.mjs:89` làm QA module không tồn tại bằng hook cục bộ, cấp dependency ESM cạnh owner, rồi yêu cầu `session.real` trỏ đúng module và import được `chromium.launch`. Trên base, bootstrap từ chối đúng `NX08_SESSION/real: ENOENT`, cùng nguyên nhân CI. Không fake health hay đổi assertion của test cũ.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/cifix63_owner_startup.test.mjs
node --test --test-concurrency=1 tests/v2/cifix63_owner_startup.test.mjs
```

Ca mới được viết và chạy trước sửa runtime: 0/2/0. Bản test cuối được chép riêng vào checkout detached đúng base ghim, không đổi fixture runtime: vẫn 0/2/0, đúng hai thông báo trên, 1,212 s, không timeout, không live descendant (`pinned-base/new-regression`). `base-checkout-identity.json` và `inherited-comparison.json` xác nhận SHA và tracked diff rỗng. Candidate cuối đạt 2/0/0 trong 2,157 s với preload và 1,879 s chạy thường (`final/new-regression-node-adapter`, `final/new-regression-plain`); bound 90 s/lệnh.

Ba tệp test cũ giữ nguyên byte; không xóa/skip/nới ngưỡng/đổi kỳ vọng. `unchanged-contracts.json` đối chiếu SHA-256 với base cho đủ ba test và `child.mjs`, `bootstrap.mjs`, `pipe.mjs`, `owner.mjs`. Không có ngoại lệ sửa test sai cần viện dẫn.

## Selector và đối chứng lỗi nền

Preflight bằng selector được cấp:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 30ed7506276a2fe0f24f6cb40f697b064830766e --json
```

Selector yêu cầu FULL vì `session.mjs` được 48 test dùng, vượt 40; tổng 1.643 tệp. Áp dụng quy tắc SELECTOR FULL của job: `SELECTOR_FULL_SKIPPED`, không chạy lệnh `--run` nguyên trạng vì sẽ chạy full suite bị cấm. `E/plan_selected.mjs` dùng chính exports `buildGraph`, `reach`, `modesOf`, `stemOf`, `stemHits` để lấy selection cho từng tệp đổi, đối chiếu đúng `selectedBeforeFull`, rồi hợp ba regression được chỉ định: 60 tệp.

Lượt bounded dùng nguyên `runTests` và cấu hình serial/concurrency của attachment, không sửa selector hay ngưỡng chọn:

```sh
python3 E/run.py final/selector 2400 node E/run_selected.mjs
```

`E/selected-plan.json` lưu base, từng tệp đổi và test nó chọn; `E/final/selector/output.tap` lưu output. Dòng literal của `runTests`:

```text
TEST_SELECT pass=958 fail=30 files=60 ms=1116483 skip=10
```

Exit 1, wall 1.116,622 s, không chạm bound 2.400 s; 10 skip có sẵn, không thêm điều kiện skip. Hai ca CIFIX63 và 10 ca NX210 đều xanh trong lượt selector. Chín tệp đỏ được đối chứng; không có tệp lỗi mới:

| Tệp | Phân loại và cùng lỗi trên base | Evidence base |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | base/env: `scandir '/proc'`, giữ child/timer sau lỗi | `pinned-base/watchdog` |
| `tests/nx20_hermetic_inputs.test.mjs` | base/env: G5b `-0.7253087079993067` / `-0.7253087079993069`; nguyên payload chẩn đoán khớp byte | `pinned-base/root-and-migration-reds` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: Darwin thiếu symbol `prctl` | cùng thư mục trên |
| `tests/pages/build_pages.test.mjs` | base: cùng 774 dòng finding source-context và cùng actual 1 / expected 2 tại dòng 472 | `pinned-base/pages-reds` |
| `tests/v2/i1e_activation.test.mjs` | base/env: smoke child đọc `/proc`, không dọn được khi lỗi | `pinned-base/i1e-timeout` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: supervisor chỉ hỗ trợ Linux, `unsupported platform: darwin` | `pinned-base/root-and-migration-reds` |
| `tests/v2/nx08_phone_contract.test.mjs` | base/env: thiếu owner `/opt/box/game-shot.mjs` | `base/nx08` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: cùng startup boundary 35 s không tới và supervisor Linux-only | `pinned-base/root-and-migration-reds` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: thiếu cùng owner box | `base/nx76` |

Các đối chứng `pinned-base/*` chạy trong checkout riêng `E/base-tree`, HEAD đúng base, dependency QA chỉ là symlink tới bản đã được cấp; không cài gói/tải mạng. Checkout tạm được dọn sau khi mọi PID của nó đã kết thúc; log/metadata vẫn giữ nguyên (`base-checkout-cleanup.json`). Lệnh trong `command.json`, prefix wrapper là `CIFIX63_BASE_CHECKOUT=1 python3 E/run.py <label> <bound>`, phần Node:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fu_watchdog.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='I1e smoke timeout cleans a real detached grandchild before returning' tests/v2/i1e_activation.test.mjs
node --test --test-concurrency=1 --test-name-pattern='kế hoạch dựng từ HEAD|deploy_pages: giữ cổng cấm phát hành' tests/pages/build_pages.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/cifix63_owner_startup.test.mjs
```

Kết quả lần lượt: 28 đạt/13 hỏng/0 skip (60,210 s, bound 180 s; base còn thêm một ca negative NX07 đỏ); watchdog 0 đạt/3 hỏng/1 cancelled (wrapper 124 sau bound 20 s, 23,723 s cả cleanup); I1e 0/1/0 (wrapper 124 sau bound 30 s, 30,593 s cả cleanup); Pages 1/2/0 (129,370 s, bound 300 s); test mới 0/2/0 (1,212 s, bound 90 s). Pattern chỉ chọn lại assertion đỏ để đối chứng, không sửa hay thêm skip trong test.

Watchdog và I1e cũng giữ tiến trình sau lỗi `/proc` trong lượt selector. Đã dừng đúng descendants của shell lượt này sau khi kiểm PID/start-time, toàn bộ ancestry và cwd thuộc worktree/E trước từng signal; không signal theo tên/port/SHA. `selector-owned-tree.json`, `selector-watchdog-cleanup.json`, `selector-watchdog-test-cleanup.json`, `selector-i1e-cleanup.json` giữ bằng chứng. Các cleanup của wrapper có cùng kiểm tra; mọi lượt cuối đều `remaining: []`, selector theo dõi 1.701 PID của riêng nó và còn 0 khi xong. Các lần abort môi trường được giữ nguyên trong báo cáo, không dùng làm base-red của CIFIX63. `inherited-comparison.json` đối chiếu đủ chín tệp và xác nhận `newFailedFiles: []`.

Test Pages có tên deploy chỉ gọi `--dry-run` với `tests/pages/stub_wrangler.mjs` và fixture, không phát hành hay dùng tài khoản Cloudflare.

## Kiểm tra tĩnh, phạm vi và giới hạn

- `node --check` cho hai tệp `.mjs` đổi/thêm; `git diff --check`.
- `scanBrandText` trên runtime và test mới: 0 finding; bằng chứng `brand-scan.json`.
- `KNOWLEDGE.md:14028` ghi bài học profile/Playwright/noexec trong cùng commit.
- Incidental: không có; chỉ bốn tệp runtime/test/knowledge/report của CIFIX63.
- Không chạy Chromium trong gate mới; selector chạy nguyên chế độ mặc định của các tệp. Hai tệp có lane GPU (`nx125_schools`, `nx142_wave3_register`) chạy gate Node, không bật `--gpu`; NX08/NX76 dừng trước browser vì thiếu owner. `selected-browser-mode.json` lưu vị trí các launch headless sẵn có; không có chứng nhận GPU. Mac không có owner box, nên không tuyên bố ba luồng điện thoại Linux đã xanh; CI Linux sau merge phải xác nhận. Hai lỗi startup đã được bắt đỏ/xanh độc lập bằng Playwright thật và bootstrap thật, còn các assertion nội dung điện thoại giữ nguyên.

STATUS: GO
