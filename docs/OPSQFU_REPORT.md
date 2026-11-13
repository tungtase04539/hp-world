# OPSQFU — đánh bóng quảng trường Nhà hát

Bản ứng viên đã gộp cột/bát đài phun vào bể, bỏ footing sẫm, làm ấm granite, nâng anisotropy T1 và tách viền nước. A0/A1/A2/A4/A6/A8 đạt. Còn ba gate bắt buộc chưa đạt: A3 far T1, A5 fountain p95 và A7 hai pin toàn bộ world của SC07. Không đề nghị merge/phát hành theo hợp đồng hiện tại; phê duyệt hình ảnh thuộc owner.

**Nguồn, thời gian và phạm vi**

- BASE trước mọi sửa: `19d7764bd48e3b28083b63da239b61a3b8521ed3`; mọi diff/base replay dùng SHA này, không dùng ref noibo.
- REF độ sáng: `e2dc82eab2f449f99f4db4cb5241deb8bb37af49`. BASEWT và CTL đều tại `19d7764bd48e3b28083b63da239b61a3b8521ed3`. CTL chỉ xóa 20 dòng block mesh F7; SHA-256 [ctl.patch](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/ctl.patch) = `a8837be5355fa8602e6df3a01feae28d1a04881741c01750a3b73f8db31edf72`.
- HEAD chứa code/fixtures: `593e76560ddfd5f5ae81e5d02e2c188c5f8cf194`, nhánh `mac/OPSQFU`. Commit báo cáo là descendant chỉ thêm tài liệu; SHA cuối được ghi tại [self_review.md](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/self_review.md).
- Hash ba nguồn world/foot_surface/quanhoa: `36bd09c74b040846278190ad2027065447cf51dde320d4b5c071fafd37f1fb3e`. Hai capture có `sourceSha=BASE` vì lấy trước commit code trên dirty working tree; `sourceHash` khớp byte cuối đã commit. Không coi sourceSha đó là commit code sạch.
- Native `arm64` / `darwin` / Node `v24.22.2`; GPU của mọi boot thành công: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; `__hp.tier=3` hoặc `1` đúng lượt. Thông tin từng boot/row nằm trong native JSON, capture, CSV và log diag. Không dùng D3D/SwiftShader/software để nhận GPU claim.
- Bắt đầu 19:29 UTC; REF/BASE cả hai tier hoàn tất 19:49:10 UTC (T+20:10). Có ba lần chờ lease 180 s trước frame đầu, không gỡ lock/đọc owner hay signal job khác. Source world khóa khoảng T+40; bookkeeping golden cuối T+48; perf T+49–62. Các mốc hoàn tất trước feature stop T+100 và hạn report T+170.
- Đã đọc CLAUDE.md, phần KNOWLEDGE về tọa độ/địa hình/LM/freezeStatic, hai báo cáo OPSQFIX/OPSQFIXF, follow-up và owner shots qua MAC_ATTACH. Bài học ghi trong báo cáo này; KNOWLEDGE.md không đổi.
- Hunk world chỉ từ `const sqTex = makeTex(` đến `addCollider(ftX, ftZ, 5.5);`. Jet cone/updater và phần ngoài khối nguyên byte. Read-only foot_surface/quanhoa/mapdata/NX142/base_t3/GBFXc test không đổi. Không có Incidental.
- Chỉ bảy tệp code/fixture cộng báo cáo. [scope.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/scope.json) kiểm prefix/tail, jet, read-only hashes, Provides, JSON size/sourceHash, syntax và diff-check. [cleanup.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/cleanup.json) xác nhận ba worktree removed không force và E/tmp đã xóa; các raw ảnh/log giữ lại là bằng chứng.
- Không push/deploy/release, cài/tải phụ thuộc, gọi paid API, thêm asset sản phẩm hoặc dùng child agent. Server QA riêng từng root dùng loopback/cổng 0; openGame giữ lease, các harness GPU chạy tuần tự, không bọc trong gpulock CLI. Adapter QA trong E chỉ dùng Metal và tăng thời gian chờ lease lên 600 s, không đổi pool/quyền lock.

**1. Đài phun và hiệu năng**

Bỏ `opera_fountain_jet_stone`, vật liệu vertex-colour riêng, footing và footTop. Stem 32 cạnh và hai bowl 32 cạnh giữ hình dạng, dùng chung white2 `mat(0xfdf6e0)` với outer/coping/inner trong một mergeGeometries; xóa color attribute, không noMerge. Không thêm floor disc: BASE không cho thấy đất lộ trong ảnh nước. Jet/updater/collider giữ nguyên.

Counter native T1 (60 frame/view, cùng protocol, nguồn BASE/HEAD):

| View | BASE | HEAD | Δ |
| --- | ---: | ---: | ---: |
| square | 466 | 466 | +0 |
| fountain | 237 | 236 | -1 |
| aerial | 169 | 168 | -1 |

A5: năm cặp ABBA, 20 boot, **60 row**, 10 A/10 B mỗi view, toàn bộ hardware-valid/tier 1; median frame_p95 B / median frame_p95 A. [CSV](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/perf_t1/perf.csv), [verdict](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/perf-verdict.json). CTL thực tế fountain=236, không gate theo giá trị lịch sử 239.

| View | CTL p95 ms | HEAD p95 ms | B/A | Calls A→B | Gate |
| --- | ---: | ---: | ---: | ---: | --- |
| square | 19.750 | 19.450 | 0.984810 | 466→466 | PASS |
| fountain | 19.000 | 19.550 | 1.028947 | 236→236 | FAIL |
| aerial | 18.300 | 18.300 | 1.000000 | 168→168 | PASS |

Calls đã khôi phục bằng CTL, nhưng fountain **1,028947 > 1,02**. Không retry: đủ row, không có lease/boot failure trong batch. Không dùng GPU timing hay lý do host bận để đổi kết luận frame p95.

**2. Granite ban đêm**

Giữ emissiveMap=sqTex. Stone đổi `0x505452×2.0` → `0x56524c×1.28`; border = stone emissive × border.color × 0.75. Vẫn một lm_opera_square_paving, hai groups, y=2.045 m, polygonOffset(1,1), receiveShadow và _noCast.

Đo năm frame readPixels, median, sRGB luma .2126R+.7152G+.0722B; pose fountain, ROI x200/y530/w800/h180, seed314159, clear/timefreeze/traffic off/HUD hidden. [brightness.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/brightness.json).

| Tier / giờ | REF Y | BASE Y | HEAD Y | HEAD/REF | RGB HEAD/REF |
| --- | ---: | ---: | ---: | ---: | --- |
| T3 / 12 | 213.210168 | 195.049654 | 188.478904 | 0.884005 | 0.862620, 0.886584, 0.925692 |
| T3 / 21 | 85.508052 | 104.353487 | 87.892842 | 1.027890 | 0.973121, 1.036736, 1.115541 |
| T1 / 12 | 214.757009 | 197.002462 | 190.796428 | 0.888429 | 0.867537, 0.890910, 0.929405 |
| T1 / 21 | 86.760905 | 106.012560 | 89.366372 | 1.030030 | 0.974499, 1.039305, 1.115655 |

Night BASE/REF T3=1,220394, T1=1,221893, drift so attachment <0,001%, không có drift >3%. Night (b−r) T3 BASE 8,772215→HEAD 1,787222; T1 8,815771→1,888118: ấm hơn BASE. Day cả hai tier nằm [0.85,1.10]; night cả hai nằm [1.02,1.05].

Ba ứng viên emissive đã ghi, đều ở T3 night; không dùng khoảng nới [0.8,1.6]:

| Candidate | Recipe joints | Intensity | HEAD/REF night |
| --- | --- | ---: | ---: |
| 1 | initial joints 3px/.55 | 1.2 | 1.028879 |
| 2 | final joints 4px/.7 | 1.25 | 1.020701 |
| 3 | final joints 4px/.7 | 1.28 | 1.027890 |

[emissive-candidates.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/emissive-candidates.json). T1 xác nhận recipe cuối, không tune thêm.

**3. Góc thấp, mạch đá và vệt vòng sẫm**

Anisotropy 8/1 → 8/4 (TIER≥2/lower), giữ phiến 4,2 m, atlas 16,8 m và canvas256. A3 far lần đầu FAIL (T1 0,995967), nên dùng fallback được phép: joints 3px/alpha .55 → 4px/.7, giữ tone/seed/count painter. Đã thử sampling, canvas512 và joint tối hơn trong E; far không đạt, nên không giữ các thay đổi mạnh hơn. [edges-before-painter.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/edges-before-painter.json), [painter-candidates.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/painter-candidates.json), [painter-more.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/painter-more.json), [painter-contrast.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/painter-contrast.json).

Chỉ giá trị `opera square stone` trong command_hashes.json đổi `8c20bf69…`→`c7b876890ce781fefffa9fac3bfd6be29449ad1da6e975c82955d3c24e40c28a`. GBFXc row anchor/call/rects vẫn256/256/241, không cần sửa test đó. Golden dùng commandReference/shared draw input; hash local sampler `0c88…` không phải golden (đã sửa và A1 cuối xanh).

E = mean absolute Laplacian3×3 tám láng giềng / mean luma, median5 frame. low_a đúng teleport(17,112,0,−.18,14); near=65–100% H, che projected physical basin shell bbox r5.4/y2..3.08 +10px; far=40–60% H. Không đổi ROI hoặc nới ngưỡng để qua gate. [edges.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/edges.json).

| Tier / giờ | BASE E_near | HEAD E_near | Near B/A | BASE E_far | HEAD E_far | Far B/A |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 / 12 | 0.086397 | 0.122505 | 1.417929 | 0.594216 | 0.595336 | 1.001885 |
| T3 / 21 | 0.139746 | 0.178185 | 1.275064 | 0.622319 | 0.623613 | 1.002079 |
| T1 / 12 | 0.060119 | 0.096460 | 1.604476 | 0.641081 | 0.640537 | 0.999151 |
| T1 / 21 | 0.092738 | 0.130744 | 1.409825 | 0.676267 | 0.677646 | 1.002040 |

**A3 FAIL duy nhất ở far T1 ngày: 0,999151 <1,05.** Near T1 1,604476≥1,15; T3 ngày near/far qua0,98; near đêm T3/T1 qua0,95. Far band trong pose này chứa nhiều cột/bát/skyline, nhưng vẫn giữ nguyên phép đo và kết luận FAIL.

Ảnh thấp cho thấy vệt đế nổi 32 cạnh là footing/footTop r5.4 màu0x626a69 và bóng tiếp xúc, không phải đất lộ ngoài nền. Đế nổi sẫm đã mất sau xóa block. Vành border r4.6–7 phẳng và bóng tiếp xúc sát tường vẫn có theo thiết kế; không thấy vệt footing cũ. Chủ dự án tự duyệt hình ảnh.

**4. Viền nước, probe và fixtures**

Nước r4.4/h.9/center+.47 → r4.36/h.86/center+.49, vẫn32 cạnh, top đúng LAND_H+.92. Probe quét mọi mesh opaque, lấy coping từ tam giác up-facing normal.y>.95, từng vertex r4.3..5.5/yLAND_H+.85..1.2; ghi copingSource=ring. Không dựa vào tên bucket hay bbox.max.y đã lên đỉnh stem.

C7 vẫn chấp nhận water/jet; opaque ray khác tên chỉ được r≤1m và y>waterTop. Opaque tại r2, cap trong suốt, cột dưới nước, nước trùng radius hay đáy quá thấp đều bị synthetic bắt. Rim là mét; waterTop/copingTop và down-ray y là mm.

| Tier | waterR m | innerR m | waterBottom m | wallBottom m | waterTop / copingTop mm | C1–C8 |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| T3 | 4.360000134 | 4.399997133 | 2.059999993 | 2.000000000 | 2920 / 3080 (ring) | 0,0,0,0,0,0,0,0 |
| T1 | 4.360000134 | 4.399997133 | 2.059999993 | 2.000000000 | 2920 / 3080 (ring) | 0,0,0,0,0,0,0,0 |

Khe radius39,997 mm≥20; đáy cao hơn chân tường60 mm≥30, và cao hơn paving15 mm; nước thấp hơn coping160 mm. Ảnh rim có cả mép và chân tường, không thấy mặt nước ngoài/dưới thành hoặc z-fight ở hai tier. Ảnh rim ban đầu thiếu chân tường đã được thay bằng pose eye cách mép bể khoảng5,6 m, pitch−.05.

Hai fixture cuối 3/1: 107,413/106,595 byte, dưới700KB; scan.missing=[]; một paving/two groups. base_t3.json nguyên byte. Lấy cuối trên source khóa bằng CLI --check; không sửa world/foot/quanhoa sau đó. [after_t3.check.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/after_t3.check.json), [after_t1.check.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/after_t1.check.json).

**A0–A8 và lệnh kiểm**

| Gate | Kết quả | Exit / bằng chứng |
| --- | --- | --- |
| A0 | PASS | 10 source REQUIRES trên git show BASE + merge proof; [requires.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/requires.json), [worktrees.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/worktrees.json) |
| A1 | PASS | plain36/0/0, register36/0/0; new regression BASE exit1 bằng assertion,0skip |
| A2 | PASS | night/day/warmth đúng khoảng, night near E≥0.95 cả hai tier |
| A3 | FAIL | far T1 ngày0.999151<1.05; các near/T3 còn lại đạt |
| A4 | PASS | rim numbers/checker và ảnh hai tier |
| A5 | FAIL | perf_gate exit0/60valid row; acceptance fountain1.028947>1.02, calls bằngCTL |
| A6 | PASS về0new issues | diag BASE/HEAD1/1, cùng7asset404; traffic invariants0; waterbfs0/0,5đích tới được; syntax/diff0 |
| A7 | FAIL theo điều kiện BASE-identical | 99files hoàn tất;43/45failure khớpBASE;2pinSC07 actualhash khác |
| A8 | PASS | đúngWRITE_SET/hunk/Provides, nguồn bảo vệ nguyên byte, worktrees/tempremoved, report giống nhau |

A0 log `NOIBO_MERGED OPSQFIXF` được phát sau khi xác nhận merge5e96fca3ea8489602f01834fb902f8bb94a6dcc2 là ancestor của BASE và subject đúng; không tuyên bố raw commit log vốn có literal này. [merge-proof.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/merge-proof.log).

Lệnh A1 thực hiện hai chế độ (đều dl900):

```text
node --test tests/opsq_square_ground.test.mjs tests/foot_surface.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/nx142_lm_budget.test.mjs
node --import ./tests/net/register.mjs --test <cùng bốn file>
```

[a1-plain.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/a1-plain.log), [a1-register.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/a1-register.log), [red.tap](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/red.tap), [red.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/red.json). Assertions cũ paving1/group2/coping3080/water2920/sourceHash vẫn giữ. Tất cả changed JS/MJS đã node --check, git diff --check sạch. [scope.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/scope.json).

A6: dl900 node tools/diag.mjs trên loopback riêng mỗi root; [diag-comparison.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/diag-comparison.json) ghi cùng bảy404, không có vấn đề gameplay mới. dl900 node tools/waterbfs.mjs cả hai root: [waterbfs-base.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/waterbfs-base.log), [waterbfs-head.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/waterbfs-head.log).

**Scoped regression và BASE replay**

Lệnh --run dùng timeout5400s theo TEST SLOT RULE (thay dl180/2400 của đoạn mẫu ngắn hơn), loader/hook/run-selected chỉ ở E, không sửa selector repo. Giữ slot Mac đến hết async run; TEST_SELECT_WAIT4ms, slot3/6. Hai test mapdata/wave7 có thêm lane plain nên99unique files/101jobs. Browser-driven tests đi qua lane headless mặc định được chọn, không dừng vì giới hạn Node-only của gate riêng.

```text
node --import E/selector-loader.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 19d7764bd48e3b28083b63da239b61a3b8521ed3 --run
TEST_SELECT pass=1014 fail=45 files=99 ms=2023068 skip=6
```

SELECTOR_FULL_SKIPPED tests/fixtures/gfx_gbfxc/command_hashes.json được 53 test dùng (> 40); task forbids full suite; executed 99 direct-consumer/named-regression files with in-memory adapter.

Final JSON qua bản MAC_ATTACH yêu cầu FULL1732/1732 vì golden helper được53test dùng. Chỉ đọc JSON, không thực thi FULL. Runtime adapter chọn direct per-file dependencies/readers của changed non-fixtures + named regressions, loại transitive scanner fan-out656files để tuân≤100. Manifest thực tế99files: [selector-scope.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/selector-scope.json), [selection-per-file.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/selection-per-file.json), [selection.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/selection.json).

Primer host được cập nhật trong job; diff hiện tại chỉ thêm thứ tự graph/source xác định và comment. planRuns nguyên byte, manifest chạy thực tế khớp cả bản attach và bản host cuối; không gán hash audit sau run thành hash đầu run. [selector-source-audit.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/selector-source-audit.json).

45failure/16file:43failure thuộc14file có tên/lỗi/expected/actual khớp BASE sau chuẩn hóa đường dẫn, stack và duration; không xóa hash để tạo kết quả identical. Gồm isolation v2, E10, E3/NX37/road-scope, doson flag, release/pages và registry Bảo Đại; timeout pages cũng replay cùng trên BASE, không nhận là regression mới. [base-comparison.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/base-comparison.json).

Hai failure còn lại trong read-only tests/schools/sc07_integration.test.mjs và sc07r_legacy.test.mjs cùng ghim full-world stripped hash lịch sử1a81bb4f…; BASE thực tế2216e6f1…, HEAD6ff5530f…. Cả hai đã đỏ ở BASE nhưng actual khác nhau nên **không gọi BASE-identical/base-env đã qua gate**. Các block SCHOOLS2011 nguyên byte, hashb9b8cd3e…. Không sửa test/pin ngoài WRITE_SET. [school-pins.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/school-pins.json).

Sáu skip cũ: G23 thiếu attachment, mapdata thiếu bộ OSM (hai lane), hai ca Windows của ops_static, R0_ATTACH chưa bật. Không skip test mới/A1. Không có TEST_SELECT_DARWIN_SKIP trong tập99 này. [selector-skips.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/selector-skips.json).

**Ảnh, vướng gì / tính gì / cần quyết gì**

Đã tự xem bộ ảnh thấp ngày/đêm, rim, aerial và crop đêm. [Chỉ mục10PNG](/Users/macstudio/hp-world-work/jobs-out/OPSQFU/owner/index.md): tráiBASE/phảiHEAD, ghép nguyên pixel với vạch8px, không chỉnh màu/hình học; raw/source hashes trongmanifest. BASE/HEAD shots cuối cùng HUD hidden; số đo BASE/REF sớm vẫn giữ làm đối chứng, không chọn lại baseline để cải thiện ratio.

- Vướng gì: A3farT1, A5fountain và hai full-world pin A7 chưa đáp ứng hợp đồng. Calls bằngCTL chưa đủ để đạt p95. Không biến các gap này thành PASS theo cảm nhận ảnh.
- Tính gì: giữ phiến4.2m, một paving2groups/y2.045m; nền vẫn thấp hơn sidewalk0.205m, Quán Hoa inset core không đổi. Vành border vẫn chủ ý sẫm phẳng, giảm emissive để không có halo; cột/bát trắng cùng basin, không thêm call riêng.
- Cần quyết gì: owner tự duyệt10ảnh và hướng xử lý tiếp cho far-band/p95; pin thế giới SC07 cần một task có phạm vi phù hợp nếu muốn đổi guard. Job này không cấp visual approval hay quyền release.
- Gap phần cứng: **Mac M5 ≠ owner Radeon890M / iPhone LITE — not certified**. Không suy chứng nhận các máy đó từ Metal headless.

**Bài học (không sửa KNOWLEDGE)**

- Gộp cột nâng bbox; coping phải lấy từ vòng tam giác và không phụ thuộc tên bucket.
- Bỏ draw call phụ không bảo đảm p95 đạt2%; đánh giá đủ batch hợp lệ, không retry để chọn số đẹp.
- Near/far phải đo riêng, giữ ROI/ngưỡng khi FAIL; tăng canvas hay độ sẫm không tự bảo đảm far-band rõ hơn.
- Golden dùng commandReference/shared-input; pin toàn file phải giữ rõ actual BASE/HEAD, không chuẩn hóa mất bất đồng.

STATUS: NO-GO: A3 far T1 0.999151 < 1.05; A5 fountain p95 1.028947 > 1.02; A7 hai pin world SC07 không BASE-identical.
