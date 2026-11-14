# CIFIX90 — sửa phụ thuộc sampler bị thiếu trong Pages

## Base và phạm vi

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/CIFIX90`, nhánh `mac/CIFIX90`.
- Base ghim: `c28a44a791756b2cd2d84ce66661e4c6b9e49676`; HEAD ban đầu đúng base, cây sạch. Không dùng ref `noibo` cục bộ.
- Commit mã được kiểm: `cb270ae207d42cb07934cad9e0574bb7c4183b02`; giữ HEAD cố định trong toàn lượt selector.
- Đọc `CLAUDE.md`, mục GSAMPFFUF trong `KNOWLEDGE.md` và các attachment `orig_spec.md`, `failures.txt`, `ids.txt`, `culprit.diff`, `culprit_log.txt` qua MAC_ATTACH.
- Môi trường: macOS Apple Silicon arm64, Node v24.22.2, dependency cài sẵn; chứng cứ ở `/Users/macstudio/hp-world-work/jobs-out/CIFIX90` (E), fixture tạm dưới `E/tmp`.
- Không chạy full suite, không fetch/install, không push/deploy, không dùng child agent, không thay asset/ASSETS_SHA hay `tools/ai`.

## Nguyên nhân gốc

Merge GSAMPFFUF2c `531f7efb1855451e18a406bd23bc9b6f26b272a5` thêm `js/gfx/caps.js` với import JSON tĩnh từ `../../docs/gfx/sampler_budget.json` (`culprit.diff:6767`). `samplerNeed` và `pickKitBanks` dùng ledger này để quyết định ngân sách shader. Node chạy trên source tree tìm thấy ledger, nên `tests/gfx/sampler_budget.test.mjs` vẫn đạt 42/42 trên base.

Pages chỉ phát hành các đường dẫn allowlist; `tools/pages_manifest.json` cấm `docs/**` vì tài liệu nội bộ. Bản dựng có `caps.js` nhưng thiếu đích import. Lệnh CZP2 gốc trên base ghim tái hiện đúng một missing edge như CI: 3 đạt, 1 hỏng, 0 skip. Đây là lỗi đóng gói runtime, không phải kỳ vọng CZP2 sai.

## Sửa đổi

- `js/gfx/caps.js:3`: dùng `./sampler_budget_data.js`; toàn bộ logic sampler/admission và diagnostic giữ nguyên.
- `tools/gfx/gen_sampler_budget.mjs:5`: producer xác định, lấy đúng `headroom`, `variants`, `atlasSavings` từ ledger đo shader hiện có. Chạy `node tools/gfx/gen_sampler_budget.mjs` sau khi cập nhật ledger.
- `js/gfx/sampler_budget_data.js:1`: module dữ liệu sinh sẵn, 47.206 byte; được wildcard `js/**/*.js` hiện có phát hành. Ledger gốc và manifest không đổi; không đưa `docs/**` vào bản dựng.
- `tests/pages/cifix90_sampler_release.test.mjs:1`: tự nạp register đầu tệp; dựng Git fixture theo include/exclude/deny thật, import mã đã transform từ release, so 960 hàng sampler (cả có/không atlas) và 3.960 cấu hình admission với ledger; kiểm byte sinh lại. Đối chứng giữ import docs phải tiếp tục bị từ chối.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, producer và bẫy source-tree test đạt trong khi release thiếu module.

Ý định GSAMPFFUF2c được giữ: không thay số sampler, headroom, chọn bank, tier/profile, fallback `two-bank-legacy`, shell/shopfront publication guards hay trạng thái NO-GO của GSAMP. Báo cáo này chỉ nghiệm thu sửa hồi quy đóng gói.

`E/change-verification.json` chứng minh phần thân `caps.js` sau import khớp byte base, runtime chỉ đọc ba trường đã sinh, ledger/manifest/`js/assets.js` không đổi. SHA-256 module sinh: `3ecd0a641182814ce67f6403a9eba36fe07ef9188af86247bf9b253b5da4f324`.

## Kiểm thử trước/sau

Mọi lệnh dưới chạy từ gốc worktree, có timeout bên ngoài; `TMPDIR=E/tmp`. Lệnh selector có timeout tối thiểu 90 phút. Lệnh Node của CZP2 giữ nguyên như yêu cầu.

| Lệnh | Trước (đạt/hỏng/skip) | Sau (đạt/hỏng/skip) | Chứng cứ |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 tests/pages/czp2_release_refs.test.mjs` | 3/1/0 | 4/0/0 | `base-czp2.tap`, `final-czp2.tap` |
| `node --test tests/pages/cifix90_sampler_release.test.mjs` | 1/1/0 | 2/0/0 | `base-regression.tap`, `final-regression-plain.tap` |
| `node --import ./tests/net/register.mjs --test tests/pages/cifix90_sampler_release.test.mjs` | — | 2/0/0 | `final-regression-preload.tap` |
| `node --test tests/gfx/sampler_budget.test.mjs` | 42/0/0 | 42/0/0 | `base-sampler.tap`, `final-sampler.tap` |

Fails-on-base: regression mới đã chạy trước khi đổi production, trên HEAD `c28a44a…`; `git diff --quiet <base> -- js/gfx/caps.js docs/gfx/sampler_budget.json tools/pages_manifest.json` đạt. Ca đóng gói hỏng đúng missing edge docs, ca đối chứng vẫn đạt. Không gọi lỗi thiếu producer là bằng chứng đỏ.

## Regression selector

Đã chạy plan bằng `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c28a44a791756b2cd2d84ce66661e4c6b9e49676 --json` và lượt bắt buộc bằng:

```text
timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c28a44a791756b2cd2d84ce66661e4c6b9e49676 --run
```

Plan chọn 624/1.808 tệp, `full=no`. Lượt chạy thực tế ghi `TEST_SELECT_INFO base=c28a44a791756b2cd2d84ce66661e4c6b9e49676 changed=6 selected=624/1808 full=no graph_ms=625 parsed=5208 reparsed=0`. Có `TEST_SELECT_WAIT 3 slot=2/6`. Các nhóm: root/net 142, v2 169, Pages 18, other 53, server 241; 623 tệp chạy sau một quarantine Darwin. Không chạy full suite; không có `SELECTOR_FULL_SKIPPED` vì selector không chọn FULL.

Lượt chạy hoàn tất, exit 1 do các assertion cũ đã đối chứng dưới đây; không timeout:

```text
TEST_SELECT pass=7186 fail=31 files=623 ms=3778636 skip=22
```

31 lỗi thuộc 13 tệp có sẵn: 28 base/env (gồm ba ca NX140 dao động RSS) và ba assertion từ chối release có sẵn. Không lỗi mới của CIFIX90. 22 skip là số runner ghi trong các tệp đã chạy, ngoài một tệp watchdog Darwin bị quarantine trước khi chạy. Log nguyên bản `E/selector-run.log`, plan `E/selector-plan.json`, tổng hợp `E/selector-analysis.json`. CZP2, regression mới và sampler cũng đạt trong chính lượt selector.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: helper đọc `/proc`, có nguy cơ để lại detached fixture trên macOS; quarantine có sẵn của host, fixed by WDMAC, base/env và laptop CI chạy lại trên Linux. Không tự thêm skip.

Các test browser có sẵn do selector chọn được chạy headless. Hai world-cache health test dùng SwiftShader/lite theo helper hiện hữu, chỉ là kiểm thử chức năng/cache, không dùng làm bằng chứng GPU. Test `deploy_pages` hiện có dùng dry-run và `stub_wrangler.mjs`; không đăng nhập hoặc triển khai thật.

## Đối chứng lỗi selector trên base

Tạo worktree detached `E/base` tại đúng `c28a44a…`, dùng lại dependency cài sẵn qua symlink từ worktree CIFIX90, không cài thêm. Chỉ chạy lại các tệp bị hỏng trong selector. Worktree đối chứng đã được dọn sau khi các lệnh kết thúc; giữ log tạo/dọn và toàn bộ bằng chứng. Các lệnh Node dưới có `TMPDIR=E/tmp` và timeout ngoài 600–1.800 giây:

| Lệnh trong E/base | Đạt/hỏng/skip | Kết luận và log |
| --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs` | 0/1/0 | base/env: asset 404; `base-world-t1.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t3.test.mjs` | 0/1/0 | base/env: asset 404; `base-world-t3.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | base/env: macOS không có `prctl`; `base-nx86.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` | 10/1/0 | base/env: `ENOENT /proc`; `base-i1e.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | base/env: supervisor yêu cầu Linux; `base-nx07.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` | 2/12/0 | base/env: NX75 4 lỗi supervisor/startup; NX76 8 lỗi thiếu `/opt/box/game-shot.mjs`; `base-nx75-nx76.tap` |
| `node --test tests/tools/tsport_test_select.test.mjs` | 14/2/0 | base/env: job CIFIX90 kế thừa vào fixture kỳ vọng `job=-`/CRIT1; `base-tsport.tap` |
| `node --test --test-concurrency=4 tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs` | 41/3/0 | từ chối release có sẵn; `base-pages.tap` |
| Trong `E/base/server`: `node --test --test-concurrency=1 test/i1a_economy.test.js test/i1e_internal.test.js` | 12/2/0 | base/env: đường dẫn `/work` và `/proc/self/task/<pid>/children`; `base-server-i1.tap` |
| Trong `E/base/server`: `node --test --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js` | 2/1/0 | một control vượt RSS; hai ca còn lại đạt ở lượt này; `base-nx140.tap` |
| Trong `E/base/server`: lượt NX140 nhắm ca async/seeded, lệnh bên dưới | 0/2/0 | tái hiện nốt cả hai assertion NX140 trên base; `base-nx140-followup.tap` |

```text
node --test --test-concurrency=1 --test-name-pattern='NX140 seeded valid sequences|NX140 observes an asynchronous' test/nx140_gateway_seq_fuzz.test.js
```

Đối chứng 12 tệp khác ngoài NX140: 82 đạt, 28 hỏng, 0 skip. `E/base-env-comparison.json` khớp đủ location/title và lý do đầu tiên của 26 lỗi fixture/RSS giữa base/final, gồm đủ ba ca NX140 qua hai lượt base. `E/world-failure-summary.json` khớp hoàn toàn diagnostic đã chuẩn hóa của cả T1/T3: cùng tập đường dẫn asset 404, profile pass, cache hit/miss/bytes, 0 worker timeout, 0 cache error, 0 upload error. Như vậy có đủ bằng chứng cho 28 lỗi base/env; ba assertion còn lại là từ chối release có sẵn.

NX140 có ba assertion hỏng trong selector. Lượt base đầu 2/1/0, lượt base nhắm hai ca còn lại 0/2/0: cả ba đã được quan sát hỏng trên base. Chạy lại nguyên tệp trên final bằng `node --test --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js` từ `server/` cho 1/2/0 (`E/final-nx140-replay.tap`). Không gọi các lượt này ổn định: native RSS dao động quanh ngưỡng cố định 1.073.741.824 byte. Ví dụ control của ca throw: selector 1.100.365.824, base 1.109.803.008 byte; control async ở selector 1.098.760.192 byte; chuỗi hợp lệ selector 1.083.817.984 byte và lượt final riêng 1.080.655.872 byte. Kết quả lỗi cùng `child-rss-ceiling/resource-baseline`; control lỗi làm `minimizedReplay.verified=false`. Giữ nguyên ngưỡng, mọi assertion và kết quả thô. Bằng chứng số, fault marker, control và thời gian: `E/nx140-evidence-summary.json`, `E/nx140-memory-summary.json`, các `E/tmp/nx140-*/result.json` đã được helper lọc dữ liệu xác thực. Ba lỗi này là base/env về RSS trên Mac, không phải lỗi mới của sampler.

Ba assertion release có sẵn ở `tests/pages/build_pages.test.mjs:175`, `:449`, `tests/pages/glb_parts.test.mjs:156` vẫn hỏng trên base. `E/pages-refusal-comparison.json` so đủ cả ba: 44 → 43 lý do từ chối, chỉ mất đúng cạnh `caps.js → docs/gfx/sampler_budget.json`; không có lý do mới, 43 lý do còn lại khớp nguyên văn. Không sửa các guard source-context/text/asset ngoài phạm vi để làm xanh toàn bộ release.

Fixture I1e báo lỗi `/proc` rồi để lại hai tiến trình con, giữ nhóm v2 chưa thoát. Sau khi assertion lỗi và ca cuối đã in, chỉ dọn PID của đúng fixture CIFIX90: final 54509/54508, base 77423/77421. Trước mỗi SIGTERM, kiểm lại live ancestry đến shell đã mở lượt tương ứng, start time, cwd trong worktree CIFIX90 hoặc `E/base`, và fd log fixture dưới `E/tmp`; không chọn theo tên/lệnh/port hoặc gửi tín hiệu cả nhóm. Lỗi vẫn được giữ. Chứng cứ: `E/selector-process-audit.json`, `E/selector-fixture-cleanup.json`, `E/base-i1e-fixture-cleanup.json`.

## Test oracles updated

Không sửa test có sẵn; không đổi kỳ vọng, ngưỡng, skip hoặc guard. Chỉ thêm regression mới. Không có ngoại lệ oracle cần chứng minh.

## Incidental

Không có.

STATUS: GO
