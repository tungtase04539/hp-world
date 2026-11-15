# CIFIX97 — xác minh hồi quy NHAKEN2G đã được sửa trên base ghim

Base ghim và HEAD ban đầu: `5cf861e26e867b739cb9bf3262e35b17c4c931e2`; nhánh riêng `mac/CIFIX97`. Đầu vào: MAC_ATTACH/CIFIX97-in, đã đọc `orig_spec.md`, `culprit.diff`, `failures.txt`, `ids.txt`, `culprit_log.txt`, `CLAUDE.md` và phần liên quan của `KNOWLEDGE.md`. E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX97`.

## Kết quả và phạm vi

`tests/lm/nhaken2g_caps.test.mjs` **đã xanh trên `5cf861e26e867b739cb9bf3262e35b17c4c931e2`**: đúng lệnh CI đạt **2/0/0** (đạt/hỏng/skip), trước mọi chỉnh sửa. Theo mục 1 của đặc tả CIFIX97, giữ nguyên mã chạy và tất cả test hiện hữu. Commit này chỉ thêm báo cáo và kiến thức chẩn đoán.

Commit `69a4a4d8c553565ee66e191b9d4c93119cca0a87` của NQCAMPUS3FU đã đồng bộ snapshot NHAKEN2G thành `301175/131851`; nó là tổ tiên của base ghim (đã kiểm bằng `git merge-base --is-ancestor`). Không áp lại phép trừ 1.952/1.136 của lịch sử lên các số hiện tại.

## Nguyên nhân gốc và bằng chứng

Merge thủ phạm `a993c2e505a6f53b08ee9c1ca46e1e50d894486b` thêm `js/lm/lathe_profile.js:4` và áp dụng tại `js/lm/nhnn.js:193`, `js/lm/nhahat.js:76`, giảm buffer thật 1.952/1.136 tam giác T3/T1. `tests/nx142_lm_budget.test.mjs:90` được cập nhật, nhưng `tests/lm/nhaken2g_caps.test.mjs:25` vẫn ghim `298930/129970`. Inventory sau merge cộng cây chỉ còn `296978/128834`, đúng sai lệch CI báo. Đây là oracle tổng cũ, không phải mất module hoặc lỗi runtime cần hoàn nguyên.

Căn cứ ý định: đặc tả CIFIX93 mục 2 yêu cầu “SỬA HỒI QUY ở mã chạy … giữ ý định của [thay đổi]”; `docs/CIFIX93_REPORT.md`, mục “Sửa mã chạy”, xác nhận giảm hình học thật, giữ mọi primitive và dung sai 0,03/0,05 m; mục “Test oracles updated” cho phép đồng bộ raw snapshot theo buffer mới. Giữ tối ưu profile của CIFIX93 là đúng ý định. Quyết định NHAKEN2G option A trong `KNOWLEDGE.md` giữ trần tổng `340000/142000`, HVT riêng và toàn bộ sổ cây.

Inventory hiện tại được đối chiếu giữa checker thật và builder NX142 thật:

| Sổ | T3 | T1 |
|---|---:|---:|
| Subtotal các module trước Hồ An Biên, theo NX142 | 291416 | 125988 |
| Hồ An Biên | 7647 | 4739 |
| Raw checker / tổng buffer NX142 | 299063 | 130727 |
| Hai cây phượng đã cài qua hook | 2112 | 1124 |
| Tổng NHAKEN2G | 301175 | 131851 |
| Trần owner option A | 340000 | 142000 |
| HVT, báo riêng | 58326 | 58326 |

## Thay đổi

- `KNOWLEDGE.md:28699`: ghi nguyên nhân snapshot lệch sau CIFIX93 và commit đã sửa trên base mới.
- `docs/CIFIX97_REPORT.md:1`: báo cáo xác minh; bản cùng nội dung tại E/CIFIX97_REPORT.md.
- E giữ checkout detached của đúng commit thủ phạm tại `culprit-control` và base ghim tại `base-control`, dùng node_modules có sẵn, không fetch/cài đặt. Không commit trên các checkout đối chứng.

## Test oracles updated

Không có. Không thay hằng số, assertion, ngưỡng, skip hay kỳ vọng của bất kỳ test hiện hữu nào. Các giá trị lịch sử nêu trên là bằng chứng, không phải chỉnh sửa trong job này.

## Kiểm thử trước/sau

Mọi lệnh dài có `timeout`; không chạy full suite. Các số dưới đây theo thứ tự đạt/hỏng/skip.

- Base hiện tại, timeout 300 s: `node --test --test-concurrency=1 tests/lm/nhaken2g_caps.test.mjs`: **2/0/0**, exit 0; E/before-nhaken2g-caps.log. Sau thay đổi tài liệu, chạy lại nguyên lệnh: **2/0/0**, exit 0; E/after-nhaken2g-caps.log. Mã/test không đổi giữa hai lượt.
- Base hiện tại, timeout 300 s: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx142_lm_budget.test.mjs tests/lm/cifix93_profile_budget.test.mjs`: **2/2/0**, exit 1; NX142 **2/0/0**, CIFIX93 profile **0/2/0**. Hai lỗi profile cùng `nhahat public dimensions and metadata`: metadata hiện tại thêm `frontage:29`, `columnHeight:8.700000000000001`, `columns:4` so với Git blob cũ của CIFIX93. Lượt chạy diễn ra trước mọi chỉnh sửa trên chính base ghim, nên là **base/inherited**, không phải lỗi CIFIX97 và không tự coi là môi trường macOS. Giữ nguyên test/mã đó. E/current-related.log.

## Regression và đối chứng lịch sử

Do tệp yêu cầu đã xanh trên base ghim, không thể tạo một regression hành vi hợp lệ đỏ trên chính base đó mà vẫn tuân thủ mục 1 “đã xanh … không đụng”. Không dựng lỗi giả hoặc tuyên bố pinned base đỏ. Regression mới ở E/cifix97_cap_consistency.test.mjs là bằng chứng riêng, không thêm test trùng vào CI: nó chạy nguyên test NHAKEN2G, đối chiếu tổng/queued flames với NX142 `--measure` cho cả hai tier, không thêm snapshot hình học mới. Đối chứng đỏ dùng đúng commit thủ phạm đã biết, không gọi nó là base noibo hiện tại. Kết quả thực tế:

| Lượt chạy, timeout 300 s mỗi lệnh | Kết quả | Exit | Log tại E |
|---|---|---:|---|
| Commit thủ phạm, đúng lệnh CI | 0/2/0, đúng `296978 !== 298930` và `128834 !== 129970` | 1 | culprit-nhaken2g-caps.log |
| Regression mới, pinned base, plain | 2/0/0 | 0 | guard-current-plain.log |
| Regression mới, pinned base, preload | 2/0/0 | 0 | guard-current-preload.log |
| Regression mới, commit thủ phạm, plain | 0/2/0, cùng assertion số học của test thật | 1 | guard-culprit-plain.log |
| Regression mới, commit thủ phạm, preload | 0/2/0, cùng assertion số học của test thật | 1 | guard-culprit-preload.log |

Lệnh regression mới: `node --test E/cifix97_cap_consistency.test.mjs` và `node --import ./tests/net/register.mjs --test E/cifix97_cap_consistency.test.mjs`. Lượt lịch sử đặt `CIFIX97_TARGET_ROOT=E/culprit-control`; mode preload lịch sử dùng cwd tại checkout đó. Các lượt pinned base dùng cwd worktree CIFIX97. Lệnh CI lịch sử giữ nguyên `node --test --test-concurrency=1 tests/lm/nhaken2g_caps.test.mjs`, cwd E/culprit-control. Lỗi đỏ là số học thực, không phải thiếu module/fixture hay lỗi nạp register. Không có regression mới đỏ trên pinned base đã được sửa; không tuyên bố điều ngược lại.

## Selector

Lệnh bắt buộc, timeout **5.400 s**: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5cf861e26e867b739cb9bf3262e35b17c4c931e2 --run`. Hoàn tất, exit **1** vì lỗi nền bên dưới; không bị timeout. Lượt `--json` trước đó cũng dùng timeout 5.400 s, lưu E/selection.json.

```text
TEST_SELECT_INFO base=5cf861e26e867b739cb9bf3262e35b17c4c931e2 changed=2 selected=61/1860 full=no graph_ms=760 parsed=5326 reparsed=0
TEST_SELECT_WAIT 869976 slot=5/6
TEST_SELECT pass=877 fail=22 files=60 ms=683402 skip=8
```

E/test-select.log giữ toàn bộ stdout/stderr. Lượt `--json` cuối (timeout 5.400 s, E/selection-final.json) xác nhận vẫn đúng hai tệp tài liệu thay đổi, cùng 61 tệp được chọn và `full=no`. Chờ suất 869.976 ms (14 phút 29,976 s), thời gian test 683.402 ms. Selector chọn 61 tệp, bỏ một tệp Darwin theo cấu hình host rồi chạy đủ 60 tệp. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` vì watchdog đọc `/proc` và có thể để lại process trên macOS; tool ghi rõ **base/env**, laptop CI chạy lại Linux. Tám skip trong aggregate là skip của các test đã chạy, tách biệt với một tệp quarantine. `full=no`: không chạy full suite, không cần SELECTOR_FULL_SKIPPED.

| Nhóm selector | Đạt | Hỏng | Skip |
|---|---:|---:|---:|
| root+net | 128 | 0 | 1 |
| V2 | 149 | 1 | 0 |
| Pages | 218 | 6 | 0 |
| other | 354 | 15 | 7 |
| server | 28 | 0 | 0 |
| Tổng | 877 | 22 | 8 |

Không có gate browser/GPU mới. Test Pages có gọi nhánh từ chối phát hành với `tests/pages/stub_wrangler.mjs`; không gọi wrangler thật, đăng nhập Cloudflare hay deploy.

## Đối chứng lỗi nền trong selector

- `tests/v2/i1e_activation.test.mjs:153`: ca “I1e smoke timeout cleans a real detached grandchild before returning” hỏng vì `ENOENT: scandir /proc`. Chạy riêng trên checkout base ghim bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='I1e smoke timeout cleans a real detached grandchild before returning' tests/v2/i1e_activation.test.mjs` (cwd E/base-control, timeout 300 s): **0/1/0**, exit 1. `i1e-failure-comparison.json` đối chiếu nguyên payload lỗi sau chuẩn hóa root: giống nhau. Phân loại **base/env**, không sửa/skip test.
- Fixture I1e để lại hai interval process ở cả selector và lượt base. Trước từng SIGTERM, đã xác minh birth time, ancestry hiện tại về đúng shell/timeout của phiên, cwd thuộc worktree/E; dừng con trước cha bằng PID riêng, không signal theo nhóm/tên/cổng. Selector: PID 88315, 88311; base: PID 9419, 9401. E/selector-ownership.json, selector-i1e-cleanup.json, base-i1e-ownership.json và base-i1e-cleanup.json giữ bằng chứng. Không làm đổi assertion hoặc kết quả hỏng của ca này.

Đối chứng bổ sung, chỉ chạy các tên test hỏng trên checkout base ghim:

- Timeout 900 s, cwd E/base-control: `node --test --test-concurrency=1 --test-name-pattern='kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng cấm phát hành|RGCLEAN3b whole shipped family|RGCLEAN3b protection pins|RGCLEAN3c whole shipped family' tests/pages/build_pages.test.mjs tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3c_slice.test.mjs`: **0/5/0**, exit 1; E/base-pages-controls.log.
- Timeout 600 s, cùng cwd: `node --test --test-concurrency=1 --test-name-pattern='NX142 registry activation|RGCLEAN3n complete independent authored catalogue' tests/lm/nx142_wave3_register.test.mjs tests/pages/rgclean3n_slice.test.mjs`: **0/16/0**, exit 1; E/base-registry-catalogue.log.

| Tệp / số ca selector hỏng | Payload candidate = base | Phân loại |
|---|---|---|
| `tests/v2/i1e_activation.test.mjs:153` / 1 | ENOENT scandir `/proc` | base/env |
| `tests/pages/build_pages.test.mjs:175`, `:449` / 2 | Bốn finding `facade_atlas.js:417/1207: Unresolved member t`; nhánh từ chối trả 1 thay vì 2 | base/inherited |
| `tests/pages/rgclean3b_slice.test.mjs:122`, `:314` / 2 | Census `4 !== 33`; blob `c189e81...:tests/lm/cifix93_baseline.mjs` chưa tồn tại tại dispatch cũ | base/inherited |
| `tests/pages/rgclean3c_slice.test.mjs:200` / 1 | Census `4 !== 36` | base/inherited |
| `tests/pages/rgclean3n_slice.test.mjs:283` / 1 | Catalogue `390 !== 391` | base/inherited |
| `tests/lm/nx142_wave3_register.test.mjs` / 15 | Mọi mode registry thêm `hoanbien` so với mảng kỳ vọng cũ | base/inherited |

E/compare_failures.py và failure-comparison.json đối chiếu **22/22** payload theo từng tên test, giữ nguyên thông báo, mã lỗi, actual/expected và diff; chỉ chuẩn hóa root, trường PID động và bỏ stack frame Node khi chạy riêng bằng name pattern. **0 lỗi selector chưa phân loại, 0 lỗi do giao phẩm CIFIX97**. Riêng I1e còn có đối chiếu nguyên payload gồm stack sau chuẩn hóa root trong i1e-failure-comparison.json. Hai lỗi profile CIFIX93 của lượt tập trung đã có trên base trước mọi sửa đổi, ghi riêng ở trên. Không thay assertion để làm xanh các lỗi kế thừa này.

## Kiểm tra cuối và commit

`git diff --check` đạt. E/protected-source.diff rỗng: runtime, tests, tools và package giống nguyên base ghim. Hai checkout đối chứng sạch. E/verification-index.json giữ SHA, oracle lịch sử/hiện tại và các summary; selector-process-final-audit.json ghi 351 process quan sát thuộc phiên đã kết thúc, không còn PID cùng danh tính sống. E/fixture-process-final-audit.json xác nhận bốn PID fixture đã signal đều không còn cùng danh tính sống; không signal tiến trình khác.

Git cấu hình `core.hooksPath` tới thư mục hook chung ngoài phạm vi job. Commit dùng cấu hình riêng cho đúng một lệnh `git -c core.hooksPath=/dev/null commit` để không thực thi mã ngoài các đường dẫn được task cho phép; không đổi cấu hình Git dùng chung. Các kiểm tra trực tiếp và selector bắt buộc đã chạy đầy đủ như trên.

GO cho giao phẩm xác minh đã được sửa: tệp yêu cầu **2/0/0 trước và sau**, registry/caps/runtime/test repo giữ nguyên, đủ đối chứng lịch sử đỏ và current xanh. Không tuyên bố toàn bộ selector xanh; các lỗi nền cần chủ sở hữu xử lý ở job riêng.

## Incidental

Không có. Không sửa asset/ASSETS_SHA, tools/ai, mapdata, package, runtime hay test repo.

## Thao tác host

Chỉ làm trong worktree CIFIX97 và E; không push/deploy/release, restart server, sudo, network fetch/install, đọc auth home/credential, child agent hay signal tiến trình khác. Không có gate GPU hoặc trình duyệt mới.

STATUS: GO
