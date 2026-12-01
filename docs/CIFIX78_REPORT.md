# CIFIX78 — đồng bộ oracle RG4e với chữ chung RG2 đã duyệt

Base ghim: `d156b2031efdfe7d00693f38be6599e83f59fa9c`; nhánh `mac/CIFIX78`.
Bằng chứng (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX78`.

Đã đọc `CLAUDE.md`, các phần KNOWLEDGE về Pages/RG2/RG4e/kiểm thử, toàn bộ
orig_spec/failures/ids/culprit_log và các hunk liên quan trong culprit.diff qua
MAC_ATTACH. Không chạy full suite, cài dependency, fetch, push hoặc deploy.

## Nguyên nhân và bằng chứng ngoại lệ sửa test

Đúng lệnh CI trên base ghim vẫn hỏng: 11 đạt / 1 hỏng / 0 skip.
Chỉ assertion residual ở `tests/pages/rg4e_ui_text.test.mjs:26` sai; 11 test khác xanh.

Đặc tả RG2F đính kèm, Step 0: “keep the 16 changed files”, nhập toàn bộ RG2;
T4 yêu cầu cập nhật pin theo tập chữ mới, “Confirm owner veto list empty”.
`docs/RG2_REPORT.md:225` ghi ledger từng chữ đã duyệt; bảng ở dòng 235 ghi hai
chữ `js/v2/world_meshes.js` là generic, 0 brand hits, approved.
`tests/pages/fixtures/czp2/rg2_policy.json:715`–729 ghi riêng `NƯỚC MÁT` và `VÉ ĐÒ`,
class generic, brandHits rỗng, decision approved. `docs/RG2F_REPORT.md:51` xác nhận
96 generic / 5 public-place / 6 non-sign đều được duyệt, owner veto rỗng.

Diff thủ phạm thêm đúng hai chuỗi vào `tools/pages_manifest.json.signTextAllowed`.
RG4e trước đó chỉ chuyển chữ qua UiText và để phần chữ chung cho RG2
(`docs/RG4E_REPORT.md:67`); snapshot lịch sử còn cảnh báo hai chữ chưa duyệt.
Sau merge RG2F, cảnh báo đó phải biến mất. Không có hồi quy runtime cần sửa.

Kỳ vọng cũ → mới của **một test được sửa**:

- Cũ: 5 diagnostic = hai scalar RG4a + một cảnh báo gộp `NƯỚC MÁT | VÉ ĐÒ`
  chưa duyệt + hai world-label deferred.
- Mới: đúng 4 diagnostic = hai scalar RG4a + hai world-label deferred;
  `world_meshes.js` không còn lỗi cho hai chữ chung đã duyệt.
- Giữ so sánh toàn bộ multiset, đếm từng tệp, kiểm catalogue shopsigns và 11 test
  khác. Giữ nguyên snapshot lịch sử. Không có skip hoặc nới ngưỡng.

`E/verify-intent.mjs`, `intent-proof.json`, `rg2f-manifest.diff` đối chiếu parent
thứ nhất của `0531536`, merge thủ phạm và base ghim: byte runtime world_meshes,
oracle RG4e và snapshot không đổi; chỉ policy đổi từ chưa duyệt → đã duyệt.
Chạy gate thật với policy lịch sử tái tạo chính xác cảnh báo cũ, policy mới không
còn cảnh báo; ledger khớp đúng hai approval.

## Thay đổi

- `tests/pages/rg4e_ui_text.test.mjs:26`: tên test và bộ dựng expected phản ánh
  hai approval RG2 có chủ đích; giữ các assertion khác.
- `tests/pages/cifix78_rg4e_policy.test.mjs:1`: bốn regression Node chạy nguyên
  callback qua AST, gate thật và mutation trong bộ nhớ; register là statement đầu.
- `KNOWLEDGE.md:1`: ghi bẫy snapshot residual sau thay đổi policy đã duyệt.
- `docs/CIFIX78_REPORT.md`: báo cáo này; bản sao cùng byte ở E.
- Incidental: không có.

## Kiểm thử

Mọi lệnh dài có timeout; selector có timeout tối thiểu 5.400 giây.
Các con số theo thứ tự đạt/hỏng/skip. Log `.tap` giữ reporter mặc định của đúng
lệnh CI (Node 24 xuất spec); không đếm lại phần in lỗi ở cuối.

| Lệnh | Trước | Sau | Log E |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 tests/pages/rg4e_ui_text.test.mjs` | 11/1/0 | 12/0/0 | rg4e-before.tap, rg4e-after.tap |
| `node --test --test-concurrency=1 tests/pages/cifix78_rg4e_policy.test.mjs` | 2/2/0 | 4/0/0 | regression-before.tap, regression-after-plain.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rg4e_ui_text.test.mjs` | — | 12/0/0 | rg4e-after-preload.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix78_rg4e_policy.test.mjs` | — | 4/0/0 | regression-after-preload.tap |

Regression mới chạy trước khi sửa oracle cũ: hai lỗi là assertion thật, gồm cảnh
báo cũ không còn và việc oracle sai lại chấp nhận rút cả hai approval. Không dùng
lỗi import/export, thiếu fixture, SyntaxError hoặc skip làm nhân chứng đỏ.
Chạy đúng byte regression cuối trên detached worktree base ghim vẫn 2/2/0
(`regression-final-on-base.tap`); chỉ tái dùng dependency đã cài sẵn, không cài mới.
26 mutation control kiểm 21 thay đổi residual, ba lần rút approval và hai lần
đổi nguồn chữ. Các kiểm canvas/op-log, dữ liệu và brand CLI cũ vẫn giữ nguyên.

`node E/verify-intent.mjs` đạt; `node --check` đạt cho cả hai tệp test thay đổi.
`E/scope.json` xác nhận đúng bốn tệp thay đổi, regression ở base cùng SHA-256 với
bản cuối, 12 nguồn/fixture bảo vệ còn nguyên byte và `git diff --check` sạch.

## Selector

Lệnh bắt buộc, từ worktree, timeout 5.400 giây cho mỗi lệnh:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d156b2031efdfe7d00693f38be6599e83f59fa9c --json
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d156b2031efdfe7d00693f38be6599e83f59fa9c --run
```

`selection.json`: 4 tệp đổi, 57/1755 tệp được chọn, `full=false`.
`TEST_SELECT_WAIT 1 slot=5/6`: lấy suất sau 1 ms; không phải timeout test.
`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine `/proc`
có sẵn của primer: base/env, laptop CI chạy lại trên Linux. Không sửa skip list.
Không có FULL và không cần SELECTOR_FULL_SKIPPED.

Các tệp lỗi được chạy lại trên detached worktree đúng base ghim, cùng Node và
dependency; không sửa code/test của chúng:

| Tệp | Base đạt/hỏng/skip | Nguyên nhân |
| --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | Python supervisor gọi `prctl` không có trên Darwin. |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | `scandir /proc` trên macOS; fixture con không tự kết thúc. |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | NX75 supervisor yêu cầu Linux, `/proc` và `prctl`. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | Cùng admission Linux; startup không được giữ và ba ca báo unsupported platform. |
| tests/pages/build_pages.test.mjs | 32/2/0 | Base còn refusal chữ nguồn; guard phát hành dừng trước kiểm auth. |

Lệnh base: `node --import ./tests/net/register.mjs --test --test-concurrency=1 <tệp>`
cho bốn tệp Mac ở trên; riêng Pages chạy plain Node, giống selector.
Mỗi lệnh timeout 600 giây. Log E: `base-nx86.tap`, `base-i1e.tap`, `base-nx07.tap`,
`base-nx75.tap`, `base-pages-build.tap`. Control NX79 đã xanh trên base 1/0/0
(`base-nx79.tap`), không xếp nó vào lỗi.

I1e ở hai phía để lại tổng cộng bốn Node fixture. Trước mỗi SIGTERM, script
`E/owned-cleanup.py` kiểm PID/start-time, ancestry về đúng shell đã exec timeout
của phiên này (và parent Codex của job), FD log riêng và cwd trong worktree/E.
Chỉ dừng grandchild rồi child của fixture; runner/worker tự kết thúc và in lỗi thật.
`owned-audit-*.json`, `owned-signals.jsonl` giữ bằng chứng; không signal job khác.
`owned-cleanup-result.json` xác nhận cả bốn PID đã hết tồn tại.

`E/compare-base.py` đối chiếu **13/13 block lỗi khớp base**, không có lỗi mới.
Chỉ chuẩn hóa root worktree/base, thời gian hiển thị và đuôi native dispatch
Socket/Pipe/onexit của Node; giữ nguyên thông điệp, traceback Python, stack mã
repo, actual/expected và thuộc tính lỗi. Chi tiết: `base-comparison.json`, `.log`.
11 lỗi thuộc giới hạn macOS; hai lỗi Pages là refusal đã có trên base, không phải
hồi quy của deliverable. Không sửa hoặc bỏ qua chúng.

Lệnh selector kết thúc exit 1 vì các lỗi nền trên:

```text
TEST_SELECT pass=827 fail=13 files=56 ms=569130 skip=10
```

| Nhóm selector | Tệp | Đạt/hỏng/skip |
| --- | ---: | --- |
| root+net, register | 16 | 167/4/2 |
| v2, register | 13 | 154/7/0 |
| Pages, plain | 5 | 83/2/0 |
| other, chế độ selector | 21 | 395/0/8 |
| server | 1 | 28/0/0 |

56 tệp đã chạy = 57 được chọn trừ một quarantine Darwin có sẵn. Mười skip test
có sẵn gồm R0_OV/R0_ATTACH chưa bật và tám ca thiếu Python/Pillow; test đích và
regression mới đều 0 skip. Không loại tệp nào vì có nhánh browser: ca E9
`real-font atlas` đã chạy headless và đạt qua launcher hiện có. Các tham chiếu
browser/nhánh tùy chọn nằm trong `selected-browser-references.json`; không bật
thêm lane GPU hoặc dùng kết quả này để tuyên bố GPU/perf.

## Kết quả bàn giao

Một oracle sai được cập nhật theo thay đổi RG2/RG2F đã duyệt, bốn regression mới
đạt cả plain/preload và đỏ trên base ghim. Runtime, asset/ASSETS_SHA, manifest,
classifier/build/precheck, tools/ai và snapshot lịch sử không đổi. Đúng bốn tệp
trong phần Thay đổi; không có incidental. Không chạy full suite, push hoặc deploy.

STATUS: GO
