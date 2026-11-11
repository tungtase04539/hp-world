# NX106 — bộ nhớ hai consumer Pages

Đã sửa một production file: `tools/build_pages.mjs`. Hai tệp test giữ nguyên toàn bộ prefix gốc và thêm witness chạy được không cần lịch sử storage thật. Kết quả bộ nhớ bên dưới đạt; kết luận tổng thể còn PARTIAL vì hộp thiếu GNU time, selector timeout exit124 và có lỗi E10 cùng NX83 tái hiện trên base với cùng harness; audit changed-file cũng có một hit kế thừa. Full-storage HEAD là coverage chưa đo, được khai báo riêng và không tạo gate/dependency mới.

Dispatch host đã xác minh: `be619be7265ce107524cb4ee895279c330269e7e`; primer có snapshot cũ hơn và chỉ dùng làm bản đồ. Dispatch/root thực tế của hộp: `cc47e227cdc06c828a9113ebd678a9b67ff815c1`, lịch sử đã flatten. Host SHA không có object tại local. Các đường dẫn đính kèm giữ đúng hash: MANIFEST 6/6 tệp đạt; source-hashes 7/7 đạt, không drift trước sửa. `dispatch.json`, `manifest-verified.json`, `source-drift.json` ghi chi tiết. Input MANIFEST SHA-256 `dc384ad779da44029096f829588bf62bee7d12b45db4ad8c1583d26e3389774a`; source-hashes SHA-256 `2bc136ba0cdd86e3ee1b32290753a6266a5a1ad7941d3340a04f20741926eeac`; primer/spec và các helper có hash riêng trong `input-hashes-final.json`.

NXSe là dependency đã gộp, không cung cấp API mới. REQUIRES_LOG được helper attachment xác nhận admission-only; không tự khẳng định đọc lại merge log trong lịch sử đã flatten. `docs/NXSe_REPORT.md` không có trong snapshot; facts đính kèm nêu report upstream PARTIAL và không hứa GO. NX105/NX109 không phải input, dependency hoặc gate; không sửa hold.

Baseline được chụp và chạy trước T+15 (A0 ghi lúc 10:14:39 UTC, bắt đầu 10:10 UTC). Pin thật `0120be106238e95d8db230ce960061a1defa15ec` không có: `git cat-file -e <pin>^{commit}` exit 128, `haveAssets=false` ở cả hai tệp. Lite working tree không cung cấp lịch sử. Không sửa pin hoặc `js/assets.js`.

| Tệp nguyên trạng | Đạt | Bỏ qua | Exit | RSS cây đỉnh KiB |
|---|---:|---:|---:|---:|
| build_pages | 28 | 4 | 0 | 741204 |
| glb_parts | 8 | 1 | 0 | 154196 |

Bốn tên bỏ qua nguyên gốc của build_pages (đều giữ tên/guard ở kết quả cuối):

- kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD — thiếu ASSETS_SHA ở local (git fetch origin assets-storage)
- kế hoạch dựng từ HEAD: phông woff2 + biểu tượng PNG là kind 'bin' (chép nguyên byte, không qua chuỗi UTF-8) — thiếu ASSETS_SHA
- kế hoạch dựng với manifest cho phép audit/&#42;&#42; → có lỗi, buildPages sẽ không ghi — thiếu ASSETS_SHA
- deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản — ENV REL1 deploy inputs: missing Git storage commit 0120be106238e95d8db230ce960061a1defa15ec, Git storage commit c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea — restore pinned game and audio storage commits; the login check uses stub_wrangler, not a Cloudflare account (owner REL1; HP_TEST_STRICT=1 runs it anyway)

Tên bỏ qua nguyên gốc của glb_parts:

- kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB — thiếu ASSETS_SHA

Các skip trên không phải test đỏ và không được tính là coverage storage đạt. Các trường hợp HEAD thật về nguồn/provenance/catalog nằm dưới guard vẫn giữ nguyên nhưng chưa đo. Các kiểm metadata/source đang chạy ngoài guard (activity PNG, API practice, deny rules, graph, headers, source regex, brand/provenance, fonts…) vẫn thực thi. Mọi tên/count nằm trong `A0.json`, `original-skip-inventory.json` (tên/reason tách riêng khỏi thời gian reporter) và bốn log ma trận.

Bằng chứng nằm tại `/work/evidence/nx106/`. Candidate trước ma trận: `e612de5c0646fed65a1801c59a79539a4a99e6d5`; feature freeze 10:44 UTC, sớm hơn T+210. Các digest mã thực thi dưới đây khớp trước/sau đủ bốn lượt; các commit report sau đó chỉ đổi tài liệu.

| Tệp | SHA-256 đo cuối |
|---|---|
| `tests/pages/build_pages.test.mjs` | `7c78a0e22df32dfa92d8fdcf0d78b7cfa0610e95add601ea595a12300b0e4f36` |
| `tests/pages/glb_parts.test.mjs` | `69f95bc162d0c3041db59c4b89dcff96caacf2807880fae8609b9c4d4b72e8c8` |
| `tools/build_pages.mjs` | `17cca454b7622f91f1f9140ea4aea353bd52a93b68e566ec212b592912ea0b8d` |
| `tools/asset_urls.mjs` | `2c965b47df71a52b66c810df035e1c8c209d0175a1fc1964efa1375ab0551c75` |

Witness chính được khai báo trong `WITNESS_CONTRACT.md` trước production edit: 64/192 MiB tổng catalog, blob tự tạo 4 MiB, nửa HLOD, nửa audio full/lite với approval fixture riêng, dates và xorshift seed cố định. Mỗi kích thước có Git repo/commit storage riêng; chỉ `js/assets.js` của fixture ghim commit đó. Hai kích thước dựng nối tiếp, cleanup trước kích thước tiếp; worker riêng gọi real `planBuild` và `buildPages` từ HEAD fixture. Metadata pin/source chưa commit được phá có chủ ý để kiểm HEAD vẫn thắng.

Batch nguyên trạng lớn nhất mỗi nhóm là 100664616 byte gồm framing, dưới maxBuffer 268435456 byte. Không ENOBUFS, forced OOM, missing storage hoặc helper failure nào được tính là red. Criterion cố định: backing Buffer không vượt B=8 MiB với input blob 4 MiB; peak worker-tree RSS không vượt payload+24B; tăng trưởng 64→192 không vượt payload growth+8B. Payload Buffer là hợp đồng API, nên tổng RSS bắt buộc vẫn tăng theo payload; thay đổi giới hạn phần overhead/backing và transient working set.

Các log thử đầu được giữ: `base-red`, `base-red-frozen`, `green`, `green-spool`, `diagnose-*`. Fixture GLB ban đầu thiếu import registry; được nối đầy đủ trước lần red frozen. Khi trace IO chứng minh phần so sánh output của witness tự tạo các Buffer tạm, production đã trả nguyên byte dispatch trong commit `e4af6f6`, rồi witness đổi sang một buffer 4 MiB dùng lại (vẫn fstat, đủ mọi byte và SHA-256). Commit tests `9ace9e7` freeze lại trước red cuối. Sizes/bytes/seed, ngưỡng và cách tính tree không nới. Red/green có thẩm quyền là `red-final-freeze` exit 1 và `green-final-freeze` exit 0; cả hai dùng cùng lịch kiểm mới.

| Consumer | Input MiB | Red RSS cây KiB | Green RSS cây KiB | Red backing byte | Green backing byte |
|---|---:|---:|---:|---:|---:|
| plan | 64 | 176944 | 144684 | 33554872 | 4194359 |
| build | 64 | 282500 | 148532 | 33554872 | 4194359 |
| plan | 192 | 676680 | 276076 | 100664616 | 4194359 |
| build | 192 | 381888 | 280464 | 100664616 | 4194359 |

Input 64 MiB: SHA-256 `a50b8e5e907f49588777ea6202715f854c89569aaeda0e41fb8bc04829c89286`, storage `6b7d7800cde411729057bd8ccd2d3f7c5aa9cd23`, code `826a5a6a7c2fa636d0cb3428a07c82bae01b1cfb`. Input 192 MiB: SHA-256 `fa503e1b2e33c6aac2dcf7c01a1a81326ddae8e1a75fb26ca2173de3ae1f8028`, storage `7d035810b348dfa784c1bb18d3252c1798ea6740`, code `a245859059dca15b292873e2750701777da2873f`. Hash metadata matched red/green trong `red-green.json`.

Chẩn đoán: batch HLOD/audio gốc giữ subarray của một output cat-file chứa toàn catalog. Ngoài payload, execFileSync có output concatenation tạm; tiến trình con có lúc còn kế thừa resident pages của Node trước exec, nên tổng RSS tree tăng (không đồng nghĩa RSS vật lý độc lập hay leak). Trace `trace-child.jsonl`, `trace-tree.jsonl`, `trace-io.jsonl` phân biệt phần consumer và verifier. Chỉ chia batch vẫn trượt criterion; code cuối đọc/spool các batch trong thư mục tạm private, hoàn tất Git source reads trước khi giữ payload, sau đó kiểm framing/hash và giữ Buffer của từng batch. Output ghi Buffer trực tiếp. Scratch được finally dọn; blob đơn >8 MiB được đọc riêng, không hạ giới hạn 24/25 MiB. API/signatures và returned payload/order vẫn giữ.

Mọi 336 assertion call site gốc (259 build_pages, 77 glb_parts), inputs/conditions và guards đều giữ đúng dòng và byte: `assertions-map.json` ánh xạ từng call site; `assertions-freeze.json`, `no-weakened-tests.json` chứng minh prefix nguyên byte, không skip/TODO mới. Thêm kiểm mixed 12/1 MiB giữ batch nhỏ dùng chung, blob lớn riêng; HLOD/audio hash sai, size sai, file thiếu đều từ chối; build lỗi giữ marker/output cũ và cleanup scratch.

Fixture GLB riêng có duy nhất full lớn 25 MiB+1, lite 300 byte, dùng part thật 24 MiB và max output 25 MiB. Kiểm phần 24 MiB + 1 MiB+1, nối đủ byte/hash client, marker/version/header/robots; full/lite pairing; ban IP_REMOVED và policy kể cả pending; pin HEAD; loại thay đổi chưa commit; graph completeness; manifest audit bị cấm. Corrupt magic, header sai, thiếu/truncated parts, missing-lite/pin và import thiếu đều được chạy. Các tiny-part và source assertions gốc vẫn chạy.

Lệnh/exit có trong `exit-codes.jsonl`; raw output hoàn chỉnh `.tap` và `.samples.csv.gz` (tên `.tap` theo lệnh giao, Node24 chọn spec reporter mặc định trong pipe của hộp; không cắt log). Mẫu thực thi cuối:

```text
python3 /work/evidence/nx106/measure.py --name build.1 --no-time -- node --test --test-concurrency=1 tests/pages/build_pages.test.mjs
python3 /work/evidence/nx106/measure.py --name parts.1 --no-time -- node --test --test-concurrency=1 tests/pages/glb_parts.test.mjs
```

Đúng hai lượt mỗi file: build.1, parts.1, build.2, parts.2 nối tiếp; không retry ma trận, không hai heavy files cùng lúc trong ma trận, không nested Docker/browser. Sampler bọc timeout -k 10s 900s; ma trận 261.258s, nhỏ hơn 60 phút.

| Lượt | Đạt/bỏ qua | Exit | RSS tree KiB | Gap lớn nhất ms | Giây |
|---|---:|---:|---:|---:|---:|
| build.1 | 30/4 | 0 | 1380904 | 96.382 | 109.279 |
| parts.1 | 9/1 | 0 | 378388 | 57.427 | 15.667 |
| build.2 | 30/4 | 0 | 1364540 | 111.057 | 114.667 |
| parts.2 | 9/1 | 0 | 628708 | 198.646 | 21.645 |

Tất cả RSS <3145728 KiB. Cgroup sampled peaks tương ứng 2270986240,1486254080,2223353856,1539780608 byte; memory.peak cumulative 2897985536 byte đã tồn tại trước ma trận, không reset/không gán riêng từng test. memory.events low/high/max/oom/oom_kill/oom_group_kill đều 0. memory.current trước/sau từng lượt được giữ trong `matrix-summary.json`; không có con sót. Tmpfs /work tối đa 1073360 KiB, /tmp 396636 KiB, combined work/tmp/shm tối đa 1469928 KiB; không vượt work-mb 2560 ngay cả cộng chéo các mount.

Accounting lấy tổng RSS mọi owned concurrent process (timeout, coordinator, worker, Git, esbuild, descendants đã nhận diện); shared mappings được tính mỗi process; target 20ms, inner worker target 10ms, gap thực tế tối đa ma trận 198.646ms. Mẫu là lower bound và có thể bỏ qua con cực ngắn. Cgroup còn gồm agent/tmpfs, không phải riêng tree. `measurement-limitations.md` giải thích `resource.getrusage(RUSAGE_CHILDREN)` supplemental và inheritance của cumulative child history; không coi nó là tree sum hoặc GNU time.

GNU `/usr/bin/time` không tồn tại: các lệnh A0 chính xác thoát 127 trước Node; `base-build.tap`, `base-parts.tap` giữ lỗi. Không tải/cài hoặc tạo time giả. Tiếp tục đo /proc và getrusage dưới tên fallback; A3 phần GNU time vẫn FAIL. Historical SIGKILL ở ecdbef7 chỉ là bằng chứng parallel lanes; chưa chứng minh isolated 6656 MiB kill hoặc OOM, không quảng bá các peak hiện tại thành chứng nhận full storage.

REQUIRES 9/9 và PROVIDES 4/4 helper đạt, giữ các export planBuild/buildPages/verifyParts/splitPlan. Repo-wide brand scan exit 0, không hits/waiting; audit changed-file exit 1 vì đúng một literal test chặn brand ở dòng 626 kế thừa. `inherited-changed-brand.log` chạy scanner real trên source base/candidate, xác nhận hits bằng nhau, prefix nguyên byte và added regression có zero hit. Không sửa brand rules, allowlist hoặc assertion để che audit.

Selector: `selection.json` full=false, 59/1313 tệp, concurrency=1; lệnh `timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base cc47e227cdc06c828a9113ebd678a9b67ff815c1 --run --concurrency 1`. Log nguyên vẹn `test_select.tap`; lệnh gốc timeout exit124 đúng1800s khi đang chạy build_pages, do đó KHÔNG có literal `TEST_SELECT pass=…` cuối. Không bịa hoặc tính lại dòng đó từ partial log. Root+net hoàn tất 203 test:200pass/1fail/2skip; v2 hoàn tất174/174. Audio-production ở Pages đã hoàn tất, owned build_pages bị ngắt không được tính PASS của selector. Các tệp chưa chạy được nối tiếp riêng, không đổi kết quả timeout lệnh gốc; xem continuation-plan.json và continuation-files.jsonl. E10 census hiện lỗi về host-path của tests/npc5/nk1b.test.mjs; pristine clone HEAD=dispatch tái hiện đúng assertion/thông báo, source hashes khớp (base-e10-clone.*, base-export.json, selector-base-comparison.json). Một probe E10 gắn nhầm tên base-e10 nhưng CWD=/work/repo được giữ riêng và không dùng làm bằng chứng base (base-replay-notes.md). Không gọi full suite/npm test/--full. REL1 ban đầu exit0:4pass/1skip; REL2 ban đầu exit0:18pass/0skip (`rel1.*`,`rel2.*`), mã production đã load khớp mã cuối. Timeline cho thấy REL2 ban đầu trùng probe diagnose-spool-io 24s (`release-check-overlap.json`), nên không nhận là bằng chứng isolation. REL1 rồi REL2 cuối chạy riêng rẽ nối tiếp trên source freeze: exit0, 4pass/1skip trong 2.725s và exit0, 18pass/0skip trong337.771s, mỗi child dưới600s (`rel1-final-isolated.*`, `rel2-final-isolated.*`, `rel-final-source-observation.json`). Source/policy hashes khớp mã cuối; giữ nguyên log cũ, không chạy lại ma trận A3. Trước commit report cuối, cgroup events vẫn zero; log/nguồn probe được lưu trước cleanup scratch.

Các marker selector thực tế (không có aggregate cuối do timeout):

```text
TEST_SELECT_INFO base=cc47e227cdc06c828a9113ebd678a9b67ff815c1 changed=4 selected=59/1313 full=no graph_ms=3171 parsed=4142 reparsed=0
TEST_SELECT_SERIAL mặc định trong mã (1 mẫu serialOnly)
TEST_SELECT_RUN [root+net (register)] 26 tệp, concurrency=1
TEST_SELECT_RUN [v2] 17 tệp, concurrency=1
TEST_SELECT_RUN [pages+wave7+mapdata] 10 tệp, concurrency=1
```

Phần nối tiếp 11 tệp chưa tới của đúng selection: 10 tệp exit0, NX83 exit1; tổng riêng 90 test =72pass/4fail/14skip, không thay aggregate selector. `selected-coverage-accounting.json` ánh xạ đủ 59 tệp tới log gốc/ma trận/kiểm bổ sung, không bịa file-level exit cho group timeout. 14 skip trong hai tệp nhóm ảnh và Mac giữ nguyên input guards. Các test NX83 con REL1/REL2 vẫn pass, nhưng supervisor có bốn assertion cleanup lỗi với zombie esbuild. `continuation-summary.json`, `selected-*.tap` và `selected-nx83-internal/` giữ nguyên kết quả; không retry candidate hoặc sửa test ngoài allowlist. Pristine base đã chạy toàn tệp cùng sampler: exit1, bốn assertion cùng lỗi; năm row nội bộ có issues/counts giống hệt sau chuẩn hóa PID (`nx83-base-comparison.json`, source parity 11/11). `nx83-sampler-observation.json` thấy esbuild state Z, RSS0, PPid là sampler: sampler bật child subreaper và chỉ waitpid khi cả invocation đóng, nên supervisor NX83 thấy zombie chưa reap. Đây là ảnh hưởng của harness đo; không chứng minh payload leak hoặc lỗi production và không biến test thành PASS. Candidate NX83 441.626s, base417.288s; cả hai đóng và sampler reap hết descendants. Không có retry candidate.

Allowlist diff: đúng bốn tệp `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tools/build_pages.mjs`, `docs/NX106_REPORT.md`; production chỉ một tệp. `tools/asset_urls.mjs` giữ byte; paths ngoài allowlist=[], js/assets, two release tests, KNOWLEDGE/CLAUDE nguyên byte trong protected-source-observation.json. Không asset/lock/config/generated data mới, không dependency/API mới, không render edit; diag không áp dụng. `git diff --check` exit0, `diff-stat` và changed-audit ghi đầy đủ.

Lệnh A4 và exit (stdout/stderr theo artifact; số exit lưu trong `exit-codes.jsonl`):

| Lệnh chính, chạy tại repo root | Exit | Bằng chứng |
|---|---:|---|
| `node /work/attach/NX106-in/check_contracts.mjs requires cc47e227cdc06c828a9113ebd678a9b67ff815c1` | 0 | `requires.json`, `requires-final-2.exit.json` |
| `node /work/attach/primer/test_select.mjs --base cc47e227cdc06c828a9113ebd678a9b67ff815c1 --json` | 0 | `selection-final.log/json`, `selection-parity.json` |
| `node /work/attach/primer/test_select.mjs --base cc47e227cdc06c828a9113ebd678a9b67ff815c1 --run --concurrency 1` (timeout1800s) | 124 | `test_select.log`, `test_select.json` |
| `node tools/ci_brand_grep.mjs --json` | 0 | `brand-repo.json`, `brand-repo.exit.json` |
| `node /work/attach/NX106-in/audit_changed.mjs cc47e227cdc06c828a9113ebd678a9b67ff815c1` | 1 kế thừa | `changed-audit.json`, `inherited-changed-brand.log` |
| `git diff --check cc47e227cdc06c828a9113ebd678a9b67ff815c1` | 0 | `diff-check.txt` |
| `git diff --stat cc47e227cdc06c828a9113ebd678a9b67ff815c1` | 0 | `diff-stat.txt`, `allowlist-final.json` |
| `node /work/attach/NX106-in/check_contracts.mjs provides` | 0 | `provides.json` |

Helper acceptance và bảng A0–A5/common acceptance cuối nằm trong `accept-check.json` và `self_review.md`; trạng thái PARTIAL không được dùng để khẳng định các phần GO-only đã chạy. Các lệnh bảng trên có timeout -k10s với deadline đúng task (60/120/1800/30s); lệnh đầy đủ nằm trong exit records. Hai nhãn helper `selection-final`/`audit-final` bị dùng lại sau handoff: exit cũ còn trong JSONL nhưng log dưới tên đó là lượt sau; raw logs test/red/green/ma trận không bị ghi đè (`log-retention-notes.md`).

Bài học: pin Git object và lite working-tree là hai input khác nhau; skip không chứng minh consumer memory. Tổng RSS có thể gồm fork pages chung; phải đo cả cây và ghi gaps. Verifier cũng phải có vòng đời buffer hữu hạn trước khi quy lỗi cho consumer. Một API trả payload Buffer chỉ có thể giới hạn overhead theo batch, không thể có RSS tuyệt đối hằng khi output tăng. Giữ số đo đỏ/candidate thất bại và tái-freeze lịch kiểm một cách công khai.

STATUS: PARTIAL: thiếu GNU time; selector timeout1800s, E10 kế thừa và NX83 cleanup tái hiện trên base với cùng harness; audit brand có hit kế thừa; full-storage HEAD chưa đo
