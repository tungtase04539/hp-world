# OPSQFUF — mạch lát và hiệu năng đạt; màu thân cột còn chưa đạt

Đã giữ atlas 512², giảm bể/cột còn 688 tam giác và hoàn tất các gate kỹ thuật A0–A8. **Finding 3 chưa đóng**: thân dưới bát vẫn sẫm ở T3, mức normal mạnh hơn làm tăng đốm/bóng. Không nhận GO hoặc phê duyệt mỹ thuật thay chủ dự án. Các lỗi base/env và hai pin SC07 không phải lý do NO-GO.

**Nguồn và phạm vi**

- Base ghim trước merge / BASEWT / diff target: `75f0fc4ca5a67f7bfd26a203d40632ef78b805e2`. REF độ sáng: `e2dc82eab2f449f99f4db4cb5241deb8bb37af49`. Không dùng local noibo.
- `git merge --no-ff fix/OPSQFU` trả Already up to date: ref đó còn ở `19d7764bd48e3b28083b63da239b61a3b8521ed3`. Bản giao thật là `mac/OPSQFU` tại `36835085f`; đã merge no-ff vào nhánh riêng `mac/OPSQFUF`. **BASE pre-fix ngay sau merge, trước sửa: `b7f3df204fa2efb74a2d2f2b419ea8ec2e16bbe8`**; E/prefix giữ nguyên byte bản này cho batch bổ sung và ảnh trước/sau.
- Commit code/fixtures cuối: `30ae3ceb949247ea2fc688b44fc4390c53294c38`. Commit báo cáo là descendant; SHA nhánh cuối ghi ở [final-head.sha](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/final-head.sha). SHA-256 world + foot_surface + quanhoa nối newline: `d16ea80eaaa099ac64feac0f59703bed24d6f466913c1e2ed9f74706f9c2c2eb`.
- CTL = BASEWT trừ đúng block `opera_fountain_jet_stone` 20 dòng. [ctl.patch](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/ctl.patch) có SHA-256 `a8837be5355fa8602e6df3a01feae28d1a04881741c01750a3b73f8db31edf72`. Không bỏ phần khác của bể, jet, updater hoặc paving khỏi CTL.
- Đã đọc CLAUDE.md, các phần KNOWLEDGE tọa độ/địa hình/LM/freezeStatic, docs OPSQFIX/OPSQFIXF, báo cáo OPSQFU và MAC_ATTACH. `phaseD/jobs/OPSQFU.md` không có trong checkout; đọc nguyên spec dispatch tại `/Users/macstudio/hp-world-work/macq/jobs/OPSQFU/task.md`. Bài học ghi trong báo cáo này, không sửa KNOWLEDGE.
- Native `darwin/arm64`, Node `v24.22.2`; mọi boot dùng **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**, `__hp.tier=3` hoặc `1` đúng lane. openGame tự giữ gpulock; không bọc CLI lồng, không dùng D3D/SwiftShader, không cài hoặc tải thêm. Mac này không chứng nhận Radeon 890M/iPhone LITE thật.
- Chỉ WRITE_SET, world chỉ giữa sqTex và collider r5,5. Foot_surface, js/lm/**, mapdata, NX142, base_t3, SCHOOLS và toàn bộ jet/updater giữ byte. Fishing/kite, Board host API v1, Activities không đổi. **Incidental: không có.** [scope.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/scope.json) kiểm cả base ghim và pre-fix.

**Finding 1 — paving**

Canvas 256→512 px; joints 4→6 px/alpha 0,7, dải cát xám 10 px/alpha 0,35; speckle 3→6 px để giữ mật độ theo diện tích thế giới. Tone ±6→±7,5%, cùng localRandom seed `0x53515541`, không Math.random. Vẫn 16 slab/atlas 16,8 m, pitch 4,2 m; anisotropy T1=4, TIER≥2=8. Không dùng ngoại lệ anisotropy 2. Emissive vẫn `0x56524c × 1.28`, map=sqTex; border vẫn nhân màu ×0,75, polygonOffset(1,1), một paving/two groups/y2,045 m.

Đã sửa **đúng một row** `opera square stone` ở `tests/gfx_gbfxc_rng.test.mjs`: anchor/call 512/512, rects vẫn 241; **đúng một hash** trong command_hashes.json: `c7b87689…` → `3531adbadc26f2555e50f2d474d9642d3c63a68b7b0a5bc95da1686b84c49884`. Các row/hash khác nguyên byte. Đã recapture after_t1/after_t3 LAST trên source cuối bằng CLI `--check`, không sửa world/foot/quanhoa sau đó.

Độ sáng: năm rendered-frame readPixels medians, encoded-sRGB Y=.2126R+.7152G+.0722B; seed314159, clear/timefreeze, traffic off, HUD hidden, fountain teleport(17,95,−π,.02,.1), ROI x200/y530/w800/h180. Capture lúc source còn dirty trước commit code; sourceSha trong fixture là pre-fix, **sourceHash khớp đúng byte commit code**, không gán sourceSha đó thành commit sạch cuối.

| Tier / giờ | REF Y | BASEWT Y | HEAD Y | HEAD/REF | RGB HEAD/REF |
| --- | ---: | ---: | ---: | ---: | --- |
| T3 / 12 | 213.210 | 195.031 | 188.890 | 0.885935 | 0.865728, 0.888176, 0.927372 |
| T3 / 21 | 85.508 | 104.353 | 88.068 | 1.029936 | 0.977988, 1.037975, 1.116787 |
| T1 / 12 | 214.757 | 197.002 | 191.040 | 0.889564 | 0.870565, 0.891615, 0.928981 |
| T1 / 21 | 86.761 | 106.013 | 89.354 | 1.029891 | 0.978043, 1.038103, 1.114543 |

Night BASEWT/REF vẫn khoảng 1,22, drift so MAC_ATTACH <0,001%, không có drift >3%. Night HEAD (b−r) nhỏ hơn BASEWT ở cả hai tier; emissive không tune lại trong job này. A2 PASS; [brightness.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/brightness.json) chứa luma/RGB đầy đủ.

E = mean absolute Laplacian3×3 tám láng giềng / mean luma, median5. Giữ nguyên low_a teleport(17,112,0,−.18,14); near=65–100% với projected physical basin bbox r5,4/y2..3,08 +10px masked. Cả far mới **60–85%** và far cũ **40–60%** được lưu. Bảng là tỷ lệ với cùng BASEWT; trái mỗi ô là merged pre-fix mới đo, phải là HEAD:

| Tier / giờ | Near: pre-fix → HEAD | Far60–85: pre-fix → HEAD | Far40–60 cũ: pre-fix → HEAD |
| --- | --- | --- | --- |
| T3 / 12 | 1.421590 → 1.489081 | 1.176767 → 1.180880 | 1.000808 → 1.001424 |
| T3 / 21 | 1.272606 → 1.285653 | 1.024767 → 1.022335 | 1.001465 → 0.997403 |
| T1 / 12 | 1.604752 → 1.531304 | 1.464828 → 1.389004 | 1.001414 → 0.987691 |
| T1 / 21 | 1.410749 → 1.346722 | 1.294583 → 1.235429 | 1.002303 → 1.007460 |

A3 theo cửa sổ mới PASS: near T1≥1,15/T3≥0,98; far T1≥1,05/T3≥0,98; night near≥0,95. Cửa sổ cũ T1 vẫn dưới 1,05 và được báo nguyên số, không đổi ngưỡng hoặc che lỗi. [edges.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/edges.json) giữ E tuyệt đối, năm sample và bbox.

**Giới hạn nhìn thật của low_a:** bể che phần lớn khung dưới; cửa sổ 60–85% cũng chứa thành bể, không phải riêng nền lát. Ảnh bắt buộc chỉ cho đọc mạch ở các dải nền hai bên; không coi số tăng trong ROI này tự nó chứng minh mạch lát rõ. Đã bổ sung camera thấp riêng `[17,3.1,95]` nhìn `[17,3.2,115]`, ghi rõ không thay pose/gate bắt buộc, và raycast 128 điểm trong cửa sổ far để xác nhận vật liệu thực:

| Tier / giờ | Near HEAD/BASEWT | Far HEAD/BASEWT | Ray chạm paving BASEWT→HEAD |
| --- | ---: | ---: | --- |
| T3 / 12 | 1.502038 | 1.447563 | 120/128 → 120/128 |
| T3 / 21 | 1.307384 | 1.332628 | 120/128 → 120/128 |
| T1 / 12 | 1.351136 | 1.353915 | 120/128 → 120/128 |
| T1 / 21 | 1.339510 | 1.325002 | 120/128 → 120/128 |

Ở góc bổ sung thấy nền trực tiếp, các đường mạch và hàng phiến phân biệt được ở cả T1/T3, ngày/đêm; phone landscape cũng đọc được hàng mạch và viền bể. [paving-verified.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/paving-verified.json) lưu camera, rays, ảnh và sample. Cảm nhận này không thay quyền duyệt mỹ thuật của chủ dự án. Vành sẫm **r4,6–7 vẫn còn theo thiết kế ngoài phạm vi**; footing nổi cũ đã mất từ merge OPSQFU.

**Finding 2 — bể và perf**

Batch bổ sung đầu tiên trên merged HEAD chưa sửa, chỉ fountain, 5 cặp/20 row, hardware-valid: median p95 CTL `18.400` ms → pre-fix `18.400` ms, B/A=`1.000000`, calls234→234. Không tái hiện 1,028947 cũ trên base hiện tại; không dùng batch này thay A5 cuối. [perf-before-verdict.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/perf-before-verdict.json).

Geometry cuối: stem32→16 sides, outer/coping/inner/bowls32→24 sides, vẫn một geometry trắng gộp tĩnh, không noMerge/dyn hoặc call riêng. Tổng bể **960→688 tris (−28,33%)**. Nước r4,36→4,34 m để không chỉ cách đỉnh tường: `4.4*cos(pi/24)−4.34≈0.02236 m` ở giữa dây cung; bottom/top không đổi. Regression mới kiểm cả khoảng hở mặt đa giác thật.

A5 cuối trên cùng byte commit code, **5 cặp ABBA / 20 boot / 60 row**, 10 A và 10 B mỗi view, mọi row tier1/hardware-valid; median B frame_p95 / median A frame_p95, không dùng GPU p95 thay frame p95. Không retry hoặc chọn batch đẹp:

| View T1 | CTL p95 ms | HEAD p95 ms | B/A | Calls A→B | Gate |
| --- | ---: | ---: | ---: | ---: | --- |
| square | 20.100 | 20.000 | 0.995025 | 466 → 466 | PASS |
| fountain | 19.400 | 19.550 | 1.007732 | 236 → 236 | PASS |
| aerial | 18.650 | 18.800 | 1.008043 | 168 → 168 | PASS |

[perf_t1/perf.csv](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/perf_t1/perf.csv) · [perf-verdict.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/perf-verdict.json). Counts native riêng cùng pose/60 frame: square466→466, fountain237→236, aerial169→168 so BASEWT. Batch một view đầu có calls234; batch ba view cuối thực tế236 ở fountain; chỉ gate bằng A/B trong cùng protocol, không theo số tuyệt đối lịch sử.

Đã kiểm riêng polygonOffset bằng 5 off/on/on/off cặp trong cùng scene fountain T1, 60 frame/window: off p95 `27.550` ms, on `27.400` ms, on/off `0.994555`. Không thấy tăng median ở lượt này; **giữ polygonOffset(1,1)** cho ổn định mặt, không bỏ để đổi số perf. Đây là check bổ sung, không trộn với perf_gate. [polygon-offset.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/polygon-offset.json).

**Finding 3 — FAIL, thân dưới bát vẫn sẫm**

Mức normal nhẹ giữ unit vectors và nY≈0,4106 thay ≈0,0372, cùng white2 `0xfdf6e0`, không thêm call/mesh/updater. Ray scene thật xác nhận stem đã nằm trong bucket `mrg10_0,0` và nhận normal đó. Tuy nhiên ảnh T3 còn sẫm rõ dưới bát; **không nhận đã sửa xong yêu cầu thân trắng tương đồng với bát**.

`pool.receiveShadow=false` ngay lúc dựng bị freezeStatic gán true và bucket mới vẫn receiveShadow=true. Không thay receiveShadow cả bucket vì sẽ đổi bóng các vật thể khác ngoài phạm vi. Đã thử normal0,9/1,25/2 và profile nhiều vòng (QA response overrides, không giữ); các mức mạnh tăng đốm/bóng hoặc đổi dáng mà vẫn không xử lý ổn định màu thân. Giữ mức nhẹ không làm mất static merge, nhưng finding vẫn FAIL. Các ảnh rejected tách khỏi ảnh HEAD; [evidence_notes.md](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/evidence_notes.md) ghi rõ dữ liệu loại.

Minh họa từ PNG fountain crop, mean RGB vùng5×5 tại x318/y190 (không phải phép đo 5-frame A2, không dùng chênh nhỏ này làm chứng minh sửa màu):

| Tier / giờ | Pre-fix RGB | HEAD RGB |
| --- | --- | --- |
| T3 / 12 | 98.84, 104.40, 109.64 | 98.44, 105.12, 111.36 |
| T3 / 21 | 53.28, 48.08, 42.00 | 54.00, 48.96, 43.00 |
| T1 / 12 | 125.00, 132.00, 136.00 | 125.20, 132.20, 139.00 |
| T1 / 21 | 88.00, 78.00, 65.00 | 89.00, 79.00, 67.00 |

Ảnh ngày + đêm cả hai tier có trong [owner/index.md](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/owner/index.md), ba panel BASEWT/pre-fix/HEAD. Chủ dự án tự duyệt; chưa có visual approval.

**A0–A8, regression và vệ sinh phiên**

| Gate | Kết quả | Exit / bằng chứng |
| --- | --- | --- |
| A0 | PASS | 10/10 REQUIRES trên base ghim; OPSQFIXF merge là ancestor, marker NOIBO_MERGED ghi sau kiểm ancestor, không giả là raw git log; [requires.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/requires.json), [worktrees.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/worktrees.json), ctl.patch |
| A1 | PASS | plain38/0/0, register38/0/0, exit0 mỗi chế độ; [a1-plain.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/a1-plain.log), [a1-register.log](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/a1-register.log) |
| New red regression | PASS bằng assertion | Hai ca mới đỏ trên cả base ghim và pre-fix, exit1/0skip, không import/SyntaxError; sau xanh2/0/0; [red.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/red.json), [red-pinned.tap](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/red-pinned.tap), [red-prefix.tap](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/red-prefix.tap) |
| A1 ground | PASS | CLI probe T3/T1 exit0; C1–C8 đều0, missing=[]; [after_t3.check.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/after_t3.check.json), [after_t1.check.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/after_t1.check.json) |
| A2 | PASS | night/day/RGB/warmth và night E_near đúng khoảng; brightness.json/edges.json |
| A3 | PASS số theo spec; giới hạn ROI ghi rõ | Cả hai far windows được báo, ảnh bắt buộc và bổ sung có trong owner; không gán mọi pixel ROI là paving |
| A4 | PASS | Rim geometry/rays và ảnh T3/T1 không thấy nước lòi ngoài/dưới thành hoặc z-fight |
| A5 | PASS | perf_gate exit0,60/60 valid row, ba view≤1,02 và B calls=A; không retry |
| A6 | PASS về0new issues | diag BASEWT/HEAD exit1/1, cùng7resource404 và gameplay invariants0; waterbfs exit0/0, cả5đích tới được; [diag-comparison.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/diag-comparison.json) |
| A7 | PASS theo ngoại lệ job | 100file/102job hoàn tất;38failure thuộc9file BASE-identical,2 SC07 đã được spec miễn trừ; không lỗi mới ngoài miễn trừ |
| A8 | PASS source/hunk/Provides và cleanup | chỉ WRITE_SET;5JS/MJS syntax exit0, diff-check0, protected bytes/sourceHash đúng;4worktree remove không force; [scope.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/scope.json), [cleanup.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/cleanup.json) |
| Finding3 | **FAIL bắt buộc** | Màu thân T3 còn sẫm; không lấy PASS A0–A8 kỹ thuật để đổi finding này thành PASS |

| Tier | waterR m | innerR m | waterBottom / wallBottom m | waterTop / copingTop mm | JSON bytes |
| --- | ---: | ---: | --- | --- | ---: |
| T3 | 4.340000 | 4.399997 | 2.060000 / 2.000000 | 2920 / 3080 | 107414 |
| T1 | 4.340000 | 4.399997 | 2.060000 / 2.000000 | 2920 / 3080 | 106596 |

CopingSource=ring cả hai tier; một paving/2groups, sourceHash khớp, mỗi fixture<700KB. Nước thấp hơn coping160mm; bottom cao hơn wallBottom60mm và paving15mm. Toàn bộ test OPSQ/foot/GBFXc/NX142 không fail/skip.

Lệnh selector thực chạy, timeout6000s (≥90phút), adapter chỉ ở E theo harness gốc:

```text
node --import E/selector-loader.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 75f0fc4ca5a67f7bfd26a203d40632ef78b805e2 --run
TEST_SELECT pass=1023 fail=40 files=100 ms=1841101 skip=6
```

**SELECTOR_FULL_SKIPPED:** fixture command_hashes được55test dùng, selector yêu cầu FULL1743/1743; task cấm full. Hợp direct per-file readers/dependencies + regression gốc là104file: bốn file A1 chạy riêng cả plain/register, 100file còn lại qua selector, không cắt file được chọn để lấy số đẹp. Lần guard104>100 đầu dừng trước khi mở bất kỳ test; sau đó tách A1 như trên. Không sửa primer hoặc tools/source_text_context/pre_c2c_content/build_pages. [selector-scope.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/selector-scope.json), [selection-per-file.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/selection-per-file.json) giữ toàn manifest và preloads. Các test browser được chạy qua lane headless/adapter mặc định khi selector chọn; không loại vì có browser code.

Chờ test slot184459ms, không dùng việc chờ làm lý do NO-GO. Sáu skip kế thừa: mapdata thiếu input hai lane, R0_ATTACH chưa bật, G23 thiếu attachment, hai ca Windows ops_static. Không có TEST_SELECT_DARWIN_SKIP trong tập này. [selector-skips.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/selector-skips.json).

**base/env:** doson_flagoff, E10 census, E3 buildings, NX37 road scope(28), CD12c mapdata scope(2), I1e /proc, Pages build_pages(2), glb_parts timeout và LM Bảo Đại: tổng38failure/9file giống base sau chuẩn hóa path/stack/time; không bỏ hash để so. BASE build_pages ban đầu chạm timeout300s; replay900s hoàn tất339s,32pass/2fail khớp HEAD. Dòng TEST_SELECT vẫn giữ nguyên kết quả HEAD ban đầu. [base-comparison.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/base-comparison.json) và [regression-summary.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/regression-summary.json).

SC07/SC07R cùng pin expected `1a81bb4f…`; actual BASEWT `2216e6f1…`, HEAD `254657c6…`: **không BASE-identical**, giữ nguyên số/hashes và phân loại ngoại lệ rõ theo job, không sửa hai pin. [school-pins.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/school-pins.json).

Ảnh owner:12PNG, có low_a ngày/đêm, fountain ngày/đêm, rim hai tier; aerial BASEWT/HEAD; phone landscape844×390/DPR2, `__hp.tier=1`, drawing buffer844×390. PNG từng phone panel1688×780. Low_a gốc bị bể che; góc phone bổ sung thấy nền và cận rim dùng để ghi readability, HUD/coach được ẩn trong QA. [owner/index.md](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/owner/index.md), [owner/manifest.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/owner/manifest.json), [phone-paving.json](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/phone-paving.json).

**Ngoại lệ thao tác cần ghi:** các lượt waterbfs đầu dùng debugDir mặc định là TMPDIR chung bên ngoài E. Đã chạy lại BASEWT/HEAD với HPW_DEBUG_DIR trong E; không xóa hoặc dọn file tạm chung. Đây là lỗi thao tác của job, không gán thành base/env hoặc tuyên bố mọi lần ghi đều nằm trong E. Timeout I1e chỉ signal các PID đã xác minh ancestry/cwd trong worktree/E; bằng chứng [deadline-ownership.jsonl](/Users/macstudio/hp-world-work/jobs-out/OPSQFUF/deadline-ownership.jsonl). Không kill theo tên/cổng, không signal job khác, không đọc auth homes/credentials, không sudo, không push/deploy/release/installs/network fetch/new product assets hoặc child agents.

**Vướng gì / tính gì / cần quyết gì**

- Vướng gì: finding3 còn FAIL dù A1/A2/A3/A4/A5 đã qua. Pose low_a làm ROI far mới không thuần paving; có ảnh/ray góc bổ sung để owner không phải suy độ đọc mạch từ thành bể. Lỗi thao tác debugDir ban đầu được giữ trong self-review.
- Tính gì: phiến4,2m/atlas16,8m; một nền2groups/y2,045m, thấp hơn sidewalk0,205m; Quán Hoa inset2,065m không đổi. Nước r4,34 giữ hở cả dây cung tường24cạnh. Vành tối r4,6–7 ngoài phạm vi vẫn nguyên thiết kế.
- Cần quyết gì: chủ dự án duyệt ảnh, đặc biệt thân dưới bát. Chưa có cơ sở nhận màu thân đã đạt; việc tắt receiveShadow phải xử lý đúng semantics static bucket và calls, không chỉ gán false trước freeze. Không đề nghị merge/phát hành từ vòng này.

Bài học: kiểm ray vật liệu trong ROI trước khi dùng edge score làm bằng chứng mạch đá; lưu cả cửa sổ cũ/mới. Radius đỉnh đa giác không phải khoảng cách tới giữa mặt tường. Normal được giữ qua merge nhưng bóng/shading vẫn có thể làm mất hiệu quả màu; ảnh thật quyết định phần nghệ thuật. Đặt TMPDIR/HPW_DEBUG_DIR theo E ngay trước mọi gate.

STATUS: NO-GO: finding 3 chưa đạt — thân dưới bát ở T3 vẫn sẫm.
