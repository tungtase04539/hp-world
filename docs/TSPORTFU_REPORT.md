# TSPORTFU — graph và reason tất định (2026-11-13)

Bản sửa tính tất định đạt unit, stability và perf; nghiệm thu NO-GO vì lượt hồi quy A5 timeout1800s, chưa có footer tổng. BASE snapshot noibo: `562805fca560e54ca9f17b1b162ab19441046f48`. Node `v24.21.0`, Linux, 4 CPU; chỉ tools/tests/docs trong WRITE_SET. Không cài gói, dùng mạng, browser/GPU, tác tử con, push hay deploy.

## Nguồn và nguyên nhân

| Selector | SHA-256 |
| --- | --- |
| OLD từ `git show BASE:tools/ci/test_select.mjs`; primer attachment ban đầu cùng byte | `b9fed1a65c50e5a6fff4ecf3e69b463e480fcd3a65ba30a08b06e6f6220a28c2` |
| NEW repo và primer xuất từ commit | `38a3f410e6db864e88ea392b3095038b9cfd559f70bc7f4b3b85270f7b253394` |

A0 đọc primer trước, CLAUDE.md, §8e và các ghi chú TEST_SELECT trong KNOWLEDGE.md, docs/TSPORT_REPORT.md. Snapshot không có mục nguyên văn `test_select.mjs`/TSPORT trong KNOWLEDGE; không tự bổ sung ngoài phạm vi. REQUIRES/REQUIRES_NOT **10/10** bằng `git show BASE:path` + RegExp `m` (`requires.json`). Hai SHA input đúng `b9fed1a6…28c2` (`inputs.txt`).

`buildGraph` chèn phần cache trước rồi phần đọc async theo thời điểm hoàn tất vào Map `exs`. Dựng graph theo Map làm thứ tự source trong reverse edges thay đổi; BFS giữ predecessor đầu tiên nên đường có nhiều lựa chọn cho reason thay đổi. Thứ tự sources cũng chi phối seed BFS, cạnh any và tên stem đầu tiên. Bản sửa dựng graph theo `code` đã sắp xếp, còn `reach`/các vòng GLOBAL_RULES, HELPER, stem dùng bản sao sources đã sắp xếp và khử trùng. `result.changed` vẫn giữ thứ tự đầu vào đã chuẩn hoá/khử trùng như trước.

## Diff và hợp đồng giữ nguyên

| Hunk BASE → NEW | Nội dung |
| --- | --- |
| `-28,8 → +28,8` | Thêm đúng comment refresh ở dòng vật lý 32. BASE kết thúc header ở dòng 32 nên gộp hai dòng cuối header thành một; nội dung không đổi. |
| `-632,7 → +632,9` | Duyệt `code`, lấy `exs.get(f)`, bỏ thiếu extraction; edges/any/reg có source order cố định, rev theo source. |
| `-661,7 → +663,7` | `reach` tạo Set từ bản sao sources đã sort; cả seed và nguồn any đầu tiên đều cố định. |
| `-748,17 → +750,18` | Bản sao sorted của changed dành cho GLOBAL_RULES/HELPER và reach; changed báo cáo giữ nguyên. |
| `-767,7 → +770,7` | Stem/name reason dùng cùng thứ tự sorted. |

`selector.diff` và `hunk_audit.json` xác nhận không có hunk khác. Giữ 32 parallel readers và chú thích Windows; không đổi thứ tự cạnh từng tệp, GLOBAL_RULES, help dòng 2–12, JSON keys hoặc code F1–F3/main/runner (phần đó nguyên byte). Mode selector **100644**. Không dùng tuỳ chọn sort key cache.

## Test đỏ/xanh và lệnh

Test mới chỉ tạo repo trong os.tmpdir, import module bằng URL tương đối; child bỏ NODE_TEST_CONTEXT, mọi HPW_* và biến browser, timeout60s. after() dọn cả cache SHA-1(root) và fixture. Bốn test bao phủ cache:false/cold/utimes-a/utimes-b, 20 diamond intermediates, read/scan/run/any, byte JSON, đảo/khử trùng sources, name reason và các danh sách chọn literal. Test còn kiểm thứ tự import trong từng tệp và changed đầu vào.

A1 detached BASE + chỉ test mới: **exit1, pass1/fail3, skip0/todo0**. Test đầu đỏ đúng assertion `TSPORTFU reason depends on read order`, actual qua js/b.js thay vì js/a.js sau utimes-a; không SyntaxError/skip (`base_red.tap`, `base_red.json`). BASE core + TSPORT: **exit0, 37/37, skip0/todo0** (`base_unit.tap`). Một lần khởi chạy khi checkout worktree chưa hoàn tất chỉ báo thiếu tệp, được giữ ở `*.checkout_incomplete.*`; không dùng làm bằng chứng đỏ. Worktree đã được chờ xong rồi mới chạy hai lệnh hợp lệ trên.

```sh
set -o pipefail
dl(){ timeout -k 5 "$@"; }
unset PW_PATH CHROME_PATH
# Mọi HPW_* cũng được bỏ khỏi env của selector và runner bằng driver ngoài repo.
dl 300 node --test --test-concurrency=1 tests/tools/tsport_test_select.test.mjs tests/tools/test_select_core.test.mjs
```

Final riêng test mới: **4/4**, và bộ tools cuối: **128/128, fail0/skip0/todo0** (`final_new.tap`, `final.tap`). Có chạy lại bộ tools sau reflow header để kiểm đúng nguồn cuối; bản trước giữ ở `final.pre_header.tap`.

| Lệnh / gate | Exit | Bằng chứng |
| --- | --- | --- |
| A0 RegExp m trên BASE | 0 | `requires.json`, `inputs.txt` |
| A1 `dl 300 node --test --test-concurrency=1 tests/tools/tsportfu_select_order.test.mjs` trên detached BASE | 1, đỏ đúng yêu cầu | `base_red.tap`, `base_red.json` |
| A1 core + TSPORT trên BASE, bound300s | 0 | `base_unit.tap`, `base_unit.exit` |
| A2+A3 `dl 600 python3 /work/evidence/stability_perf.py` | 0 | `stability_perf.exit`, `real_runs/` |
| A5 brand: `dl 300 node tools/ci_brand_grep.mjs` | 0 | `brand.tap` |
| A5 selection: `dl 180 node tools/ci/test_select.mjs --base 562805fca560e54ca9f17b1b162ab19441046f48 --json --no-cache` | 0 | `selection.json` |
| A5 sel_nofull: `dl 180 node /work/evidence/sel_nofull.mjs` | 0 | `sel_nofull.json` |
| A5 selected preview: `node tools/ci/test_select.mjs --files <sel_nofull.list ghép dấu phẩy> --json --no-cache` | 0 | `selection_expanded.json` |
| A5 tools after final header reflow: `dl 900 node --test --test-reporter=tap --test-concurrency=1 tests/tools/tsportfu_select_order.test.mjs tests/tools/tsport_test_select.test.mjs tests/tools/test_select_core.test.mjs tests/tools/script_hygiene.test.mjs` | 0 | `final.tap` |
| A5 selected: `dl 1800 node tools/ci/test_select.mjs --files "$(paste -sd, /work/evidence/sel_nofull.list)" --run --no-cache` | 124 | `regression_selected.tap` |

Đã stage cả WRITE_SET trước script_hygiene. Brand CLI đạt, content **0 hit / 33 tệp** (`brand.tap`). Lệnh selection theo BASE trả đúng `full = 'chính bộ chọn test đổi: tools/ci/test_select.mjs'`. Không chạy full suite. `sel_nofull.mjs` import buildGraph/reach/modesOf/isTest/stemOf/stemHits, cache:false, chọn **86/1733** bằng graph/changed/name và bỏ GLOBAL_RULES/FULL_SHARE đúng task; CLI mở rộng thành **121/1733**, full=false (`selection_expanded.json`). Lượt --run thực hiện trước commit.

Footer hồi quy: `CHƯA CÓ FOOTER — chưa nhận là hoàn tất`.

Lượt bắt buộc timeout1800s (exit124), chưa có footer TEST_SELECT. Chỉ quan sát root+net và v2; tiến trình test đang ở tests/v2/nx21_port_isolation.test.mjs khi hết hạn. Không suy tổng pass/fail, không coi timeout là inherited. Gate A5 FAIL nên cấm GO. owned_selected_processes.json/process_cleanup.json lưu PID/startTicks và xác nhận không còn tiến trình đang chạy thuộc lượt này.

| Tệp có lỗi đã quan sát | HEAD / BASE exit | Đối chứng |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/gfx_ao1a_bake.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/gfx_gbdc_decal_gen.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/gfx_x0es2_publication.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/gfx_x0es3_repairs.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/v2/g3a_isolation.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/v2/g3c_isolation.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/v2/g4d_isolation.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/v2/g7_schema.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/nx20_hermetic_inputs.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/nx225_hermetic_census.test.mjs` | 1 / 1 | Cùng tên + thông báo |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 1 | Cùng tên + thông báo |

`inherited_failures.json` lưu đủ tên và chuỗi thông báo lỗi/cause; `failure_compare/` giữ stdout và JSON từng phía. Chỉ chuẩn hoá prefix checkout ROOT trong so sánh, không sửa thông báo hay gộp lỗi theo tên đơn thuần. Chỉ chạy BASE cho lỗi HEAD đã quan sát; các đối chứng sau dùng --test-name-pattern theo đúng tên đã khai báo và đã lỗi, module lỗi khi import vẫn chạy ở mức tệp. Test mới không được miễn inherited. Không gọi các lỗi kế thừa hay skip do thiếu input là test đạt.

Lượt đối chứng toàn tệp NX20 ban đầu được dừng để tránh lặp các ca đã đạt, giữ ở `comparison_full_attempt/`; `comparison_full_attempt_stop.json` ghi PID/startTicks/group được dừng và xác nhận nhóm selector bắt buộc không bị tác động. Bản đối chứng tên đầu tiên nhận nhầm chuỗi tên E10 được tham chiếu trong NX20/NX225 thành test khai báo: raw HEAD/BASE khớp nhưng metadata kỳ vọng thừa. Đã sửa dùng scanLiterals + vị trí lời gọi test/it và chạy lại; bản trước giữ ở `comparison_name_reference_attempt/`. Đây là sửa công cụ bằng chứng ngoài repo, không nới test trong WRITE_SET.

## Ổn định và chi phí dựng graph

| Sources | Selected / total | full | selectedBeforeFull | NEW no-cache + cache ổn định | Reason OLD → NEW |
| --- | --- | --- | --- | --- | --- |
| `js/nq/flag.js` | 401/1733 | false | 401 | 3/3 + 2/2 | 0 tệp / 0 quan sát |
| `js/world.js,js/device.js` | 694/1733 | false | 694 | 3/3 + 2/2 | 485 tệp / 1455 quan sát |
| `js/nq/flag.js,js/world.js` | 654/1733 | false | 654 | 3/3 + 2/2 | 1 tệp / 1 quan sát |

No-cache so byte stdout sau khi chỉ bỏ graphMs; cache so byte sau khi bỏ graphMs/parsed/reparsed. OLD chạy ba lần cho mỗi input trên cùng cây repo hiện tại; tất cả file list, full, total, selectedBeforeFull, changed và keys ngoài reason/thời gian đều khớp. `reason_diff.json` liệt kê toàn bộ **1456 quan sát**: world/device có485 tệp đổi nguồn đầu tiên từ world sang device theo sort; flag+world có một đường đồng hạng đổi nx83_contention sang nx83_build_probe. Đều là lựa chọn đường phụ thuộc khác; không có thay đổi tập file. `stability.json` ghi PASS toàn bộ.

A3 chỉ đo graph CPU của CLI, 3 lượt mỗi bản, không đo game/GPU. OLD graphMs = `[19359, 20439, 20542]`, NEW = `[19468, 19699, 19689]`. Median NEW **19689 ms** ≤ `1.25 × 20439 + 200 = 25748.75 ms`: PASS (`perf.json`).

## Primer refresh và bàn giao

Sau commit xuất bằng `git show HEAD:tools/ci/test_select.mjs > /work/evidence/primer/test_select.mjs`, tạo SHA256SUMS rồi cmp với repo; không ghi attachment. Primer xuất từ commit có SHA **`38a3f410e6db864e88ea392b3095038b9cfd559f70bc7f4b3b85270f7b253394`**, mode repo100644. A6 smoke: **PASS, byte-identical sau chỉ bỏ graphMs** (`primer/smoke.json`). sha256sum/cmp exit0/0; CLI primer và repo mỗi lệnh bound180s, exit0/0.

Sau **NOIBO_MERGED**, host chạy đúng một command (expected = `primer/SHA256SUMS`):

```sh
git -C "$HPW_REPO" show noibo:tools/ci/test_select.mjs > "$HPW_WORK/box-attach/primer/test_select.mjs" && sha256sum "$HPW_WORK/box-attach/primer/test_select.mjs"
```

Mac dùng cùng file byte-identical được copy vào box-attach/primer; mac-kit/setup_mac.sh copy kit primer. Quy tắc: **edit the repo first, then refresh; never hand-edit the primer**. `primer/REFRESH.md` chứa command và SHA mong đợi; không sửa mac-kit, KNOWLEDGE.md hoặc /work/attach.

## Phạm vi và tự kiểm

Đúng ba tệp: tools/ci/test_select.mjs, tests/tools/tsportfu_select_order.test.mjs, docs/TSPORTFU_REPORT.md. `scope.json`, `diff_stat.txt`, `provides.json` kiểm changed+untracked so BASE, Provides4/4, mode, whitespace và hai báo cáo byte-identical. self_review.md đối chiếu TASK/A0–A7 với command/exit/evidence sau cùng; mọi FAIL bắt buộc cấm GO. Không dùng accept_check --no-tests thay bằng chứng chạy test; tuỳ chọn đó chỉ kiểm tĩnh sau commit vì task cấm FULL.

## TSPORTFU (2026-11-13)

Bài học chờ gộp KNOWLEDGE: async Map insertion order is not a stable order; build derived structures from the sorted list. Cache hits và read completion không được quyết định thứ tự reverse edges/BFS predecessor. Sắp xếp bản sao sources dùng chung cho BFS, any, global/helper/name nhưng giữ changed báo cáo theo thứ tự đầu vào. Sửa repo, test/commit rồi refresh primer từ noibo; không hand-edit attachment. Mỗi finding kế thừa phải khớp tên và thông báo trên BASE, không chỉ khớp tên.

STATUS: NO-GO: A5 timeout1800s khi chờ nx21_port_isolation; chưa có footer TEST_SELECT
