# XB5b9 — khôi phục khối dây và cổng alias/coverage

Đã bổ sung 2.410 dây trên world thật, giữ nguyên toàn bộ ID/hình học cũ và khôi phục mật độ vắt ngang P/S/T/R. Kết quả là PARTIAL: cả năm cổng CPU alias AND coverage chưa đạt; T1/T0 vượt reservation ở các góc đo thực. Cờ street vẫn tắt mặc định, pass 3–8 chưa bật. Báo cáo XB5/XB5F cũ chỉ là ảnh chụp tiến độ.

Base archive root: `ada76494357759f8697ff716765f3e987ed59079`; FACTS dispatch: `e0509617455658afc03999eab206c68284b02186`. Hộp không có nhánh/lịch sử noibo. Inputs `/work/attach/XB5b9-in/`: SHA256SUMS 7/7, check inputs 7/7, REQUIRES 9/9 trước sửa; source pins 48/48 khớp base. Bằng chứng lưu ở `/work/evidence/xb5b9/`.

| Đầu vào | SHA-256 |
|---|---|
| XD3_SPEC.md | `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e` |
| check.mjs | `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e` |
| XB5F-FOLLOWUP.md | `c8f5a81f9d0cf1f1f442e9542581234dd10edc5c240508ac1dcd6aa65c3b28eb` |
| FACTS.json | `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede` |
| XB5F.md | `0356e8b6ae8d9fad0db65cfe68a396e7e2efa783070e35461c2b95d803de2a62` |
| CONTRACTS.json | `715b5e3ae3ac7d92ab408ab8b0bb6dda1bc7b59a314dceaa3ddbda534e3199cb` |
| SHA256SUMS | `31834d0a98438579d99afdf088cbdb13f065933af32be70d5ceb58cd85660c6c` |
| COMMON.md | `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0` |

Runtime chỉ đổi `js/gfx/street/wires.js`, `wire_material.js` và `buildWireMeshes` trong `meshes.js`. Test mới và năm fixture nhỏ nằm trong allowlist; report và một mục EOF KNOWLEDGE là phần tài liệu. Tổng fixture 63.159 byte, dưới 65.536 byte. Không sửa generated data, pole geometry, flag, seed, cull, reservation, budget, asset hoặc consumer. Không cài gói, push/deploy hay dùng tác tử con.

| Runtime | Base SHA-256 | Candidate SHA-256 |
|---|---|---|
| js/gfx/street/wires.js | `95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c` | `010f8a84528734201248aed80ec94fda1ff0b03cce8651bb0ec523c7c963477b` |
| js/gfx/street/wire_material.js | `80188a8a40d3ff8f014d4a024406116fb42ad39b8bc174f22afba8f03d2ee460` | `c4aaf2d6d92f111d6749f620f0c4a007548c152af3cb8a3ad6aec686cebe0442` |
| js/gfx/street/meshes.js | `576bea9787529b58f522e3d40b369b16f13d7194516f9e2ac0648581fe4c9f62` | `a30a0ae9afc3028c17c2eb535ef3556edadbb5a7f2aca7aa648518c1c4b60d01` |

44 source pins ngoài bốn tệp được phép thay đổi vẫn khớp FACTS. Toàn bộ kit/tag prefix trong meshes giữ nguyên byte: SHA-256 `16c451d3f17dce1e43cb040a2bce68b410d27014d520877f54ac00b274f515e8`. `provenance.json` chứng minh prefix KNOWLEDGE gốc nguyên vẹn, chỉ có một heading `## XB5b9 (2026-11-08)` ở EOF; source scanner thương hiệu cũng nguyên hash.

Vòng sinh cũ chạy hết, gồm meter, trước khi thêm strand/cross. Stream mới dùng `rng(side, slot + ID bổ sung, 2)`, không tiêu thụ lại stream cũ. Tangle bổ sung hướng tới phần trên của dải class có LANDMARK; cross chỉ bù thiếu hụt tính từ chiều dài run thật. Đã kiểm clearance trên hình học đã sag/spread: cross lấy 65 điểm, tối thiểu 6 m trên lòng đường và 5,5 m ngoài lòng đường; strand tối thiểu 2,65 m. Có 4.820 bản ghi dây mới qua hai arm T3/T1, 0 vi phạm; đây là 2.410 ID duy nhất (2.000 strand, 410 cross).

| Class thật | Run m | Nhịp base → candidate | /100 m base → candidate | Mục tiêu hiệu dụng /100 m | Strand base → candidate |
|---|---:|---:|---:|---:|---:|
| P | 1552.229 | 1 → 6 | 0.064423 → 0.386541 | 0.381130 | 380 → 407 |
| S | 13334.966 | 21 → 106 | 0.157481 → 0.794903 | 0.792402 | 4731 → 5089 |
| T | 11730.326 | 42 → 173 | 0.358046 → 1.474810 | 1.473837 | 6386 → 6930 |
| R | 14017.613 | 90 → 279 | 0.642049 → 1.990353 | 1.992112 | 6379 → 7450 |

Mục tiêu số nhịp là làm tròn tổng rate × chiều dài × LANDMARK; mọi class có mặt đạt mục tiêu, 0 strand ngoài dải hiệu dụng. Legacy world chỉ có P/S/T/R, không có H/W. Input không cung cấp family: không gán tube-house hay hệ số nhà mới 0,3 cho dữ kiện chưa biết. Vì vậy không chứng nhận family/H/W hoặc overlay không được cung cấp; COMMON cấm dựng facts thay thế.

| Profile | Dây base | Dây candidate | Thêm | Hash stream cũ = hash phần giữ lại | Hash stream candidate |
|---|---:|---:|---:|---|---|
| T3 | 29073 | 31483 | 2410 | `11c4d98a4b22b1a420805e5942c7a733c7624af20725bd75f8f45b2e1484e691` | `59208c4de37393452ed4b81202aafa68a236fc0515433e794913ec01940127ea` |
| T2 | 28037 | 29597 | 1560 | `74094a332374f6ee967ca263b2699f3de5198a63b58aed2a9196bdcb8192b67c` | `e1ebe74ca0a75b8b809c65ef1f24d9674bdd2e691cf9efcccb81c5e9a74b41ea` |
| T2M | 23135 | 23592 | 457 | `7db31e92750d76123baa859238fe7f3d44ca2def22c5f41575b3d4967551b536` | `da8f04be8b76daa9b7e60527e54b9f08af426374077a70f009b2664cba03e1be` |
| T1 | 17207 | 17622 | 415 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` | `b33c7300c0b27264c3b54ade541e31cb522664b4d1e8d4e13823567e715aeaeb` |
| T0 | 13912 | 14322 | 410 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` | `29fc258da1a2a1176355c531da49d3440a2b402dcb90e2410fc4a87376d28ffd` |

Không có ID cũ bị đổi/xóa. `wire_id_audit.json.gz` liệt kê từng addition theo tier/ID/kind/span/pole, `oldHash:null`, `newHash`, cùng danh sách thay đổi cũ rỗng. `wire_id_summary.json` chứa canonical stream hashes mỗi profile. Item hash chung base/candidate là `69b2acf7cd0cf2eca98eb3c43fbef2e859f76c818de6fa7f289f08d24d8083d7`; collider hash cũng không đổi. Các hash đều SHA-256 của JSON theo thứ tự phát sinh. T1/T0 vẫn là trim/cap cũ, bỏ droop/tangle; không reroll để thêm nội dung ở profile thấp.

Near giữ min 1,5 drawing-buffer px và coverage floor 0,85, không hạ floor mạnh hơn đã có. Core alpha đạt yêu cầu ≥0,55 ngoài vùng fade theo khoảng cách. Far tăng min từ 2,25 lên 3 px, linear colour từ ×0,5 xuống ×0,35; far alpha/cull giữ nguyên. `aEdge` thêm fringe mềm mà không đổi centerline, topology hoặc số batch. Mesh test thực gọi wireMaterial/buildWireMeshes, kiểm màu/attribute/tam giác/caller mutation; phần shader được đánh giá biểu thức width/coverage/fringe.

Chi phí được tính bằng mesh geometry thật qua imports, kể cả toàn bộ variant geometry bị collapse trên từng kit instance và mọi cell wire batch. ShaderMaterial r186 có forceSinglePass=true, đã assert trên material thật, nên mỗi cell wire là một submission dù DoubleSide; wire không đi shadow. Quét tám hướng ở cột thật, cell corners/centres, golden views/phone overrides và các camera metric. T2/T2M/T0 dùng trim profile thực trên full state đã ghi từ T3/T1, không tạo input giả. Năm hàng runtime T3/T1 khớp tuyệt đối giữa mô hình đếm và `frameStats` browser. Bảng sau ghi maxima độc lập nên các cột có thể thuộc góc khác nhau.

| Profile | Góc | Calls max / trần | Active max | Submitted max / trần | Shadow active / submitted tại max shadow | Dây world / batches | Kết quả |
|---|---:|---:|---:|---:|---:|---:|---|
| T3 | 13932 | 13 / 28 | 226,012 | 258,480 / 480,000 | 2,408 / 31,200 | 31,483 / 95 | PASS |
| T2 | 13928 | 13 / 24 | 200,894 | 214,884 / 320,000 | 2,280 / 28,600 | 29,597 / 95 | PASS |
| T2M | 13928 | 11 / 13 | 113,012 | 118,976 / 144,000 | 988 / 16,900 | 23,592 / 95 | PASS |
| T1 | 13929 | 11 / 10 | 50,732 | 60,328 / 80,000 | 840 / 11,700 | 17,622 / 95 | FAIL |
| T0 | 13928 | 6 / 6 | 27,324 | 42,788 / 32,000 | 0 / 0 | 14,322 / 95 | FAIL |

| Profile | Camera max submitted (world X,Z; heading direction X,Z) | Wire calls / tris | Base → candidate submitted | Góc vượt base → candidate |
|---|---|---:|---:|---:|
| T3 | `32:0:1/0/1/heading6` (-363.889661, -70.468665; -1.000000, -0.000000) | 8 / 222,468 | 247,664 → 258,480 | 0 → 0 |
| T2 | `-1:-1/centre/heading1` (-150.000000, -150.000000; 0.707107, 0.707107) | 8 / 198,936 | 209,152 → 214,884 | 0 → 0 |
| T2M | `-1:-1/centre/heading1` (-150.000000, -150.000000; 0.707107, 0.707107) | 8 / 112,184 | 116,976 → 118,976 | 0 → 0 |
| T1 | `221:3:1/3/1/heading0` (-747.749205, 44.601623; 0.000000, 1.000000) | 6 / 48,896 | 59,080 → 60,328 | 3 → 3 |
| T0 | `33:1:1/0/1/heading0` (-568.597592, 11.235142; 0.000000, 1.000000) | 4 / 25,700 | 42,068 → 42,788 | 461 → 498 |

T1 có ba góc vượt 10 calls ngay trên base, candidate không thêm góc vượt T1. T0 đã vượt ở 461 góc; candidate có 498, tăng 37, không giấu sự hồi quy này. Các ID và delta nằm trong `budget_comparison.json`; từng hàng camera/active/submitted/shadow nằm trong `budget_[profile].json.gz` và `budget_base_[profile].json.gz`. Không nâng limits hay giấu nhịp. XB5b6 cần giữ nguyên stream sau XB5b9 và điều chỉnh renderer; task này không được sửa kit/tag để giảm collapse.

Dây không cast shadow: 0 wire shadow calls/tris. Buffer attributes CPU hiện có theo profile là:

| Profile | Wire attribute bytes CPU | Số tam giác dây toàn world |
|---|---:|---:|
| T3 | 157,450,800 | 1,009,300 |
| T2 | 148,035,888 | 948,948 |
| T2M | 82,268,160 | 527,360 |
| T1 | 49,261,680 | 315,780 |
| T0 | 34,492,224 | 221,104 |

GPU upload tiềm năng sau khi đã đi qua toàn bộ 95 cell bằng cùng số byte attributes, chưa gồm overhead/kit/world. Đây là inventory byte thực của typed arrays, không phải phép đo VRAM. Geometry không thuộc trần gfx2TexMiB 384/256/96/48/16; trần GPU tổng tương ứng là 1536/1024/450/300/200 MiB và không được đổi. Không thêm texture/canvas/font/material instance ngoài singleton có sẵn; delta texture/canvas bytes =0, shader vẫn một wire material. `index.js` gỡ mesh và dispose geometry qua lifecycle cũ, giữ shared material. Test dispose geometry và kiểm không sửa plan; context-loss/whole-world residency chưa đo riêng, không nhận PASS GPU. Full-pipeline totals và cổng no-new-programs sau warm chưa được đo ở lượt này, không suy PASS từ bảng street; composition/XB5b8 cần chạy lại các cổng chung. Cấp phát thêm chỉ là strand buffers và aEdge.

CPU metric chạy đúng lệnh `timeout 7200s node /work/evidence/xb5b9/run_wire_metric.mjs --base /work/base-red --out /work/evidence/xb5b9/wires`, exit 1. Một Chromium 156 SwiftShader, sáu context nối tiếp legacy/base/candidate × T3/T1. Legacy là pristine archive overlay chỉ hoàn nguyên tám hook GS đã pin; props legacy SHA-256 `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`. Không dùng flag-off của dispatch base làm legacy và không sửa tracked props.

Runner SHA-256 `4787c256ca29c3cd1d277b4df3e67f22dd15b69cbeb80cd07be7d761c333dd78`; metric nguyên bản `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf`; street_shots nguyên bản `e29e21f1dfd4609525905d78c0e938ca387db69959ca507cce893dd9e6e5041e`; camera file `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`. Launch/init/pose/camera logic trích trực tiếp, hash lưu trong source_slices.json; measureWireAlias được import dùng nguyên byte. Không thêm metric khác vào repo.

Camera được lấy đúng một lần từ legacy. Mọi arm: 640×360, quality lite, weather clear, source time 12:00/timefreeze, traffic/perfstatic QA như source, render target samples=0 và MSAA tắt chung trong server overlay. 32 fixed-state spatial samples trên đường pan 0,372872 m, nominal 10 s; mask union >2/255. Hai bộ camera/world/projection/inverse matrices lưu mỗi view trong `wires/summary.json`, hash trùng tuyệt đối; camera/viewport/weather/assets policy được audit ở `protocol_audit.json`. 130 asset paths chuẩn hóa không có hash khác nhau; server chung dùng lite twin, kể cả fallback N1 cho n2s như được ghi trong runner. Không nhận full-assets pass.

| Profile / pose | Legacy alias / coverage | Base alias / coverage | Candidate alias / coverage | Base ratios A / C | Candidate ratios A / C | AND gate |
|---|---:|---:|---:|---:|---:|---|
| T3 c2_walk | 224.033079638 / 22741 | 274.036498758 / 27514 | 248.573739058 / 28786 | 1.223197 / 1.209885 | 1.109540 / 1.265819 | FAIL |
| T3 tangle_1 | 275.591871928 / 36528 | 111.879728777 / 32345 | 89.148345144 / 33725 | 0.405962 / 0.885485 | 0.323480 / 0.923264 | FAIL |
| T3 tangle_2 | 150.260459284 / 26930 | 204.347183868 / 30090 | 153.769993915 / 32803 | 1.359953 / 1.117341 | 1.023356 / 1.218084 | FAIL |
| T3 tangle_3 | 287.868289590 / 43839 | 316.489715267 / 49601 | 202.851161666 / 51954 | 1.099425 / 1.131435 | 0.704667 / 1.185109 | FAIL |
| T1 c2_walk | 223.023152769 / 19285 | 198.753090125 / 24004 | 177.659644049 / 25083 | 0.891177 / 1.244698 | 0.796597 / 1.300648 | FAIL |

Gate là alias ratio ≤0,5 VÀ coverage ratio ≥1 tại cùng pose. Mọi legacy denominator khác 0, không có chia cho 0 hoặc mask rỗng được nhận đạt. Base tái hiện hành vi đỏ lịch sử bằng số đo mới (C2 1,223; tangle_2 1,360; tangle_3 1,099), không chép 1,226/1,370/1,123 thành measurement. Sai biệt nhỏ với snapshot cũ được giữ nguyên. Raw alias numerator/denominator, with/background variance và coverage nằm trong ratios/summary. Cả năm pose candidate vẫn trượt AND; tangle_1 đạt alias nhưng thiếu coverage.

Đã xem trực tiếp cả năm crop `wires/compare_t[1|3]_*.png` và ảnh nguồn: candidate tăng độ đậm/dày bó dây và thêm vắt ngang; tangle_1 vẫn có khoảng trống khác legacy, phù hợp coverage <1. Không suy ra GPU chất lượng từ ảnh CPU. Raw states/inputs gzip giữ để replay; các raw T1 trùng items/wires/colliders với T3 được compact bằng `redundant_files.json` (hash file gốc + tier stats), các trimmed plan có thể dựng lại. Evidence không mang bản sao asset.

Đỏ/xanh và cổng test:

- Commit đỏ `c720490` có trước runtime `4df8ebd`; test trên pristine `/work/base-red` trả 1 vì far colour/width chưa đạt, không phải import/env error (`red_base_initial.tap`). Green bước material/placement: 15 pass, 0 fail/skip/TODO (`focused_initial.tap`); replay riêng sau fringe: 5 pass, 0 fail/skip/TODO (`replay_initial.tap`).
- Final named test dùng imports thật và callback observations từ 8 cột/4 span P/S/T/R; kiểm immutable input, old ID/pose/item/collider, nested profiles/caps, worker counts 1/2/4, clearance, width/alpha/fringe, all wire batches và real-cost/CPU evidence có runtime hashes. Cổng budget/CPU cố ý fail-closed; không skip/TODO để che thất bại.
- Lệnh bắt buộc: `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b9_contract.test.mjs`. Candidate cuối 6 pass / 2 fail, exit 1 (`named_candidate_final3.log`). Cùng test/fixtures trên base: 1 pass / 7 fail, exit 1. Đã lưu TAP thật bằng thêm `--test-reporter=tap`: `named_base_tap.log` và `named_candidate_tap.log`, 0 skip/TODO; lỗi base là assertion hành vi, không phải import/env. Các bước xanh ban đầu không thay kết quả final còn trượt.
- Selector đã inspect JSON, `full=false`, 134/1190 test files; chỉ chạy tập chọn, không full-suite fallback. Lệnh `timeout 1200s node /work/attach/primer/test_select.mjs --base ada76494357759f8697ff716765f3e987ed59079 --run`.
- Exact line: `TEST_SELECT pass=936 fail=13 files=134 ms=660597 skip=17`.
- 13 failure names gồm 11 inherited names tái hiện trên pristine archive base và hai gate mới của named test; 0 tên lỗi mới ngoài hai gate còn mở. Replays giữ Git-scanner behavior bằng read-only GIT_DIR/GIT_WORK_TREE trỏ tới repo Git và archive source, không tạo lịch sử cho archive. Tập chọn cuối vẫn đúng 134 file/full=false sau các assertion rõ nghĩa hơn; named test cuối đã chạy lại. Chi tiết trong `inherited_comparison.json`, `inherited_client_base.log`, `inherited_server_base.log`. Không sửa tests/pins cũ ngoài phạm vi.
- Inherited theo file: E10 census (1 tên, 11 input chưa có env gate); XB2a static isolation (1 tên, consumer kits/cache đã có sẵn); G17b DOM (6 tên gồm bốn subcase, parent và DOM page); G9 phone (2 tên); server world_v2_http (1 tên, service worldV2 already provided). Các DOM failure/timeout được giữ nguyên, không nhận browser UI PASS. 17 skips của selector là inherited; named test mới không skip.

Diag nguyên bản đã mượn browser capture qua temporary CDP adapter, không có launcher đo thứ hai. Exit 1; 0 JS errors, traffic/vehicles invariants đạt, nhưng thiếu input đã có sẵn trên base: `audit/herokit_keep_v1.json`. `wires/diag.log` giữ nguyên thông báo; helper checkHerokit base/candidate cũng tái hiện thiếu tệp. Adapter không bỏ lỗi capture và không sửa diag. Số hpReady/start=1 là dấu hiệu context đã sẵn sàng, không phải thời gian boot được đo.

check.mjs inputs/requires/provides/scope đạt (7/9/3/11 checks). Mỗi Provides được import và gọi thực trong test. `check.mjs brands --base ...` chạy với scanBrandText và SVG/network/emoji guard nguyên bản nhưng exit 1: parser JavaScript không đọc được Markdown KNOWLEDGE tại offset 2395191. Base có cùng lỗi, trước vùng append; không sửa prefix hoặc scanner ngoài allowlist. `provenance.json` dùng chính scanBrandText để xác nhận các source runtime không hit thương hiệu, không construct cấm và scanner nguyên hash. Full brands gate vẫn FAIL, không đổi tên thành PASS.

Các lệnh cuối, exit và log chính xác nằm ở `commands.jsonl`; scope/diff/accept_check và tự duyệt được lưu riêng. `self_review.md` đối chiếu từng acceptance và ghi các FAIL còn mở. Tree phải clean sau commit báo cáo/KNOWLEDGE.

Bàn giao: XB5b6 giảm submitted work/residency mà giữ wire stream sau lượt này; cần xử lý 37 góc T0 mới vượt và các vượt sẵn có. Follow-up wire cần tiếp tục đạt alias AND coverage cả năm source poses. Host cung cấp hero keep hợp lệ và sửa checker Markdown qua owner tương ứng; rerun inherited/environment tests. Composition/XB5b8 và LAST XB5b vẫn cần cổng riêng. GPU tangle_1/2/3, T3/T1 flag-off với noise floor, màu/night/perf/VRAM, full assets, Gate B và owner review đều DEFERRED, chưa PASS.

STATUS: PARTIAL: CPU alias/coverage trượt cả năm pose; T1/T0 vượt reservation, T0 tăng 37 góc vượt; diag/brands/inherited gates còn mở, full-pipeline/warm chưa đo.

## XB5b9FU — bước T0/T1 (2026-11-08)

Follow-up đã giới hạn riêng dây `restored` vào T3/T2/T2M ở trim. Audit world thật xác nhận T1/T0 trùng toàn bộ stream cũ và mọi cell triangle/bounds: T0 461 góc vượt, max 42.068; T1 3 góc vượt, max 59.080; không có góc vượt mới. T3 chưa đổi ở bước này. Test budget đã xanh theo yêu cầu không hồi quy so base, không nâng SESSION_LIMITS; named test 7 pass / 1 fail vì CPU evidence còn cần đo lại. Bằng chứng `/work/evidence/xb5b9fu/`, báo cáo tiếp tại `docs/XB5b9FU_REPORT.md`. Kết quả XB5b9 lịch sử phía trên được giữ nguyên.

STATUS: PARTIAL: task 1 follow-up đạt; cổng alias/coverage đang đo lại, GPU vẫn deferred.

### XB5b9FU — audit mật độ (2026-11-08)

Target tangle-1 lên đầu trên dải class: T3/T2/T2M lần lượt thêm 504/138/9 strand so XB5b9; T1/T0 vẫn trùng stream base cũ. T3/T2/T2M hashes mới là `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012`, `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0`, `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03`. XB5b6 phải nhận các stream mới này; không có oldWireChanges. Quét rộng mới 16.279 camera: T3/T2/T2M max submitted 259.344/215.300/118.976, không excess; T1/T0 mọi row trùng base. Quét rộng T0 có 506 excess ở cả hai arm, không phải 461 góc của bộ lịch sử. Không nới trần hoặc giấu vượt kế thừa. Số đo alias candidate vẫn đang chạy, chi tiết ở báo cáo FU.

STATUS: PARTIAL: budget/stream follow-up đạt; CPU candidate đang đo, GPU deferred.


### XB5b9FU — kết quả cuối (2026-11-08)

Kết quả đầy đủ nằm ở `docs/XB5b9FU_REPORT.md` và `/work/evidence/xb5b9fu/`; các checkpoint phía trên giữ nguyên lịch sử. Quét 16.279 tên camera được xác minh bằng base/candidate ở từng row **trước** gộp các pose trùng: có 14.175 camera ngang khác nhau; T0 đúng 461 góc vượt (506 tên lặp), max42.068; T1 đúng3, max59.080. Không có góc vượt mới. T3/T2/T2M không có excess, không nâng SESSION_LIMITS. `oldWireChanges=[]`, không mất ID/pose/RNG cũ; hash additions/retained stream bàn giao XB5b6 là T3 `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012`, T2 `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0`, T2M `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03`. T1/T0 khớp byte stream trước XB5b9.

Material cuối giữ near1,8px, alpha floor0,85, core>=0,55 suốt1,5px giữa; far5px/màu linear×0,25. Fringe rộng4,5px được đo nguyên trạng, có tradeoff mềm/đậm thấy trong ảnh CPU; projected tangent và edge interpolation đã sửa trong đúng phần wire. CPU ratios alias/coverage: T3/c2_walk: 1.256466/1.327407; T3/tangle_1: 0.299447/1.020292; T3/tangle_2: 0.880735/1.424487; T3/tangle_3: 0.442054/1.276350; T1/c2_walk: 1.089252/1.454578; T3/c2_walk/PC: 1.426446/1.339334. Gate alias<=0,5 **AND** coverage>=1 vẫn giữ; không nhận GO khi còn hàng đỏ. PC chỉ yêu cầu coverage, không nhận GPU/perf PASS. Camera, props legacy và metric nguyên hash lịch sử; file original runner không được cấp nên protocol phục hồi được ghi rõ, không giả nhận runner byte-identical.

Named: 7 pass / 1 fail, 0 skip/TODO; street/GLSL/XB5b1: 43 pass / 0 fail, 0 skip/TODO; selector: `TEST_SELECT pass=948 fail=13 files=136 ms=699704 skip=17`. Các lỗi inherited E10/XB2a/G17b/G9/world_v2_http và brands/diag ngoài phạm vi giữ nguyên. GPU deferred sang XB5b.

STATUS: PARTIAL: T0/T1 no-regression và old-stream/reservation audit đạt; CPU alias AND coverage chưa đạt đủ năm pose; runner lịch sử thiếu, GPU deferred.
