# CIFIX108 — oracle ngân sách NHAKEN2G sau các merge landmark

Base ghim: `eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6`. Nhánh: `mac/CIFIX108`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX108`.

## Nguyên nhân gốc

Đúng lệnh CI `node --test --test-concurrency=1 tests/lm/nhaken2g_caps.test.mjs` trên base: **0 đạt / 2 hỏng / 0 skip**, cả T3/T1 tại `one queued flame tree per school`, actual 1, expected 2. Log: `E/baseline-nhaken2g_caps.tap`. Đây không phải lỗi môi trường Mac.

`culprit.diff` cho thấy HOANBIENFFU chủ đích thêm vòng tán, normal mượt, vật liệu lá/cỏ và lá trúc đào; buffer Hồ An Biên tăng T3 **7647 → 8635 (+988)**, T1 **4739 → 4979 (+240)**. Merge `011cd17` cập nhật count của NX142 nhưng giữ nguyên snapshot tổng ở NHAKEN2G (**301807/132771**). Vì vậy test tổng ghim hình học trước thay đổi có chủ đích, dù vẫn dưới trần đã duyệt. `E/culprit-relevant.diff` giữ đúng diff lịch sử, không dùng ref noibo cục bộ.

Base hiện tại đã có thêm hai thay đổi có chủ đích: HOANBIENFFUFU đổi Hồ An Biên **8635/4979 → 9983/4963**; THCSNQ2 thay trường **108/108 → 1072/768**, bỏ đúng cây phượng thủ tục của Ngô Quyền, giữ cây Trần Phú. NHAKEN2G vẫn đòi hai cây; sau sửa riêng oracle số cây, chạy lại phơi bày snapshot tổng cũ **303647/133031** thay vì **304903/133113** (`E/stale-total-nhaken2g_caps.tap`). Snapshot cũ này đã chứa delta HOANBIENFFU và NQCAMPUS3FUFU; không cộng lại +988/+240 lần nữa.

## Test oracles updated

Chỉ hai assertion trong test đích được sửa; không đổi mã chạy, không bỏ/skip test, không nới trần. Căn cứ ngoại lệ ở mục 3 của đặc tả CIFIX108: test ghim giá trị cũ của thay đổi có chủ đích được phép sửa khi chứng minh đầy đủ.

- `tests/lm/nhaken2g_caps.test.mjs:19`: **2 → 1** cây. `docs/THCSNQ2_REPORT.md:144` ghi “There are no added plants”; dòng 150 ghi “retiring the old procedural THCS tree” và “Tran Phu retains exactly one installed tree in cold/warm/fallback modes”. Cùng merge THCSNQ2 đã sửa oracle NX142 thành `THCS0 / Tran Phu1`; runtime `js/lm/thcsnq.js:123` trả metadata cây 0 và integration test giữ nguyên kiểm installer cài 0 cây. Thêm cây vào runtime để chiều oracle cũ sẽ trái thiết kế đó.
- `tests/lm/nhaken2g_caps.test.mjs:25`: tổng T3 **303647 → 304903**, T1 **133031 → 133113**. MAC_ATTACH `orig_spec.md` yêu cầu “round the umbrella/canopy crowns (>=2 rings, smooth normals)” và “denser shrubs”, trong **T3 +14000 / T1 +5000 tris, 6 calls**, tổng **340000/142000**; không yêu cầu giữ nguyên tổng hình học cũ. `docs/HOANBIENFFU_REPORT.md:89` ghi +988/+240; `docs/HOANBIENFFUFU_REPORT.md:104` ghi tiếp +1348/-16. Cộng THCSNQ2 +964/+660 và bỏ cây -1056/-562 vào snapshot đã có HOANBIENFFU: **303647+1348+964-1056=304903**, **133031-16+660-562=133113**. Đây là snapshot chính xác, không thay bằng khoảng hay lấy actual làm expected.

Đo độc lập bằng `tools/lm_check.mjs` và hook NX142 thật trước khi đổi snapshot (`E/baseline-lm-check.json`, `E/baseline-hook.txt`):

| Sổ | T3 | T1 |
|---|---:|---:|
| Toàn bộ buffer module, all-opt-in | 303847 | 132551 |
| Cây phượng cài thật, variant 0/exact 1 | 1056 | 562 |
| Tổng cần kiểm | 304903 | 133113 |
| Trần owner option A giữ nguyên | 340000 | 142000 |
| Dư trần | 35097 | 8887 |
| HVT báo riêng, không trừ credit | 58326 | 58326 |

Các assertion về toàn bộ module, Nhà Kèn còn trong inventory, sum không trừ removal credit, HVT riêng, loài/variant/exact cây, tổng chính xác và trần owner đều còn nguyên.

## Regression mới và kiểm tra

`tests/lm/cifix108_nhaken2g_ledger.test.mjs:1` tự nạp register ở statement đầu; mọi import sau đó đều động. Regression thu output của checker/hook thật, chạy nguyên callback/assertion NHAKEN2G qua biên subprocess giả, rồi tiêm 13 ledger sai mỗi tier: thiếu/thừa cây, sai loài/variant/exact, mất Nhà Kèn, sai sum, geometry tăng, removal credit, HVT bị cộng hoặc mất, trần thấp hơn ledger và nâng trần owner. Không sao chép lại logic assertion của gate.

Plain và preload trên gate base đều **0 đạt / 2 hỏng / 0 skip**, đúng lỗi `1 !== 2`, không phải lỗi import (`E/red-cifix108-plain.tap`, `E/red-cifix108-preload.tap`). Sau sửa, test đích và regression mới đều xanh cả hai chế độ: mỗi lệnh **4 đạt / 0 hỏng / 0 skip**, 26 negative controls bị từ chối (`E/final-ledger-plain.tap`, `E/final-ledger-preload.tap`).

| Kiểm tra | Trước | Sau |
|---|---|---|
| Đúng lệnh CI test đích | 0 đạt / 2 hỏng / 0 skip | 2 đạt / 0 hỏng / 0 skip |
| Regression mới, plain | 0 đạt / 2 hỏng / 0 skip | 2 đạt / 0 hỏng / 0 skip |
| Regression mới, preload | 0 đạt / 2 hỏng / 0 skip | 2 đạt / 0 hỏng / 0 skip |
| NX142 budget | 2 đạt / 0 hỏng / 0 skip | 2 đạt / 0 hỏng / 0 skip |
| Toàn nhóm landmark liên quan | Không chạy toàn nhóm trước sửa | 78 đạt / 1 hỏng / 0 skip |

Lỗi duy nhất trong nhóm 79 ca là `tests/lm/m2l5_ben_nghieng.test.mjs:197`, pin `registry.js`: actual `ec15ffa008819221a184ba0025cc94fd40196f0534c6f79f6661ed249e60a68e`, expected `6c06fc23b640dfadd9ec041f66851972165d7e784d7a13b8965705ef0c6201d6`. Chạy nguyên tệp trên bản xuất base và candidate đều **5 đạt / 1 hỏng / 0 skip**, cùng lỗi/hash. Không sửa oracle của landmark khác.

Lệnh test chính, đều chạy từ worktree, timeout là giới hạn ngoài lệnh Node:

```sh
timeout 300s node --test --test-concurrency=1 tests/lm/nhaken2g_caps.test.mjs
timeout 300s node --test --test-concurrency=1 tests/lm/cifix108_nhaken2g_ledger.test.mjs
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/cifix108_nhaken2g_ledger.test.mjs
# Hai lệnh cuối sau sửa chạy thêm test đích cùng regression: mỗi lệnh 4/0/0.
timeout 300s node --test --test-concurrency=1 tests/nx142_lm_budget.test.mjs
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/hoanbien_*.test.mjs tests/gfx_xb9_mapping.test.mjs tests/nhaken2_integration.test.mjs tests/ltstadafu_artifacts.test.mjs tests/lm/m2l5_ben_nghieng.test.mjs tests/a11_lm_budget.test.mjs tests/nx142_lm_budget.test.mjs tests/lm/thcsnq2_integration.test.mjs tests/lm/thcsnq2_photos.test.mjs
timeout 180s node tools/lm_check.mjs --json /Users/macstudio/hp-world-work/jobs-out/CIFIX108/baseline-lm-check.json
timeout 180s node tools/diag.mjs
```

`lm_check` đạt cả T3/T1, không lỗi module/calls/normal/collision. `diag` đã thử nhưng thoát 1 do `ERR_CONNECTION_REFUSED` ở server mặc định `127.0.0.1:8177`; không có số đo diag. Không khởi động/restart server cổng cố định để sửa môi trường. Không dùng lần thử này làm bằng chứng GPU hoặc tiêu chí pass. Log `E/final-diag.txt`; toàn bộ log kiểm landmark ở `E/final-related.tap`.

## Selector

```sh
timeout --foreground 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --json
timeout --foreground 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --run --test-timeout 600000
```

```text
TEST_SELECT_INFO base=eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 changed=4 selected=80/1883 full=no graph_ms=533 parsed=5367 reparsed=0
TEST_SELECT_WAIT 4 slot=4/6
TEST_SELECT pass=1061 fail=33 files=79 ms=617486 skip=18
```

Selector hoàn tất, exit 1; không chạy full suite và không có quyết định FULL. Một tệp được quarantine bởi tool:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

`E/test-select.log` giữ toàn bộ log và danh sách 11 tệp hỏng; `E/test-select-plan.json` giữ tập chọn/lý do. E9 bundled-font raster đã thực sự chạy và đạt headless (`tests/e9_xq_labels.test.mjs:28`, launcher `tools/qa/act1f_browser.mjs:38`); đây là kiểm chức năng font, không chứng nhận GPU/perf. Các nhánh capture `--gpu` opt-in trong NX125/NX142 không được gọi bởi lượt Node mặc định.

Đối chứng đã hoàn tất: **33/33 lỗi selector giống hệt base; 0 lỗi riêng của candidate**. `E/base-export.json` ghi HEAD đúng base, private index/object alternates chỉ đọc, 10786 tệp hiện có và 12441 đường dẫn sparse bị loại; `git status` bản xuất sạch trước kiểm tra. `E/paired-runs.json` giữ argv/cwd/exit/count của từng tệp trên base/candidate, reporter giữ cả cause/actual/expected/operator. `E/paired-comparison.json` so toàn bộ event pass/fail/skip, chỉ chuẩn hóa hai prefix checkout, giữ nguyên mọi giá trị/hash/toạ độ và chuỗi lỗi. Không thay assertion để lấy xanh.

| Tệp selector hỏng | Số lỗi giống base | Phân loại |
|---|---:|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: macOS không có `prctl` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: macOS không có `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: supervisor yêu cầu Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: supervisor yêu cầu Linux |
| `tests/lm/nx142_wave3_register.test.mjs` | 15 | Oracle activation cũ không có Hồ An Biên; 9 ca hook vẫn đạt |
| `tests/pages/build_pages.test.mjs` | 1 | Oracle release `js/net/session.js` có sẵn trên base |
| `tests/pages/cifix102_school_metadata.test.mjs` | 1 | Oracle negative control có sẵn trên base |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 1 | Oracle diagnostic có sẵn trên base |
| `tests/pages/rgclean3b_slice.test.mjs` | 2 | Ledger/protection pins có sẵn trên base |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 | Ledger có sẵn trên base |
| `tests/pages/rgclean3h_slice.test.mjs` | 1 | Snapshot paint/buffer có sẵn trên base |

Tổng **11 base/env + 22 lỗi oracle kế thừa**. Lỗi M2L5 ở nhóm kiểm thêm cũng giống base và không nằm trong 33 lỗi selector. Các lượt đối chứng không skip ca nào. Không gọi mọi lỗi kế thừa là lỗi môi trường.

```sh
timeout --foreground 1800s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX108/run-pairs.py /Users/macstudio/hp-world-work/jobs-out/CIFIX108/early-failed-files.json
timeout --foreground 3600s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX108/run-pairs.py /Users/macstudio/hp-world-work/jobs-out/CIFIX108/extra-failed-files.json
timeout 30s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX108/compare-pairs.py
# PAIRED selected_failures=33 identical=33 candidate_only=0 related_M2L5_identical=1
```

I1e thất bại vì `/proc` còn giữ fixture timer. Cleanup chỉ dừng đúng hai leaf/fixture PID của selector và bốn PID của hai lượt đối chứng; trước từng SIGTERM đã kiểm lại identity/start, ancestry tới shell/runner do job tạo và cwd trong worktree/E. Chọn holder stdout/stderr của đúng `child.log`, dừng con trước cha; không signal test worker, process khác, theo tên, cổng hay base SHA. Chứng cứ: `E/owned-fixture-inspection.json`, `E/owned-fixture-cleanup.json`, `E/paired-owned-cleanup.json`.

## Phạm vi và bàn giao

`KNOWLEDGE.md:1` ghi nguyên nhân và cách tính delta để tránh cộng lặp. Chỉ đổi hai oracle test đích, thêm regression, knowledge và báo cáo. `E/final-source-checks.json` giữ SHA-256 của 14 nguồn runtime/checker/test liên quan, tất cả bằng base; diff `js/`, `tools/`, `content/`, `lib/`, `assets/` rỗng. Không refactor, đổi runtime/asset/ASSETS_SHA/tools/ai, cài đặt, fetch mạng, push/deploy/release hay dùng child agent. Chưa đưa ra kết luận mới về nghiệm thu hình ảnh của các job landmark lịch sử.

Báo cáo này và `E/CIFIX108_REPORT.md` có cùng nội dung. Commit hoàn tất trên nhánh `mac/CIFIX108`; SHA/parent và phạm vi cuối được ghi riêng tại `E/commit.json`. GO áp dụng cho bản sửa oracle CIFIX108 và regression mới; không tuyên bố full CI xanh.

## Incidental

Không có.

STATUS: GO
