# CIFIX76 — oracle OPSQ/RG4d sau RG4a

Base ghim: `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`; nhánh `mac/CIFIX76`.
Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX76` (E).
Đặc tả gốc: [orig_spec.md](/Users/macstudio/hp-world-work/macq/jobs/CIFIX76/incoming/inputs/box-attach/CIFIX76-in/orig_spec.md).

Hai tệp tái hiện đúng ba assertion CI. Nguyên nhân là kỳ vọng test đã hết hiệu lực
sau thay đổi có chủ đích của RG4a/RG4aFU; không có sửa runtime hoặc classifier.
Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan, toàn bộ orig_spec/failures/ids/culprit_log,
các hunk liên quan trong diff RG4a và báo cáo RG4a/RG4d/OPSQFIXF trong repo.

## Bằng chứng ngoại lệ sửa test

### OPSQ: tách nguồn capture khỏi nguồn tương đương đã chứng minh

RG4a orig_spec, WRITE_SET: “world.js: only TASK 5 rewrites (no
logic/geometry/colour/visible-text change)”. Task 5 yêu cầu frozen literal table,
“strings, colours, sizes, draw order unchanged”. Vì vậy yêu cầu hash toàn tệp
world.js phải còn bằng hash trước viết lại chữ mâu thuẫn thay đổi này.

- Capture T3/T1 giữ nguyên `sourceHash` thực tế
  `d77a3e0cf0c1bddc43f0385747c8c5322ae9515a0ffceb67a7bdb6d3a5356b28`.
  Hash đó khớp nguồn commit sửa OPSQ `847266f70794ca95de3c5737f094d1e5e46325b0`
  và `2d17603^1`. `sourceSha` capture là `7b2f0b16…`, lúc nguồn dirty;
  không coi nó là SHA sạch của nguồn capture (đã ghi trong OPSQFIXF_REPORT).
- Hash nguồn sau RG4a và base ghim đều là
  `0e92cd5a62cf54401749f36f4db7143da4532f45ba96349bed48cf028c55d9e3`.
- `E/verify-rg4a-equivalence.mjs` tự đọc Git, xác nhận hai nguồn
  foot_surface/quanhoa khớp byte; loại đúng 5 khai báo bảng, kiểm đủ 55 entry,
  đảo đúng 29 literal projection + 2 identity parameter + house/street/lightbox
  (34 phép viết lại). Kiểm 3 registration lightbox vẫn đủ 5 đối số và đúng tập key.
  Tập key đường phố khớp đủ 26 tên STREETS, bảng số nhà khớp đúng hai hàng caller.
  Toàn bộ AST world sau đảo bằng AST nguồn capture, chỉ bỏ location/raw spelling.
  Hash AST chuẩn: `19b682d1264819e1f336e4b42f4590f5bcdef0e6707f7f4d17a39c3970a95738`.
  `E/rg4a-equivalence.json`, `.log`, `world-since-capture.diff` là bằng chứng.
- Kỳ vọng cũ: hash nguồn hiện tại = hash capture cũ. Kỳ vọng mới: cả hai capture
  phải có đúng hash cũ; toàn bộ ba nguồn hiện tại phải có đúng hash mới đã chứng minh.
  Không bỏ/thu hẹp pin nguồn, không đổi JSON capture, C1–C8 hoặc ngưỡng nào.
  Một byte mới ở bất cứ nguồn nào vẫn đỏ. Không chụp GPU mới, không tuyên bố GPU/perf.

### RG4d chợ: 12 → 1 residual

Orig_spec RG4a R1s: numeric array được chứng minh hoặc `{}` “is not text”;
string dưới style key chỉ được bỏ khi khớp cú pháp style. RG4aFU (phần cuối
docs/RG4a_REPORT.md và test R1s hiện có) mở rộng có kiểm policy cho `ink:'paper'`
và font family đã biết; literal thương hiệu vẫn bị từ chối.

11 diagnostic cũ thuộc lớp được R1s chứng minh. Giữ đúng một diagnostic
`Non-string sign input` cho `[p.x,1.5,p.z]` vì p đến từ DATA chưa chứng minh numeric.
Kiểm chính xác expression, reason và vị trí sau đối số text, giữ các literal
`Khu 1A`, `Lên tầng` và parse errors rỗng. Không miễn unknown mới.

`E/residual-delta.mjs` chạy classifier nguyên logic ở `2d17603^1` (chỉ chuyển
relative imports sang file URL) và classifier hiện tại trên cùng nguồn đầu vào:
chợ 12→1, nhà hát 18→5. `residual-delta.json` ghi từng expression/sink/reason/offset
đã xóa và giữ. Chợ xóa năm numeric array, ba `{}` và ba literal style object;
không phải lấy count hiện tại rồi đổi kỳ vọng không có đối chứng.

### RG4d nhà hát: row 2 → 1; toàn bộ residual 18 → 5

Theo cùng R1s, `[.22,.22]` là kích thước numeric đã chứng minh. Vị trí row chứa
`c.seating.*` chưa được chứng minh nên vẫn refused. 13 diagnostic được xóa khỏi
snapshot lịch sử thuộc 11 expression duy nhất: `[.22,.22]`, `[11,9.3,.18]`,
`[9,.45]`, `{}` (ba lần), style cream/lacquer, `[4.5,2.55,.05]`, `[1.8,.4]`,
style brass/ink, `[9,6.1,.18]`, `[6,.5]`, style cream/lacquer/font Baloo 2.

Giữ nguyên fixture lịch sử; chỉ loại đúng các expression trên khi dựng expected.
So sánh chính xác cả expression/sink/reason cho năm residual còn lại:

1. `[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch]` — Non-string.
2. `left?[.24,p[1],mid]:[mid,p[1],.24]` — Branch-dependent.
3. `[u1-u0,y1-y0]` — Non-string.
4. `left?{ry:90}:{}` — Branch-dependent.
5. `{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'}` — Non-string.

Không đổi fixture, không khôi phục false positive của classifier. Các assertion
paint log, moderation, content, UI provenance và các test khác giữ nguyên.

## Thay đổi

- `tests/opsq_square_ground.test.mjs:78`: ghim riêng provenance capture và hash nguồn
  tương đương hiện tại; giữ toàn bộ checker/so sánh T3–T1.
- `tests/pages/rg4d_ui_text.test.mjs:32` và `:50`: đồng bộ chính xác ba kỳ vọng residual theo R1s.
- `tests/pages/cifix76_rg4a_oracles.test.mjs:1`: năm regression Node tự nạp register
  ngay đầu tệp. Trích nguyên callback test qua AST, chạy với input cô lập; không
  sao chép assertion hoặc sửa product để giả lỗi. Kiểm nguồn/hash, provenance,
  C6/missing mesh và thêm/mất refusal.
- `KNOWLEDGE.md:1`: ghi bẫy provenance và snapshot diagnostic sau R1s.
- Incidental: không có.

## Kiểm thử

Mọi lệnh dài có timeout; selector timeout tối thiểu 5.400 giây. Không chạy full suite.
Các lệnh dưới chạy từ worktree, timeout là wrapper ngoài lệnh Node.

| Lệnh / log | Trước (đạt/hỏng/skip) | Sau |
| --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/opsq_square_ground.test.mjs` / base-opsq.tap | 9/1/0 | 10/0/0, after-opsq.tap |
| `node --test --test-concurrency=1 tests/pages/rg4d_ui_text.test.mjs` / base-rg4d.tap | 23/2/0 | 25/0/0, after-rg4d.tap |
| `node --test --test-concurrency=1 tests/pages/cifix76_rg4a_oracles.test.mjs` / new-regression-base.tap | 1/4/0 | 5/0/0, new-regression-after-plain.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix76_rg4a_oracles.test.mjs` | — | 5/0/0, new-regression-after-preload.tap |
| `node --test --test-concurrency=1 tests/pages/rg4a_classifier.test.mjs` | logic không đổi | 18/0/0, after-rg4a.tap |

Fails-on-base được chạy trước khi sửa hai test gốc; bốn lỗi đều là assertion thật:
hash cũ/mới, chấp nhận đổi nhãn capture, count 1≠12 và 1≠2. Không thiếu export,
SyntaxError, missing fixture hoặc skip làm nhân chứng đỏ.
Chạy lại đúng byte regression cuối trên detached worktree base ghim vẫn 1/4/0:
`new-regression-final-on-base.tap`; dependencies chỉ symlink tới bản cài sẵn.

## Selector và lỗi base/env

Lệnh bắt buộc, chạy từ worktree với timeout 5.400 giây:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d --run --no-cache
```

`selection.json`: 5 tệp đổi, 59/1745 tệp được chọn, `full=false`.
Selector chờ suất toàn Mac 994.430 ms (16 phút 34 giây) trước khi bắt đầu; đây là xếp hàng, không
phải test timeout. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`
do fixture `/proc` đã được selector Mac cách ly sẵn: base/env, Linux CI chạy lại.
Không thêm skip vào test hoặc đổi danh sách do chọn browser/harness.

Đã chạy lại các tệp lỗi trên detached worktree đúng base ghim, cùng Node/dependencies:

| Tệp | Base đạt/hỏng/skip | Nguyên nhân kế thừa |
| --- | --- | --- |
| tests/net/nx79_road_scope_lifetime.test.mjs | 0/1/0 | Inventory tên test của consumer gốc thiếu cùng các mục trên cả hai phía. |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | Python supervisor gọi prctl không có trên Darwin. |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | scandir /proc trên Mac; child fixture không được thu hồi tự động. |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | NX75 supervisor yêu cầu Linux, /proc và prctl. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | Admission Linux chặn startup thực; ba ca còn lại cùng lỗi unsupported platform. |
| tests/pages/build_pages.test.mjs | 32/2/0 | Release HEAD còn cùng refusal nguồn; guard phát hành chặn trước auth như trên bản sửa. |
| tests/pages/rg4e_ui_text.test.mjs | 11/1/0 | Snapshot residual của classifier đã cũ trên base, không thuộc oracle đích của CIFIX76. |

Các lệnh base dùng `node --import ./tests/net/register.mjs --test --test-concurrency=1 <tệp>`
với timeout 900 giây; log/exit riêng: `base-nx79`, `base-nx86`, `base-i1e`,
`base-nx07`, `base-nx75` (`.tap`, `.exit`). `compare-base-failures.mjs` so cả
block lỗi thực, chỉ chuẩn hóa root/tmp path và thời gian hiển thị: **15/15 khớp**,
không chỉ so exit hay tên test. Chi tiết trong `base-comparison.json`.
Hai tệp Pages dùng đúng chế độ plain Node của selector:
`node --test --test-concurrency=1 tests/pages/build_pages.test.mjs` và
`node --test --test-concurrency=1 tests/pages/rg4e_ui_text.test.mjs` (timeout 900 giây);
log/exit: `base-pages-build`, `base-pages-rg4e`.

I1e hai phía chạy xong các ca nhưng để hai Node con sống vì lỗi `/proc`.
`owned-i1e.mjs` lần theo FD của đúng log phiên này, xác nhận shell command của
chính lệnh đã chạy, toàn bộ ancestry, PID/start-time và cwd bên trong worktree/E
ngay trước từng signal. Chỉ SIGTERM bốn Node fixture (cháu trước cha), không
signal worker/runner hoặc nhóm process. Sau đó hai worker tự kết thúc và xuất
footer/lỗi thật; không sửa hay skip test. `owned-i1e-audit.json`,
`owned-signals.jsonl`, `owned-cleanup.json` chứng minh bốn PID đã hết tồn tại.

Kết quả cuối của lệnh bắt buộc, exit 1 vì 15 lỗi base/env trên:

```text
TEST_SELECT pass=861 fail=15 files=58 ms=905809 skip=10
```

| Nhóm | Tệp | Đạt/hỏng/skip |
| --- | --- | --- |
| root+net, register | 17 | 176/5/2 |
| v2, register | 13 | 154/7/0 |
| Pages, plain | 6 | 108/3/0 |
| other, chế độ selector | 21 | 395/0/8 |
| server | 1 | 28/0/0 |

58 tệp đã chạy = 59 được chọn trừ một quarantine Darwin có sẵn. Mười skip test
có sẵn gồm R0_OV, R0_ATTACH chưa bật và tám ca thiếu Python/Pillow; test mới và
hai tệp đích đều 0 skip. Các tệp có nhánh browser được chạy như selector chọn,
giữ headless trong các nhánh browser hiện có; không bật thêm lane GPU, không
từ chối chạy vì browser. `selected-browser-references.json` ghi các nhánh đó.
Không có FULL, không chạy full suite và không cần SELECTOR_FULL_SKIPPED.

## Kiểm phạm vi

`scope.json`: Node v24.22.2, Darwin arm64; ba tệp MJS đổi đều `node --check` đạt,
`git diff --check` sạch. Đúng năm tệp trong phần Thay đổi; 12 nguồn/fixture bảo vệ
khớp byte base, gồm runtime, UiText, classifier, builder/precheck và capture JSON.
Không đổi asset/ASSETS_SHA, tools/ai, tools/source_text_context.mjs,
tools/pre_c2c_content.mjs hoặc tools/build_pages.mjs. Không push/deploy/install/fetch
hoặc dùng tác tử con.

Worktree đối chứng ở E/base được kiểm đúng HEAD ghim, tracked/untracked sạch;
chỉ gỡ các symlink dependency do job tạo rồi dùng `git worktree remove` không force.
`base-state.json`, `base-cleanup.json`, `self-review.json` ghi các kiểm tra cuối.

Kết luận: hai tệp đích 32/3/0 → 35/0/0; regression mới đỏ 1/4/0 ở plain trên base,
xanh 5/0/0 sau sửa ở cả plain/preload; 18/18 ca RG4a đạt. Không có lỗi của deliverable hoặc test mới.
GO theo quy tắc Mac/base-env của việc này; không tuyên bố toàn bộ noibo sạch lỗi.

STATUS: GO
