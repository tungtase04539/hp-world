# CIFIX55 — đồng bộ provenance Sổ sau NYBe

Base ghim: `be5f896f9ee5cf00964420a546dec443cf0b267e`; nhánh `mac/CIFIX55`, Node v24.22.2 native darwin/arm64. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX55` (E). Hai tệp CI đều còn đỏ trên base này; không có tệp nào thuộc trường hợp “đã xanh”. Commit mã, test mới và KNOWLEDGE: `54d276aaec7acc00f99bcb54474575cb0d85a629`; báo cáo được commit riêng sau kiểm tra cần nguồn đã commit.

## Nguyên nhân và bản sửa

`culprit.diff` của merge `4c0348e` thêm 40 `facts[].en` trong `cong_trinh.json`, 36 trong `chuyen_cu.json` và cho phép `en` trong schema, nhưng không cập nhật `content/v2/so16/art.json`. `tools/v2/gen_so16.mjs:97` băm nguyên byte nguồn repo khi dựng `provenance.repoAnchors`; metadata đã commit vẫn ghi hash trước NYBe. Đây là dữ liệu production được `server/src/game/so.js:30` nạp, còn generator đã tính đúng hash hiện tại. Hai test cũ so sánh nguyên byte tất cả 182 output, nên đều hỏng ở `art.json` (`g16a_ingestion.test.mjs:16`, `nx46_so_release_metadata.test.mjs:168`).

Đây là khoản provenance còn nợ đã được nêu trong đặc tả NYBe đính kèm (`orig_spec.md:28,38`) và `docs/NX129_REPORT.md:90`: hai tệp là đầu vào có chủ đích; đặc tả ban đầu hoãn cập nhật so16 cho owner. CIFIX55 khép đúng hai anchor làm CI đỏ; giữ nguyên ý định dịch 76 fact và schema. Không có căn cứ đổi kỳ vọng test, nên không sửa test cũ.

Thay đổi:

- `content/v2/so16/art.json:7385`: thay đúng hai SHA-256 nguồn bằng giá trị generator hiện tại trả về (bảng dưới).
- `tests/v2/cifix55_so_provenance.test.mjs:22`: test mới kiểm chính xác đủ 12 khóa nguồn repo và SHA-256 nguyên byte của từng nguồn đã commit. Không dùng generator để tự tạo kỳ vọng; chạy đỏ trước sửa trên cây base ghim và xanh sau sửa, cả plain Node lẫn preload.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy băm toàn bộ byte sau thay đổi bản dịch.

| Nguồn | Hash cũ | Hash hiện tại |
|---|---|---|
| `content/v2/so/cong_trinh.json` | `507b7005155e2552a320be5f0c6caaa58c7a3cda5183415a194a65c9bc300e76` | `d3a94bee5271f0b269fd9f3341028e22c691f3a733063422541c337de631db40` |
| `content/v2/so/chuyen_cu.json` | `4de1af7c4f2714c13b96a196623930864118b0a686f7c8c3903e5998ab6445ce` | `ae1bc2ce0143a3b64d6eaa15f9b50b2131824361e1540c52012f8473a14eed82` |

`E/refresh_art.mjs` dựng nguồn Design từ fixture đã commit, kiểm hash từng nguồn, gọi generator hai lần trong RAM và so nguyên byte cả 182 output. Đúng 181 output đã khớp; chỉ `art.json` khác. Script kiểm object chỉ lệch hai hash trên rồi mới ghi riêng `art.json`, không ghi bất kỳ asset nào. Lệnh sửa chạy một lần khi metadata còn cũ: `timeout 60s node /Users/macstudio/hp-world-work/jobs-out/CIFIX55/refresh_art.mjs`, exit 0. `E/generation-proof.json` ghi bằng chứng; SHA-256 `art.json` từ `da02d3404d84ee7231d0d00e53676481357ddc6724a4658d8573e4ba12a7cc71` thành `d426451562897f6af2033048ba9f5a0d15888927ad63c09d7d5575520afc67b0`.

## Test trước và sau

Các lệnh sau chạy tại gốc worktree, với `TMPDIR=E/tmp` thuộc job và timeout ngoài 180 s (60 s cho test mới/script). Các số trong bảng là đạt/hỏng/skip; không có ca bị hủy.

| Tệp / chế độ | Trước sửa | Sau sửa | Exit trước → sau | Log trong E |
|---|---:|---:|---|---|
| `tests/v2/g16a_ingestion.test.mjs` | 2/1/0 | 3/0/0 | 1 → 0 | `before-g16a.tap`, `after-g16a.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 6/1/0 | 7/0/0 | 1 → 0 | `before-nx46.tap`, `after-nx46.tap` |
| Test CIFIX55 mới, plain | 0/1/0 | 1/0/0 | 1 → 0 | `regression-before-plain.tap`, `regression-after-plain.tap` |
| Test CIFIX55 mới, preload | 0/1/0 | 1/0/0 | 1 → 0 | `regression-before-preload.tap`, `regression-after-preload.tap` |

Lệnh CI được giữ nguyên, mỗi tệp chạy riêng cả trước và sau:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx46_so_release_metadata.test.mjs
```

Lượt đỏ của test mới chạy trên cây base chỉ thêm tệp test, chưa sửa metadata; sau sửa lặp lại đúng hai lệnh:

```sh
node --test tests/v2/cifix55_so_provenance.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/cifix55_so_provenance.test.mjs
```

Kiểm bảo toàn NYBe, exit 0, 26/0/0: NX129 7/0/0, schema Sổ 10/0/0, sensitive-sites 9/0/0. Các kiểm tra sẵn có bảo vệ đủ 76 bản dịch, nội dung ngoài `en`, tên riêng, số/câu, certainty và pin SENS1; toàn bộ các tệp này giữ nguyên byte so với base. Log `E/nybe-preservation.tap`.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/content_so.test.mjs tests/i18n/nx129_so_facts.test.mjs tests/sensitive_sites.test.mjs
```

Sau đối chứng base và khôi phục candidate, chạy lại ba tệp trực tiếp bị ảnh hưởng: exit 0, **11/0/0**, log `E/final-core.tap`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/cifix55_so_provenance.test.mjs
```

## Bộ chọn test bắt buộc

`test-selection.json` và `selection-proof.json` xác nhận đúng base ghim, schema hợp lệ, `full=false`, 491/1574 tệp, có đủ hai tệp CI và test mới. Không chạy full suite. Lệnh thực tế (timeout ngoài 5100 s, giới hạn CLI hữu hạn 600000 ms; giữ nguyên timeout/assertion trong test):

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX55/tmp HPW_NO_DEPLOY=1 timeout 5100s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base be5f896f9ee5cf00964420a546dec443cf0b267e --run --test-timeout 600000
```

Lượt chạy hoàn tất, exit **1**; log `E/test-select.log`, exit lưu trong `E/test-select.exit`. Dòng nguyên văn:

```text
TEST_SELECT pass=5586 fail=35 files=491 ms=4293241 skip=15
```

| Nhóm | Tệp | Đạt | Hỏng | Skip |
|---|---:|---:|---:|---:|
| Root/net | 60 | 566 | 4 | 2 |
| v2 | 163 | 2481 | 21 | 1 |
| Pages | 3 | 51 | 2 | 0 |
| Khác | 31 | 559 | 1 | 8 |
| Server | 234 | 1929 | 7 | 4 |
| Tổng | 491 | 5586 | 35 | 15 |

Không có ca bị hủy. Không thêm skip, bộ lọc tên test hay ngoại lệ generator. Hai tệp CI và test CIFIX55 đều đạt trong lượt chọn này.

## Đối chứng 35 sự kiện hỏng

Chạy đủ **13 tệp đỏ** trên đúng cây base `be5f896f…` trong cùng worktree/Mac. `E/base_controls.mjs` sao lưu bốn tệp candidate, nạp hai tệp tracked từ blob base, tạm cất hai tệp mới, xác nhận không còn diff hoặc untracked, rồi chạy từng tệp và khôi phục nguyên byte candidate trong `finally`. HEAD vẫn là base trong toàn bộ lượt đối chứng. `E/base-controls.json`: `exactBaseTree=true`, `restoredCandidate=true`; harness exit 0, exit/kết quả từng test được giữ riêng.

Lệnh: `TMPDIR=E/tmp HPW_NO_DEPLOY=1 timeout 1800s node E/base_controls.mjs`. Mỗi tiến trình test có timeout ngoài 600 s. Toàn bộ argv, cwd, exit, tên ca hỏng và SHA-256 tệp test nằm trong `base-controls.json`; log riêng trong `E/base-controls/`. Root/net/v2 dùng register, Pages/AI chạy plain, server chạy từ `server/`, như nhóm tương ứng của selector.

| Tệp | Base đạt/hỏng/skip | Kết luận và chẩn đoán |
|---|---:|---|
| `server/test/i1a_economy.test.js` | 6/1/0 | **base/env**: cùng `mkdtemp /work/i1a-restart-*` ENOENT. |
| `server/test/i1e_internal.test.js` | 6/1/0 | **base/env**: cùng `/proc/self/task/<pid>/children` ENOENT. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3/0 | **base/env**: cùng ba ca handler/canary; lượt seeded dừng ở `child-rss-ceiling` trên arm64. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | **base/env**: Python không có `prctl` trên Darwin. |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | **base**: cùng lỗi `source-context` khi dựng HEAD và ca login dùng stub; không gọi tài khoản Cloudflare thật. |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | **base/env**: cùng `scandir /proc` ENOENT. |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | **base/env**: cùng guard supervisor đòi Linux/prctl/proc. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | **base/env**: cùng ca startup không được giữ và guard supervisor Darwin. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8/0 | **base/env**: cùng before-hook `NX08 session startup failed`, code 1. |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 94/2/0 | Cùng assertion parity DOM/style/rect ở `:164`, nhưng viewport đỏ thay đổi: selector 390-day/1280-day/1280-night; base 390-night; candidate chạy riêng 1280-day, **94/2/0**. Không gọi đây là cùng từng ca lỗi. JS/CSS liên quan giữ nguyên; không sửa test/parity threshold. |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2/0/0 | Hai lỗi selector là timeout chờ GPU lease trước khi mở browser. Base và candidate chạy lại đều **2/0/0**, exit 0. Tool giữ gpulock/Metal; không có thay đổi world/render hoặc kết luận perf từ CIFIX55. |
| `tests/ai/ds_safety.test.mjs` | 9/0/0 | ENOENT `.git/objects` trong fixture copy của selector không tái hiện: candidate chạy riêng cũng **9/0/0**, exit 0. Giữ nguyên lỗi ban đầu trong log, không quy là lỗi tái hiện trên base. |
| `server/test/nx112_u18_cohort.test.js` | 6/0/0 | Hai lỗi selector là guard nguồn chưa commit (`:32`): `git diff HEAD -- server/src js/shared content` trả tên `art.json` dài 25 byte. Giữ nguyên guard; sau commit mã candidate đạt **6/0/0**, exit 0. |

Như vậy: **26** sự kiện hỏng tái hiện cùng ca/chẩn đoán trên base (9 tệp đầu bảng); **4** thuộc parity G17 có biến thiên viewport trên cả base/candidate; **2** timeout lease đã đạt khi chạy lại; **1** lỗi copy không tái hiện khi chạy riêng; **2** guard trước commit đã đạt sau commit. Không gộp tất cả 35 thành lỗi base/env giống hệt nhau. `E/candidate-failures.json`, `E/failure-comparison.json` và `E/base-cause-proof.json` giữ so sánh tên ca/chẩn đoán; các log giữ chi tiết đầy đủ.

Lệnh chạy lại các trường hợp cần phân biệt (timeout ngoài 120 s cho DS/G17, 600 s cho NX112/native; `TMPDIR=E/tmp`; DS/NX112/native đặt HPW_NO_DEPLOY=1):

```sh
node --test --test-concurrency=1 tests/ai/ds_safety.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 --test-reporter=tap tests/v2/fixtures/nxjc/rendered.test.mjs
(cd server && node --test --test-concurrency=1 --test-timeout=600000 --test-reporter=tap test/nx112_u18_cohort.test.js)
```

Log: `candidate-ds-safety-isolated.tap`, `candidate-g17-isolated.tap`, `candidate-native-isolated.tap`, `postcommit-nx112.tap`. Hai lệnh cuối chạy trên commit mã `54d276aae` sau khi xác nhận diff nguồn mà NX112 kiểm tra bằng 0. Báo cáo sau đó chỉ thay tài liệu.

Fixture I1e ở cả hai lượt đã ghi lỗi `/proc` và hoàn tất mọi assertion nhưng giữ hai tiến trình interval. Chỉ dừng cây fixture đó sau khi xác minh lại từng PID thuộc shell đã mở trong job, cwd nằm trong worktree/E và thời điểm tạo PID không đổi. Bằng chứng `candidate-i1e-owned-cleanup.json`, `base-i1e-owned-cleanup.json`; ca I1e vẫn hỏng và được tính nguyên trong kết quả, không đổi thành pass.

## Rà soát phạm vi

`E/preservation-proof.json` xác nhận 10 tệp gốc giữ nguyên byte, gồm hai test CI, generator, hai authored fact inputs/schema, SENS1, `js/assets.js` và hai tệp G6. `generation-proof.json` chứng minh dữ liệu art ngoài hai hash không đổi. Kiểm tra sau khôi phục đạt 11/0/0; test mới vẫn chính là tệp đã đỏ trên base và xanh ở cả plain/preload.

Kiểm tra `--json --no-cache` cuối vẫn `full=false`, 491/1574 tệp, cùng đúng tập đường dẫn đã chạy (`E/final-selection-proof.json`). Rà soát diff với base ghim và `git diff --check` giới hạn đúng bốn tệp nêu trên: chỉ hai hash trong dữ liệu chạy, test mới, KNOWLEDGE và báo cáo; JS/CSS giữ nguyên. Bản sao báo cáo ở E có cùng byte với tài liệu repo.

Không sửa/xóa/skip/nới ngưỡng bất kỳ test cũ nào. Không đổi generator, authored content, asset/ASSETS_SHA, tools/ai; không cài phụ thuộc, tải mạng, push hay deploy. Trên base hiện tại, bốn hash G6 tương ứng trong `content/v2/jobs_service.json` và `content/v2/fish_river.json` đã khớp nguồn sau NYBe; giữ nguyên hai tệp này. Chỉ hai anchor so16 còn lệch và được sửa ở CIFIX55.

Kết luận GO cho bản sửa CIFIX55: hai hồi quy được giao đã xanh, regression mới có đỏ/xanh thật, ý định NYBe được bảo toàn. Các lỗi còn lại và biến thiên Mac được giữ nguyên, phân loại như trên; không tuyên bố toàn bộ bộ chọn đã xanh.

STATUS: GO
