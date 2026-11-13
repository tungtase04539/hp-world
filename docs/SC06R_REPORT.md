# SC06R — schools2011: draw calls T3 và bộ nhớ T1

BASE: `720405dcc03f2f31f18b38c364e31d0cf578c870`. Nhánh: `mac/SC06R`. Bắt đầu 2026-11-13 13:25:58 UTC. Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/SC06R`. Native macOS arm64 / Node v24.22.2. Mã tính năng đóng băng lúc `2026-11-13T13:53:05.127574+00:00` (T+27, trước T+95).

Đổi bốn file runtime/library trong WRITE_SET, thêm một test và báo cáo này. Không đổi world.js, gfx, nội dung, cờ mặc định hay assertion thư viện hiện có. Không push/deploy/cài dependency. Incidental: không có.

## Attribution và thay đổi

Attribution BASE hoàn tất `2026-11-13T13:47:05.106Z`, trước chỉnh sản phẩm và trước T+45. A là checkout mặc định OFF; B là mirror chỉ chép và đổi SCHOOLS_DEFAULT=true. Mỗi view lấy ba frame sau settle qua openGame/GPU lease. Probe ghi tên/đường dẫn, material name/type, group index, pass, castShadow và subsystem. Prefix chẩn đoán ghi stack của add() mà không sửa main.js. C bỏ riêng vòng claim/collider/lmSolid/lmMasses của index.js trong response phục vụ chẩn đoán; B−C rỗng ở cả ba view.

| View | BASE S main/shadow | FINAL S main/shadow | I dương | W dương main/shadow | Tổng delta B−A BASE → FINAL |
|---|---|---|---:|---|---|
| sc_cluster | 10/7 | 10/0 | 0 | 0/1 | +16 → +9 |
| sc_thpt | 10/7 | 10/0 | 0 | 0/1 | +16 → +9 |
| sc_voc | 10/7 | 10/0 | 0 | 0/0 | +16 → +9 |

Bảy caster S tồn tại trước stream bị world.freezeStatic tại `js/world.js:22440` bật lại bóng. index.js đặt castShadow=false rõ ràng và tái áp trước render mỗi tick; root có gfxSys=landmarks. Ba detail mesh xuất hiện sau freeze vốn không đổ bóng. Mười tên S đều nằm trong ledger test. Không có draw I dương nên giữ nguyên byte vòng đăng ký đầu vào, khoảng trống đỗ xe và hành lang SC07R.

W là tsBox của tháp ts_thapdo tại `js/world.js:8667`, caller `:9218`, thành draw vô danh khi static batching thay đổi sau SC07R; còn một shadow tại cluster/THPT. Không sửa W. Các dòng W âm là building/props bị loại bởi tích hợp và không được tính là tối ưu riêng của hộp này. `foreign_calls.json` giữ object, view/pass và đề xuất cho owner world.js. Các probe ban đầu có lỗi chỉ số tham số material đã được lưu riêng; bộ pre-edit cuối và final đều có material fields đúng.

Số BASE ở đây được đo lại trên SHA ghim sau SC07R; không dùng lại số của SC08 trên b3742d12b để suy kết quả hộp này.

Facade T1 dùng layout 512×384 gồm đủ 12 cell; tex.js là nguồn cell chung cho canvas, builder và shader. Biển runtime T1 cấp bốn slot 512×64 trên trang 512×256, với shader rects/LRU theo số slot. signProfile và SIGN_SLOTS=8 mặc định giữ nguyên; facade mặc định T1 vẫn 512×512 có mips. Decor/cờ giữ toàn bộ mips. Chiều cao slot, minPx=0,24·slotH và giới hạn ink 0,76·slotH không đổi.

## Ledger Node tại full residency

Các fixture có đủ K trường ở near, decor ON và cờ ON. BASE mô phỏng đúng lần freeze chung trước tick; số tris dưới đây là main-pass stats, còn A6/A7 đo pass renderer thật.

| Tier | K | Calls BASE main/shadow → FINAL | Tris main BASE → FINAL | Texture BASE → FINAL MiB |
|---|---:|---|---|---|
| T0 | 3 | 6/0 → 6/0 | 402 → 402 | 1.84375 → 1.84375 |
| T1 | 4 | 8/0 → 8/0 | 1532 → 1532 | 2.53125 → 1.697917 |
| T2 | 6 | 10/7 → 10/0 | 9698 → 9698 | 10.0625 → 10.0625 |
| T3 | 8 | 10/7 → 10/0 | 36616 → 36616 | 10.0625 → 10.0625 |

T1 runtime: facade 1,0 + signs 0,5 + caption 0,166666667 + bunting 0,010416667 + cloth 0,020833333 = 1,697916667 MiB. Chỉ signs không mips như mặc định trước; các texture còn lại giữ mips. T0/T2/T3 không tăng texture. Từng hàng `{name,w,h,mips,MiB}`, từng object/material/main/shadow và tổng ở E/budget.json.

| Object lmp_school_* | T0 main | T1 main | T2/T3 main | FINAL shadow |
|---|---:|---:|---:|---:|
| massing | 1 | 1 | 1 | 0 |
| roof | 0 | 1 | 1 | 0 |
| detail_solid | 1 | 1 | 1 | 0 |
| detail_ground, detail_foliage (mỗi object) | 0 | 0 | 1 | 0 |
| signs, flag_pole, decor_banner, decor_bunting (mỗi object) | 1 | 1 | 1 | 0 |
| flag_cloth | 0 | 1 | 1 | 0 |

§1.4 cho texture T1 ≤3 MiB, nhưng áp dụng G7 nghiêm hơn: texture+geometry+RT B−A ≤2 MiB. Test mới áp thêm texture trường ≤1,80 MiB. Không hạ pixel chữ hoặc bỏ mips để đạt giới hạn.

## GPU G7 và shares

Danh tính __hp.tier/GPU nguyên văn chỉ ở E/attrib_*_boots.json, E/perf_t*/perf.csv và E/gpu-identities.json; báo cáo dùng GPU_NATIVE_1. T1 dùng profile T2M. Từng tier cần 60 row, năm cặp ABBA/view, 0 invalid row. Trần frame/calls/tris/memory lần lượt T3=0,3 ms/10/69040/8 MiB, T1=0,6/8/20760/2, T2=0,3/10/44400/8.

| Tier | View | Pairs | Δ frame p95 ms | Δ calls total | Δ tris | Δ tex+geo+rt MiB | Numeric result |
|---|---|---:|---:|---:|---:|---:|---|
| T3 | sc_cluster | 5 | 0.05 | 9 | -16330 | -6.641271 | PASS |
| T3 | sc_thpt | 5 | 0 | 9 | -69978 | -6.641271 | PASS |
| T3 | sc_voc | 5 | -0.05 | 9 | -31100 | -3.894704 | PASS |
| T1 | sc_cluster | 5 | 0.05 | 5 | -1919 | 1.662255 | PASS |
| T1 | sc_thpt | 5 | 0 | 4 | -15455 | 1.655801 | PASS |
| T1 | sc_voc | 5 | -0.2 | 6 | -12894 | 1.641667 | PASS |
| T2 | sc_cluster | 5 | 0.15 | 9 | -2527 | -1.991673 | PASS |
| T2 | sc_thpt | 5 | 0.05 | 9 | -25073 | -1.789944 | PASS |
| T2 | sc_voc | 5 | -0.05 | 9 | -11191 | -1.918946 | PASS |

Lệnh T3 gốc dừng ở 51 row vì timeout GPU lease trước boot 17. Một lần chạy lại từ đầu chỉ được 45 row trước cutoff và được lưu riêng tại retry-incomplete.csv; không dùng các row đó để tính kết quả cuối. Dataset T3 cuối giữ nguyên 51 row gốc, rồi đo bổ sung đúng B17, B18, A19 qua cùng openGame/lease và thuật toán gốc, đủ 60 row/5 cặp, không thay thế row nào. Có khoảng chờ dài và các lượt T1/T2 xen giữa cặp cuối; đây là giới hạn phương pháp phải được reviewer cân nhắc, không phải một lượt T3 mới liên tục. original-completion.json, perf-native-complete.mjs và các CSV gốc giữ dấu vết. Lệnh gốc exit 1; bổ sung exit 0; các ngưỡng numeric đều PASS.

| Tier | Shares ON calls/tris | GPU hợp lệ | Kết quả |
|---|---|---|---|
| T3 | callsTotal=10/65, trisTotal=9297/600000 | True | PASS |
| T1 | callsTotal=8/26, trisTotal=2201/180000 | True | PASS |
| T2 | callsTotal=10/50, trisTotal=5837/400000 | True | PASS |

Mọi pair raw được giữ nguyên. Trần được áp cho paired median theo spec; T3 vẫn có pair cluster +1,4 ms và +11,681332 MiB, nên cần đọc cả độ dao động và khoảng gián đoạn đã nêu.

Chỉ numeric shares ON đạt thật mới tính PASS; không đổi nhãn FAIL thành inherited PASS. Raw tour có thể exit 1 vì asset localhost thiếu; các giá trị shares và lỗi raw được lưu tách biệt, không xóa.

## A0–A8 và test

| Gate | Kết quả/chứng cứ |
|---|---|
| A0 | 20/20 source/history admission; requires.json, dependency.txt. SC07R merge bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99 là ancestor. Không đọc final_gate.log. |
| A1 | Census trước sửa: census.txt, census-classified.md. Không cần sửa consumer ngoài WRITE_SET. |
| A2 | BASE final test: {'tests': 13, 'pass': 4, 'fail': 9, 'cancelled': 0, 'skipped': 0, 'todo': 0}. First assertion là MiB; Number thực in 2.5312499999999996 (danh nghĩa 2,53125). Final/repeat/plain: {'tests': 13, 'pass': 13, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}/{'tests': 13, 'pass': 13, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}/{'tests': 13, 'pass': 13, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}; ledger hai lượt bằng nhau. |
| A3 | Mandatory regression cuối: {'tests': 205, 'pass': 205, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}; i18n/brand exit 0. pre_c2c exit 1 trên cả BASE/final: 682/682 lỗi giống nguyên danh sách, 0 lỗi schools. |
| A4 | Full K ledgers/caps/shadow ownership, UV mọi facade/yard vertex trên đủ level và dữ liệu thật, longest-name pixels, default contracts và disposal đều ở test/JSON. |
| A5 | diag final exit=1; BASE diag exit=1; parity=True. water exit=0. |
| A6 | BASE trước sửa, final sau freeze: mỗi phía ba view × ba frame native; S 10/7→10/0, I=0, W tách riêng. |
| A7 | Numeric overall g7Pass=True; mọi tier/view phải đủ pair, GPU và shares. Raw exits ở native-run.json/gpu-followup.json/original-completion.json; T3 tiếp tục dataset gốc như giới hạn nêu trên. |
| A8 | Scope/provides/freeze: True; source chỉ bốn JS, một test và một report. |

Selector quyết định 525/1706 file, full=false; common primer và MAC_ATTACH có cùng SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. Không chạy full suite. 238 file server chạy qua runTests gốc trong nền; lệnh --base/--run đầy đủ chạy sau GPU, kết thúc mọi nhóm ngoài server rồi bị dừng lúc 16:10:34 UTC trong đoạn server trùng. Không có dòng TEST_SELECT tổng của lệnh đó. Hợp các nhóm đã hoàn tất phủ đủ 525 file được chọn. Cả hai dùng concurrency=1. Browser được chọn chạy headless; test mới và gates Node riêng không mở browser. Worker quá 240 giây giữ FAIL/cancelled và được dọn chỉ với PID đăng ký tại khởi tạo, ancestry/cwd hiện tại. Không đổi assertion. Các file base/env, failures và phạm vi hợp thực tế ở failure-classification.json.

Các dòng TEST_SELECT thực, không cộng hoặc bịa tổng của một prefix bị ngắt:

server subset:
```text
TEST_SELECT pass=2012 fail=5 files=238 ms=3224201 skip=4
```

full selected invocation (wrapper):
```text
TEST_SELECT_INCOMPLETE
```

G17b DOM: BASE đầu đạt; BASE lặp lỗi 390 px day/1280 day/1280 night, final lặp lỗi cả bốn viewport/theme. Selected run lỗi 390 px night chưa có cùng ca BASE đỏ nên giữ unresolved, không miễn trừ chỉ vì file không đổi. Source club/CSS ngoài WRITE_SET. dom-controls.json và các log giữ toàn bộ lượt.

NX140 clean có lượt BASE đạt và lượt đối chứng lặp lại lỗi child-rss-ceiling giống selected run; giữ cả hai kết quả, không gọi lỗi này là deterministic. Đối chứng DOM G17b chạy headless sau khi selector vào nhóm server để giữ browser tuần tự.

Đối chứng lỗi dùng worktree detached BASE ghim; base-control-results.json và base-control-*.log giữ nguyên failure. Chỉ lỗi giống BASE mới gắn base/env hoặc inherited; không coi chúng là lỗi source hộp này. Phân loại lỗi hoàn tất: False; unique coverage=525/525; required CLI complete=False.

## Sự cố host và giới hạn

Timeout helper do hộp này viết ban đầu cho phép ownership đã ghi trước đó tại SIGKILL; không có bằng chứng ancestry hiện tại tại tín hiệu đó. Một phiên bản sửa giữa chừng còn lỗi lsof khi gặp zombie và để lại parent/worker dừng. Audit 14:37 UTC thấy PID 97724 (PPID 1) và 97735 dừng, cùng zombie 97831/98789. Đối chứng I1e có tên lúc 15:56 gặp group chỉ còn zombie, SIGKILL trả EPERM và để lại parent dừng 5522/5539/5563 cùng zombie 5568; host-incident.json ghi đầy đủ lần lặp này. Chúng đã mất ancestry tới shell; không signal sau khi phát hiện. Không coi đây là lỗi base/env để đạt GO.

deadline-initial.mjs, deadline-signals.jsonl và host-incident.json giữ sự cố. Bản cuối giữ parent sống qua grace, kiểm lại ancestry/cwd trước signal, bỏ qua zombie và bỏ hẳn group chỉ còn zombie. zombie-fix-validation.json kiểm chứng nhánh sửa cuối không còn PID fixture sống; các kiểm chứng cũ không bao phủ lỗi group zombie nên không được coi là bằng chứng sửa đủ trước đó. Sự cố trước đó vẫn là FAIL bắt buộc chưa giải quyết và ngăn GO, kể cả khi các phép đo sản phẩm đạt. Việc dọn worktree/fixture còn lại được ghi trong scope.json; không signal process mất ancestry.

Các chênh lệch W thuộc world.js cần follow-up owner; không sửa ngoài WRITE_SET. Asset localhost thiếu và content publication refusals hiện có được giữ nguyên. Không suy GPU PASS từ test Node hoặc từ một reservation marker.

## SC06R (2026-11-14)

Mặc định castShadow=false không bảo vệ owner qua freezeStatic. Đo callback render/shadow sau freeze và giữ ownership tại runtime. Thu gọn atlas cần một nguồn cell cho canvas, builder và shader; giảm số slot cấp phát, giữ pixel chữ và mips. Trần thư viện 3 MiB không thay thế trần delta G7 2 MiB. Timeout trên host chung phải giữ parent sống tới khi escalation xong và xác minh ancestry/cwd hiện tại; lịch sử PID và zombie không thay thế kiểm tra này.

STATUS: NO-GO: vi phạm quy trình xác minh ancestry của timeout helper; còn fixture đã mất ancestry, không được signal; A3 còn một snapshot G17b 390 px night chưa khớp đối chứng BASE; không miễn trừ; lệnh selector đầy đủ đã dừng theo mốc thời gian trước khi ra tổng cuối; coverage prefix/subset được ghi riêng
