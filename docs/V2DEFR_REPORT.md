# V2DEFRF — báo cáo vòng sửa duy nhất (2026-11-13)

GO cho phạm vi V2DEFRF. V2_DEFAULT giữ **false**. Image đã có resolver chung; năm site fixture OFF dùng kill switch tường minh; public manifest đủ closure v2; patch cut hai dòng đã kiểm. Các lỗi kế thừa của Mac được đối chứng riêng trên BASE, không đổi assertion hoặc nới checker.

## SHAs và precondition

- BASE ghim: `fcfceecdf2ff6e93d58dfa6e1137716461986da7`.
- SRC: `mac/V2DEF` → `01663db66adf581b914a361ff1de67a7dfdda510`, subject bắt đầu `V2DEF:`.
- `fix/V2DEF` trỏ `d05b30ab25d4f1cdb481c4381459d480289bbbba`: ghi log và bỏ qua, không di chuyển ref. Candidate `mac/V2DEF` khớp SHA nên không cần fetch bundle.
- Merge M: `d74532e2d45001fdcfc2569fea28ffc1fa9adfdd`; merge sạch, đúng 49/49 tệp V2SET. Cây bắt đầu sạch. Không dùng ref noibo cục bộ làm base/diff; không dùng git log để kiểm ancestry.
- HEAD code được kiểm: `e20bddc039925e94765da3c5910d9e6f00b6b2aa`, nhánh `mac/V2DEFRF`. Commit báo cáo được tạo sau code; SHA cuối nằm trong `final-head.txt` ở E. Mọi thay đổi sau HEAD code chỉ là báo cáo.
- Đã đọc CLAUDE.md và các mục liên quan của KNOWLEDGE.md (registry/clock, manifest, fixtures và Mac). `precondition.log`, `requires.json`: 15/15 contract trên nội dung BASE đạt.
- E: `/Users/macstudio/hp-world-work/jobs-out/V2DEFRF`. Node 24.22.2, darwin arm64; dependency có sẵn. Các lệnh dài có deadline Node, không dùng GNU timeout cho gate của gói.

## Packaging và OFF sites

`server/Dockerfile` thêm đúng `COPY js/v2/flag.js /app/js/v2/flag.js` ngay sau game_time COPY; dockerignore thêm `!js/v2/flag.js` ngay sau game_time. Giữ import game_time; flag.js không có import.

Staging lấy Dockerfile COPY ∩ dockerignore allowlist vào E/img/app và E/img_flip/app, symlink server/node_modules đã có. Mỗi cây có 612 nguồn; import server/src/main.js exit 0, không gọi entry khởi động server. `ops_static` trên M đỏ đúng dependency flag.js; HEAD và flip đều 8 đạt/0 hỏng/2 skip nền tảng. Bằng chứng: `server_image.json`, `image_probe.log`, `ops_M_red.tap`, `ops_final.tap`, `ops_flip.tap`.

| Site tại M | Sửa fixture |
|---|---|
| tests/fixtures/nx21/probe.mjs:19 | global location.search='?v2=0' |
| tests/fixtures/nx21/probe.mjs:38 | ba query đều v2=0; có qa và duplicate 0 rồi 1; giữ số ca và assertion |
| tests/net/dot3q_review.test.mjs:67 | ctx.v2.search='?v2=0' |
| tests/net/nx34a_session_lifecycle.test.mjs:337 | search='?v2=0' |
| tests/npc4_adapter.test.mjs:20 | scope global location quanh buildNPCs, khôi phục cả giá trị và sự hiện diện |

Census chạy **trước các sửa trên**: git grep trên 141 tệp js/tests/tools thay đổi từ d05b30ab2 tới BASE, đúng các pattern của spec. Có ba hit: parser main đã được V2DEF route; buildNPCs trong gameplay là consumer chủ động theo mode; search rỗng trong SC06 dùng cờ trường độc lập. Hai hit sau là OTHER-FLAG, không phải fixture kỳ vọng v2 OFF. Không có OFF/PIN bổ sung cần sửa. `census_delta.tsv`, `census_delta.raw.txt`, `off_sites.tsv`; gfx_patch_audit chạy trong N và không hỏng. Không sửa gameplay thêm sau merge.

## Public G-PUB

Identity dùng **i1RefusalIdentity nguyên bản, multiset**, không chuẩn hóa số dòng. planBuild đọc commit, date epoch và targetProject=phocang. Candidate trước commit và manifest:null sau commit đều đạt.

| Đại lượng | Kết quả |
|---|---:|
| E_B.errors trên BASE | 914 |
| E_C.errors trên HEAD | 837 |
| Identity mới / identity bỏ | 0 / 77 |
| Closure C | 549 |
| Thiếu trước / sau | 498 / 0 |
| C bị từ chối | 0 |
| Rows mới / blockers | 18 / 0 |
| Hai lần plan đầy đủ, gồm SHA nội dung từng entry | giống nhau |

| Nhóm closure | Tệp | Rows thêm |
|---|---:|---:|
| content/v2 JSON | 223 | 1 |
| assets/v2 SVG/JSON và 12 fish PNG đích danh | 273 | 14 |
| css/v2 | 38 | 1 |
| content/gfx/street_kit.json | 1 | 1 |
| lib/jsm/libs/basis/basis_transcoder.wasm | 1 | 1 |
| required đã public khác | 13 | 0 |

Không cần js/**/*.mjs hay glob wasm rộng. Mỗi why giữ provenance, không có “internal” ở các row v2. Mọi JSON manifest ngoài 18 rows mới giữ nguyên về giá trị (manifest_scope.json). Không có nhóm thêm lỗi nên không cần drop row; blockers=[] và không có PUBLIC_V2_BLOCKER.

Attachment có 497 thiếu; BASE hiện tại thêm content/v2/zones_ext.json, nên fail-first và census closure thấy 498. Closure hiện tại 549 gồm cả CSS đã public; không ép về con số 512 cũ. `closure.json` ghi cross-check attachment.

G-PUB đạt SUBSET; checker tổng vẫn còn 837 từ chối kế thừa cần xử lý trong luồng phát hành. Không gọi đây là một public build hoàn toàn xanh. Bằng chứng: `public_v2.json`, `public_committed_plan.json`, `public_base_plan.json`, `public_gate_committed.log`.

## Regression và rehearsal

Test mới `tests/v2/v2defr_public.test.mjs` được viết trước sửa: trên M và BASE đều 1 đạt/2 hỏng đúng closure/COPY, không SyntaxError/skip. Test tự load register ở statement đầu; import repo sau đó bằng dynamic import; walk kiểu NX46, không gọi planBuild hoặc child_process. Final plain và preload: **8/0/0**, flip **8/0/0**, gồm flag regression. `base-red.tap`, `pinned-base-red.tap`, `a2_final.tap`, `a2_preload.tap`, `a2_flip.tap`.

Patch `rel1711_v2default.patch`: đúng hai tệp, mỗi tệp đổi một dòng (V2_DEFAULT và expectation “V2DEF noibo default”); git apply --check đạt. Flag true chỉ tồn tại trong worktree rehearsal, patch không commit.

`gates_probe.mjs` nguyên bản attachment chạy trên BASE/HEAD/flip: 40 search × 9 gates. HEAD==BASE 360 phép; flip explicit off 90, explicit on 135, absent 45, invalid/default 90; tổng **720**, không mismatch. `inert.json` và ba `gates_*.json`.

| Lượt | Đạt / hỏng / skip | So với BASE |
|---|---|---|
| v2 HEAD | 5295 / 21 / 11 | lỗi có đối chứng BASE |
| v2 flip ban đầu | 5293 / 23 / 11 | thêm một parent/child G17 flaky |
| N + attachment HEAD | 956 / 27 / 1 | 27/27 tên lỗi khớp BASE |
| N + attachment flip | 956 / 27 / 1 | cùng đúng tập 27 lỗi của HEAD |
| i18n, brand, NPC index mỗi cây | exits 0,0,0 | đạt |

G17: BASE và flip tái hiện cùng ca day; toàn bộ message sau chuẩn hóa cổng có cùng SHA-256 (g17_full_comparison.json). Lượt v2 flip ban đầu gặp cùng lỗi SVG use 0×0 ở night. Các replay đều được giữ, không sửa assertion hoặc chờ UI. Named final/flip sau đó có cùng tập inherited. NXJC lần HEAD đầu có hai assertion xanh rồi chạm EOF deadline 300 s; BASE và lần HEAD chạy lại hoàn tất 2/2, giữ cả log bị ngắt.

Các test browser **có sẵn** được selector chọn đã chạy headless theo REGRESSION SCOPE. Cache/world dùng cấu hình software sẵn có và tái hiện lỗi asset trên BASE; NXJC dùng gpulock và ANGLE Metal sẵn có. Chúng là regression đã chọn; các gate/test mới của gói là Node, không có chứng nhận GPU/perf hay duyệt hình phát hành.

## Selector và các lỗi kế thừa

`SELECTOR_FULL_SKIPPED`: helper NX21 có 48 reader, vượt ngưỡng 40; task cấm full suite. JSON nguyên bản FULL được giữ. Tập theo từng tệp đổi: **825/825** ở HEAD so với BASE ghim, **137/137** ở flip cho delta sau M. Không chạy full suite. Hai primer test_select khớp SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43.

Lệnh --base BASE --run và --base M --run dùng --files-from sau quyết định FULL. Cả hai lượt gốc chạm giới hạn 1500 s, exit 124, chưa có footer toàn lượt. Checkpoint chứng minh các nhóm hoàn tất; tiếp tục đúng các file còn lại bằng runTests của selector, shard hữu hạn. Có chạy bổ sung hai fixture test lồng dưới tests/v2/fixtures mà wildcard không bao phủ. `selector_coverage.json` liệt kê coverage, checkpoint và fragment; không cộng giả footer.

Các footer thật của các phần hoàn tất:

```text
TEST_SELECT pass=455 fail=4 files=40 ms=27838 skip=8
TEST_SELECT pass=885 fail=0 files=39 ms=53517
TEST_SELECT pass=192 fail=0 files=40 ms=353037
TEST_SELECT pass=209 fail=1 files=40 ms=201639
TEST_SELECT pass=353 fail=1 files=40 ms=271270 skip=1
TEST_SELECT pass=466 fail=2 files=40 ms=1099085
TEST_SELECT pass=665 fail=0 files=40 ms=194929 skip=4
TEST_SELECT pass=300 fail=0 files=40 ms=164477
TEST_SELECT pass=31 fail=0 files=7 ms=29218
TEST_SELECT pass=310 fail=0 files=15 ms=701989 skip=2
TEST_SELECT pass=2 fail=0 files=1 ms=60054
TEST_SELECT pass=2 fail=0 files=1 ms=140500
TEST_SELECT pass=5 fail=0 files=1 ms=129
TEST_SELECT pass=3 fail=0 files=1 ms=292
```

Footer cuối là riêng regression mới, không thay thế tập hồi quy. Một lần CLI --files cho regression mới tự mở rộng 45 reader và chạm bound 120 s; log giữ riêng ở test_select_new_regression.txt. Lượt exact bằng API selector đạt 3/0/1 file.

Tất cả lỗi quan sát được đã phân loại trong `failure_classification.json`: **0 mới**, 91 bản ghi theo cây/ca có bằng chứng nền. Nhóm chính: /proc, /work, prlimit/prctl và /opt/box thiếu trên Mac; sai số float/hash hình học/tape/pin cũ; public plan refusal cũ; NX83 fixture barrier; bốn assertion NQ15 glue chưa nối; NX140 observer/RSS fuzz. Chỉ replay những tệp đỏ trên detached BASE; giữ nguyên lỗi, không sửa fixture ngoài nhiệm vụ để làm xanh.

Fixture Linux bị treo được dọn bằng PID cụ thể đã chứng minh của phiên này, cwd trong worktree/E; lineage/birth identity được ghi trước tín hiệu, kể cả hai con được launchd nhận sau deadline. Xem owned_*.json và deadline_processes.ndjson. Không chọn PID theo tên, cổng hoặc SHA.

## A0–A6 và phạm vi

| Gate | Kết quả / exit | Bằng chứng |
|---|---|---|
| A0 | PASS; precondition 0, 15/15 REQUIRES | precondition.log, requires.json |
| A1 | PASS; census 0, không OFF mới ngoài năm site | census_delta.tsv, off_sites.tsv |
| A2 | PASS; đỏ đúng 2 assertion trên M/BASE, final/plain/preload/flip 0 | base-red.tap, a2_*.tap |
| A3 | PASS; M 1 đúng H, final/flip 0; image 0/0 | server_image.json, ops_*.tap |
| A4 | PASS; 0 identity mới, đủ C, hai lần bằng nhau | public_v2.json |
| A5 | PASS trong phạm vi; raw 1/124 được phân loại, coverage đủ, 0 mới | a5_*.json, selector_coverage.json, failure_classification.json |
| A6 | PASS; WRITE_SET/Provides, patch, worktree cleanup, clean branch | scope.json, worktree_cleanup.json, self_review.md |

Tổng diff từ BASE là 49 tệp merge + tám tệp code/test/manifest của vòng sửa + báo cáo. Sau merge không sửa thêm V2SET. Test/tool hunks của vòng sửa chỉ là năm site OFF đã liệt kê và test regression mới; không đổi assertion cũ. content/**, assets/**, tools/v2/**, build_pages, source text checkers, KNOWLEDGE.md và CENSUS_ALLOW giữ nguyên. Incidental: **không có**.

Đã gỡ hai worktree BASE/flip sau các probe và replay; báo cáo chính và hai bản E giống byte. Commit tiếng Việt có trailer Co-Authored-By theo spec. Không push, deploy, Docker, cài đặt hay tải phụ thuộc.

## Gaps cho V2DEFb

V2DEFb còn phải kiểm luồng chơi/lưu/reload trên browser và thiết bị thật; NPC80/bench theo TIER, vật liệu và residency, hai nội thất và lot/stall, clock/weather/needs, máy chủ tắt/không tới, online/solo. Public checker kế thừa cũng cần luồng phát hành xử lý trước build. Bản vá default đã sẵn để kiểm ở nhánh cut; báo cáo này không phải phê duyệt của chủ dự án hay chứng nhận phát hành.

## V2DEFR (2026-11-13)

Resolve dependency bằng SHA đúng rồi bỏ qua ref sai; không di chuyển ref để hợp thức hóa precondition. Dependency pure dùng chung vẫn phải nằm trong cả COPY và dockerignore. Fixture OFF phải truyền v2=0 tường minh. Gate public cần multiset SUBSET để chấp nhận việc gỡ lỗi cũ mà không thêm identity; giữ commit cố định cho determinism. Coverage phải tính cả test lồng mà wildcard bỏ sót và giữ checkpoint cho lượt bị timeout.

STATUS: GO
