# CIFIX105 — sửa oracle CENTRALSTRIP sau merge

Base ghim và HEAD ban đầu: `eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6`.
Nhánh: `mac/CIFIX105`. E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX105`.
Đầu vào: MAC_ATTACH/CIFIX105-in, gồm orig_spec, failures, ids và culprit.diff.

## Nguyên nhân và cách sửa

Cả hai tệp CI còn đỏ trên base ghim, mỗi tệp 0 đạt / 2 hỏng / 0 skip.
Lỗi thực tế là hai oracle lỗi thời. Runtime hiện tại giữ đúng phần thay đổi
CENTRALSTRIP đã được duyệt; vì vậy áp dụng ngoại lệ test sai của mục 3 trong
task, không sửa runtime để khôi phục metadata hoặc cây cũ.

1. `tests/lm/cifix93_profile_budget.test.mjs:64`: Git blob CIFIX93 có info
   Nhà hát chỉ gồm `top`, `portrait`. Culprit thêm `frontage`, `columnHeight`,
   `columns`, rồi K7 kiểm các giá trị đó. So equality toàn object với blob cũ
   làm cả T1/T3 đỏ dù buffer ngoài lathe và kế hoạch va chạm/cây đã bằng nhau.
   Expected nay cộng đúng ba giá trị duyệt cho riêng Nhà hát; equality toàn
   object và mọi kiểm hình học/profile/ngân sách vẫn giữ.
2. `tools/qa/centralstrip/baseline.json:8` và `:59`: snapshot gắn base
   `f6e1f446...` nhưng commit `9ccd0db1a` đã ghép count 7.342→7.346 và hash từ
   census khác sau khi thêm khuôn viên THPT. Hai hash đó không khớp cây đã
   gộp. Cập nhật đúng hai hash theo đối chứng độc lập dưới đây; giữ nguyên
   count, toàn bộ trần vegetation/scene, traffic, updater và protected palms.

`tests/centralstrip_integration.test.mjs` không thay đổi. Trước sửa, mỗi tier
đạt 8/9 assertion con: cây chủ ý, lối đi kiosk, trạm xăng, driveway, hook,
giao thông, Nhà Kèn, mặt lát và chữ biển đều qua; chỉ oracle outside-tree đỏ.
Sau sửa cả hai tier qua toàn bộ 9/9 assertion con.

## Test oracles updated

| Tệp:dòng | Trước → sau | Quyết định và bằng chứng |
|---|---|---|
| `tests/lm/cifix93_profile_budget.test.mjs:66` | Nhà hát `{top:16.9,portrait:[2.8,3.92]}` → object đó cộng `{frontage:29,columnHeight:12.3-3.6,columns:4}` | `culprit.diff` phần `js/lm/nhahat.js` chỉ thêm ba field; cùng merge thêm K7 `tests/centralstrip_geometry.test.mjs` yêu cầu frontage 29, bốn cột và portrait nguyên vẹn. `js/lm/nhahat.js:29,293` lấy height từ đúng hai cao độ cột cũ. CENTRALSTRIP giữ facade/portrait (docs/CENTRALSTRIP_REPORT.md:11). Giữ cả field cũ và từ chối field thiếu/sai/thừa. |
| `tools/qa/centralstrip/baseline.json:8` | T1 `efc6ffb10ee7512afeb39734cf797c6c819b10a0298213e37c7609f7a4496a6a` → `bd06ebfabc3edbf32992ea9cb2b4e54ace31defab0f8e6f0f3190f93b971ff9a` | Chính note gốc của snapshot duyệt thêm bốn cây THPT ngoài lô, count 7.342→7.346. `js/lm/thptnq_campus.js:419,422` chủ đích cài tám cây khuôn viên; bốn cây ngoài bounds được xác minh riêng. docs/NQCAMPUS3_REPORT.md:29,55 yêu cầu giữ đủ tám cây. Toàn bộ 7.342 record cũ và thứ tự bằng f6e1f446; current bằng control tháo riêng CENTRALSTRIP. |
| `tools/qa/centralstrip/baseline.json:59` | T3 `1437af5c5976bc121d8d2dd689e32f139e1f029c9a4929915fbb39504ab42f1e` → `aa9e71c02851381a1218834911665d21e53bfc49545e3108c32b47a41d5b6ce3` | Cùng quyết định và phép đối chứng T3; hash gồm toàn bộ field, thứ tự và số lượng, không làm tròn hoặc bỏ field. |

Không đổi snapshot tổng chi phí hoặc ngưỡng. Không xóa/skip test. Không sửa
`kit.js`, asset/ASSETS_SHA, text checker hoặc tools/ai.

Các yêu cầu gốc được giữ: CENTRALSTRIP mô tả "Opera geometry and approved
portrait/banners are retained"; K7 cùng merge yêu cầu "retains the approved
portrait and facade proportions". Metadata mới chỉ công bố các kích thước
sẵn có. Với cây, note được commit cùng CENTRALSTRIPF ghi rõ "+4 cây ngoài lô
do thptnq_campus (noibo), count 7342->7346"; sibling khuôn viên yêu cầu "All
eight trees remain installed". Đối chứng dưới đây chứng minh delta được phép
đúng bốn cây đó, không phải thay đổi cây cũ ngoài phạm vi.

## Đối chứng độc lập

E chứa runtime lịch sử trích từ Git bằng `git archive`, không fetch/install:
`historical-f6` tại `f6e1f446...`, `historical-merge` tại `10333c1`, và
`base-control` tại base ghim. Các bản này giữ nguồn gốc Git, không sửa source
để khớp expected.

`runtime-without-strip/js/world.js` đảo đúng sáu edit CENTRALSTRIP và phục hồi
khối trạm xăng gốc từ f6e1f446, giữ mọi module hiện tại. Census chạy cùng
fixture full-world, cùng HP_TIER, offline và đợi mọi landmark publish xong.
T1/T3 current và control có **cả mảng outside record bằng nhau hoàn toàn**.
Đối chiếu theo tọa độ với f6e1f446: 0 cây cũ bị xóa, 0 record cũ đổi, thứ tự
cây cũ nguyên vẹn; đúng bốn record được thêm, tại:

| x | z | Chiều cao / bán kính tán |
|---|---|---|
| -227.5446116000624 | 264.5964709812449 | 4.5 / 1.3 m |
| -227.18180887421283 | 266.359529171469 | 4.5 / 1.3 m |
| -226.81900614836326 | 268.12258736169304 | 4.5 / 1.3 m |
| -268.41744128708194 | 271.37377084003043 | 9 / 1.7 m |

Nguồn ba cây hàng và cây sau trường là các lời gọi plant nêu trên. Loài T1 là
topi; T3 ba cây non và một bàng, đúng nhánh HI của producer. Snapshot cũ vì
vậy không đại diện cho trạng thái duyệt hiện tại, không phải hồi quy cây do
CENTRALSTRIP. Census historical-merge cũng tái hiện hash ngoài lô không khớp
fixture ngay tại merge thủ phạm; các merge khuôn viên sau đó còn dời cây sau
trường. Không sử dụng hash candidate làm bằng chứng duy nhất.

Bằng chứng: `current-trees-T{1,3}.json`, `without-strip-trees-T{1,3}.json`,
`historical-f6-trees-T{1,3}.json`, `historical-identity-comparison-T{1,3}.json`,
`historical-merge-trees-T{1,3}.json`, `merge-identity-comparison-T{1,3}.json`.
`oracle-proof.json` còn kiểm equality byte JSON của cả mảng và hash cây cũ
lọc từ current bằng đúng hash lịch sử: T1 `1f9c6239...`, T3 `1e1bfdef...`.
`control-world.diff` lưu phép đảo source; `probe-trees.mjs` lưu census runner.
Lệnh census là `timeout 180s env HP_TIER=<1|3>
CIFIX105_CENSUS_OUT=<E/tệp.json> [TEST_TARGET_ROOT=<cây đối chứng>]
node <E>/probe-trees.mjs`, với current, without-strip, historical-f6 và
historical-merge. Đây là đo Node offline, không là chứng nhận GPU/ảnh.

## Regression mới

`tests/lm/cifix105_oracles.test.mjs:1` tự nạp register ở statement đầu và chỉ
import repo động sau đó. Nó lấy đúng callback/assertion từ hai test hiện có,
chạy với builder/world thật, rồi yêu cầu từ chối 18 metadata mutation và tám
tree/budget mutation mỗi tier (52 tổng). Các mutation bao gồm mọi field info
bị thiếu/đổi, field lạ, tree height/position/order/count và bốn ngưỡng cost.

Trong `E/base-control`, chỉ chép regression mới vào runtime/oracle base ghim.
Plain và preload: **0 đạt / 4 hỏng / 0 skip**, đúng hai lỗi gốc ở cả hai tier,
không lỗi thiếu tệp/import. Candidate plain và preload đều **4/0/0**. Log:
`base-regression-{plain,preload}.log`, `after-regression-{plain,preload}.log`.

## Lệnh và kết quả

Mọi lệnh dài có timeout; các test thường được bọc `timeout 600s`.
Số liệu trong bảng là đạt / hỏng / skip; parent test subprocess được đếm
theo runner, không cộng lại assertion con.

| Lệnh từ gốc repo | Trước | Sau | Log E |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/centralstrip_integration.test.mjs` | 0/2/0 | 2/0/0 | `{before,after}-centralstrip.log` |
| `node --test --test-concurrency=1 tests/lm/cifix93_profile_budget.test.mjs` | 0/2/0 | 2/0/0 | `{before,after}-profile.log` |
| `node --test --test-concurrency=1 tests/lm/cifix105_oracles.test.mjs` | Base 0/4/0 | 4/0/0 | `base-regression-plain.log`, `after-regression-plain.log` |
| Cùng regression, thêm `--import ./tests/net/register.mjs` | Base 0/4/0 | 4/0/0 | `base-regression-preload.log`, `after-regression-preload.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/centralstrip_geometry.test.mjs tests/centralstripf_regression.test.mjs tests/centralstripffu_regression.test.mjs tests/centralstripffufu_regression.test.mjs tests/lm/cifix93_profile_budget.test.mjs` | Base 21/2/0 | 23/0/0 | `base-area-preload.log`, `area-preload.log` |
| `node --test --test-concurrency=1 tests/centralstrip_integration.test.mjs` | Cùng lỗi hash đã tái hiện ở lệnh CI | 2/0/0 | `after-centralstrip-plain.log` |

CIFIX93 vẫn đo inventory/hook NX142 thật và profile gốc. T3 raw/flames/total
303847/1056/304903, T1 132551/562/133113, dưới đúng trần 340000/142000.
Tiết kiệm profile vẫn 1952/1136 tam giác T3/T1; sai lệch tối đa 2,728 cm,
nhỏ hơn dung sai cũ 3/5 cm. Buffer ngoài lathe, collision/plant plan và mọi
extrema/placement/material/radial tessellation assertion đều qua.

Ba lần chuẩn bị snapshot area thiếu dependency được giữ riêng trong
`base-area-incomplete-*.log`, không dùng làm bằng chứng lỗi base. Lượt cuối
có đủ fixture và đo NX142 thật, chỉ còn hai assertion metadata gốc.
`node --check` hai test mới/đổi và `git diff --check` đều qua.

## Regression selector

```sh
timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --run --test-timeout 180000
```

`TEST_SELECT_INFO base=eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 changed=5 selected=90/1883 full=no graph_ms=652 parsed=5367 reparsed=0`

`TEST_SELECT pass=1122 fail=34 files=89 ms=1042224 skip=18`, exit 1.
Log: `E/test-select.log`, `E/test-select-exit.txt`. Không chạy full suite.
89 tệp chạy là 90 tệp được chọn trừ quarantine Mac do primer cung cấp:
`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` (`/proc`, base/env).
18 skip của reporter gồm 17 skipped và một todo có sẵn; không thêm skip.
Lượt chạy chờ slot 222735 ms, sau đó hoàn tất cả năm nhóm.

Preview cuối với `timeout 6600s node <primer>/test_select.mjs --base
eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --json` vẫn chọn đúng 90 tệp,
không thêm/bớt và `full=false`: `selector-reconciliation.json`.

| Nhóm | Đạt | Hỏng | Skip/todo |
|---|---:|---:|---:|
| root + net (register) | 222 | 4 | 3 |
| v2 (register) | 159 | 7 | 0 |
| pages (plain) | 224 | 7 | 0 |
| other (plain) | 489 | 16 | 15 |
| server | 28 | 0 | 0 |

Không có test của CIFIX105/CIFIX93/CENTRALSTRIP hỏng trong selector. Hai test
browser có sẵn ở `tests/v2/fixtures/nxjc/rendered.test.mjs` thực sự chạy và
đạt: `NXJ_ORIGIN phase=after pass=true rows=15` (log dòng 513–515). Runner
dùng `acquireGpu`, Chromium headless và ANGLE Metal. Không dùng Node census
làm chứng nhận GPU hoặc ảnh.

### Đối chứng lỗi selector

Đối chứng chọn lọc dùng `E/pinned-base`, clone local/shared ở đúng base ghim,
không network/fetch/install. Chỉ bỏ checkout `audit/`; Git blob lịch sử vẫn
có đủ. Hai symlink dependency trỏ tới đúng dependency có sẵn mà worktree
dùng (`server/node_modules`, `tools/qa/node_modules`).

| Tệp lỗi / số ca | Đối chứng và phân loại |
|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` / 4 | Cùng bốn lỗi Python không có `prctl` trên base: `base-nx86.log` (2/4/0). Base/env. |
| `tests/v2/i1e_activation.test.mjs:153` / 1 | Cùng `ENOENT scandir /proc` trên base: `base-v2.log`. Base/env. |
| `tests/v2/nx07_migration_scope.test.mjs` / 2 | Cùng hai từ chối supervisor `unsupported platform: darwin`; negative mutations vẫn đạt ở cả hai cây. `base-v2-linked.log`. Base/env. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` / 4 | Cùng startup assertion 35 giây và ba từ chối supervisor Linux. Chung lượt base NX07/NX75: 3/6/0, `base-v2-linked.log`. Base/env. |
| `tests/lm/nx142_wave3_register.test.mjs` / 15 | Cùng 15 activation-array assertion cũ thiếu `hoanbien`; base 9/15/0, `base-wave3.log`. Base/pre-existing. |
| `tests/pages/build_pages.test.mjs:175` / 1 | Cùng assertion `js/net/session.js` tại dòng 212; `base-pages.log`. Base/pre-existing. |
| `tests/pages/cifix102_school_metadata.test.mjs:21` / 1 | Cùng `0 !== 1` tại dòng 30; `base-pages.log`. Base/pre-existing. |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs:47` / 1 | Cùng thiếu surviving diagnostics tại dòng 48; `base-pages.log`. Base/pre-existing. |
| `tests/pages/rgclean3b_slice.test.mjs:122,314` / 2 | Cùng `0 !== 33` và cùng SHA manifest `f4d6f321...` khác pin `3a7f4dbf...`; `base-pages.log`. Base/pre-existing. |
| `tests/pages/rgclean3c_slice.test.mjs:245` / 1 | Cùng `0 !== 4`; `base-pages.log`. Base/pre-existing. |
| `tests/pages/rgclean3h_slice.test.mjs:267` / 1 | Cùng `ReferenceError: G1 is not defined` trong probe BASE; `base-pages.log`. Base/pre-existing. |
| `tests/qa/nx265_d13_evidence.test.mjs:319` / 1 | Selector gặp `spawnSync ... ETIMEDOUT` ở deadline 20 giây. Retry đúng ca: base và candidate cùng 1/0/0; retry nguyên tệp: cùng 64/0/0, `base-nx265-{schema,full}.log`, `retry-nx265-{schema,full}.log`. Timeout không tái hiện; không gọi đây là lỗi base đã chứng minh. Test, fs_probe và d13_report nguyên byte so base; không tăng deadline hoặc sửa gate. |

Lệnh base cho NX86 là `node --import ./tests/net/register.mjs --test
--test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs`; wave3 là
`node --test --test-concurrency=1 tests/lm/nx142_wave3_register.test.mjs`.
I1e/NX07/NX75 chạy với register, `--test-concurrency=1 --test-timeout=180000`.
Lượt base đầu thiếu link PGlite gây thêm một lỗi NX07 không có trên candidate;
lượt có dependency đúng đã sửa điều kiện đo, chỉ dùng `base-v2-linked.log`
để so NX07/NX75. Không sửa source hay assertion để chuẩn bị base.

Sáu tệp Pages chạy trên base bằng lệnh sau: **58/7/0**, đúng bảy assertion
hỏng ở candidate, không có lỗi setup phụ. Mọi giá trị thực tế/kỳ vọng và
thông báo lỗi khớp. `selector-pages.log` trích nhóm candidate.

```sh
timeout 900s node --test --test-concurrency=4 --test-timeout=180000 tests/pages/build_pages.test.mjs tests/pages/cifix102_school_metadata.test.mjs tests/pages/cifix99_rgclean3g_oracle.test.mjs tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3c_slice.test.mjs tests/pages/rgclean3h_slice.test.mjs
```

NX265 chạy `timeout 300s node --test --test-concurrency=1
tests/qa/nx265_d13_evidence.test.mjs` trên cả base và candidate. Lượt đúng một
ca thêm `--test-name-pattern='NX265 schema two main pass never supplies full
pipeline or measured VRAM'`, timeout ngoài 180 giây; deadline nội bộ giữ
nguyên 20 giây. Không giấu lỗi selector bằng số retry: **33/34 ca hỏng lặp
lại trên base; một timeout đã hồi phục trên cả hai cây**.

Test I1e có sẵn giữ hai fixture process sống sau lỗi `/proc`, ở cả candidate
và base. Chỉ SIGTERM từng leaf rồi parent của chính lượt này, sau khi kiểm
PID/start time, chuỗi tổ tiên về shell của session và cwd trong worktree/E.
Runner/worker được để kết thúc tự nhiên. Audit:
`owned-process-audit-initial.json`, `owned-i1e-descendants.json`,
`owned-i1e-cleanup.jsonl`. Không signal process của job khác.

`selector-failure-details.json` lưu đủ 34 ca / 12 tệp; bản phân loại ở
`selector-classification.json`. Không có lỗi selector chưa được phân loại.

## Incidental

Không có incidental ngoài phạm vi. KNOWLEDGE.md:28785 ghi nguyên nhân/bẫy
trong cùng commit. Báo cáo trong repo và E giống byte ở bản hoàn tất.

STATUS: GO
