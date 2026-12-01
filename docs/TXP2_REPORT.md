# TXP2 — cổng chữ với tập literal hữu hạn

BASE: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Nhánh: `mac/TXP2`. Mã phân loại SHA-256: `eeee53ab2f74c1717dd9141fb1f212c61c9fa49cf547a19208dd8439715f0582`. Host native arm64; bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/TXP2`. Không push, deploy, cài gói hoặc dùng tác tử con.

**NO-GO theo A3 và A4.** Quy tắc mới đã được triển khai và 77 ca mới đạt, nhưng A3 không thể đạt điều kiện delta bằng 0: các tập hữu hạn có literal không hợp lệ nay tạo lỗi literal cụ thể như hợp đồng yêu cầu. Hai assertion TXP1 chỉ đọc vẫn đòi từ chối chính nhánh/chỉ số generic được quyết định 13/11 chấp nhận. Không sửa sản phẩm, policy, baseline hoặc test chỉ đọc để che các khác biệt này.

## Quy tắc và chứng cứ

| Dạng | Chứng cứ / hành vi |
|---|---|
| Conditional, OR, nullish, AND | Các fixture conditional/or/nullish/and: hợp hai phía, mọi thành viên qua policy cũ. Điều kiện không tạo chữ. |
| Mảng, object, khóa tính toán | array/object/nestedArray/nestedObject/nestedKey; duyệt toàn bộ giá trị, rồi chiếu tiếp đường dẫn. Chỉ container literal const không bị ghi/escape. |
| Chỉ số chuỗi | UTF-16 code unit; lone surrogate từ chối. Chỉ số ngoài mảng/chuỗi không tạo member chữ. |
| Thuộc tính thiếu | Từ chối; literal fallback OR/nullish có thể thay phần thiếu. Null và escape vẫn từ chối. |
| for-of, forEach, vòng chỉ số | forOf/forEach/indexLoop; union theo từng bảng. Ghi qua phần tử, alias, callback và aggregate-return alias làm mất chứng cứ. |
| Receiver được tiêm | injected/injectedCanvas; giữ nguyên cách tìm sink, chỉ chứng minh đối số. |
| Hàm cục bộ | local/localReturn; giữ từng môi trường gọi riêng, không hợp những caller khác nhau. Export giữ caller ngoài chưa biết. |
| Folding | Giữ evaluator scalar của BASE. Template/concat nhận FLS không được dùng để tạo chuỗi mới; helper/async template CZP1 vẫn từ chối. |
| Import | Giữ unknown, chưa có provider; không thêm modules/createSourceModules/wiring. |
| Giới hạn | 2048 giá trị NFC phân biệt tại site, 65536 lần đánh giá member/file; vượt trả unknown với lý do Finite literal set not proved. Đồ thị alias đơn điệu và cache theo độ sâu tránh mở rộng DAG lặp. |
| Emission | Một signs record/member, unknown:false, reason:Finite literal set, finiteSet:{size,index}, origin riêng. Giữ bỏ hex/ít hơn hai chữ cái và dedupe; metadata khác giữa hai caller không bị nhập sai. |
| Không chứng minh | Giữ bản ghi unknown và lý do BASE; thêm nonLiteral tại thành viên gây lỗi khi có thử FLS. |
| UiText | Giữ nguyên acceptsUi/memberOfUi/provenanceSink; literal set vẫn bị từ chối ở drawUiText/setUiText. |

`tests/pages/txp2_finite_set.test.mjs` tự nạp register ngay câu đầu và chỉ import module repo động sau đó. Mỗi dạng có generic positive, token BRAND_WATCH chọn lúc chạy, external/call/null, tham số export, request và mutation twin. Mọi brand twin vừa có lỗi chứa token vừa có scanBrandText hit; không ghi token thật trong nguồn. Các ca policy riêng kiểm global/scoped/public-place/baseline và giữ nguyên phép kiểm từng literal. Thêm kiểm origin, NFC dedupe, vị trí lỗi HTML, hai ngân sách, phương thức/aggregate và alias DAG.

## Assertion được chuyển và Incidental

| Nguồn BASE | Cũ | Mới |
|---|---|---|
| nx17:171–176, conditional generic và labels[i] | refused + unknown | Chuyển sang test accepted riêng; thêm external, token runtime và later-mutation twins. |
| CZP1 branch/index — positions, numeric, collision, calls | fail closed | Chuyển tám trường hợp sang test accepted riêng, kèm ba red twins. |
| CZP1 branch/index — tables, helper, async | fail closed | Giữ nguyên: bảng có escape chưa chứng minh, hoặc helper/async mint template. |
| CZP1:52 for-of | fail closed | accepted riêng, kèm red twins. |
| CZP1:113 DOM branch/index, cả textContent/innerHTML | fail closed | accepted riêng, kèm red twins; method/fetch vẫn từ chối. |
| nx17f:47–50 | refused | Giữ nguyên byte, không trường hợp nào đổi kết quả. |

Incidental chỉ gồm các chuyển assertion được owner nêu trên, đều trong WRITE_SET. Không chỉnh census/registry ngoài phạm vi. A6 kiểm 80 assertion source cũ của nx17 và 26 của CZP1 vẫn hiện diện nguyên byte; chỉ ma trận hai dạng được lọc theo pattern và các ca mới được thêm. Các assertion khác giữ nguyên. TXP1/tests/ui_text, build_pages, ci_brand_grep, js/**, manifest/baseline/allowlist và KNOWLEDGE chỉ đọc.

## Failing-first và cổng

`dl` tương đương `node /Users/macstudio/hp-world-work/jobs-out/TXP2/deadline.mjs`. Helper tạo nhóm riêng; trước mỗi tín hiệu kiểm ancestry và cwd, ghi audit. Mọi lệnh dài có timeout.

| Cổng / lệnh | Kết quả |
|---|---|
| A0: git show BASE:path; đọc CLAUDE/KNOWLEDGE, CZP1/TXP1, TEXT_RULE | PASS 11/11; requires.json. Hash attachment đúng bfa721e398e616da02a61297836aa7a7dfe094e61b51f58551bd4117fbbbdff4. |
| A1: git grep -n -E 'source_text_context\|classifySourceText\|Branch-dependent\|Computed member' BASE -- tests tools | PASS; census.txt, trước sửa mã. |
| A2 BASE: dl 900 node --test --test-concurrency=1 tests/pages/txp2_finite_set.test.mjs | Exit 1 đúng assertion đầu: TXP2 finite set refused: ["js/txp2.js:1:10: source-context: Branch-dependent sign text"]. Không parse error/export thiếu/skip; base-red.tap. |
| A2 final cùng lệnh, ba lần | Exit 0, 77/0/0 (pass/fail/skip), cả ba; a2-final1.log–a2-final3.log. |
| A2 preload: thêm --import ./tests/net/register.mjs | Exit 0, 77/0/0; a2-preload.log. |
| A3: dl 900 node E/residual_probe.mjs CHECKOUT BASE OUT; builder BASE và candidate, cùng cây BASE và ngày cố định | Probe exit 0; gate FAIL, chi tiết dưới. |
| A4 pages: dl 1500 node --test --test-concurrency=1 tests/pages/{nx17_text_context,nx17f_text_context,czp1_source_context,txp1_ui_text,rel2_brand_gate,rel2_release_blockers,rel1_headers}.test.mjs tests/ui_text/txp1a_*.test.mjs | Candidate 188/2/0; BASE 195/0/0. Số test đổi do chuyển ma trận được cho phép. Hai fail là TXP1 raw-sign branch/computed; a4-pages-final.log, base-a4-pages.log. |
| A4 client: dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/{hud,asset1_brand_grep,d5_brand,ui3_brand,gfx_xb10b_look,solo_public,e10_hermetic_census,nx225_hermetic_census}.test.mjs tests/i18n/nx131_js_scan.test.mjs | Exit 0, 68/0/0; a4-client-final.log. |
| A4 brand: dl 300 node tools/ci_brand_grep.mjs; thêm --json | Exit 0, 0 hits/77 allowed/0 stale; content 0 hits/21 file. JSON trùng byte BASE, SHA-256 86daf9f75fe0581f202d2c71ab1fa845c5d014d7e8149d27bbf017a487105211. |
| A4 i18n: dl 300 node tools/check_i18n_js.mjs --ci | Exit 0; trùng byte BASE, 9071 strict findings/981 owner files, 0 mới. |
| A5 selector --base BASE --json --no-cache; --run --no-cache với phạm vi tương đương dưới | Hoàn tất phạm vi chọn; xem phần regression. |
| A6: node --check; diff --check; write-set/Provides; protected bytes/assertions | PASS; a6.json. 11 hàm/biến bảo vệ nguyên byte. |

BASE thực đo là 799 source-context + 288 lỗi khác, tổng 1087. Các số 770/268 trong ngữ cảnh dispatch là ảnh lịch sử; mọi so sánh ở đây dùng đúng SHA ghim. Không diff local noibo hoặc đọc final_gate.log.

## A3: plan_compare và residual_after

Cả hai builder đọc 1004 tệp js/html có blob trong cùng commit bằng ls-tree/cat-file. Policy, catalogues và baseline cũng từ commit đó. Instrumentation chỉ quan sát member trước bước bỏ hex/letterless, đối chiếu output với API thật trên đủ 1004 tệp; không thay kết quả.

| Chỉ số | BASE | Candidate |
|---|---:|---:|
| Source-context | 799 | 684 |
| Lỗi khác | 288 | 292 |
| Tổng | 1087 | 976 |

Multiset: +5, −116; gồm 115 source-context được thay bằng chứng cứ hữu hạn và một thông báo aggregate cũ thay đổi. Năm thông báo policy mới/thay đổi nằm ở facade_atlas, interior/scene, interior/shop4_view, props và world. Tất cả vẫn bị từ chối. Không nới policy và không sửa builder.

A3 zero-added = FAIL; non-source-identical = FAIL; every-removed-has-all-members-pass = FAIL. Trong 115 residual đã chứng minh, 101 có mọi member đạt, 14 còn member không đạt. Tệp plan_compare.json liệt kê đủ từng lỗi removed, toàn bộ member/origin, kết quả fresh/known/skip và witness; residual_after.json giữ đủ 799 hàng BASE, phân loại lại từng hàng. Không diễn giải việc giảm tổng lỗi thành GO.

| Tệp có chuyển trạng thái | Mọi member đạt | Có member không đạt |
|---|---:|---:|
| js/act3d/textures.js | 1 | 0 |
| js/facade_atlas.js | 6 | 4 |
| js/interior/scene.js | 0 | 2 |
| js/interior/shop4_view.js | 0 | 3 |
| js/props.js | 2 | 2 |
| js/streetlife.js | 2 | 0 |
| js/v2/world_meshes.js | 0 | 2 |
| js/world.js | 90 | 1 |

427 môi trường FLS quan sát được: 404 đạt, 23 có literal không đạt; nhiều môi trường cùng một site được dedupe theo API cũ. Census 799 hàng có 101 relieved, 14 failing-literal, 680 non-literal, 4 needs-provider, 0 not-finite(bound). Còn 684 unknown thực tế; việc khép census thuộc TXP2b, provider thuộc TXP2c.

| Class của residual chưa được relieved (gồm failing literal) | Hàng |
|---|---:|
| binding-shape(nx17:172) | 144 |
| binding-shape(nx17:173) | 22 |
| binding-shape(nx17:174) | 10 |
| binding-shape(nx17:175) | 1 |
| cross-module | 175 |
| injected-receiver | 180 |
| network | 3 |
| other | 129 |
| ui-text | 34 |

| Tệp còn unknown nhiều nhất | Hàng |
|---|---:|
| js/world.js | 425 |
| js/nq/wall/ui.js | 30 |
| js/shared/trust.js | 28 |
| js/interior/special/nhahat.js | 20 |
| js/net/net.js | 19 |
| js/act3d/textures.js | 16 |
| js/interior/special/chosat.js | 14 |
| js/net/nametags.js | 12 |
| js/v2/vehicle_kit_transit.js | 12 |
| js/facade_atlas.js | 8 |
| js/phone/rep.js | 7 |
| js/cellsink.js | 6 |
| js/ui/tour-postcard.js | 6 |
| js/v2/transit.js | 6 |
| js/life.js | 5 |

996 tệp không có FLS emission giữ nguyên records/signs sau khi bỏ trường audit mới; errors và uiText giữ nguyên trên cả 1004 tệp. Chi tiết digest trong contexts.json và plan_compare.json, không có invariant failure.

## Regression được chọn

SELECTOR_FULL_SKIPPED: tests/pages/fixtures/txp2/shapes.mjs được 42 test dùng (> 40). Task cấm full suite. Dùng nguyên buildGraph/reach/modesOf/stemHits của attachment, hợp từng tệp đổi: đúng 436/1657 tệp. Bỏ fixture khỏi input CLI vẫn chọn chính xác cùng 436 tệp vì toàn bộ consumer đã đi qua source_text_context; selection-subset.json chứng minh bằng nhau, không bỏ test nào.

Lệnh bắt đầu: dl 2700 node MAC_ATTACH/test_select.mjs --base BASE --run --no-cache --files tools/source_text_context.mjs,tests/pages/czp1_source_context.test.mjs,tests/pages/nx17_text_context.test.mjs,tests/pages/txp2_finite_set.test.mjs --test-timeout 120000. Exit 124 sau khi xong bốn nhóm đầu; kết quả server dở bỏ. Chạy lại đúng 236 tệp server đã chọn bằng runTests gốc, timeout 3600 giây. Nhóm Pages 15 tệp được chạy lại trên mã cuối, dùng timeout sẵn có của từng test và timeout ngoài 1500 giây; bỏ lần Pages có một cancellation do mức mặc định 120 giây thêm ở lượt đầu.

Hoàn tất 436 tệp: 4288 pass, 53 fail, 16 skip có sẵn, 0 cancelled. regression-completed.json và regression-base-comparison.json ghi từng group/case.

Literal TEST_SELECT:

```text
TEST_SELECT pass=1964 fail=5 files=236 ms=2383368 skip=4
TEST_SELECT pass=312 fail=8 files=15 ms=246279
```

Các trường hợp cũ được đối chứng trên worktree BASE ghim, không sửa nguồn:

- base/env: cityx Float32 (kể cả import qua NX78), FIX2FU /proc watchdog, NX78 thiếu prlimit, NX86 thiếu subreaper; base-root-env.log.
- base/env: hai ca native headless dừng ở GPU lease, I1e /proc cleanup, NX07 supervisor và bốn ca NX75 lifetime; base-v2-env.log. Trình duyệt được chạy như selector chọn, không tạo claim GPU/pixel/perf.
- base/inherited: sáu case build_pages/glb_parts/NX83 đã hỏng cùng assertion trên BASE; payload plan khác đúng A3. base-pages-inherited.log.
- base/inherited: SC04FU có đúng hai source-context UiText; 20 ca SC06 cùng ui_text_unregistered; base-schools-inherited.log.
- base/env/inherited server: I1a đường dẫn restart fixture, I1e /proc và canary NX140; base-server-failures.log. Mọi case khác phát sinh ở continuation được đối chứng riêng trước chốt báo cáo.
- Riêng hai TXP1 branch/computed là thay đổi theo quyết định mới, không phải base/env; BASE xanh. Vẫn đánh dấu A4 FAIL và không sửa file chỉ đọc. Các UI twin được test riêng và tiếp tục từ chối literal set.

## Dọn tiến trình và phạm vi

Các watchdog/I1e Linux đã lỗi trước khi cleanup. Chỉ dọn con do chính lượt này tạo trong lúc còn nằm dưới shell/runner sở hữu; từng tín hiệu có ancestry, cwd và permitted:true ở owned-signals.jsonl. Deadline 2700 có cùng kiểm tra ở signals.jsonl. Không tín hiệu theo tên/port/SHA hoặc lên tiến trình job khác. Worktree BASE đã được kiểm sạch và gỡ sau đối chứng; xem base-removal.log. Không đọc auth home, key/token hay thông tin đăng nhập.

## Danh sách site đã đổi từ unknown

Member cụ thể, origin và kết quả policy của mỗi hàng ở residual_after.json / plan_compare.json; bảng này giữ toàn bộ vị trí để đối chiếu.

| Site | Trạng thái | Member NFC |
|---|---|---:|
| js/act3d/textures.js:96:46 | relieved | 8 |
| js/facade_atlas.js:795:24 | relieved | 2 |
| js/facade_atlas.js:795:24 | relieved | 2 |
| js/facade_atlas.js:1101:24 | relieved | 1 |
| js/facade_atlas.js:1101:24 | relieved | 1 |
| js/facade_atlas.js:1169:24 | failing-literal(members) | 2 |
| js/facade_atlas.js:1169:24 | failing-literal(members) | 2 |
| js/facade_atlas.js:1226:26 | failing-literal(members) | 8 |
| js/facade_atlas.js:1226:26 | failing-literal(members) | 8 |
| js/facade_atlas.js:1372:26 | relieved | 4 |
| js/facade_atlas.js:1372:26 | relieved | 4 |
| js/interior/scene.js:66:240 | failing-literal(members) | 2 |
| js/interior/scene.js:69:195 | failing-literal(members) | 2 |
| js/interior/shop4_view.js:103:17 | failing-literal(members) | 20 |
| js/interior/shop4_view.js:105:3 | failing-literal(members) | 20 |
| js/interior/shop4_view.js:135:35 | failing-literal(members) | 20 |
| js/props.js:479:56 | relieved | 8 |
| js/props.js:480:56 | failing-literal(members) | 8 |
| js/props.js:2101:18 | relieved | 8 |
| js/props.js:2101:18 | failing-literal(members) | 8 |
| js/streetlife.js:538:16 | relieved | 4 |
| js/streetlife.js:1443:17 | relieved | 4 |
| js/v2/world_meshes.js:138:32 | failing-literal(members) | 4 |
| js/v2/world_meshes.js:221:25 | failing-literal(members) | 4 |
| js/world.js:2047:74 | relieved | 6 |
| js/world.js:4690:74 | relieved | 5 |
| js/world.js:10361:76 | relieved | 2 |
| js/world.js:10478:71 | failing-literal(members) | 3 |
| js/world.js:10478:76 | relieved | 2 |
| js/world.js:10478:81 | relieved | 2 |
| js/world.js:11643:123 | relieved | 4 |
| js/world.js:11643:146 | relieved | 8 |
| js/world.js:12693:88 | relieved | 2 |
| js/world.js:12693:93 | relieved | 2 |
| js/world.js:13448:97 | relieved | 31 |
| js/world.js:13448:105 | relieved | 28 |
| js/world.js:13448:111 | relieved | 12 |
| js/world.js:13448:117 | relieved | 14 |
| js/world.js:13872:97 | relieved | 6 |
| js/world.js:14303:74 | relieved | 4 |
| js/world.js:14303:77 | relieved | 4 |
| js/world.js:16378:81 | relieved | 4 |
| js/world.js:16378:89 | relieved | 4 |
| js/world.js:16378:96 | relieved | 2 |
| js/world.js:16378:103 | relieved | 2 |
| js/world.js:3281:19 | relieved | 15 |
| js/world.js:8916:10 | relieved | 2 |
| js/world.js:8919:10 | relieved | 2 |
| js/world.js:8923:10 | relieved | 2 |
| js/world.js:8967:10 | relieved | 2 |
| js/world.js:9253:22 | relieved | 2 |
| js/world.js:9302:12 | relieved | 1 |
| js/world.js:9478:22 | relieved | 2 |
| js/world.js:9559:22 | relieved | 2 |
| js/world.js:9608:10 | relieved | 2 |
| js/world.js:11706:10 | relieved | 3 |
| js/world.js:11707:10 | relieved | 4 |
| js/world.js:11708:10 | relieved | 3 |
| js/world.js:11709:10 | relieved | 3 |
| js/world.js:11791:21 | relieved | 4 |
| js/world.js:11843:10 | relieved | 4 |
| js/world.js:11844:10 | relieved | 3 |
| js/world.js:11845:10 | relieved | 4 |
| js/world.js:11847:10 | relieved | 4 |
| js/world.js:11860:10 | relieved | 3 |
| js/world.js:11871:10 | relieved | 4 |
| js/world.js:11872:10 | relieved | 4 |
| js/world.js:11873:10 | relieved | 4 |
| js/world.js:11874:10 | relieved | 4 |
| js/world.js:11875:10 | relieved | 3 |
| js/world.js:11876:10 | relieved | 3 |
| js/world.js:12540:21 | relieved | 5 |
| js/world.js:12543:14 | relieved | 3 |
| js/world.js:12545:14 | relieved | 5 |
| js/world.js:12546:14 | relieved | 3 |
| js/world.js:12555:22 | relieved | 5 |
| js/world.js:12557:14 | relieved | 5 |
| js/world.js:12558:22 | relieved | 5 |
| js/world.js:12571:21 | relieved | 6 |
| js/world.js:12573:21 | relieved | 5 |
| js/world.js:12575:23 | relieved | 5 |
| js/world.js:12602:21 | relieved | 5 |
| js/world.js:12604:23 | relieved | 3 |
| js/world.js:12622:21 | relieved | 3 |
| js/world.js:12634:21 | relieved | 5 |
| js/world.js:12636:21 | relieved | 3 |
| js/world.js:12824:51 | relieved | 2 |
| js/world.js:12824:64 | relieved | 2 |
| js/world.js:13467:22 | relieved | 82 |
| js/world.js:13467:22 | relieved | 82 |
| js/world.js:13467:22 | relieved | 82 |
| js/world.js:13467:22 | relieved | 82 |
| js/world.js:13919:10 | relieved | 1 |
| js/world.js:14009:21 | relieved | 2 |
| js/world.js:14043:110 | relieved | 5 |
| js/world.js:14059:23 | relieved | 2 |
| js/world.js:14061:10 | relieved | 2 |
| js/world.js:14062:10 | relieved | 2 |
| js/world.js:14069:124 | relieved | 2 |
| js/world.js:14069:38 | relieved | 2 |
| js/world.js:14097:10 | relieved | 1 |
| js/world.js:14099:22 | relieved | 1 |
| js/world.js:14102:10 | relieved | 1 |
| js/world.js:16390:13 | relieved | 7 |
| js/world.js:16390:13 | relieved | 7 |
| js/world.js:16390:13 | relieved | 7 |
| js/world.js:16390:13 | relieved | 7 |
| js/world.js:16399:13 | relieved | 7 |
| js/world.js:16399:13 | relieved | 7 |
| js/world.js:16399:13 | relieved | 7 |
| js/world.js:16399:13 | relieved | 7 |
| js/world.js:17093:21 | relieved | 2 |
| js/world.js:17204:11 | relieved | 2 |
| js/world.js:17129:14 | relieved | 2 |
| js/world.js:17217:14 | relieved | 2 |

## TXP2 (2026-11-13)

Chứng minh hữu hạn phải giữ được identity container lẫn origin từng member: duyệt mọi nhánh/khóa rồi mới chiếu tiếp; không dùng một giá trị mẫu để duyệt cả tập. Alias qua phần tử vòng lặp hoặc kết quả aggregate có thể làm mất bất biến dù biến gốc là const, nên đồ thị alias chỉ quyết định chỗ cần kiểm tiếp, không tự cấp quyền chữ. Mọi literal đã chứng minh vẫn phải đi qua policy phát hành cũ.

Thay đổi chính sách có thể hợp lệ về ngữ nghĩa nhưng không thể cùng lúc giữ nguyên multiset lỗi cũ và những assertion readonly ép hành vi cũ. Ghi rõ hai cổng không đạt; không viết ngoại lệ theo path, không sửa policy hoặc che lỗi để lấy GO. KNOWLEDGE chỉ đọc nên bài học nằm tại đây.

STATUS: NO-GO: A3 error-delta gates fail; A4 has two read-only TXP1 raw-sign assertions conflicting with FLS
