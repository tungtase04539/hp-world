# R2a — Báo cáo vành B Tây Bắc

**NO-GO: chưa có năng lực upstream để dựng ground/road/alley/water/bridge cho ring-B; 142 cổng R1a facing OWN thiếu cao độ và tolerance. 0/104 ô được nghiệm thu.** Dừng đúng TASK 1, không tạo sector hoặc gói bàn giao R2e khi chỉ geometry nhà hợp lệ.

Ngày 2026-11-13; bắt đầu 08:47:37 UTC. Mac native arm64, Node v24.22.2. Base trước sửa và mọi diff: `fcfceecdf2ff6e93d58dfa6e1137716461986da7`; nhánh `mac/R2a`. Không dùng local noibo làm target. Chỉ thêm bốn file trong WRITE_SET: driver, test, [hợp đồng quadrant](ring/R2_NW.md), báo cáo này. Không có file content mới. Commit được ghi ở `OUT/commit.json` và kết quả cuối; không push/deploy.

`OUT=/Users/macstudio/hp-world-work/jobs-out/R2a`. Bản trong OUT và file này có cùng nội dung, SHA lưu tại `OUT/report.sha256`. Đầu vào CSV qua đúng MAC_ATTACH; không dùng lịch sử báo cáo NO-GO R1a cũ thay cho việc kiểm nguồn/sector R1aF đang có trên base.

## Pin, hợp đồng và phạm vi

| Đối tượng | SHA-256 / kết quả |
| --- | --- |
| CSV, 91.889.960 byte | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| Sidecar nguồn CSV | `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9` |
| R0 sectors | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| Danh sách OWN nối LF, có LF cuối | `b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19` |
| Sector R1a trên base | `b6bf6fe9fef2da02f6238fb0efbd493ac2c189c66879e99e92beaf07f3af8693` |
| Driver | `dd577da793e8994750a48a5240d5a1a6412c26d1ee1fdb99c57dcea7a66f9e0d` |
| Test cuối | `942857434b5f2f5603ad666774ad0756f8bf1b64fa26e2110a4aafb84f603955` |
| Tài liệu quadrant | `ae72196c528c8a0f7e6c69c5b1388c3502b25f70b3789a642c99162eabe52597` |
| Selector host và attachment, cùng byte | `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` |

A0: `git show BASE:path` + RegExp m kiểm 14 source REQUIRES, 1 REQUIRES_NOT và 3 pin CSV/source/R0b: **18/18 đạt**; `requires.json` giữ SHA từng nguồn. Không đọc/ghi queue, dependency log hoặc marker host. Các REQUIRES_LOG thuộc cổng host, không được tự chứng nhận từ tài liệu hoặc source gate. Đã đọc CLAUDE.md và các phần CITYX/R0/§8e/XB1R liên quan trong KNOWLEDGE.md; không sửa sổ read-only.

A1 trước code: census `git grep -n -e ring_b -e ring-b BASE -- js server tests tools index.html` có 114 dòng, 901.381 byte, SHA `9b06d654fe3f154492402b834b977b01da61316318629c46bfd7c6dd54d4255f` (`census.txt`). OWN đúng 104 khóa, **73 in / 31 partial**; không giao ownedKeys của cả bốn quadrant R1; 20 ô kề R1a. Cộng 13 sourceRing-B keys của R1a thành đúng 117 NW in/partial B keys (`own.json`). Không bỏ/thêm khóa hoặc tái sinh 52 ô B-border thuộc R1.

## TASK 1 và fixture chặn upstream

Driver xuất `buildRingBSector(options)`, CLI `--csv <f> --out <dir> [--check <dir2>] [--resume]`. Đây là admission/reproducer cho trạng thái bị chặn, **chưa phải bộ sinh sector hoàn chỉnh**; check từ chối exit 1 khi chưa có gói 104 ô. Resume chỉ thử lại checkpoint lỗi có cùng fingerprint CSV/keys/sectors/driver; chưa hỗ trợ resume payload đầy đủ hoặc checkpoint sau khi đổi shared dependencies.

Đã thử R1a trước, đúng lời gọi một ô `buildRingASector({ownedKeys:[key],ring:'B',out})`: trả `input, out and scratch required`. API hiện chỉ xác minh input ring-A/146 khóa; đây là fast path không có, rồi đã thử fallback được phép. Không yêu cầu phải tổng quát hóa R1a nếu fallback dùng chung đủ năng lực.

Fallback gọi `resolveRingRegion({ring:'B'})`, chỉ mở rộng giới hạn ownership của một khóa, giữ mọi feature context; `measureCell` gọi `buildCityxGfx` thật với một ô tổng hợp `-16,-16`, một nhà có kích thước fixture hữu hạn, một đường bridge=yes/layer=1, một alley và một polygon nước. Deep schema đạt **1 tile / 0 lỗi**; geometry nhà hữu hạn, source ID và cả năm tệp raw/semantic hash bằng nhau ở hai fixture độc lập. Nhưng `decoded.meshes=[]`: thiếu ground, roads, alleys, water và bridge deck. Owner **XB8c1**.

Bằng chứng nguồn: `tools/gfx/ring_lib/cell.mjs:61` khởi tạo `meshes:{}`; nhánh rows/baseCells trong `cityx_build.mjs` chỉ giữ surface đã có. `partitionRing` trả rowsDir/contextDir/counts/resources, chưa xuất callback lấy mẫu terrain. Legacy `gen_cityx.mjs` vẫn dùng CITYX_BOUNDS và BRIDGE_WAYS đã ghim, không có options.region để dựng ring-B bằng một wrapper. `docs/ring/R1_NW.md:62` cũng ghi ring surface builder chưa merged, bridges rendered:false. Không fork generator/classifier/roadnet/terrain/kit và không tự đoán cao độ. Chi tiết: `upstream-contract.json`, `det.json`, `checkpoints/blocked-{first,again}/`.

Đối chứng detached base chỉ overlay driver/test reproducer, giữ nguyên shared sources: cùng **5 đạt / 4 hỏng / 0 skip**, cùng missing mesh và 142 cổng thiếu height (`base-capability.tap`). Thiếu năng lực bàn giao là lỗi hợp đồng upstream thật, **không thuộc ngoại lệ base/env để mở GO**.

## Lệnh và kết quả nghiệm thu

Mọi lệnh dài bọc `node OUT/deadline.mjs <sec> <cmd> args...`; alias tương đương `dl(){ node "$OUT/deadline.mjs" "$@"; }`. Deadline spawn detached, TERM group rồi KILL sau 5 s, chỉ sau kiểm ancestry/PID/cwd thuộc job. Không dùng GNU timeout. Không có lượt sinh 104 ô nào bắt đầu; hai lệnh A3 dưới đây chỉ tới fixture admission rồi dừng.

| Gate / lệnh | Exit | Kết quả / evidence |
| --- | --- | --- |
| A2, test đầu trên detached BASE, trước driver | 1 | Đỏ đúng `R2a missing 104 of 104 owned keys`; 1 đạt / 2 hỏng / 0 skip; `base-red.tap`, hash bản test đỏ tại `base-red-source.sha256` |
| A3, `dl 3000 node --max-old-space-size=2048 tools/data/ring_b_nw.mjs --csv CSV --out OUT/scratch/first` | 1 | `R2A_UPSTREAM_CAPABILITY_MISSING`, 0/104; `run1.log`, checkpoint |
| A3, lệnh độc lập tới `OUT/scratch/again`, đo bằng time -l | 1 | Cùng blocker, cùng fixture hashes; `run2.log`, `run2.stderr` |
| `dl 300 node tools/data/ring_b_nw.mjs --csv CSV --out .../first --check .../again` | 1 | Từ chối gói chưa hoàn chỉnh; `check.log` |
| A2/A9, test cuối có register và plain | 1 / 1 | Mỗi chế độ 5 đạt / 4 hỏng / 0 skip; `final.tap`, `final-plain.tap` |
| A6, `dl 300 node tools/gfx/ring_budget.mjs --check`, candidate và base | 1 / 1 | Stdout bằng nguyên byte, SHA `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`; `budget-parity.json` |
| A8, protected diff với BASE | 0 | Rỗng; 130 hash CITYX/mapdata không đổi; `protected.diff`, `preexisting-parity.json` |
| A8, `dl 300 node tools/build_pages.mjs --commit HEAD --out OUT/scratch/pages-head --json` và BASE | 1 / 1 | Cùng refusal source-context có sẵn; stderr cùng SHA, `pages-parity.json` |
| A9, waterbfs với HPW_DEBUG_DIR trong OUT/scratch | 0 | 5 successes, 0 blocked/no-water; `waterbfs.log` |
| A9, `dl 300 node tools/ci_brand_grep.mjs` | 0 | Content 0 hit / 22 file; `brand.log` |
| A9, selector JSON --no-cache | 0 | 56/1686 file, full=false; `selection.json` |
| A9, selector --run --no-cache | 1 | 820 đạt / 20 hỏng / 10 skip / 56 file; `test-select.log` |

Không dùng SyntaxError, MODULE_NOT_FOUND hoặc skip làm lý do đỏ. Guard import trong test chỉ nhận ERR_MODULE_NOT_FOUND của đúng URL driver R2a; lỗi dependency khác vẫn throw. Test mới chỉ dùng input repo; tự load register ở statement đầu, import repo sau đó. Bản plain và preload có cùng kết quả. Bốn lỗi giữ nguyên là coverage 104 khóa, surface XB8c1, height seam R1a và index chưa có; không sửa assertion để che dữ liệu thiếu.

## Gói, seam và chi phí chưa bàn giao

Payload được nghiệm thu: **0 byte, 0/104 ô**, không có largest payload file; `OUT/ring_b/nw/` chưa được tạo để tránh nhầm với gói R2e. Content index: 0 byte; điều này không chứng nhận một index hoàn chỉnh dưới 4 MiB. Provides driver và tài liệu khớp, Provides `content/cityx/ring_b/nw/sector.json` còn thiếu thật. Chưa có manifest/cell/FULL, graph/water payload hoặc rows.proposed nguồn R0 đã kiểm.

Giữ 12 tệp checkpoint **tổng hợp**, tổng 55.308 byte; lớn nhất manifest fixture 12.372 byte. Hash semantic tính sau giải nén và chuẩn LF, hash nén riêng. Đây chỉ là bằng chứng upstream, không phải ô thuộc sector được nghiệm thu. BrandHits trên bốn file mới và toàn bộ JSON giải nén checkpoint = 0 (`brand-changed.json`). Run admission 2 có maximum resident set size 284.524.544 byte theo macOS time -l; không suy ra peak của cả sector. Scratch có snapshot quan sát 70.606.165 byte khi hồi quy đang chạy; không chứng nhận peak liên tục hoặc peak cho generation chưa chạy (`resources.json`).

Seam: **142 cổng** cell của R1a facing OWN trên 20 ô kề, đều chỉ có `[x,z]`; không có height và không có endpoint/height tolerance được ghi để trích dẫn. `seam.json` giữ mọi port ID, edge/source-way ID và nghĩa vụ đảo chiều, đánh dấu BLOCKED/owner R1a. Không nhận việc sao chép point 2D là một phép match cao độ. Ports tới R2b/R2c và mép 10 km chưa sinh/kiểm; không claim cho R2e.

31 partial-WORLD cells có danh sách tại `partial-world.json`; samples/outsideWorldShare/fallback đều UNMEASURED/null vì chưa có sampling run/callback được phép. Không đặt fallback 0, không tự invent heights và không tạo water mesh phủ đường.

`costs.json` có 520 vị trí key/profile **chưa đo**, 0 dòng hữu hạn được nghiệm thu; calls/tris/geometryBytes/gzip FULL-LITE/CPU decode ms đều null. p95, ratios và danh sách far-cell-over T1/T0 là UNMEASURED, không phải danh sách rỗng. Ring ledger --check có allFit:false, stale fingerprints và allocation chưa verified giống base; giữ nguyên budget/LOD/density, không claim fits. `cellmix.json`: G1/G2/W1/W2SS, waived strictAudit và HOST not-waived over-cap đều chưa đo; không dùng fixture một nhà thay cho audit full halo trên OWN. Chưa gặp Variant space exhausted vì toàn sector chưa assign.

```text
RING_B_DET: BLOCKED 0/104; two synthetic fixtures equal, no independent complete inventories
RING_B_SEAM6K: BLOCKED 0/142 verified height matches; owner R1a
RING_B_COST_P95: T3 UNMEASURED calls=null tris=null bytes=null ratio=null
RING_B_COST_P95: T2 UNMEASURED calls=null tris=null bytes=null ratio=null
RING_B_COST_P95: T2M UNMEASURED calls=null tris=null bytes=null ratio=null
RING_B_COST_P95: T1 UNMEASURED calls=null tris=null bytes=null ratio=null
RING_B_COST_P95: T0 UNMEASURED calls=null tris=null bytes=null ratio=null
```

## Hồi quy và base/env

Đã chạy đúng nhóm A9 qua `dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_b_nw.test.mjs tests/ring_prep_*.test.mjs tests/cityx*.test.mjs tests/nx207r_ring_options.test.mjs tests/nx78_cityx_fixture_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs` (thêm reporter TAP). Kết quả **177 đạt / 7 hỏng / 2 skip** (`regression.tap`). Bốn lỗi R2a và ba lỗi cũ: cùng test Float32/deck traffic chạy hai lần, actual 26.710436557693374 / expected 26.71043655769337; NX78 thiếu `/usr/bin/prlimit`. Ba lỗi cũ tái hiện đúng tên, số lần và giá trị trên base (`base-regression.tap`, `regression-parity.json`); phân loại base/env. Hai skip là gate input/env có sẵn; test R2a không skip.

Selector attachment chạy JSON, rồi bản host cùng SHA chạy `--base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --run --no-cache`. Lệnh thực tế bọc `dl 2400 node OUT/guarded-command.mjs node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs ...`; stock selector và test assertions không đổi. Full=false; **không chạy full suite**, không cần SELECTOR_FULL_SKIPPED.

```text
TEST_SELECT pass=820 fail=20 files=56 ms=678259 skip=10
```

20 lỗi = 4 R2a còn mở + **16 lỗi cũ có đối chứng BASE**, không có tên legacy chưa đối chứng (`selector-parity.json`). Các lệnh base chỉ chạy file hoặc tên đã hỏng, tất cả bọc deadline và exit 1:

| Nhóm base/env | Số lỗi | Bằng chứng |
| --- | --- | --- |
| FIX2FU watchdog: ENOENT scandir /proc | 3 | `base-fix2fu.tap` |
| NX86: thiếu Linux prctl | 4 | `base-nx86.tap` |
| I1e detached-child cleanup: ENOENT /proc | 1 | `base-i1e.tap` |
| NX07 migration scope: supervisor Linux | 2 | `base-nx07-nx75.tap` |
| NX75 lifetime: startup/supervisor không hỗ trợ Darwin | 4 | `base-nx07-nx75.tap` |
| Pages HEAD plan và dry-run refusal stub: source-context có sẵn / exit 1 thay 2 | 2 | `base-pages.tap`, `pages-parity.json` |

Base commands: `node --test tests/fix2fu_watchdog.test.mjs`; `node --import ./tests/net/register.mjs --test tests/nx86_mackit_negative_fixture.test.mjs`; `node --test --test-name-pattern='I1e smoke timeout cleans a real detached grandchild' tests/v2/i1e_activation.test.mjs`; `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs`; `node --test --test-name-pattern='kế hoạch dựng từ HEAD:|deploy_pages: giữ' tests/pages/build_pages.test.mjs`. Các lifecycle /proc được bọc cùng session cleanup guard như selector. Base sử dụng symlink tới dependencies có sẵn; không cài gói.

Hai fixture stock /proc để lại handle sau exception trên Darwin. Guard chỉ áp dụng hai file đó: giữ nguyên exception, xác minh PID/start/ancestry về session và cwd trong worktree/OUT trước TERM từng child; sau đó tự exit test process lỗi. Không kill theo tên, command line, port hoặc SHA. Hai record đầu ghi dư ps sampler ở remaining; sampler đã được sửa, `cleanup-audit.json` xác minh **mọi PID được ghi đều đã hết**. Không sửa repo test/QA dùng chung để né lỗi.

Selector thực sự chạy hai test browser có sẵn NXJc/NXJcc: **2/2 đạt**, một headless Chromium, shared gpulock, ANGLE Metal, cổng ephemeral. Summary có 15 rows / 54 stateRows, unmet=[], hash `73ce96a3313fa1cbc530d82a408117df6929243dc4e8216964cf62948ec213ee` (`selected-browser.json`, raw kết quả trong log). Đây là ngoại lệ regression do host quy định; các gate/test mới của R2a chỉ dùng Node. Không có chứng nhận hình ảnh/GPU/perf cho dữ liệu R2a.

## Fence, self-review và bàn giao

Protected diff rỗng; toàn bộ 130 tệp CITYX/mapdata có sẵn giữ SHA. Không sửa js/server/lib/assets/index.html/content v2/gfx/gfx2/ring_a/tools gfx, generator, classifier hoặc KNOWLEDGE.md. Kiểm runtime không có tham chiếu đường dẫn ring_b/sector mới. Pages selection trên staged tree có cùng **1.506 tệp**, cùng file-list SHA `a137ec1408440088f649d4d627a7e6c6d76ed80c9bd94baca873839b4e55533f`, không tệp mới nào được ship; refusal CLI candidate/base bằng nguyên byte. Không sửa source-text guard để làm finding pass.

Incidental: **không có**. A10: changed + untracked chỉ nằm trong bốn đường dẫn NEW của WRITE_SET; `fences.json`, `git diff --stat`, Provides giữ rõ index thiếu. Scratch và detached BASE được dọn sau khi giữ checkpoint/hashes/TAP/selector/browser metadata; không xóa temp của job khác. `self_review.md` rà từng TASK 1–7 và A0–A10, có PASS/FAIL, lệnh, exit và evidence. Các required FAIL về full surfaces, accepted index/payload, seams, costs/XB1R/determinism và final tests còn mở, cấm GO.

HOST cần owner XB8c1 cung cấp đường dựng full-square surfaces/deck và terrain sampling callback dùng chung, owner R1a bổ sung height cùng tolerance cho 142 port đã nêu. Sau đó sinh/đối chiếu hai lượt đủ 104 ô, kiểm cầu/nước/graph/rows, đo 520 dòng và audit full halo trước khi tạo index, R2e mới được nhận payload. Không nối runtime hoặc đổi budget để mở gate.

## R2a (2026-11-13)

Deep-valid building wire và cost measurement không chứng minh một ô có ground/road/water/bridge bắt buộc. Một fixture một ô có feature đầu vào rõ ràng chặn bàn giao sai trước khi tốn lượt partition/generation; cổng seam cần cao độ/tolerance từ owner, point 2D sao chép không thay cho match 3D. Giữ SHA và port IDs để owner sửa đúng hợp đồng, không dựng placeholder hoặc suy thống kê toàn sector từ fixture. Bài học nằm trong báo cáo theo fence read-only KNOWLEDGE.md.

STATUS: NO-GO: XB8c1 ring surface capability and R1a seam heights unavailable; 0/104 cells
