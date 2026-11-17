# REL2FIX1 — sửa hồi quy chặn release 2

Base duy nhất `91689cc15035e99b9f5904c36eb91436f99330b6`; nhánh `mac/REL2FIX1`; macOS arm64, Node 24.22.2. Code: `c2dbab4e0`, `11c594ff7`, `3e41909e9`. Không push/deploy/release, không cài phụ thuộc, không tác tử phụ.

## Kết quả từng mục

| Mục | Nguyên nhân / commit | Xử lý và trước → sau |
|---|---|---|
| 1. off-graph | Merge ACTGEAR3 `7d1038d99` đưa pin registry `c435d620…` vào cây merge có hash khác. Hai computed import phụ thuộc registry cùng bị xem là opaque; biểu thức import không phải mới. | **Đã xanh trên `91689cc1`**. CVHKHU2GFU `c8de9f730` / merge `0e2099f0c` đã sửa pin. Graph trước/sau: 0 unknown, 0 missing, 4 finite exceptions, 0 guard chưa xác minh. Không sửa `js/lm/index.js`, worker, registry hoặc checker. |
| 2. XB9 mapping | NQ paving đã có `thptnq:nq_paving=paving` từ NQCAMPUS4AF `ac3306670`. Lỗi hiện tại là hai bucket cổng quầy được tách riêng trong `7ce30efc2`, merge `7d1038d99`, chưa vào catalogue. | `content/gfx/lm_materials.json:180`: thêm đúng `gear_kiosk:gear_gate_body=flat-untextured` và `gear_kiosk:gear_gate_copy=sign`. Census T3/T1 trước thiếu đúng hai key; toàn test **1/1 → 2/0** mỗi mode. Không chuyển đổi vật liệu biển hoặc hình học. |
| 3. hobby mask | GEARFIX1 `12bfc32f8`, merge `9519b0100`; lúc gộp rule trùng, `6f2f7c4af` bỏ bản token CIFIX126 và giữ bản `black`. | `css/ui3/act-hobby.css:266`: hai gradient dùng `var(--ink)`, giữ alpha đặc, fade 24 px và vị trí trước J11. CIFIX126 **1/1 → 2/0** mỗi mode. Metal: 0 kênh pixel khác ở cả day/night. |
| 4. manifest replay | ENTRYFIX1 `ceb1d71e6`, merge `cbdf57f90`, đổi tên ca và giới hạn auth gate đúng quyền của ENTRY1OR. CIFIX127 còn tìm tên cũ nên tìm 0 callback. | Đặt tên function `entryAuthenticationPolicy`; seam `tests/pages/entry_manifest_replay.mjs:17` replay callback auth thật, kiểm riêng toàn bộ key ngoài auth theo dispatch + bốn include đã duyệt. CIFIX127 **0/1 → 6/0** mỗi mode. Giữ đủ 28 mutation cũ; thêm kiểm B, key ngoài hợp đồng, đổi title, thiếu/trùng callback. |
| 5. NX140 | Không có thay đổi test/harness giữa release 1, base và candidate (hai SHA-256 trùng hoàn toàn). `verified=false` xuất hiện khi replay bỏ frame vượt RSS ngay lúc boot, trước mọi client. | **base/env**, không đổi gateway, harness hoặc trần 1 GiB. Lỗi tiêm được ghi đúng, cleanup DB/connection/session/timer hoàn tất. Đối chứng release 1 cũng tái hiện lỗi line 18, xem dưới. |

Lịch sử off-graph: `E/offgraph_log_S_index.txt`, `E/offgraph_log_S_idle.txt`, `E/offgraph_culprit_merge.patch`, `E/offgraph_merge_pins.json`, `E/offgraph_history.json`, `E/offgraph_registry_repair.patch`. Đã chạy `git log -S` trên hai source kể từ `6f01789e7`; lỗi là pin nguồn sau merge, không phải một import opaque mới được thêm. Các edge/đích vẫn được parser kiểm, guard và negative control cũ giữ nguyên.

## Test được nêu trong đặc tả

Mỗi tệp chạy riêng cả hai lệnh, wrapper timeout 300 giây, temp dưới `~/hp-world-work/tmp/REL2FIX1`:

```text
node --test --test-concurrency=1 <file>
node --import ./tests/net/register.mjs --test --test-concurrency=1 <file>
```

Số trong bảng là **pass/fail**; không có skip/cancel ở các lượt riêng này.

| Tệp | Base plain | Base preload | Candidate plain | Candidate preload |
|---|---:|---:|---:|---:|
| `tests/ltstadafu_artifacts.test.mjs` | 6/0 | 6/0 | 6/0 | 6/0 |
| `tests/nq/nq13_integration.test.mjs` | 20/0 | 20/0 | 20/0 | 20/0 |
| `tests/v2/g3a_isolation.test.mjs` | 2/0 | 2/0 | 2/0 | 2/0 |
| `tests/v2/g3c_isolation.test.mjs` | 2/0 | 2/0 | 2/0 | 2/0 |
| `tests/v2/g4a_isolation.test.mjs` | 4/0 | 4/0 | 4/0 | 4/0 |
| `tests/v2/g4b_isolation.test.mjs` | 0/1 | 5/0 | 0/1 | 5/0 |
| `tests/v2/g4c_isolation.test.mjs` | 4/1 | 5/0 | 4/1 | 5/0 |
| `tests/v2/g4d_isolation.test.mjs` | 6/0 | 6/0 | 6/0 | 6/0 |
| `tests/v2/g4e_isolation.test.mjs` | 3/0 | 3/0 | 3/0 | 3/0 |
| `tests/v2/i1c_qa.test.mjs` | 6/0 | 6/0 | 6/0 | 6/0 |
| `tests/v2/i1e_proof.test.mjs` | 3/0 | 3/0 | 3/0 | 3/0 |
| `tests/v2/nx21_port_isolation.test.mjs` | 47/0 | 47/0 | 47/0 | 47/0 |
| `tests/v2/rgclean3afu_offgraph.test.mjs` | 2/0 | 2/0 | 2/0 | 2/0 |
| `tests/gfx_xb9_mapping.test.mjs` | 1/1 | 1/1 | 2/0 | 2/0 |
| `tests/cifix126_hobby_mask.test.mjs` | 1/1 | 1/1 | 2/0 | 2/0 |
| `tests/pages/cifix127_entry_manifest.test.mjs` | 0/1 | 0/1 | 6/0 | 6/0 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1/2 | 1/2 | 0/3 | 0/3 |

NX140 giữ nguyên source trong cả hai lượt; RSS bootstrap biến động làm cả control dương đỏ ở lượt sau. Lỗi này được phân loại bằng đối chứng release 1 và các control bỏ frame, không gọi là test đã xanh.

Các log `before_fast/` là đối chứng trước sửa cho ba lỗi thực; `base_offgraph/` chạy trên checkout detached đúng base ghim. Lượt `before/` dài tiếp tục qua lúc sửa nên chỉ dùng phần đã xác nhận tương ứng, không gọi toàn bộ log đó là một snapshot trước sửa. `after_fast/`, `after_seam/`, `after_census/` giữ các lượt sau sửa. Hai lỗi plain ở G4b/G4c là không resolve được `three` trên base; preload xanh và các assert off-graph xanh. Không sửa các test đã xanh hoặc thêm skip.

## Hồi quy mới và cú pháp

`tests/rel2fix1_regression.test.mjs` có statement đầu tự nạp register, repo imports đều động sau đó. Cùng byte test/seam đọc source live hoặc source Git bất biến qua `REL2FIX1_SOURCE_REF`. Trước khi đổi source: **0 pass / 3 fail** cả plain/preload. Với final test và `REL2FIX1_SOURCE_REF=91689cc15035e99b9f5904c36eb91436f99330b6`: vẫn **0/3** mỗi mode, thất bại đúng callback seam. Sau sửa: **3/0** mỗi mode; CIFIX127 **6/0**, ENTRY1OR **6/0**, GEARFIX1 **10/0**, E10 **3/0** mỗi mode. Không lỗi load module che kết quả. Log: `new_base/`, `immutable_base/`, `after_fast/`, `after_seam/`, `after_census/`.

Đã kiểm ESM cho cả 6 JS/MJS đổi bằng `node --input-type=module --check < file`: 6/6 đạt; `git diff --check` đạt. `E/esm_syntax.json` lưu từng tệp; hai script MJS của bằng chứng cũng đạt 2/2 với cùng lệnh (`E/esm_evidence_syntax.json`).

## Đối chứng NX140

`E/nx140_controls.mjs` dùng seed `0x1405eed`, cùng nguyên helper production, cùng flags, cùng trần RSS và DB/HTTP/WebSocket thật trên cổng ephemeral. Release 1 lấy bằng `git archive 6f01789e7` vào thư mục riêng, đủ source server/shared và content, cùng dependency cài sẵn. Không thay counter, cap, clock, thời gian hoặc bỏ check tài nguyên.

| Nguồn | 5 lượt tiêm synchronous throw | RSS peak của control bỏ frame |
|---|---|---|
| Release 1 `6f01789e7` | 5/5 bắt đúng throw; **4/5 replay đỏ, 1/5 xanh** | Đỏ 1.075.838.976–1.101.414.400 B; xanh 1.070.645.248 B |
| Runtime base ghim (không đổi trong job) | 5/5 bắt đúng throw; **3/5 replay đỏ, 2/5 xanh** | Đỏ 1.075.412.992–1.101.004.800 B; xanh 1.072.267.264–1.073.332.224 B |

Mọi control đỏ đều có `child-rss-ceiling/resource-baseline`, 0 fault khi frame bị bỏ, boot có 0 connection/session và cleanup hoàn tất. Mọi control xanh giữ `verified=true`, đúng một frame tối thiểu. Trần là 1.073.741.824 B. Cùng source release 1 chuyển đỏ/xanh theo RSS bootstrap; failure ở assertion line 18 vì thế có đối chứng ENV riêng, không suy từ line 44. SHA archive nguồn đã lưu trong `E/nx140_archive_provenance.json` trước khi dọn snapshot. Log/metrics sạch: `E/nx140_controls.log`, `E/nx140_controls/summary.json`, `E/nx140_source_hashes.json`. Không công bố thông tin xác thực thật.

## GPU và gói owner

Lệnh có lease chung: `timeout 1800s node tools/qa/gpulock.mjs run -- node E/owner_capture.mjs`.

`E/owner/kiem_chung.png` có chú thích tiếng Việt bằng HTML; renderer thực `ANGLE Metal Renderer: Apple M5 Ultra`, TIER 3. Hai strip day/night trước/sau đều **0 changedChannels / 0 maxChannelDelta**; ảnh riêng và metrics ở `E/owner/gpu_mask_proof.json`. Cảnh Three riêng dựng trực tiếp `gear_kiosk.build` production: 616 tam giác, 4 mesh; biển vẫn qua UiText. Đây là đối chứng mask và mesh riêng, không chứng nhận toàn game/điện thoại. Các browser test cũ do selector chọn vẫn chạy headless theo backend hiện có; SwiftShader của chúng không được dùng làm bằng chứng GPU.

## Selector và phân loại lỗi

Lệnh chính (timeout 10.800 giây, concurrency 1):

```text
timeout 10800s env HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/REL2FIX1 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 91689cc15035e99b9f5904c36eb91436f99330b6 --run --concurrency 1
TEST_SELECT_INFO base=91689cc15035e99b9f5904c36eb91436f99330b6 changed=9 selected=450/2061 full=no graph_ms=644 parsed=5781 reparsed=0
TEST_SELECT pass=5544 fail=26 files=449 ms=3085774 skip=21
```

Lượt chính thoát 1; 26 failure gồm **25 base/env** và **1 census E10 đã sửa, kiểm lại 3/0 cả plain/preload**. Có 12 tệp đỏ trong log thô, không có lỗi chưa phân loại. Slot thật chờ 3 giây; các dòng queue/overflow giả lập ở test primer là negative control của chính test.

Một dòng census phát sinh thêm đúng 16 consumer, không gỡ consumer cũ. Lượt bù gọi `runTests` của cùng primer với cùng nhóm/serial và concurrency 1, dùng đúng danh sách `E/supplement_files.json`:

```text
TEST_SELECT pass=144 fail=2 files=16 ms=30691
```

Hai failure của lượt bù là leaf G5b và parent NX20, tái hiện đúng trên base. Plan cuối: **changed=10, selected=466/2061, full=no**; hợp 449 tệp chạy chính và 16 tệp bù = **465 tệp đã chạy**, cộng một tệp Darwin quarantine được selector ghi `TEST_SELECT_DARWIN_SKIP`. Giữ nguyên kết quả thô và kiểm lại riêng E10 cùng các consumer phát sinh.

Chi tiết từng tệp đỏ và log base tương ứng: `E/selector_classification.json`; plan/delta: `E/selection_with_census.json`, `E/selection_census_delta.json`. **Không còn failure thuộc bản sửa hoặc hồi quy mới; mọi lỗi còn lại đã được chứng minh trên base.**

`SELECTOR_FULL_SKIPPED`: plan đầu yêu cầu FULL vì seam ban đầu trong `tests/fixtures/entry1or/` có 80 consumer > 40. Lượt `--run` đó đã bắt đầu một phần nhóm root trước khi tôi dừng; log prefix giữ ở `E/test_select.log`. Đã kiểm ancestry/cwd và chỉ dừng đúng tiến trình của job (`E/selector_full_stop_audit.json`). Không chạy hết full suite. Đặt seam cạnh oracle Pages, kiểm plan hữu hạn rồi mới chạy lại. Giữ riêng lượt kiểm đủ các test được nêu trong đặc tả và lượt chạy các consumer do plan cuối chọn.

Census được thêm trong khi lượt chính đang chạy nên lượt chính còn ghi một lỗi E10 cũ. Sau sửa, E10 **3/0** mỗi mode; NX225 kiểm lại E10 và NX20 census thật cũng xanh trong lượt bù. Không đổi kết quả thô thành một lượt selector hoàn toàn xanh.

| Tệp/nhóm đỏ | Candidate ↔ base ghim | Bằng chứng và phân loại |
|---|---|---|
| `tests/a10_lm_night.test.mjs` | 5/1 ↔ 5/1 | Cùng hash geometry khác snapshot ở hai cây; `base_a10.log`. **base/env**. |
| `tests/gfx_xb2c_health_world_t1.test.mjs`, `…t3.test.mjs` | Mỗi tệp 0/1 ↔ 0/1 | Mọi phase chạy, lỗi asset `horizon/land.png` HTTP 404 ở lite/full giống nhau; `base_browser.log`, `base_browser_summary.json`. Chạy headless đúng test cũ, không dùng backend SwiftShader làm claim GPU. **base/env**. |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 lỗi ↔ 1 lỗi | Cùng tape 206.449 byte, SHA actual `c665cb47…` so pin `8344fb6b…`; `base_root_env.log`. **base/env**; không khẳng định nguyên nhân nền tảng chỉ từ hash. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 ↔ 2/4 | Cùng `prctl: symbol not found` trên Darwin; `base_root_env.log`. **base/env**. |
| `tests/world1_ridge_dragons.test.mjs` | 0/1 ↔ 0/1 | Cùng hash actual `170cca…` so pin `c964…`; `base_ridge.log`. **base/env**. |
| `tests/v2/i1e_activation.test.mjs` | 10/1 ↔ 10/1 | Cùng fixture watchdog detached không đọc được `/proc`; `base_i1e.log`; dọn riêng hai PID interval sau khi assertion đã ghi đỏ, có audit ancestry/cwd. **base/env**. |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Tổng 3/6 ↔ 3/6 | Supervisor yêu cầu Linux, `/proc` và `prctl`; `base_v2_linux.log`. **base/env**. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8 ↔ 0/8 | Cùng startup hook không tìm thấy `/opt/box/game-shot.mjs`; `base_nx76.log`. **base/env**. |
| `tests/nx20_hermetic_inputs.test.mjs` (lượt bù) | 24/2 ↔ 24/2 | G5b snapshot số học khác giống nhau, gồm leaf và parent failure; `base_nx20.log`. **base/env**. |
| `tests/pages/build_pages.test.mjs:175` | Ca plan đỏ giống nhau; base focus 1/1 (hai ca khớp pattern) | `D_portrait_man_ga.webp`: thực 10.650 B, ledger 42.648 B; `base_pages_plan.log`, `pages_inherited_ledger_proof.json`. Cả blob ảnh và ledger không đổi. **base/env (lỗi kế thừa trên base)**, không sửa asset hoặc ledger. |
| `tests/fix2fu_watchdog.test.mjs` | Darwin quarantine của selector | Dòng `TEST_SELECT_DARWIN_SKIP` có sẵn; **base/env**, CI Linux chạy lại. Không thêm skip trong repo. |

Base control là detached worktree `E/base916` tại đúng `91689cc1`, toàn bộ source và index base; 624 asset tracked không đổi được hard-link chỉ đọc, dependency dùng cùng bản cài sẵn. Các fixture `/proc` chỉ được dọn sau khi test đã ghi lỗi, từ lá lên, sau khi kiểm ancestry và cwd; audit ở `E/base_i1e_cleanup.json`, `E/selector_i1e_cleanup.json`. Không signal tiến trình của job khác. Sau kiểm tra đã gỡ snapshot và dọn temp của riêng job; receipt `E/cleanup_receipt.json`, không gửi signal trong bước dọn cuối.

## WRITE_SET thực tế

- `content/gfx/lm_materials.json`: hai dòng bằng chứng loại trừ cổng còn thiếu.
- `css/ui3/act-hobby.css`: hai gradient dùng token đặc.
- `tests/entry1_release.test.mjs`, `tests/pages/cifix127_entry_manifest.test.mjs`, `tests/pages/entry_manifest_replay.mjs`, `tests/rel2fix1_regression.test.mjs`: seam có tên, replay thật và negative controls.
- `tests/gearfix1_wallet.test.mjs`: pin biểu diễn mask tương đương, xem quyết định dưới.
- `KNOWLEDGE.md`, `docs/REL2FIX1_REPORT.md`; bằng chứng `E/**` không commit.

## Test oracles updated

| File:line | Trước → sau | Quyết định và chứng minh |
|---|---|---|
| `tests/gearfix1_wallet.test.mjs:134` | Chuỗi `black calc(...)` → `var(--ink) calc(...)`, cả hai property | REL2FIX1 mục 3 yêu cầu hoà giải GEARFIX1 với CIFIX126; `docs/CIFIX126_REPORT.md:17` yêu cầu token đặc. Giữ đúng alpha/fade, không hex, rule trước J11; Metal chứng minh khớp từng pixel hai theme. 9 test ví không đổi. |
| `tests/entry1_release.test.mjs:67` | Arrow callback vô danh → function có tên `entryAuthenticationPolicy` | REL2FIX1 mục 4 cho sửa source/seam. Nguyên body và mọi assertion auth giữ byte; không đổi quyền auth-only của ENTRYFIX1 (`docs/ENTRYFIX1_REPORT.md:13`). |
| `tests/pages/cifix127_entry_manifest.test.mjs:5` và `:13` | Tìm callback theo title đã nghỉ dùng → helper replay callback có tên + kiểm manifest ngoài auth riêng | REL2FIX1 mục 4, ý định CIFIX127 giữ đủ mutation. Exact union B→C→A và reason/position theo `docs/DACAU2BFOR_REPORT.md:23`,`:158`; A/C/M4 theo `docs/CIFIX127_REPORT.md`. Không thay dispatch pin, glob, reason, cap hay bỏ assertion. Cả 6 test và 28 mutation cũ còn nguyên. |

## Ngoài WRITE_SET (cần thiết)

Bổ sung hai key cổng Chợ Sắt thay vì sửa NQ đã xanh là cần thiết để chính test XB9 được chỉ định đi qua toàn census hiện tại. Sửa đúng literal oracle GEARFIX1 có sẵn là bắt buộc khi khôi phục token mask được mục 3 yêu cầu; có proof pixel tương đương ở trên. Không mở rộng sang runtime ví, LM registration, gateway hoặc asset.

## Incidental

`tests/e10_hermetic_census.test.mjs:29`: **1 dòng** registry khai báo `REL2FIX1_SOURCE_REF` là opt-in Git input có timeout; chỉ phát sinh vì test mới tồn tại. Không đổi assertion logic. Census và toàn bộ 16 consumer được selector chọn thêm đã chạy.

Hai bản report trong `docs/` và `E/`, cùng bản ngoài repo tại `/Users/macstudio/hp-world-work/jobs-out/REL2FIX1/REL2FIX1_REPORT.md`, có cùng byte. Gói owner và `tom_tat.txt` ≤ 8 dòng đi kèm; E không có trong index. Các lỗi base/env được giữ nguyên cho CI Linux sau merge.

STATUS: GO
