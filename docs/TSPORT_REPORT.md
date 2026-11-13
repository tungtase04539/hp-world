# TSPORT — port selector Mac F1–F3 (2026-11-13)

Đã port nguyên byte primer vào repo và thêm bộ test hermetic. Nghiệm thu **NO-GO** vì A3 có khác biệt `reason` ngoài thời gian, E10/NX20/NX225 có finding mới từ literal fixture core, và regression chọn lọc timeout2400s không có footer. BASE: `00f70a1e72ef97643693dc65c9b1d06b99e3a833` (snapshot noibo một commit). Node `v24.21.0`, Linux; không có nghiệm thu Mac phần cứng. Sự cố browser ở lượt đầu được ghi rõ bên dưới.

## Nguồn và phạm vi

Chỉ bốn tệp: `tools/ci/test_select.mjs`, `tests/tools/test_select_core.test.mjs`, `tests/tools/tsport_test_select.test.mjs`, `docs/TSPORT_REPORT.md`. Selector **66762 byte**, LF, không BOM, mode Git **100644**, SHA-256 `b9fed1a65c50e5a6fff4ecf3e69b463e480fcd3a65ba30a08b06e6f6220a28c2`; không chỉnh nội dung sau cp.

| Input | SHA-256 |
| --- | --- |
| `test_select.mjs` | `b9fed1a65c50e5a6fff4ecf3e69b463e480fcd3a65ba30a08b06e6f6220a28c2` |
| `test_select.mjs.pre-testconc` | `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` |
| `test_select.mjs.pre-verify` | `39f872366ce5d81e96cc125460d5a3c83b51be7a59ce50f4fdade01bad669e4e` |
| `test_select_mac.test.mjs` | `06cec377736bb1e3ac01a6233340addf3837f28011e299822c2eb2052e997866` |
| `dot3_test_select.test.mjs` | `6b421f1ba0db35a48cfbe0a5bdc30312eef66fda7d211ee6fa81250a3c870fd8` |

A0: đọc PROJECT_PRIMER.md trước, CLAUDE.md và phần8e/TEST_SELECT của KNOWLEDGE.md. Snapshot có8e nhưng không có mục#111/F1–F3 mô tả trong context Mac; không suy rằng context đó đã vào noibo. Cả9 REQUIRES/REQUIRES_NOT kiểm bằng `git show BASE:path` + RegExp m đều đạt. `sha256sum -c SHA256SUMS` (5/5) và `cmp TSPORT-in/test_select.mjs primer/test_select.mjs` exit0 (`requires.json`, `inputs.txt`).

Bộ core giữ đúng21 test và chỉ đổi bốn dòng10/12/13/298; `core_diff.txt` có đúng4 dòng bỏ/4 dòng thêm. Bộ TSPORT có16 test, giữ đủ8 ca Mac và39 assertion gốc, thêm API-first, Linux/Windows argv và CLI darwin/Linux opt-in. Guard import chỉ ánh xạ ERR_MODULE_NOT_FOUND có URL chính module này thành{}; lỗi dependency khác được ném lại. Child bỏ NODE_TEST_CONTEXT/mọi HPW_* trước khi thêm env fixture, platform được stub qua data: --import; timeout60s và kill/cleanup trong finally. Fixture chỉ repo/os.tmpdir, không đọc attachment, không mở cổng cố định; thư mục tạm dọn trong after().

## Lệnh và kết quả

Lượt selected thay thế và các đối chứng cuối chạy với PW_PATH/CHROME_PATH gỡ khỏi env để giữ phạm vi không browser; các test native kế thừa được báo ENV skip bởi guard có sẵn. Các lệnh có bound tương ứng `dl(){ timeout -k 5 "$@"; }`; runner chứng cứ còn quản lý process group khi quá giờ. Log và exit JSON đặt dưới `/work/evidence/`.

| Gate / lệnh | Exit và kết quả | Chứng cứ |
| --- | --- | --- |
| A1 detached BASE + chỉ hai test mới; `node --test --test-reporter=tap --test-concurrency=1 <mỗi test>` | 1/1 đúng dự kiến: TSPORT test1 assertion thiếu F1–F3; core ERR_MODULE_NOT_FOUND đúng module | `base_tsport.tap`, `base_core.tap`, `base_red_proof.txt` |
| Final hai bộ mới, bound300s | 0; pass=37, fail=0, skipped=0, todo=0 | `final_units.tap` |
| A4 `TEST_SELECT_UNDER_TEST=$PWD/tools/ci/test_select.mjs node --test --test-concurrency=1 legacy/test_select_mac.test.mjs`,300s | 0; pass=8, fail=0, skipped=0, todo=0 | `unit_mac.tap` |
| A4 legacy pre-testconc + dot3 core cùng thư mục, `node --test`,300s | 0; pass=21, fail=0, skipped=0, todo=0 | `unit_legacy_core.tap` |
| A4 repo core riêng,300s | 0; pass=21, fail=0, skipped=0, todo=0 (cùng21 pass như legacy) | `unit_repo_core.tap` |
| A5 stage WRITE_SET rồi `node --test --test-concurrency=1 tests/tools/{tsport_test_select,test_select_core,script_hygiene}.test.mjs`,900s | 0; pass=124, fail=0, skipped=0, todo=0; hygiene0 hit trên1836 tracked scripts | `regression_tools.tap` |
| A5 `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/asset1_brand_grep.test.mjs`,600s | 0; pass=8, fail=0, skipped=0, todo=0 | `regression_asset1.tap` |
| A5 `node tools/ci_brand_grep.mjs`,300s | 0; content0 hit | `regression_brand.tap` |
| A5 `node primer/test_select.mjs --base BASE --json --no-cache`,180s | 0; full đúng chuỗi yêu cầu; không chạy FULL | `selection.json` |
| A5 `node /work/evidence/sel_nofull.mjs` (cache:false),180s | 0;82/1718; bỏ GLOBAL_RULES/FULL_SHARE theo task | `sel_nofull.mjs`, `.json`, `.list` |
| A5 `node primer/test_select.mjs --files "$(paste -sd, /work/evidence/sel_nofull.list)" --run --no-cache`,2400s, trước commit | 124; CLI mở rộng thành116/1718, full=false | `regression_selected.tap`, `selection_expanded.json` |
| A5 `env TSPORT_COMPARE_PRIOR=/work/evidence/inherited_failures_prior.json node /work/evidence/compare_failures.mjs`,1800s | 1; đối chiếu đủ13 tệp đã quan sát lỗi;10 inherited,3 mới/lan truyền | `regression_base_compare_final.tap`, `inherited_failures.json` |
| Bổ sung82 tệp đã chọn sau I1e, `node /work/evidence/regression_remaining.mjs`,1100s (không thay thế A5) | -9; `không có footer (lượt bổ sung đã hủy)` | `regression_remaining.*` |
| A3 `node /work/evidence/linux_identity.mjs`,600s | 1;7/8 selection identity, run identity đạt, HOME rỗng | `identity_*.json` |

Dòng selector bắt buộc: `Không có footer: lượt bắt buộc đã timeout2400s; không tự dựng tổng.`

Lượt bắt buộc kết thúc exit124 sau2400.008s; log chỉ có hai dòng bắt đầu nhóm root+net26 tệp và v2 26 tệp, không có footer tổng. Không khẳng định116 tệp đã chạy hết, không phân loại timeout là inherited. Cây selector/group/worker đã kết thúc; kiểm PID+startTicks và không còn Chromium tại `mandatory_tree_after_timeout.json`.

Pipeline từng chờ lâu ở I1e; sau đó I1e hoàn tất và tiến qua NX104. Trong thời gian chờ đã mở lượt bổ sung riêng cho82 tệp sau I1e bằng `planRuns`/`runTests`, rồi dừng khi lượt bắt buộc tiến triển để tránh lặp tài nguyên. Lượt bổ sung bị hủy, không dùng làm bằng chứng đạt hoặc thay footer bắt buộc (`supplemental_cleanup.json`); không chạy FULL và không sửa helper ngoài WRITE_SET. Hai worktree BASE dùng cho A1/đối chứng đã được dọn sau khi lưu log.

Đối chứng 13/13 tệp lỗi: 10 khớp tên+thông báo giữa HEAD/BASE; lỗi mới gồm: tests/e10_hermetic_census.test.mjs, tests/nx20_hermetic_inputs.test.mjs, tests/nx225_hermetic_census.test.mjs; chưa xác nhận: không. Chi tiết `inherited_failures.json`, `failure_compare/`.

A6: `final_audit.py` đối chiếu changed+untracked với BASE chỉ có4/4 tệp WRITE_SET, đủ8/8 Provides, đúng hash/mode và bốn dòng core; `git diff --check BASE` exit0. `a6.json` và `diff_stat.txt` lưu kết quả. Hai bản báo cáo byte-identical và dòng cuối NO-GO; việc này không miễn các FAIL A3/A5.

Sự cố giới hạn browser: lượt selected đầu kế thừa PW_PATH/CHROME_PATH của hộp, nên test native nxjc đã tự mở Chromium. Đã dừng cả process group (exit-15 sau853.628s), giết14 tiến trình Chromium/crashpad và giữ log `regression_selected.browser-aborted.tap`/`browser_constraint_incident.json`; không dùng lượt này làm bằng chứng đạt. Kiểm tra sau đó còn thấy selector cũ qua ranh giới process-group GNU timeout; đã kill rõ toàn bộ cây2780 cùng process group và ghi `aborted_tree_cleanup.json`. Lượt thay thế và đối chứng sau đó gỡ cả hai biến, giữ ENV guard có sẵn của test native, không sửa/skip test mới (`no_browser_env.json`). Đây là sai sót orchestration của lượt TSPORT và là giới hạn phải ghi nhận, không có nghiệm thu browser/GPU.

## A2 — bốn hunk primer/legacy

| Hunk (legacy → mới) | Thay đổi và bảo toàn |
| --- | --- |
| -892,11 → +892,14 | planRuns chia par/ser/exclusive; ex rỗng giữ hai lượt cũ và không thêm key exclusive. |
| -911,14 → +914,13 | runTests dùng runArgs/conc, bọc spawn bằng fixed-port lease; Linux/win32 không env giữ argv/log/spawn options cũ. |
| -931,6 → +933,132 | Thêm F1 macTestConc/runArgs; F2 semaphore/stale reclaim/reserved crit/log/queued/overflow; F3 Darwin quarantine/exclusive. |
| -975,7 → +1103,17 | main lọc Darwin, xin/trả semaphore, truyền exclusiveRes/fixedPortConf; mặc định Linux không có lease/list. |

Đủ11 dòng legacy bỏ/thay được ánh xạ trong `hunk_audit.md`/`.json`: bốn dòng895/896/897/899 là tách planRuns; arg init914, timeout916, reporter917 tái hiện nguyên văn (trừ thụt lề) ở945/949/950; if concurrency915 chuyển vào947 với cùng args.push và cập nhật conc; log918 tách conc/suffix; spawn921 giữ lời gọi/options trong try/finally; main978 chuyển map/bốn option cũ sang1107/1114. Không gọi các dòng đã bọc/tách là source nguyên văn. Bộ test chứa literal REPORTER và cả bốn dòng legacy arg builder (`legacy_builder_proof.txt`). `primer_diff.txt` lưu toàn bộ diff.

## A3 — identity và finding bắt buộc

`linux_identity.mjs` dùng env không HPW_*, HOME/USERPROFILE là cùng thư mục tạm rỗng; legacy được copy thành `legacy/legacy_ts.mjs` trước khi chạy. Trên repo, cả --json/--list được đối chiếu cho bốn bộ files: `js/nq/flag.js`; `js/world.js,js/device.js`; `tests/net/register.mjs`; `tools/ci/test_select.mjs`. Chỉ bỏ graphMs ở JSON, không bỏ/sort reason. **7/8 đạt**; mọi danh sách tệp chọn đều bằng nhau.

FAIL: `js/nq/flag.js --json` có reason khác ở `tests/i18n/nx131_js_scan.test.mjs` (đường check_i18n_js so với check_i18n) và `tests/v2/nx48_asset_manifest.test.mjs` (internal_build so với i1_asset_manifest). Lượt đầu được giữ riêng còn thấy khác ở nx125_schools/nx142_wave3_register. Các sai khác này là non-timing; A3 quy định bất kỳ sai khác như vậy đều NO-GO.

Finding nguồn: `tools/ci/test_select.mjs:627–629` chèn Map theo thứ tự readFile hoàn tất;635–642 duyệt thứ tự đó để dựng graph;668/671 giữ predecessor BFS đầu tiên. Vì vậy chuỗi reason có nhiều đường hợp lệ không ổn định. Repro: `node /work/evidence/reason_order_repro.mjs` (exit0), fixture cô lập chỉ trì hoãn200ms một scanner read; cả legacy/current đều đổi reason khi đảo read order, cùng order thì reason bằng nhau (`reason_order_repro.json`). Đây là lỗi legacy/primer có sẵn, không chứng minh thay đổi tập test; vẫn không miễn gate A3 và không sửa selector.

Fixture --run bao phủ root/net/v2/pages/server/other, serialOnly mặc định/tùy chỉnh và một test cố ý fail: stdout+stderr khớp nguyên thứ tự sau **chỉ** bỏ ms/timing, exit1/1; không cần sorted-line fallback. HOME vẫn rỗng sau tất cả lượt, không .locks (`identity_run.json`, `identity_home.json`). Linux/win32 in-process cũng kiểm argv bằng literal legacy builder, không exclusive, macTestConc0, testSlotConf/loadDarwinTests null.

Finding hồi quy mới: `tests/tools/test_select_core.test.mjs:210` chứa nguyên literal fixture `git ls-tree` với SHA giả ghim từ input dot3. `tests/e10_hermetic_census.test.mjs:11` quét source thô, nên thêm mục “tests/tools/test_select_core.test.mjs: pinned Git input” vào assertion ở79–83. HEAD có finding này cộng finding txp2c_modules; BASE chỉ có txp2c_modules. Không được gọi cùng tên test là inherited khi thông báo khác. Repro: `node /work/evidence/finding_e10.mjs` exit0; raw HEAD/BASE ở `failure_compare/first-0-*.tap`, so thông báo tại `inherited_failures_first.json`. Fixture không thật sự chạy Git pin trên repo, nhưng vẫn làm gate E10 đỏ. NX20 (một assertion) và NX225 (hai assertion) cũng thêm cùng finding core vào thông báo so với BASE; ghi lỗi mới lan truyền, không coi là inherited (`inherited_failures_extra.json`). TASK2 giới hạn đúng bốn dòng và E10 là read-only, nên giữ nguyên cả hai và báo owner xử lý xung đột hợp đồng.

## Darwin giả lập và opt-in Linux

TSPORT16/16 chứng minh F1 mặc định darwin4, env3 và giữ concurrency1; F2 wait/queued/overflow, SIGKILL stale reclaim <5s, hot override, reserved crit slot, HELD không xin lại; F3 quarantine unchanged/changed và exclusive split. CLI darwin qua --import data: in WAIT slot1/10, pages concurrency4(env), ghi macq/logs/testsem.log và trả .locks/testrun-1; quarantine in DARWIN_SKIP/test không chạy; exclusive in exclusive(fixed-port)/FIXEDPORT_WAIT và trả cả hai lock. Linux opt-in CONC2/SLOTS1 in concurrency2(env)/WAIT1/1. Linux mặc định không dòng WAIT/DARWIN/FIXEDPORT và HOME rỗng. Đây là kiểm nhánh code bằng platform stub, không phải phép đo macOS/native semaphore contention toàn máy.

## Quy tắc refresh primer

Sửa **repo trước**, test và commit; sau đó refresh bằng:

```sh
git show noibo:tools/ci/test_select.mjs > box-attach/primer/test_select.mjs
```

Không tiếp tục duy trì bản primer bằng sửa tay. Lượt TSPORT giữ nguyên primer/mac-kit/KNOWLEDGE và chỉ commit WRITE_SET.

## TSPORT (2026-11-13)

Ghi chú chờ gộp KNOWLEDGE: repo là nguồn selector F1–F3; refresh primer từ noibo, không sửa bản attachment. Cần tách identity argv/runner khỏi tính ổn định diagnostic reason: Map chèn theo async I/O khiến reason đổi ở cả legacy khi graph giống nhau. Không normalize reason để biến gate byte-identity thành xanh; chuyển finding cho owner selector và giữ SHA primer trong port. Rerun lỗi kế thừa phải khớp tên+thông báo trên BASE; test mới cần selector không được coi inherited. Lane tools không browser phải gỡ PW_PATH/CHROME_PATH trước selector vì guard native dùng các biến hộp cung cấp. Khi dừng cây qua GNU timeout, cần kiểm cả process group của timeout/selector và detached descendants; chỉ kill group của bash không đủ.

STATUS: NO-GO: A3 reason JSON khác nhau; E10/NX20/NX225 thêm finding từ core; A5 timeout2400s chưa có footer
