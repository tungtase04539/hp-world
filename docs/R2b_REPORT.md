# R2b report — 2026-11-13

NO-GO theo stop rule TASK 1: đường dùng lại R1b/XB8c1 chưa cung cấp ô đầy đủ nền/đường/nước/cầu; R1b thiếu cao độ và tolerance đã ghi cho seam. Hoàn tất 0/183 ô. Checkpoint chỉ gồm test tái hiện và tài liệu, không có driver sản xuất hoặc dữ liệu content. Các required FAIL được giữ nguyên trong `self_review.md`.

## Nguồn và quyền sở hữu

- Base ghim trước sửa: `fcfceecdf2ff6e93d58dfa6e1137716461986da7`; nhánh riêng `mac/R2b`. Không dùng ref noibo cục bộ. SHA commit cuối được ghi trong OUT/commit.txt.
- OUT = `/Users/macstudio/hp-world-work/jobs-out/R2b`; scratch = OUT/scratch; detached base = OUT/base. Báo cáo này và OUT/R2b_REPORT.md có cùng nội dung.
- Native darwin arm64, Node v24.22.2. Đã đọc CLAUDE.md và KNOWLEDGE.md phần CITYX, R0a/R0b, XB8c1, §8e; KNOWLEDGE.md giữ read-only. Không có child agent, cài đặt hoặc yêu cầu dịch vụ ngoài.
- CSV qua MAC_ATTACH: 91,889,960 byte, SHA256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`; pin trong source JSON khớp. SHA256 file source JSON: `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9`.
- R0 sectors SHA256 `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`. 14 source REQUIRES và 1 REQUIRES_NOT đều đạt trên git objects của BASE. Queue/deps/log markers không được đọc theo quy tắc Mac; không tự xác nhận các marker đó.
- OWN đủ 183 khóa, thứ tự `(z,x)`, SHA256 của chuỗi LF có newline cuối: `ca5ba2d62cf2ab6841c984e3b6ccc646b1f42149c66623d2fae38cb76fc1ab41`; 166 in, 17 partial. Giao với mọi ring-A owner rỗng; cộng 13 B-border của R1b thành đủ 196 khóa NE in/partial. Có 20 ô OWN kề cạnh R1b. Không đổi hoặc sinh lại B-border.

Evidence: requires.json, census.txt, own.json, source-summary.json, source-fingerprints.json. Census dùng BASE đã ghim; mọi phép đối chiếu sau đó dùng cùng SHA.

## Hai blocker upstream và fixture

1. **R1b/XB8c1 — đường sinh ô đầy đủ.** Thử trước `buildRingASector({ownedKeys:['0,-15'],ring:'B',out,scratch})`: bị từ chối vì API hiện tại yêu cầu `input`; code ERR_INVALID_ARG_TYPE. Driver R1b cố định attachment `hp.ring-a.input/1` và lựa chọn 6 km (`tools/data/ring_a_ne.mjs:36`, `:234`). Sau đó thử nhánh dùng chung với `resolveRingRegion({ring:'B'})`, extension sở hữu một ô, `measureCell` → `buildCityxGfx`. Ô `0,-15` deep-valid, 0 schema errors, nhưng `meshes=[]`, `alleys=[]`, không có ground. Đây là ô rỗng hợp lệ về building nhưng vẫn phải có nền theo TASK 2. `tools/gfx/ring_lib/cell.mjs:61` tạo base cell với meshes rỗng; builder chỉ giữ các surface được caller cung cấp. Không nhận số đo COST của fixture này làm chi phí R2b. R1b cũng công bố giới hạn building-only trong báo cáo của mình. Chưa có adapter đầy đủ theo hợp đồng R2b ở đường dùng lại này; không fork generator để lấp khoảng trống.
2. **R1b — seam cao độ/tolerance.** Có đúng 120 port từ khóa R1b sang OWN: 60 graph, 16 road, 44 alley. Cả 120 chỉ có point 2D, không có cao độ được ghi; seams.json và docs/ring/R1_NE.md không công bố tolerance endpoint/height cần trích dẫn. Port đầu: `alley:1529533935:9630363f84b9b4290f7f:grid:12,-4|13,-4:5850,-1424.983516`. Mọi ID còn lại ở seam.json/upstream-probe.json. Không tự suy cao độ hoặc chọn tolerance thay owner.

Probe exit 2 là kết quả chặn có chủ đích, không phải lỗi import. Test đầu trên detached BASE đỏ đúng `R2b missing 183 of 183 owned keys`. Bộ test cuối trên BASE và cây làm việc đều 1 PASS /3 FAIL /0 skip; các FAIL còn lại ghi rõ XB8c1 missing full-square ground và R1b missing recorded seam height for 120/120 ports. Không có SyntaxError, MODULE_NOT_FOUND hoặc skip thay cho red reason. Test tự nạp register ở statement đầu, rồi mới import động module repo; không có catch nuốt lỗi import.

Source R0 có 29 cầu chạm OWN, cần owner xác minh deck path; không cầu nào được công nhận đã dựng. Có 17 partial-WORLD cell; partial-world.json chỉ giữ riêng diagnostic R0, còn sample share/fallback sinh mới đều null vì generation chưa chạy. Không bịa cao độ, không ghép nước lên đường. Điểm cho R2a/R2d, mép 10 km và reverse obligations cho R2e chưa được sinh hoặc chứng nhận.

## Dữ liệu, chi phí và mix còn thiếu

Không bắt đầu hai lượt sinh 183 ô sau khi fixture xác nhận blocker. Payload 0 byte, index content 0 byte, largest payload file: không có; manifest/inventory/determinism không tồn tại. Không có rows.proposed hoặc nội dung hoạt động. Provides: tài liệu có `hp.ring-b.sector/1`; builder và sector.json chưa được cung cấp.

```text
RING_B_DET: NOT_RUN 0/183 upstream capability missing
RING_B_SEAM6K: BLOCKED heightEvidence=0/120 tolerances=UNRECORDED
RING_B_COST_P95: T3 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T2 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T2M calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T1 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_COST_P95: T0 calls=UNMEASURED tris=UNMEASURED bytes=UNMEASURED ratio=UNMEASURED
RING_B_MIX: NOT_RUN hardGates=UNMEASURED
```

costs.json có 0/915 dòng; p95, ratio và far-cell-over list là null. cellmix.json giữ G1/G2/W1/W2SS và HOST list là null; chưa assign halo hoặc strictAudit, không ghi zero thay cho kiểm tra. Không có budget/LOD/density change hoặc tuyên bố fits. det.json, seam.json, costs.json, cellmix.json và provides.json ghi trạng thái thiếu rõ ràng.

## Lệnh và kết quả

`dl` = `node "$OUT/deadline.mjs" <seconds> <command> ...`. Helper spawn detached, giới hạn thời gian và kiểm tra ancestry/cwd trước signal. TMPDIR được đặt vào OUT/scratch; waterbfs dùng HPW_DEBUG_DIR riêng trong đó. Danh sách lệnh đầy đủ, exit và evidence nằm ở commands.json.

| Gate | Deadline | Exit | Kết quả / evidence trong OUT |
|---|---:|---:|---|
| A0/A1 setup | 120 s | 0 | 15/15 source/absence checks, CSV pin, OWN; requires.json/own.json/census.txt |
| TASK 1 direct + fallback fixture | 180 s | 2 | Blocker tái hiện; upstream-probe.json/log |
| A2 final test trên detached BASE | 180 s | 1 | 1 pass, 3 fail, 0 skip; base-final-red.tap |
| A2 plain / register | 180 s mỗi mode | 1 /1 | 1 pass, 3 fail, 0 skip; final-plain.tap/final.tap |
| A3 hai lượt sinh + check | — | NOT_RUN | Stop rule upstream; det.json |
| A6 ring_budget --check hiện tại / BASE | 300 s mỗi lượt | 1 /1 | Byte-identical, base/env; budget-compare.json |
| A8 build_pages --commit HEAD --json / BASE, --out trong scratch | 180 s mỗi lượt | 1 /1 | Byte-identical inherited release-plan errors; pages-compare.json |
| A9 regression đúng danh sách spec | 1800 s | 1 | 173 pass, 6 fail, 2 skip; regression.tap |
| A9 waterbfs | 600 s | 0 | 5 tới được, 0 blocked/no-water; waterbfs.log |
| A9 ci_brand_grep | 300 s | 0 | 0 hit; brand.log |
| A9 selector --json --no-cache | 180 s | 0 | full:false, 46/1686 file, 3 changed; selection.json |
| A9 selector --run --no-cache | 2400 s | 1 | 711 pass, 18 fail, 10 skip; selector-run.log |
| A4/A8/A10 audit | 120 s | 0 | Fence/brand/Pages inclusion; fence.json/changed-brand.json |
| Census/hygiene sau stage ba file mới | 300 s | 0 | 95 pass, 0 fail/skip; final-census.tap |

Regression đã chạy đúng:

```sh
dl 1800 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/ring_b_ne.test.mjs tests/ring_prep_*.test.mjs tests/cityx*.test.mjs tests/nx207r_ring_options.test.mjs tests/nx78_cityx_fixture_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --run --no-cache
```

```text
TEST_SELECT pass=711 fail=18 files=46 ms=968678 skip=10
```

Bản selector ở đường dẫn trên và bản MAC_ATTACH cùng SHA256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Không chạy full suite. Selector chạy nguyên mode được chọn; các case deploy dùng dry-run/stub_wrangler, không có phát hành hoặc tài khoản thật. Các gate riêng là Node, không có chứng nhận render/GPU.

ring_budget hiện tại và BASE exit 1 vì stale fingerprints/evidence có sẵn; stdout SHA256 cả hai `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`, 7015 byte. Không biến exit 1 thành fits-pass. build_pages cũng exit 1 ở cả hai, output SHA256 `140b8e7c67c65fc4cd615deb11084a9e5bde0d67fd4bcc00f77a481ad3119187`, 79789 byte; lỗi import/assets có sẵn. Ba file mới được selectFiles(...,compileRules(pages_manifest)) chọn 0 file, không thêm ring_b vào Pages.

## Base/env theo tên test

Ba fail riêng R2b là required FAIL của deliverable. 15 fail còn lại trong selector khớp cùng tên và signature lỗi trên detached pinned BASE; base-parity.json ghi từng tên/signature và mọi match=true:

- `FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run` — thiếu /proc.
- `FIX2FU idle watchdog also kills owned descendants with separate process groups` — thiếu /proc.
- `FIX2FU watchdog preserves the probe exit and summary on normal completion` — thiếu /proc.
- `NX86 actual original consumer passes inside a three-slot outer environment` — thiếu prctl.
- `NX86 supervisor reaps detached descendants and removes owned fixtures on failure` — thiếu prctl.
- `NX86 supervisor reaps detached descendants and removes owned fixtures on abort` — thiếu prctl.
- `NX86 supervisor reaps detached descendants and removes owned fixtures on deadline` — thiếu prctl.
- `NX07 migration scope: migration 220 target accepts current catch-up` — supervisor chỉ hỗ trợ Linux.
- `NX07 migration scope: G9r migration 240 target accepts current catch-up` — cùng lỗi Linux.
- `NX75 lifetime: actual NX07 target cancellation drains startup before the next target` — `real migration 220 startup must be held`.
- `NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts` — cùng lỗi Linux.
- `NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection` — cùng lỗi Linux.
- `NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal` — cùng lỗi Linux.
- `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD` — inherited release-plan errors.
- `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` — inherited build-plan rejection trước stub login.

Named regression có thêm ba base/env event: `real deck-aware core, Float32 round trip and ordered extension retain upstream semantics` xuất hiện hai lần, cùng strict-equality 26.710436557693374 so với 26.71043655769337; `NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation` thiếu /usr/bin/prlimit. Cả ba tái hiện cùng message trên BASE; regression-base.tap. Hai skip cũ của regression không thuộc test mới.

Detached BASE dùng cùng dependency cài sẵn qua symlink server/node_modules tới cây làm việc; không cài package. Lượt NX07 trước khi nối dependency thiếu package không được dùng làm bằng chứng parity; bản được dùng là nx07-base-with-deps.tap.

FIX2FU giữ timer/child sau lỗi /proc. Chỉ cleanup PID fixture đã ghi của chính lượt này; ancestry tới command gốc và cwd trong worktree/OUT được kiểm lại trước mỗi signal. Không signal selector hoặc runner tổng, không sửa test/shared source. Evidence: selector-process-tree.json, selector-fixture-cleanup-*.json, base-fix2fu-process-tree.json, fix2fu-base-cleanup-verified.json. Những base/env này không phải lý do độc lập của NO-GO R2b.

## Fence, tài nguyên và tự duyệt

Chỉ thêm tests/ring_b_ne.test.mjs, docs/ring/R2_NE.md, docs/R2b_REPORT.md. Incidental: không có. Protected diff A8 rỗng; SHA toàn bộ 130 file có sẵn trong content/cityx và js/mapdata.js được snapshot/đối chiếu và không đổi. BrandHits của text thay đổi và mọi JSON giải nén trong fixture = 0. Không có content mới được commit.

Lượt final register có maximum RSS 280150016 byte theo time -l; đây là RSS của lượt test nhỏ, không phải peak generation hoặc tổng cây selector. Scratch snapshot quan sát được 19261683 byte, 7 file, lớn nhất read.json của fixture NX21 19217726 byte; đây là snapshot, không phải peak suốt đời job. Không có peak sinh 183 ô vì generation chưa bắt đầu. final-rss.log và scratch-observed.json giữ giới hạn phép đo. Detached base và scratch được xóa sau khi mọi tiến trình gate đã kết thúc; cleanup.json ghi kết quả. commit.txt/postcommit-status.txt ghi commit và trạng thái cuối.

self_review.md đối chiếu TASK 1–7 và A0–A10 bằng PASS/FAIL, lệnh, exit và evidence. Coverage, full-square payload, seam cao độ, 915 cost rows, XB1R strictAudit, deep geometry/bridge/water/graph/rows của toàn OWN, determinism và hai Provides còn thiếu đều chưa đạt. Không bắt đầu generation để xuất checkpoint thiếu các cổng bắt buộc; không phải timeout. Checkpoints giữ fixture chẩn đoán 4 file/13567 byte và fingerprint, không phải payload R2b hoặc generation có thể resume. Cần owner XB8c1 cung cấp đường dùng lại đủ surface/callback/deck và owner R1b ghi cao độ/tolerance seam trước lượt R2b tiếp theo.

## R2b (2026-11-13)

REQUIRES theo symbol và deep-valid schema không chứng minh ô có đủ nội dung. Thử một ô rỗng và đọc metadata seam trước khi sinh quadrant giúp bắt sự khác biệt giữa đường COST chỉ có nhà và hợp đồng đầy đủ nền/đường/nước/cầu. Giữ assertion coverage đỏ, số đo chưa làm ở null, và ghi owner cụ thể để lượt sau có fixture nghiệm thu rõ ràng. KNOWLEDGE.md giữ read-only theo WRITE_SET.

STATUS: NO-GO: upstream XB8c1 full-square surfaces and R1b seam height/tolerance evidence missing
