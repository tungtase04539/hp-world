# CIFIX114 — oracle đã xanh; đồng bộ gate bộ nhớ với sáu ca

Base ghim: `d2a77cf7b889a4b4c4c485865febdddc0ee1e876`; nhánh riêng `mac/CIFIX114`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX114`.

## Kết quả và nguyên nhân

`tests/pages/rgclean3dfu_oracles.test.mjs` **đã xanh trên d2a77cf7b889a4b4c4c485865febdddc0ee1e876**: đúng lệnh CI trước sửa cho **6 đạt / 0 hỏng / 0 skip**, exit 0 (`before-ci.tap`). Giữ nguyên byte tệp này và `tests/pages/rgclean3d_slice.test.mjs` theo yêu cầu không sửa tệp đã xanh.

Attachment ghi lỗi lịch sử 4/1/0: protected callback so hash manifest hiện tại `f4d6f321...` với dispatch `3a7f4dbf...`. Merge RGCLEAN3dFU chỉ thêm/sửa test và báo cáo; meta-test mới replay guard đóng băng byte của manifest ở dispatch. Include JSON trường được duyệt ở thay đổi sau làm guard cũ đỏ. Đây không phải lỗi vẽ số LIFE2. Đặc tả gốc yêu cầu kiểm trên “the merged noibo tree” và “no product code change unless a test proves a defect”.

Lỗi manifest đã được RGCLEAN2bFU xử lý trước base CIFIX114: trừ đúng include duy nhất `content/lm/thcsnq_signs.json` trước khi so mọi byte còn lại; commit `ce54bdbce7aa8e7cab52587b7ddb0da685521d84` cho phép mô tả `why` do RGFIXTHCS sở hữu. Guard vẫn từ chối thiếu/trùng/đổi include, đổi byte khác và baseline drift. CIFIX104 trước đó xử lý chi phí replay/bộ nhớ; đọc lại báo cáo CIFIX104 không cho phép suy diễn rằng nó đã xử lý drift manifest về sau.

Kiểm khu vực liên quan phát hiện gate `cifix104_rgclean3dfu_memory.test.mjs` còn đỏ thật trên base ở cả plain/preload: child chạy đủ sáu ca xanh dưới heap 256 MiB, nhưng parent vẫn ghim `tests 5` / `pass 5`. Commit owner `1c8974fc02295fcf222387e8b892c0426a6a135f` đã thêm ca thứ sáu kiểm include manifest. Audit xác nhận owner tăng đúng 5→6 ca và cả hai commit owner là ancestor của base ghim (`root-cause-audit.json`, `approved-sixth-control.patch`, `manifest-guard-history.patch`).

## Sửa gì

- `tests/pages/cifix104_rgclean3dfu_memory.test.mjs:24`: pin số ca/đạt **5→6**, thêm chú thích owner ở dòng 23. Giữ nguyên mọi byte khác, gồm heap 256 MiB, timeout 120 giây, maxBuffer 2 MiB, child status/error và zero fail/cancel/skip; audit đảo đúng thay đổi này tái tạo nguyên byte base.
- `tests/pages/cifix114_rgclean3dfu_gate.test.mjs:1`: regression mới tự nạp register ở statement đầu, import repo động sau đó. Callback gate thật được trích bằng AST; chỉ boundary child là fixture, không dựng lại đồ thị phát hành.
- Regression dòng 45/49: hai lượt chấp nhận đủ sáu ca; 20 lượt từ chối output năm/bảy ca, pass thiếu, fail/skip/cancel khác không, thiếu summary, status lỗi/null và child error. Kiểm cả plain/preload, đúng argv/heap/timeout/buffer/cwd và xóa NODE_TEST_CONTEXT.
- `KNOWLEDGE.md:1`: ghi bẫy pin số ca sau khi owner thêm oracle và phân biệt lỗi manifest đã sửa với gate bộ nhớ còn sai.

## Test oracles updated

Chỉ đổi assertion cũ ở `tests/pages/cifix104_rgclean3dfu_memory.test.mjs:24`: **`tests 5`, `pass 5` → `tests 6`, `pass 6`**.

Bằng chứng quyết định owner: `docs/RGCLEAN2bFU_REPORT.md:15` yêu cầu “Add that exact path” và các positive/negative controls cho include; bảng ở dòng 28 ghi “Add positive acceptance and missing/duplicate/changed/unrelated-byte refusal controls”, theo Task 3 registration và Task 5 build coverage. Commit `1c8974fc0` thêm đúng test `RGCLEAN3dFU manifest guard rejects missing, duplicate or changed school includes and every unrelated byte change`, từ năm lên sáu test. Vì vậy output hợp lệ phải có đủ sáu ca đạt. Pin năm vừa từ chối đủ coverage vừa chấp nhận thiếu ca manifest; regression mới chứng minh cả hai lỗi trên base. Mọi assertion cũ khác giữ nguyên, kể cả ngân sách bộ nhớ và từ chối failure/skip/cancel.

## Kiểm chứng tập trung: trước/sau

P/F/S = đạt/hỏng/skip; mọi lượt dưới đây đều 0 cancel.

| Tệp/chế độ | Base P/F/S | Candidate P/F/S |
| --- | --- | --- |
| Oracle CI, đúng lệnh plain | 6/0/0 | 6/0/0 |
| Oracle CI, preload | — | 6/0/0 |
| Gate CIFIX104, plain | 0/2/0 | 2/0/0 |
| Gate CIFIX104, preload | 0/2/0 | 2/0/0 |
| Regression CIFIX114, plain | 0/2/0 | 2/0/0 |
| Regression CIFIX114, preload | 0/2/0 | 2/0/0 |
| Slice thật không đổi, plain | — | 11/0/0 |
| Slice thật không đổi, preload | — | 11/0/0 |

Sau sửa tổng **42 đạt / 0 hỏng / 0 skip / 0 cancel**. Exact final bytes của regression đã đỏ trên base ở cả hai chế độ: từ chối output sáu ca và không từ chối output năm ca; không phải lỗi loader. SHA-256=`efddef3dddc004527fcdfe6fc56b823c1176c83f9b95d8a5cb26aecbe5aa434c`. Khi chạy before, tracked diff với base rỗng, chỉ regression mới là untracked. `root-cause-audit.json` xác nhận final regression giữ nguyên byte đã fails-on-base.

Các lệnh sau sửa, chạy từ gốc repo:

```text
node --test --test-concurrency=1 tests/pages/rgclean3dfu_oracles.test.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/pages/cifix114_rgclean3dfu_gate.test.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/pages/rgclean3d_slice.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/pages/rgclean3dfu_oracles.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/pages/cifix114_rgclean3dfu_gate.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/pages/rgclean3d_slice.test.mjs
```

Lượt đầu dùng đúng `node --test --test-concurrency=1 tests/pages/rgclean3dfu_oracles.test.mjs`. Hai lượt gate trước sửa dùng cùng lệnh plain/preload nêu trên, không chỉ định TAP reporter. Regression before dùng nguyên lệnh TAP như after. Mỗi child focused có cap 180 giây; lượt CI đầu/gate đầu cap 300 giây. Driver ngoài cap 420/900 giây. `focused-results.json`, `focused-after.json`, `regression-before.json` giữ từng lệnh, exit, summary và đường dẫn log; raw logs là `before-*`, `regression-before-*`, `after-*`.

## Selector bắt buộc và replay base

```text
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2a77cf7b889a4b4c4c485865febdddc0ee1e876 --run --no-cache --concurrency 2 --test-timeout 180000
TEST_SELECT_INFO base=d2a77cf7b889a4b4c4c485865febdddc0ee1e876 changed=4 selected=80/1889 full=no graph_ms=1435 parsed=5373 reparsed=5373
TEST_SELECT pass=1081 fail=13 files=79 ms=650245 skip=18
```

Timeout ngoài đúng 90 phút, gồm chờ suất Mac. Selector chọn 80/1889 tệp, `full=no`; một quarantine Darwin để lại 79 tệp thực thi. `TEST_SELECT_WAIT 1 slot=3/6` là chờ slot bình thường. Không chạy full suite; `SELECTOR_FULL_SKIPPED` không áp dụng vì không có quyết định FULL. Gate sửa và regression mới đều xanh trong selector. Existing browser test E9 real-font atlas chạy headless qua launcher hiện hữu và đạt đủ 112 hàng; các gate/regression riêng của CIFIX114 chỉ dùng Node. Kết quả đó không được dùng làm chứng nhận GPU.

Quarantine do selector cung cấp, phân loại base/env để laptop CI chạy lại trên Linux:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Replay **tất cả sáu tệp đỏ** trên đúng base và candidate, từng tệp bằng `node [preload cho root/v2] --test --test-concurrency=1 --test-timeout=180000 <file>`; hai reporter TAP/event chỉ ghi evidence. Cap 300 giây/tệp, 1800 giây/driver. Toàn bộ argv chính xác ở `replay-{base,candidate}-commands.json`, raw TAP/event ở `replay-*.{tap,jsonl}`; driver và reporter có trong E.

Tạm khôi phục đúng bốn đường dẫn của job trong chính worktree riêng: kiểm tracked diff và status đều rỗng trên base, rồi phục hồi candidate theo SHA-256 và stage lại đúng bốn tệp. `replay-state.json` xác nhận `baseWorktreeExact=true`, `candidateRestoredExact=true`.

| Tệp | Base P/F/S | Candidate P/F/S | Phân loại |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 2/4/0 | base/env: Darwin không có prctl/subreaper Linux |
| `tests/pages/build_pages.test.mjs` | 33/1/0 | 33/1/0 | base/code: ảnh CDE 10.650 byte, ledger đòi 42.648 |
| `tests/pages/cifix102_school_metadata.test.mjs` | 2/1/0 | 2/1/0 | base/code: đối chứng literal đòi 1 finding, checker trả 0 |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env: ENOENT scandir /proc |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | 1/2/0 | base/env: supervisor yêu cầu Linux /proc/prctl |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 2/4/0 | base/env: supervisor Linux không khởi động, kể cả ca chờ startup |

Mỗi arm: **50 đạt / 13 hỏng / 0 skip / 0 cancel**, từng tệp exit 1 giống nhau. So toàn bộ multiset event giữ số occurrence, tên ca, file/dòng/cột, error/cause/message/code/actual/expected/operator, cùng TAP summary và exit; chỉ bỏ JS stack/duration ở reporter. Không chuẩn hóa đường dẫn, PID, hash, count hay thông báo. **6/6 cặp khớp**, `replay-diff.json` là `[]`; xem `replay-comparison.json`.

11 lỗi fixture là base/env; hai lỗi Pages/CIFIX102 là base/code đã tồn tại, giữ nguyên ngoài phạm vi. Không có lỗi candidate-only. 18 skip ở dòng selector là skip của test hiện hữu; mọi test mới/sửa của CIFIX114 đều không skip.

## Phạm vi, host và Incidental

Diff chỉ có gate, regression mới, KNOWLEDGE và báo cáo này. Source LIFE2, oracle đã xanh, slice, checker/authority/manifest, asset và ASSETS_SHA giữ nguyên so với pinned base; audit cuối ghi hash và phạm vi. Không đổi tools/ai, cài gói, fetch, push, deploy/release hay dùng child agent. Những test có tên deploy chỉ chạy fixture/stub hiện hữu.

I1e để fixture sống sau lỗi /proc. Chỉ SIGTERM các leaf/parent do chính ba lượt này tạo, sau khi kiểm lại start identity, ancestry tới entry của phiên, cwd trong worktree và không còn child trước từng signal. Selector: PID 18344 rồi 18343 (`selector-owned-tree.json`, `selector-owned-cleanup.json`); replay base/candidate: `replay-{base,candidate}-04.cleanup.json`. Cả sáu PID đã thoát; không signal tiến trình job khác. Git binding ghim bằng config.worktree riêng; không sửa config chung.

Incidental: không có. Bản `docs/CIFIX114_REPORT.md` và `E/CIFIX114_REPORT.md` cùng nội dung, dòng cuối như dưới. Commit được ghi tại `E/commit.txt`.

STATUS: GO
