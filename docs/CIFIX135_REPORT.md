# CIFIX135 — sửa hồi quy cô lập NQ sau DACAU2BFOR

- Base ghim: `4837a6a80792f1c88b2f5a8e0c675e529c535062` (HEAD lúc bắt đầu); nhánh `mac/CIFIX135`.
- Commit mã chạy, hồi quy và KNOWLEDGE: `93a9ac7e9`.
- Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX135` (gọi là E).

## Nguyên nhân gốc và ý định được giữ

`culprit.diff` của merge `0dcad2433b79deeffdca3aaa7bb733bcb1004c69` thêm `js/ui3/shuttle-modes.js:3` với import `checkBoardText` từ `../nq/board/rules.js`. Chuỗi import tĩnh đi từ `js/main.js:4` → `js/life.js:18` → `js/shuttle/index.js:5` → `js/shuttle/ext_b.js:12` → `js/ui3/shuttle-modes.js:3` → `js/nq/board/rules.js`. Vì vậy NQ OFF vẫn nạp thêm rules của NQ thay vì chỉ cờ NQ, đúng chênh lệch CI đính kèm.

NQ14RFUF đã tách bộ lọc dùng chung vào `js/shared/board_text.js`; `js/nq/board/rules.js:1` re-export chính binding đó. Hai test CI đang bảo vệ đúng hợp đồng OFF, không phải kỳ vọng lỗi thời. Đặc tả gốc DACAU2BFOR yêu cầu giữ cả ý định noibo và hành vi sân lưới. Dùng cùng hàm lọc từ module chung giữ tên đã kiểm duyệt, UiText, daily/duo và sân 2D, đồng thời khôi phục cô lập NQ. Không sửa bộ lọc, cấu hình hoặc tính năng sân.

## Thay đổi

- `js/ui3/shuttle-modes.js:3`: đổi duy nhất đường import sang `../shared/board_text.js`.
- `tests/shuttle/cifix135_off_isolation.test.mjs:1`: test mới tự nạp register ở statement đầu; repo imports động sau đó. Ca tại dòng 6 quan sát resolve khi nạp UI thật và từ chối mọi module dưới `js/nq/`; ca tại dòng 25 kiểm tên NFC, tên bị chặn, token UiText, DOM sink và fallback Việt/Anh.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, quy tắc consumer ngoài NQ và cách tái hiện.

## Trước / sau

Các số dưới đây theo thứ tự **đạt / hỏng / skip**; mọi lượt không cancelled/TODO.

| Lệnh từ gốc repo | Base 4837a6a8 | Sau sửa |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/nq/nq14rfu.test.mjs` | 7 / 1 / 0 | 8 / 0 / 0 |
| `node --test --test-concurrency=1 tests/nq/nqname_identity.test.mjs` | 6 / 1 / 0 | 7 / 0 / 0 |
| `node --test tests/shuttle/cifix135_off_isolation.test.mjs` | 1 / 1 / 0 | 2 / 0 / 0 |
| `node --import ./tests/net/register.mjs --test tests/shuttle/cifix135_off_isolation.test.mjs` | 1 / 1 / 0 | 2 / 0 / 0 |

Đã thêm nguyên test hồi quy trước khi sửa runtime, khi HEAD còn đúng base và tất cả source production nguyên byte. Cả plain/preload đều đỏ vì resolve `board/rules.js`; ca moderation đã xanh trước sửa. Sau đổi import, cả hai ca xanh ở cả hai chế độ. Đây là fails-on-base trực tiếp, không phải đối chứng bằng source giả hay thay kỳ vọng.

Log E: `base-nq14rfu.tap`, `base-nqname_identity.tap`, `base-cifix135-{plain,preload}.log`, `final-nq14rfu.log`, `final-nqname_identity.log`, `final-cifix135-{plain,preload}.log`. Native Node 24 trên Apple Silicon; node shim tự preload mac_compat. Mỗi lệnh trên có wrapper `TMPDIR=/Users/macstudio/hp-world-work/tmp/CIFIX135 timeout --foreground 300s` nhưng giữ nguyên tham số Node của lệnh CI.

Syntax ESM của file runtime và test mới, cùng `git diff --check`, đều đạt.

## Selector và hồi quy vùng sửa

Lệnh bắt buộc (wrapper timeout 5.400 giây, TMPDIR riêng như trên):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4837a6a80792f1c88b2f5a8e0c675e529c535062 --run
```

Preflight: `selected=461/2065 full=no`. Một `TEST_SELECT_DARWIN_SKIP` loại `tests/fix2fu_watchdog.test.mjs` theo cấu hình máy; phân loại base/env, CI Linux chạy lại. Có `TEST_SELECT_WAIT 1 slot=1/6`; đã chờ và chạy bình thường. Không chạy FULL. Các nhóm thực chạy: root/net 68, V2 57, Pages 35, other 51, server 249 (460 tệp sau quarantine).

Thêm báo cáo vào tập thay đổi rồi kiểm lại `--json`: `changed=4 selected=461/2065 full=no`, không thêm/bớt tệp so với lượt --run đã hoàn tất (`E/final-selection.json`).

Kết quả cuối (exit 1 vì 18 lỗi có sẵn):

```text
TEST_SELECT pass=4550 fail=18 files=460 ms=2934494 skip=24
```

**0 lỗi mới do CIFIX135**: 18/18 tên ca và thông điệp lỗi chính khớp lượt base sau chuẩn hóa khoảng trắng, đường dẫn repo/tạm và PID (`E/failure-signatures.json`). Trong đó 3 lỗi base (E10, ledger CDE, refresh) và 15 lỗi base/env. Đối chứng 10 tệp trên base: 65 đạt / 18 hỏng / 0 skip. 24 skip trong dòng tổng là skip của test được chạy; một tệp Darwin quarantine ở trên được loại trước chạy và không nằm trong 460 tệp.

Nhóm vùng sửa `tests/shuttle/b_ui.test.mjs` đạt **3 / 0 / 0** trong selector: copy, thẻ daily/duo, mời bằng opaque friend number, text gate và include-list. Hồi quy mới cũng đạt 2/0/0 trong lượt selector. Các test có sẵn được giữ nguyên lệnh/chế độ chạy của selector, không bỏ các kiểm tra dùng headless browser hoặc đổi backend để tạo tuyên bố GPU.

## Đối chứng các lỗi chọn thêm

Chỉ chạy lại tệp đỏ trên checkout detached đúng base trong E/base; dùng cùng TMPDIR và chế độ register của nhóm selector. Không chạy cả selector trên base. `E/base-comparison.json` lưu tên từng ca đỏ và số đếm; `E/test-select.log` giữ toàn bộ kết quả candidate.

| Tệp | Base đạt / hỏng / skip | Phân loại và nguyên nhân trùng candidate |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 2 / 1 / 0 | base: thiếu khai báo input Git của `tests/cvhflag1_runtime.test.mjs` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 / 4 / 0 | base/env: `AttributeError: ... prctl ... symbol not found` trên macOS |
| `tests/v2/i1e_activation.test.mjs` | 10 / 1 / 0 | base/env: `ENOENT ... scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 2 / 0 | base/env: NX75 supervisor yêu cầu Linux `/proc`/`prctl`, từ chối Darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 / 4 / 0 | base/env: ba ca từ chối Darwin; ca startup chờ 35 giây rồi đỏ `real migration 220 startup must be held`, giống base |
| `tests/pages/build_pages.test.mjs` | 33 / 1 / 0 | base: `assets/art/cde/D_portrait_man_ga.webp` có 10.650 byte, ledger đòi 42.648 byte, cùng assertion tại dòng 263 |
| `server/test/fix_auth_refresh_growth_own.test.js` | 2 / 1 / 0 | base: cùng AssertionError trong ca giới hạn refresh tài khoản |
| `server/test/i1a_economy.test.js` | 6 / 1 / 0 | base/env: `ENOENT ... mkdtemp '/work/i1a-restart-XXXXXX'` |
| `server/test/i1e_internal.test.js` | 6 / 1 / 0 | base/env: `ENOENT ... open '/proc/self/task/<pid>/children'` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 / 2 / 0 | base/env: sync throw được bắt nhưng minimized replay không xác minh; seeded run đỏ `child-rss-ceiling` tại `resource-baseline`, OS RSS vượt 1 GiB từ boot |

Lệnh đối chứng: `node --import ./tests/net/register.mjs --test <file>` cho hai tệp root; thêm `--test-concurrency=1` cho ba tệp V2; `node --test tests/pages/build_pages.test.mjs` cho Pages. Timeout từng tệp lần lượt 120/300/600/300/300/600 giây; log `base-e10.log`, `base-nx86.log`, `base-i1e_activation.log`, `base-nx07_migration_scope.log`, `base-nx75_migration_fixture_lifetime.log`, `base-build_pages.log`.

Ba tệp server được đối chứng từ **E/base/server**, đúng cwd của selector, bằng `node --test --test-concurrency=1 test/<tên>.test.js`, mỗi lệnh timeout 300 giây. Log: `base-server-fix_auth_refresh_growth_own.log`, `base-server-i1a_economy.log`, `base-server-i1e_internal.log`. Refresh còn có một lượt từ gốc base (`base-fix_auth_refresh_growth_own.log`) cũng 2/1/0; dùng lượt cwd server làm đối chứng chính.

NX140 chạy riêng từ E/base/server bằng `node --test --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js`, timeout 600 giây; log `base-server-nx140_gateway_seq_fuzz.log`. `E/nx140-resource-audit.json` giữ số liệu tài nguyên và fault counts từ sáu lượt candidate/base, không chép trace mạng. Seeded run candidate có `osMaxRssBytes=1095598080`, base `1101791232`, đều vượt `1073741824` ngay tại boot; cả hai sync probe vẫn ghi đúng một handler throw nhưng `minimizedReplay.verified=false`. Giữ nguyên guard, oracle và mọi cấu hình fuzz.

I1e gốc để lại cha/con detached khi `/proc` lỗi, ở cả candidate và base. Đã dọn **chỉ bốn PID của chính các lệnh phiên này**, từ lá lên, kiểm start time, ancestry về timeout shell riêng và cwd trong worktree/E ngay trước từng SIGTERM. Không force-exit test cha, không xóa lỗi test. Biên nhận: `E/owned-process-tree.json`, `E/i1e-cleanup-receipts.json`, `E/i1e-cleanup-verified.json` (cả bốn PID đã thoát).

## Test oracles updated

Không có. Hai tệp CI, `js/shared/board_text.js` và `js/nq/board/rules.js` nguyên byte so với base; SHA256 được lưu trong `E/unchanged-contracts.json`. Không xóa, skip, nới ngưỡng hoặc đổi kỳ vọng test cũ.

## Incidental

Không có.

## Phạm vi và giới hạn

Chỉ một dòng import production thay đổi. Không refactor, đổi asset/ASSETS_SHA, tools/ai, cờ tính năng, giao thức hoặc hình học. Không chạy full suite; không push/deploy/restart hoặc tải dependency. Không dùng child agent.

Đã xác nhận không còn tiến trình thử nghiệm thuộc base/TMPDIR trước khi dọn (`E/remaining-processes.json`); đã gỡ checkout base và xóa đúng `/Users/macstudio/hp-world-work/tmp/CIFIX135`, giữ log và số liệu ngoài Git (`E/cleanup.json`).

STATUS: GO
