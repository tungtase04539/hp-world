# OPSQFIXF — nền lát quảng trường Nhà hát

A1/A2/A3 đã đạt: checker C1–C8 không còn lỗi ở T3/T1, ngân sách Quán Hoa xanh, nền đêm sáng hơn base và nền ngày không cháy sáng. Bản ứng viên còn một lỗi hash texture thuộc thay đổi F5 nhưng fixture nằm ngoài WRITE_SET; chưa có quyền mở phạm vi. A4 perf còn FAIL: fountain 1,026247× > 1,02×; F7 chưa đủ điều kiện giữ. Không nhận duyệt hình ảnh thay chủ dự án.

## Nguồn và phạm vi

- Base duy nhất cho diff và đo A/B: `e2dc82eab2f449f99f4db4cb5241deb8bb37af49`.
- Nhánh làm việc: `mac/OPSQFIXF`. Lệnh yêu cầu `git merge --no-ff fix/OPSQFIX` trả Already up to date vì ref đó còn ở `d765e7143`. Bản giao thực tế ở `mac/OPSQFIX`, commit `9b3ba12a884aa6012e499892cfe6628ef0f2dfd7`; đã nhận bằng merge `7b2f0b16dba61380d04737b2904f29affe277abc`. Xung đột Quán Hoa giữ API hiện tại `B.lodTier('core')`. Số trước/sau review dùng bản giao này; mọi chỗ nói BASE đều dùng SHA ghim ở trên.
- Commit code sửa: `847266f70794ca95de3c5737f094d1e5e46325b0`.
- SHA-256 ba nguồn sản phẩm world/foot_surface/quanhoa, nối bằng newline: `d77a3e0cf0c1bddc43f0385747c8c5322ae9515a0ffceb67a7bdb6d3a5356b28`.
- Capture/ảnh được lấy khi HEAD là merge trên và source đang dirty; `sourceHash` khớp đúng byte sản phẩm sau sửa. Không nhận `sourceSha` của capture là commit sạch cuối.
- Worktree base detached do job tạo đã kiểm sạch và xóa bằng `git worktree remove`, không force; `base-cleanup.json`.
- Đã đọc CLAUDE.md và KNOWLEDGE về tọa độ, địa hình, LM thủ tục, nền quảng trường và kiểm thử. Bài học ghi trong báo cáo này theo yêu cầu, không sửa KNOWLEDGE.md.
- Chỉ WRITE_SET. `tests/nx142_lm_budget.test.mjs` chỉ đổi số snapshot. `js/mapdata.js`, KNOWLEDGE, Activities, Board host API v1 và fishing/kite split không đổi; các hunk WLAKE/TRSIG được giữ nguyên. [Kiểm nguồn bảo vệ](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/protected-sources.json).
- Incidental: không có. Không sửa `tests/fixtures/gfx_gbfxc/command_hashes.json`; patch một dòng được chuẩn bị riêng tại [F5_snapshot_only.patch](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/F5_snapshot_only.patch). Đây là hash recipe, không thuộc ngoại lệ census do file mới tồn tại.

## F1–F7: trước và sau

| Finding | Trước review | Sau sửa / bằng chứng |
| --- | --- | --- |
| F1 | T3: C1=478, C3=104, C5=452, C8=88; T1: 478/104/645/93. Test capture đỏ. | C1–C8 đều 0 cả hai tier; checker exit 0. Biên NW được sửa trong hình học; bậc Opera 2,300 m giữ đúng danh tính và cao độ; đáy FrontSide không nhìn thấy không tính là mặt chồng. C5 dùng khóa nguồn trước khi merge, chuẩn hóa band/tier. Synthetic vẫn bắt mặt bảo tồn bị thay/đổi cao độ và overlap mới. |
| F2 | Bỏ quad Quán Hoa giảm hai tam giác/tier, snapshot tổng còn số cũ. | Snapshot hiện tại theo base mới: 296669→296667 (T3), 128614→128612 (T1). Hai test NX142 đạt. Các số 281874/125141 và hai assertion lệch một trong review thuộc phiên bản cũ, không còn ở test hiện tại; không sửa logic hoặc số không sai. Quán Hoa 6832→6830 / 3846→3844 tris, calls 6→6 ở cả tier. |
| F3 | Night after/base 0,849 / 0,850. | Emissive map dùng chung sqTex, màu 0x505452, intensity 2,0; border cùng recipe nhân màu sẫm. T3/T1 night 1,220393 / 1,221893; day 0,913170 / 0,917327. Một mesh, hai nhóm vật liệu. |
| F4 | Selector rộng 711 file chưa hoàn tất, regression snapshot đỏ. | Scoped selector thực chạy 87 file, hoàn tất; chín regression bắt buộc và LM liên quan nằm trong manifest. Không chạy full suite/lựa chọn rộng. 63 failure kế thừa được replay trên base; một failure hash F5 còn thuộc bản sửa. |
| F5 | Nền #b9bcb9 nhạt, joint .42/2 px; lưới khó đọc xa. | #a4a8a6, mỗi slab ±6%, joint .55/3 px, anisotropy 8 ở TIER≥2. Atlas 4×4 trên 16,8 m tạo phiến 4,2 m thật. Ảnh aerial/low_a cho thấy joint và sắc xám. Regression recipe mới đỏ trên base bằng assertion rồi xanh sau sửa. Golden hash GBFXc ngoài WRITE_SET còn đỏ, không gán thành base/env. |
| F6 | Góc thấp quanh hồ bị nghi lộ đất URB hoặc mip blur. | Sáu ray dọc quanh hồ đều có mặt trên cùng `lm_opera_square_paving / opera_plaza_stone`, y=2045 mm ở cả tier. Không có đất lộ tại các điểm đo; không cần nới vòng vào vùng hồ. Anisotropy, joint và tone slab xử lý độ mờ; low_a đọc thành phiến xám. |
| F7 | Basin/nước 16 cạnh, thiếu footing/bát; jet thấp. | Basin/nước 32 cạnh; footing sẫm, stem và hai bát trắng gộp trong một mesh màu đỉnh, thêm đúng một call ở fountain/aerial và 0 ở square. Jet cao 5,2 m, dùng updater cũ. Chỉ đủ điều kiện giữ khi perf cuối đạt A4; xem kết quả dưới. |

Vòng frozen, simple, CCW: **11 đỉnh, 20.340,95 m²**, dưới 24.000 m²:

```json
[[-32,-13],[29,-13],[43,28],[47,40],[65,58],[80,140],[20,156],[-47,169],[-64.9,85],[-64.9,30],[-64.9,6]]
```

Đã sửa biên thật thay vì chỉ nới checker: NW hết free edge; đoạn NE nằm dưới đường. Không kéo x tới −66 vì sẽ tạo overlap mới cách ground_lake 5 mm. Vẫn một `lm_opera_square_paving`, hai material groups, y=2,045 m, world UV, `_noCast`, receiveShadow và polygonOffset(1,1). Quán Hoa còn đúng một quad core PY=0,065; nước 2,920 m < coping 3,080 m, collider r5,5 không đổi. Toàn mảng FOUNT nguyên byte với base ghim (SHA-256 `626de15390c5e540b468a66b1b7b8f73a409f177356c4bd7fb347be60b799f08`). Không thêm updater hoặc texture trên 256².

Checker so mặt bảo tồn theo khóa mesh chuẩn + material + cao độ sai số 2 mm. 41 cặp overlap đường/ground đã có trên base được đếm riêng; overlap mới vẫn FAIL. Không miễn dirt hoặc granite cũ khỏi coverage. Probe giữ metadata nguồn trước `freezeStatic`, xét mặt nhìn thấy đúng hướng, giữ CPU arrays cho QA và lấy ray scene thật. 32.661 mẫu/tier; 9.217 mẫu đủ điều kiện so T1/T3 có **0 sai khác material/cao độ**; thiếu buffer `[]`. JSON sau T3/T1 lần lượt 106.998 / 106.180 byte, dưới 700 KB. [Checker](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/checker-final.json), [exit 0](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/checker-exit0.json), [facts](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/facts-final.json).

Sáu điểm F6: (−10,112), (−10,125), (0,136), (10,126), (17,134), (15,140). Mọi ray gặp stone ở 2,045 m; kết luận giới hạn ở những điểm này và census 1 m, không nhận khảo sát liên tục mọi pixel.

## Kiểm thử và selector

| Gate | Kết quả | Bằng chứng trong E |
| --- | --- | --- |
| A0 base contracts | 16/16 PASS | `requires.json`, đúng base ghim. |
| Fails on base | PASS chứng minh đỏ bằng assertion | `regression-red.log`: ba hồi quy mới đỏ trên bản giao; `regression-pinned-base-red.log`: recipe test đỏ trên nguồn base ghim, không phải SyntaxError/missing import/skip. |
| A1 plain Node | 11 pass / 0 fail / 0 skip | `a1-plain.log`, opsq + foot_surface. |
| A1 với register | 11 / 0 / 0 | `a1-register.log`. |
| A1 checker | T3/T1 exit 0; C1–C8=0 | `checker-exit0.json`, `after_t3.check.json`, `after_t1.check.json`. |
| A2 NX142 | 2 / 0 / 0 | `nx142-final.log`. |
| A2 lm_check quanhoa | PASS, tris giảm 2/tier, calls không tăng | `lm-base.json`, `lm-after.json`, các log tương ứng. |
| A3 day/night | PASS cả T3/T1 | `night-brightness.json`, `native-final-brightness.log`. |
| A4 selector | Đã chạy hết scoped set; phân loại bên dưới | `selector-run.log`, `selector-scope.json`, `selected-files.txt`, `base-summary.json`. |
| Water BFS | BASE/final cùng PASS | `waterbfs-base.log`, `waterbfs-after.log`. |
| A5 ảnh | Đúng 4 ảnh GPU, một lần tự xem | `owner/index.md`, `owner/manifest.json`. |
| A6 syntax/scope | PASS | 7 JS/MJS đổi so base đều `node --check` exit 0: `syntax.json`; `git diff --check` sạch; file/hunk trong WRITE_SET. |

Lệnh selector thực tế (có timeout, TMPDIR riêng trong E):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base e2dc82eab2f449f99f4db4cb5241deb8bb37af49 --files-from /Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/selector-targets.txt --run
TEST_SELECT pass=991 fail=64 files=87 ms=877549 skip=10
```

35 target trong manifest gồm OPSQ/foot/NX142, bảy regression gốc và LM liên quan/symbol/caller; selector mở rộng thành 87 file. Các file có code browser được chạy bằng lane mặc định do selector quy định; không bật thêm GPU lane hay chụp ảnh ngoài bốn ảnh. Các harness browser ở tập này dùng fixture/adapter khi chạy plain Node. Mười skip kế thừa là R0_OV/R0_ATTACH chưa bật và thiếu Python+Pillow; không skip test mới của job.

**SELECTOR_FULL_SKIPPED:** lựa chọn JSON từ toàn diff yêu cầu FULL 1713/1713 vì fixture OPSQ được hơn 40 test dùng. User cấm full và cấm selector rộng 711 file, nên chỉ thực thi scoped set trên. Lựa chọn 719 file chỉ được đọc JSON, chưa từng chạy; không có stray `--run` ngoài lệnh đã chặn FULL và kiểm selected≤100.

**base/env:** 15 file đỏ cũ được replay trên E/base đúng SHA ghim. 61 leaf failure footer khớp nội dung lỗi sau chuẩn hóa đường dẫn/thời gian và số dòng world.js bị dịch; hai failed parent containers NX20/NX21 cũng đỏ trên base: tổng **63/64 failure**. Gồm E10/NX225 thiếu contract TXP2c, FIX2FU/NX79/NX86/NX75 phụ thuộc Linux `/proc`, G5b khác số thực rất nhỏ trên Mac, G3a/G3c/G4D/NX07/NX21 graph/DDL cũ, Pages source-context cũ và LM Bao Dai đang hiện trong registry. Không sửa các test này. [So sánh đầy đủ](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/base-comparison.json), [tổng hợp](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/base-summary.json). Lượt Pages smoke timeout 75 s không dùng để phân loại; replay đầy đủ sau đó hoàn tất.

**Failure của bản sửa:** `tests/gfx_gbfxc_rng.test.mjs` ghim lệnh painter trước F5. Test này xanh trên base, đỏ sau với hash mới `8c20bf6959873edf2f63855c2b403396272b62efaeb9ca5e11aff921e3b29395`. Các kiểm RNG độc lập/không dùng Math.random vẫn đạt. Cần đổi đúng một hash `opera square stone` trong fixture ngoài WRITE_SET; patch cụ thể đã gửi để xin mở phạm vi nhưng chưa có trả lời. Không sửa assertion, không giả nhãn census, không coi hết thời gian chờ là đồng ý.

FIX2FU trên Mac ném lỗi `/proc` rồi giữ timer: selector phải dừng riêng test worker đã xác minh ancestry/cwd về shell và log của chính phiên; [proof](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/selector-fixture-stop.json). Timeout base dùng cùng kiểm quyền sở hữu trước từng signal trong `deadline-ownership.jsonl`. Không signal tiến trình job khác. Không kill theo tên/cổng. Lần kiểm pages đã thấy worker kết thúc nên không signal PID nào (`selector-pages-stop.json` là `[]`).

## Độ sáng, ảnh và hiệu năng

Native arm64 / Node 24.22.2. Tất cả capture, đo luma, ảnh và perf dùng gpulock, ANGLE Metal, GPU thật: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. `__hp.tier` được assert là 3 hoặc 1 đúng lane. Không dùng D3D11/SwiftShader để nhận kết quả GPU. Chưa chứng nhận Radeon 890M hoặc iPhone thật.

Luma là median năm frame đọc `WebGL readPixels` từ framebuffer cuối; Y mã sRGB = .2126R+.7152G+.0722B; ROI x200,y530,w800,h180, cùng seed/camera/giờ/thời tiết/traffic frozen giữa base ghim và sau. Không tạo screenshot base. Bảy resource 404 đã có trên cả hai phía, không có JS exception mới; không tải asset để che thiếu đầu vào.

| __hp.tier | Giờ | Y base | Y sau | Sau/base | Ngưỡng |
| --- | ---: | ---: | ---: | ---: | --- |
| 3 | 12 | 213,170359 | 194,660707 | 0,913170 | ≤1,10 PASS |
| 3 | 21 | 85,508052 | 104,353440 | 1,220393 | ≥1,00 PASS |
| 1 | 12 | 214,757009 | 197,002462 | 0,917327 | ≤1,10 PASS |
| 1 | 21 | 86,760905 | 106,012560 | 1,221893 | ≥1,00 PASS |

[Chỉ mục ảnh](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/owner/index.md): aerial plaza day T3 cho vùng nền liên tục/lưới phiến; low_a day T3 (x17 z112, dist14, pitch−0,18) cho sắc xám và joint; night fountain crop T3 và T1 cho cùng mặt đá ở đêm. Có toast hướng dẫn sẵn ở góc; ROI đo nền không bị che. Đã dùng đúng bốn lần chụp, không có lượt retake sau tự xem. T1 có aliasing cao hơn T3. Phê duyệt mỹ thuật vẫn thuộc owner.

A4 perf **FAIL**: 5 cặp ABBA, 20 boot × 3 view = **60 row**, tất cả hardware-valid và `__hp.tier=1`. Dùng median mười lượt A và mười lượt B mỗi view; ngưỡng vòng sửa là ≤1,02, không dùng ngưỡng cũ 1,05.

| View T1 | p95 A ms | p95 B ms | B/A | Calls A→B | Kết quả |
| --- | ---: | ---: | ---: | ---: | --- |
| square | 20,300 | 20,150 | 0,992611 | 466→466 | PASS |
| fountain | 19,050 | 19,550 | **1,026247** | 239→240 | **FAIL** |
| aerial | 19,200 | 19,100 | 0,994792 | 168→169 | PASS |

Số call thêm là mesh footing/stem/hai bát của F7, chỉ +1 trong giới hạn ngoại lệ được nêu; phần thời gian fountain vẫn vượt 2%. **F7 chưa đủ điều kiện giữ/merge theo điều kiện perf của đặc tả.** Code/ảnh đang là ứng viên có F7, không nhận đó là tính năng đã nghiệm thu. Không suy nguyên nhân từ jitter host hoặc dùng GPU p95 thay frame p95 để biến FAIL thành PASS.

Đã công bố trước việc lấy thêm đúng 5 cặp và đánh giá toàn bộ 10 cặp, không chọn lượt tốt hơn. Tuy nhiên cả các thử bổ sung đều có **0 frame mới**: lease bận; wrapper qua tiến trình con không reenter lease và đã dừng đúng PID sở hữu; thử trong cùng tiến trình chờ tối đa **600 s** rồi báo ba slot GPU toàn host đều bận. Không đọc owner.json, gỡ khóa hay signal job khác. Vì không đủ batch bổ sung, **không có kết luận 10 cặp/120 row**; giữ nguyên FAIL từ 60 row đã đo. [CSV](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/perf_t1/perf.csv), [verdict cuối](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/perf-verdict-final.json), [lease timeout](/Users/macstudio/hp-world-work/jobs-out/OPSQFIXF/perf-confirm-inprocess.log).

## Vướng gì / tính gì / cần quyết gì

- **Vướng gì:** còn golden hash GBFXc do F5 thay recipe, nằm ngoài WRITE_SET và chưa được mở quyền; A4 fountain vượt ngưỡng, F7 chưa đạt điều kiện giữ. Kết quả perf được giữ nguyên theo số đo ở trên, không suy PASS từ ảnh hoặc từ các lỗi base/env.
- **Tính gì:** mặt quảng trường vẫn thấp hơn đỉnh sidewalk 0,205 m; Quán Hoa giữ inset đỏ/xám cao hơn granite 0,020 m; pattern sidewalk mỗi phố vẫn theo dữ liệu có sẵn. Đổi màu ngày và bù sáng đêm được đo cùng một bản source, không chốt hai nhánh hình ảnh khác nhau.
- **Cần quyết gì:** cấp phạm vi đúng một dòng fixture hash nếu muốn đóng regression F5; chủ dự án tự duyệt bốn ảnh. Chưa có owner approval, không push/deploy/release hoặc cài/tải thêm bất cứ thứ gì.

## Bài học OPSQFIXF (2026-11-13)

Checker bảo tồn cần dùng danh tính nguồn trước tier merge và cùng quy tắc mặt nhìn thấy với renderer; baseline không được dùng để miễn dirt hoặc overlap mới. Chốt UV theo kích thước atlas × số slab để 4,2 m không thành 1,05 m. Phải đối chiếu command-hash recipe trước khi khóa WRITE_SET cho sửa mỹ thuật. Kiểm FULL trên JSON trước khi chạy selector; trên Mac so lỗi đúng base ghim và chỉ dọn PID thuộc phiên. Ảnh, đo sáng và số đo hiệu năng có mục đích khác nhau; giữ nguyên bằng chứng FAIL và phạm vi chưa được cấp.

STATUS: NO-GO: hash F5 ngoài WRITE_SET còn đỏ; A4 fountain 1,026247× > 1,02×, F7 chưa đủ điều kiện giữ.
