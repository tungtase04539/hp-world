# NX17 — Phân loại chữ theo ngữ cảnh nguồn (2026-11-08)

Đã gỡ các báo nhầm được tái hiện ở nhãn option, thông báo HTTP, dữ liệu phân loại công sở, hai ngữ cảnh kỹ thuật và tên công trình công cộng đã duyệt. Biển chưa xác định, tên gần giống và tên thương mại vẫn bị chặn. Kết quả là PARTIAL vì còn các luồng chữ chưa chứng minh được và ba kiểm tra tích hợp mới bị chặn bảo thủ; đây không phải chứng nhận bản phát hành đạt mọi cổng.

BASE của hộp là `e0441a7d77832641253a50e8fc30b2596bb300c0` (root snapshot `noibo` được giao). SHA trên máy chủ nêu trong đề không có lịch sử Git tương ứng trong hộp, nên mọi đối chứng dùng BASE đã lưu này. Commit triển khai đầu tiên: `ea065d4`; commit rà soát: `300b8c4920d1e831ed4714d94a41f46e205ffbb5`; commit `0222bcc9666462c99596e01e2f52f71e619de209` sửa bộ đếm suy diễn intrinsic; commit `9a541d9db17db693242ffe1cefb69575545e929d` xác minh phương thức canvas HUD; commit `b15458d0c6117099fe7d71a5c43a3b613bd8bb06` giữ dấu vết intrinsic qua alias bị gán lại; commit mã cuối `9164be117b39130e4f14a8ac78847b2f9d99d79b` thu hồi miễn trừ khi suy diễn intrinsic vượt giới hạn. Bằng chứng ngoài repo nằm ở `/work/evidence/nx17/`.

## Phạm vi và bằng chứng được chấp nhận

`tools/source_text_context.mjs` dùng parser Acorn offline sẵn có qua `tools/gfx/patch_audit.mjs`, đọc AST và văn bản HTML, không chạy nguồn đang kiểm tra, không import catalogue game, không IO lúc khởi tạo module. Mỗi record có offset UTF-16, dòng/cột, context, sink và lý do. Mô hình cục bộ có giới hạn cho binding/alias, literal, array/object, destructuring, nối const/template và thay tham số lời gọi. Luồng literal tối đa 14 tầng; truy vết mutation intrinsic tối đa 64 tầng; mỗi mô hình giới hạn 4.096 bước cho một phép suy diễn và 4.000.000 bước cho một nguồn; trường hợp không giải được giữ unknown. Hết ngân sách toàn nguồn thu hồi mọi miễn trừ và báo lỗi. Bộ đệm kết quả không dùng chung giữa giai đoạn tìm mutation và giai đoạn kết luận.

Chỉ các bằng chứng sau được miễn phân loại biển; miễn biển và miễn thương mại là hai cờ riêng:

| Ngữ cảnh | Điều kiện chứng minh |
| --- | --- |
| Option | Phần tử thật từ intrinsic `document.createElement('option')`, theo được alias; nhãn gán bằng textContent/innerText hoặc thuộc tính nhãn. Tên biến `option` không đủ. |
| HUD/điều khiển | Phần tử được lấy bằng id/selector chính xác `hud`, `fps-hud`, `controls`, `control-hints`; hoặc id chỉ được gán một lần, vô điều kiện, trước sink; thẻ kbd là control hint. Canvas text chỉ được miễn khi getContext(2d) từ HUD đã chứng minh, context/method không bị mutation hoặc escape qua consumer lạ. |
| Chẩn đoán | Fragment đưa vào intrinsic Error/TypeError/RangeError không bị shadow/reassign, kể cả nối/template chứa thành phần động. Từ thương mại trong fragment vẫn bị quét. |
| Hình học SVG | Thuộc tính d của path SVG đã chứng minh, qua kiểm tra đầy đủ token/lệnh, số hữu hạn, arity và cờ cung; chữ giả dạng path không được miễn. |
| Dữ liệu phân loại | Mảng prefix literal được dùng bởi phép some/startsWith trong predicate cục bộ hẹp; không miễn mọi field note/name/technical hay mọi string/comment. |
| Quy tắc kỹ thuật | Const HLOD_DATA có schema `hp.gfx.hlod/1`, đúng đường dẫn `nightRules.f11_estate.windowLit`, đúng công thức occupancy hiện có. Diagnostic giải thích đây là quy tắc cửa sổ sáng của hình học. Thêm consumer chưa biết hoặc chuyển vào biển thu hồi miễn thương mại. |
| Hiệu chỉnh thiết bị | Comment PROVISIONAL đúng cấu trúc gắn ngay export ngưỡng số T2M_SCORE_MIN, ngưỡng thực sự được so sánh với score, IOS_T2M_ALLOWED vẫn false. Token thiết bị lấy từ bảng watch hiện có, không mở category platform mới. Comment đứng riêng, đổi gate/ngưỡng, chuyển ngưỡng vào biển đều bị chặn. |

HTML xử lý riêng text/attribute/comment, JS inline và SVG path. Các chunk JS inline được phân tích cùng offset nguồn để việc ghi đè intrinsic ở chunk khác không tạo miễn trừ giả. HTML/JS hỏng hoặc dạng chưa hỗ trợ không có miễn trừ. Text HTML chưa phân loại vẫn chịu heuristic chữ in hoa bảo thủ. Brand vẫn được kiểm tra trong UI, thuộc tính, comment, identifier và regex; entity HTML được kiểm tra cả dạng giải mã.

Sign/Board/Band/Banner, plate/plaque và canvas fillText/strokeText không chứng minh được HUD luôn có ưu tiên. Alias, container mutation, nối/template và dùng lại chữ UI vào biển đều được kiểm tra tại sink. Input biển động/computed/escaped/unresolved báo vị trí và lý do qua checkContent; signFindings giữ nguyên shape `{known,fresh}`. SHOP_SIGNS dùng đúng ô chữ thứ tư của tuple; alias/mutation/tuple không rõ bị chặn. `Math.sign` chỉ là intrinsic số khi binding/method còn nguyên, không phải ngoại lệ theo tên tệp.

## Nguồn tên công cộng theo commit được chọn

`planBuild` đọc blob của đúng commit được chọn qua cây Git, rồi AST-read `export const LANDMARK_SIGNS = new Set([...])` và `export const LANDMARKS = [...]` với trường name literal (hoặc các nhãn ngôn ngữ trong name). so_index chỉ lấy title của row có `page === 'cong_trinh'` và `unlockKind === 'place'`. Có cả `so.cong_trinh.ct01` và ct15, tương ứng “Nhà hát lớn” và “Chợ Sắt”. Không dùng title/description/story bất kỳ làm danh mục địa danh.

So khớp tên đầy đủ sau NFC, chuẩn hóa khoảng trắng và case. Không có substring, từ rút từ title hoặc alias gần giống. Trong planBuild, Set của commit được chọn thay hoàn toàn nguồn tên công cộng của checkout chạy builder. Các API pure giữ default cũ bảo thủ; publicPlaces là dữ liệu bổ sung tùy chọn, không có IO catalogue ngầm.

Fixture không có asset ngoài đã kiểm tra hai commit A/B: A có bốn tên từ cả ba selector và không có lỗi; B xóa tên khỏi catalogue và bị từ chối cả bốn. Sửa bẩn source, catalogue và allowlist không đổi kết quả A hoặc B. Lời gọi planBuild trong subprocess có timeout cũng trả đúng snapshot B. Bằng chứng có thể xem lại độc lập: `selected_snapshots.json`, `selected_snapshots.bundle`, `selected_probe.mjs` (A `1ce42ca0a9ffead48c24ebb6d2067f1559e62cae`, B `ee8d267c6b8a543d11af650bc83a41af886cce6b`). Test: “NX17 selected commit A and B own catalogues; dirty source and catalogues cannot change either plan”.

## Đối chứng nguồn thực tế và negative twins

Trước sửa đã lưu 12/12 REQUIRES của BASE trong `requires.json`. Chỉ test mới dùng các import vốn có được overlay lên BASE. Test “NX17 UI and diagnostic text is not signage” dùng compileRules với include hợp lệ, thất bại do cả `120 FPS` và `: HTTP` bị phân loại biển; exit 1, thực chạy 1 test, không lỗi import (`red_base.log`, `red_base.exit`). Trên candidate test này qua.

Các nguồn game dưới đây không bị sửa byte nào. `actual_base3.json` và `actual_bounded_final.json` lưu signFindings, scanBrandText và planBuild của fixture Git cô lập; không dựng production, không tải storage. `actual_comparison.json` tổng hợp trước/sau. `context_matrix.json` lưu 13 cặp bằng chứng span/sink và negative twin, exit 0 (`context_matrix_bound_final.log`).

| Nguồn | BASE | Candidate | Chứng minh ngược |
| --- | --- | --- | --- |
| js/gfx/index.js | `120 FPS` bị từ chối biển | Nhãn option đã chứng minh, hết finding này | Đưa cùng chữ vào drawSign bị từ chối; unbound/shadow/reassign option hoặc alias intrinsic bị gán lại không được miễn. |
| js/gfx/kits/runtime.js | `: HTTP` bị từ chối biển | Fragment Error intrinsic, hết finding này | Đưa fragment vào drawSign bị từ chối; Error cục bộ/ghi đè intrinsic cũng bị chặn. |
| js/gfx/light/spill.js | 7 prefix công sở bị từ chối | Dữ liệu predicate không render | Chuyển từng prefix vào drawSign đều bị từ chối. |
| js/gfx/lod/horizon_data.js | 1 brand hit ở windowLit | 0 hit, có diagnostic technical-rule | Truyền đúng field qua drawSign làm hit xuất hiện lại; ghi field ở nơi khác, comment riêng hoặc thêm consumer lạ không được miễn. |
| js/gfx/profile.js | 1 brand hit ở comment calibration | 0 hit, có diagnostic device-calibration | Truyền ngưỡng vào drawSign, tách comment hoặc đổi điều kiện calibration đều khôi phục từ chối. |
| js/interior/special/chosat.js | `CHỢ SẮT` bị từ chối | Đúng tên từ catalogue đã chọn | Thêm X làm tên không khớp và bị từ chối. Các input plaque động vẫn unknown. |
| js/interior/special/nhahat.js | `NHÀ HÁT LỚN` bị từ chối | Đúng tên từ catalogue đã chọn | Thêm X bị từ chối. “Quầy vé”, “Sảnh Nhà hát” và input động chưa có duyệt vẫn bị chặn. |

Không tuyên bố toàn tệp nội thất qua build: tên công cộng đã giải quyết, còn chữ/input khác chưa được chứng minh. Fixture thực tế có sáu lỗi tham chiếu content giống hệt BASE; các luồng biển động và hai nhãn chưa duyệt giữ lại. Tổng nhóm lỗi fixture từ 13 ở BASE xuống 11 ở candidate: bốn luồng nội thất chưa giải, một nhóm chứa hai nhãn chưa duyệt và sáu lỗi tham chiếu giống BASE. Các lần thử trung gian có lỗi bộ đếm được giữ riêng trong bằng chứng; actual_bounded_final là đối chứng cuối trên commit mã nêu trên.

Bộ test mới còn kiểm tra chuỗi 70 alias và cấu trúc chia sẻ vượt ngân sách intrinsic phải thu hồi miễn trừ; ghi đè getContext/fillText/strokeText, context escape/sai loại, alias document/globalThis bị gán lại và container chứa intrinsic; const alias/array/object/destructuring/nối/template vào biển; alias của hàm biển và fillText/strokeText; chữ UI tái dùng; branch/computed/dynamic/escaped; field giả note/technical; SVG method bị đổi; JS/HTML hỏng; ghi đè Error/document giữa script; lookalike địa danh; tên thương mại runtime trong UI, comment đứng riêng, identifier và regex. Token cấm được chọn trong bộ nhớ từ watch/metadata có sẵn, không thêm tên kinh doanh thật vào fixture authored.

Ngoại lệ line-hash vẫn được validate và chỉ áp dụng đúng file/token/hash. Test đổi hash, dòng có nội dung khác, file khác và stale entry đều bị chặn; hai dòng byte giống hệt vẫn có cùng hash theo semantics cũ. nextSignBaseline giữ shrink-only khi có baseline; không thêm entry vào manifest, allowlist hay baseline.

## Kiểm thử và cổng còn lại

```sh
timeout 300s node --test --test-concurrency=1 tests/pages/nx17_text_context.test.mjs tests/asset1_brand_grep.test.mjs tests/pages/rel2_brand_gate.test.mjs
timeout 180s node --test --test-name-pattern='biển|scoped sign|legacy global sign|exact non-sign' tests/pages/build_pages.test.mjs tests/pages/rel2_release_blockers.test.mjs
timeout 120s node tools/ci_brand_grep.mjs --json
```

Focused: 31/31, exit 0, không skip/TODO (`focused_bound_final.log`). Pattern: 10/10, exit 0, không skip/TODO; các case không khớp pattern không phải acceptance skip (`pattern_bound_final.log`). Brand CLI: exit 0, 0 hit mới, 0 stale; BASE có đúng hai hit cũ. Cả hai bản quét giữ 821 tệp và mọi lexer state như nhau (`brand_comparison.json`). Raw brandHits trên các tệp đổi không có hit mới; chín hit có sẵn trong bảng pattern của ci_brand_grep giữ nguyên token/nội dung, chỉ dời dòng.

Selector cuối đã preview JSON trước run, chọn 87/1197, full=false (`TEST_SELECT_bounded_final_plan.json`). Không chạy full suite. Lệnh yêu cầu `timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` trên commit mã cuối hoàn tất exit 1: `TEST_SELECT pass=655 fail=7 files=87 ms=758841 skip=18` (`TEST_SELECT_bounded_final.log`, `.exit`, `.meta.json`). Bảy tệp lỗi giống các lượt exact trước. Các lượt trung gian dừng để sửa mutation canvas/alias, hoặc hết 1200 giây, được giữ riêng và không tính là qua. Mỗi sửa đã có negative twins và focused kiểm lại.

NX17 cấm browser nên mọi lượt selector đặt CHROME_PATH/PW_PATH tới đường dẫn không tồn tại để test raster tùy chọn hiện có tự ghi ENV skip. Không sửa test, không khởi chạy Chromium; selector cuối có 18 skips sẵn có do thiếu input/môi trường, focused acceptance vẫn không skip. Không đo FPS/GPU, không diag/tour vì không sửa thế giới/render.

Đối chiếu cùng BASE, dependency sẵn có và tên test: d5_brand thiếu key fleet; e10_hermetic_census có 12 input chưa khai báo; gfx_xb2a_provides có cạnh street/input → kits/plan; v2/contracts báo purity ở rare_items — đều lỗi đã có (`base_final_comparison.log`, exit 1; 3 pass/4 fail gồm cả malformed fixture). Không sửa các gói ngoài phạm vi. HUD và ui3_brand qua ở BASE nhưng candidate từ chối các lời gọi Band/Banner chưa chứng minh được và chữ HTML in hoa ở cẩm nang. Ngoài ra, case “lưới nội dung: khoá …” trong build_pages.test có fixture được gọi là ok nhưng chứa cú pháp JS hỏng `const desk-top = 1`; BASE cho qua (base_malformed.log: 1 test, exit 0; base_final_comparison cũng xác nhận), candidate báo parse error theo yêu cầu NX17. Đây là ba lỗi tích hợp mới do ràng buộc fail-closed, không gọi là lỗi nền. Không thêm ngoại lệ theo tên biến/hàm/file để làm chúng qua.

## Contracts, scope và bàn giao

`requires.json`/`requires_recheck.json`: 12/12 match trên saved BASE. `provides.json`: 3/3 regex source match và tên behavior test/result tương ứng, không có version constant mới. Đã giữ nguyên raw signLikeLiterals/signCallLiterals, brandHits, lexer/contextHits, bảng pattern, validateAllowlist và shape kết quả cũ. `contracts_scope.json` kiểm 83 declaration không đổi và 13 tệp bảo vệ. `frozen_gates.json` so byte phần còn lại của checkContent/planBuild sau khi bỏ đúng các thay đổi phân loại chữ: CONTENT_DENY, PROVENANCE, secrets, embedded image, path/IP/asset/reference/audio không đổi.

Chỉ đổi hai tool được giao, thêm classifier, test và báo cáo này. Kiểm scope bao gồm staged, unstaged, untracked; manifest/baselines/brand rules/pins/catalogue/mọi game source và toàn bộ test cũ giữ nguyên. Không đổi Activities/chess Board v1/fishing-kite, KNOWLEDGE.md hoặc các đường dẫn cấm. Không network/install/model call/sub-agent/browser/release/push/deploy. Probe phân loại offline đã đọc 839 tệp JS được manifest chọn: không parse/flow-budget error, 79 tệp có sign record cần kiểm; record không đồng nghĩa mọi chữ đều bị từ chối. Không gọi production planBuild. Helper subprocess có timeout 25 giây; lệnh kiểm thử trọng tâm/selector dùng timeout và helper xóa NODE_TEST_CONTEXT và kiểm số test thực chạy khi gọi node --test. Tự rà soát acceptance 1–4 cùng lệnh/exit/bằng chứng lưu tại `/work/evidence/nx17/self_review.md`. Sau commit báo cáo chạy accept_check của primer với bản spec đầy đủ; đây chỉ xác nhận bàn giao PARTIAL, không thay kết quả selector hoặc chứng nhận release.

## NX17 (2026-11-08)

Ghi chú append-ready cho integrator, chỉ nối EOF KNOWLEDGE.md khi merge: cổng Pages/brand dùng source_text_context offline để miễn đúng span có bằng chứng option/HUD/control, Error, SVG geometry và dữ liệu prefix. Tên công cộng của planBuild đến từ LANDMARK_SIGNS, LANDMARKS.name và so_index row cong_trinh/place của đúng commit được chọn, so exact NFC/case/space; checkout/dirty catalogue không cấp quyền cho snapshot cũ. Sign flow ưu tiên cao hơn UI; unknown/computed/escaped/malformed fail closed. Hai collision kỹ thuật có điều kiện hẹp và sign twins; không sửa bảng brand/allowlist/baseline. Focused 31/31 và pattern 10/10; tích hợp còn input chưa phân loại, giữ PARTIAL. Không có thay đổi world/render hay chứng nhận release toàn xanh.

STATUS: PARTIAL: đã gỡ các báo nhầm có bằng chứng; còn luồng biển chưa xác định và ba kiểm tra tích hợp mới bị chặn bảo thủ; selector cuối có bảy tệp lỗi (bốn cũ, ba mới).
