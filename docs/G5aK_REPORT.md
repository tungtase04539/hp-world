# G5aK — thống nhất frame vận tải với G14

Follow-up G5aKFU ngày 2026-11-07 được ghi riêng ở cuối báo cáo. Các mục G5aK
dưới đây giữ kết quả lịch sử của lượt bị ngắt, không thay bằng số liệu mới.

Ngày 2026-11-07. Contract vận tải đã được sửa và probe G5g đạt 5/5 với
kit thật; ba bộ test mới đạt 29/29 và full client có 0 tên lỗi mới.
Nghiệm thu toàn bộ còn thiếu phần
Chromium bị ngắt và các cổng kế thừa nêu dưới đây.

Archive BASE 6351009443ee1be0ceb2af2dec58aa8960d7a9fb, lấy bằng
git rev-list --max-parents=0 HEAD; cây đối chứng /work/base, candidate
/work/repo. Primer đọc đầu tiên; input G5aK kiểm SHA256SUMS 3/3
(input_hashes.txt). Một tác tử, không cài gói, không push, không sửa default
boot. Bằng chứng trong /work/evidence/g5ak/, trần 40 MiB.
Tự rà từng mục và cổng chưa đạt: /work/evidence/g5ak/self_review.md.

## Quyết định 1–4 và thay đổi

1. G14 thêm hai prop Element tuỳ chọn headerElement/footerElement, cùng
   cách đặt tên và cơ chế render với bodyElement. Mỗi paint re-append node
   caller từ merged props. Header/footer độc lập, null phục hồi default.
   js/ui/v2kit.js:376–383 là nhánh duy nhất đổi cấu trúc render.
   js/ui/v2kit.js:447–454 phục hồi đúng Element đang focus trong slot nếu
   còn trong root; nhánh phục hồi data-action cũ được giữ.
   Chú thích slot ở js/ui/v2kit.js:298 được cập nhật. Models, KIT_COMPONENTS,
   KIT_COPY, glyphs, formatters, imports và css/v2/kit.css không đổi.
2. Frame giữ model công khai remainingS (giây) và quality; chỉ tại kit
   boundary đổi sang remainingMs/value. Hàm đổi đơn vị ở
   js/jobs4/transport/frame.js:4; render/update ở :107, :115–117, :252–264.
   Không có alias đơn vị mới trong shared kit.
3. Nhãn Ước tính/Estimate và data-orientation thuộc slot quality của G5a,
   theo D5 §1.2. Nhãn ở js/jobs4/transport/frame.js:255, hướng ở :118–119,
   :215; css/v2/transport.css:65–81 định dạng hai hướng. Không truyền
   estimated/orientation/lang vào kit.
4. Không nhận header/footer làm slot trong kit: service đang dựa vào việc
   bỏ qua tên đó. Không thêm adapter/kit thứ hai, không chữa bằng re-attach
   thủ công sau update. Giữ transport_g14_kit_required (:236–237) và
   transport_g14_slot_contract (:265); assertion slot nay qua với kit thật.

Sau paint title, ownRoot tại js/jobs4/transport/frame.js:94 phục hồi
class g5t-frame, aria-label nghề và dataset theme/motion/hand/glass/input/layout;
display giữ trạng thái hidden (:106–108). Timer chỉ update khi giây hiển thị
thay đổi; meter theo value; root theo title; text chỉ ghi khi đổi; keycaps
chỉ dựng lại khi settings thực sự đổi (:102–134, :225). API công khai,
layout math, camera, controls, keyboard và dispose giữ nguyên.

css/v2/transport.css:2 thêm specificity thắng provisional kit chrome ở mọi
thứ tự CSS; :52 xoá box của ba wrapper và giữ position static; :57 định dạng
timer thật. Tất cả scoped trong g5t-frame và dùng token cho màu.
docs/v2/G5_TRANSPORT.md:136, :158 là đúng hai đoạn hợp đồng được sửa.

tools/qa/g5a_stage.html:42 dùng createV2Kit thật, nạp kit.css; :75 đổi thứ tự
CSS và :100 thu computed style/rect. tools/qa/g5a_shots.mjs:108–160 kiểm ma
trận 12 ảnh, cộng hai cấu hình tay trái; :180–194 kiểm G5c/G5d; đường stock
diag qua CDP có sẵn vẫn ở :44 và :196–203. Hai stage G5c/G5d sửa tên props
trong doubles để còn mount được; không sửa các mount sản phẩm.

## Hợp đồng cuối

| Bề mặt | Props tại kit boundary | Hành vi |
|---|---|---|
| MiniGameFrame | title, headerElement, bodyElement, footerElement | Header/footer là Element tuỳ chọn và độc lập; mỗi wrapper chứa đúng node caller. Header thay title/timer/meter mặc định, footer thay abandon mặc định |
| ShiftTimer | remainingMs | Math.max(0, remainingS) * 1000 nếu remainingS hữu hạn; ngược lại gửi rõ null để xoá giá trị cũ trong merged props |
| QualityMeter | value | Lấy model quality; G14 format và chấm band |
| Slot quality | Nhãn VI/EN, data-orientation | G5a sở hữu; horizontal khi touch, vertical khi keys |
| update | Merged props; giữ root | Repaint re-append slot từ props; node append tay vào kit root bị bỏ |
| Ngôn ngữ | createV2Kit({lang}) | Không truyền lang vào renderer/update |

## K1–K5: kiểm Node và parity

Các lệnh dưới chạy từ checkout tương ứng, serial. Raw TAP và exit code
được giữ riêng; không tính skip/TODO là đạt.

    node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5aK_*.test.mjs

| Cổng | BASE | Candidate | Bằng chứng |
|---|---|---|---|
| K1, 12 test slot thật | Có assertion đỏ thực, không lỗi thiếu module/test | 12/12 | base_fail.txt, focused_new.txt |
| K2, 14 test frame/mount thật | 14 lỗi transport_g14_slot_contract | 14/14 | base_fail.txt, focused_new.txt |
| K4 caller guard, 3 test | 3/3 | 3/3 cùng test, không assertion đỏ giả | callers_base.txt, callers_final.txt |
| Tổng ba file mới | 5 đạt / 24 lỗi, exit 1 | 29 đạt, 0 skip/TODO, exit 0 | base_fail.exit, focused_new.exit |

Ba file mới được viết và copy vào BASE trước sửa sản phẩm; lần đỏ ban đầu
giữ trong base_fail_initial.txt. Sau tăng assertion thay footer, cùng ba file
cuối được copy lại và chạy trên BASE/candidate (base_fail.txt/focused_new.txt).
K1 kiểm default header/body/abandon, từng slot độc lập, ba title repaint,
identity và không duplicate wrapper, control node append tay bị bỏ, null,
thay Element, focus đúng node và focus abandon cũ, giá trị không phải Element.

K2 kiểm cả xe_om/taxi/giao_hang/xe_tai, 04:00 và 1,25 → 03:00 và 1,00;
giây âm → 00:00; NaN/Infinity/undefined/null → dấu — với prop null thực.
Mỗi frame có đúng một timer/meter trong slot G5a; không có title do frame
kit tự sinh hoặc abandon (title riêng bên trong QualityMeter vẫn có).
Identity 8 slot và 3 layer giữ qua nhiều update, title, settings, ba viewport;
root class/aria-label/dataset/hidden giữ đúng. Spy chỉ nằm trong test và luôn
forward sang kit thật, cấm mọi key cũ và kiểm đúng tập key cho từng call.
Leave/C1/C2 mỗi action đúng một lần; detach glyph/override không dispose;
host/listener/pointer-events/camera/control được phục hồi; dispose lặp và
update/resize/mount sau dispose no-op; claimContextActions ném được rollback.
Bốn mount thật chạy task/clock/vehicle/scene ports tối thiểu, ba update và
dispose, không lỗi hoặc leak.

| 600 tick, remainingS 240 → 230 | ShiftTimer update | QualityMeter update | MiniGameFrame update | Keycaps rebuild |
|---|---:|---:|---:|---:|
| xe_om | 10 | 0 | 0 | 0 |
| taxi | 10 | 0 | 0 | 0 |
| giao_hang | 10 | 0 | 0 | 0 |
| xe_tai | 10 | 0 | 0 | 0 |

Các giá trị trên là số lần gọi, không là chứng nhận FPS/GPU.

K3 chạy nguyên vẹn probe đính kèm, kiểm SHA không đổi:

    G5G_ROOT=/work/base node --test --test-reporter=tap --test-concurrency=1 /work/attach/G5aK-in/semantic_ui.test.mjs
    G5G_ROOT=/work/repo node --test --test-reporter=tap --test-concurrency=1 /work/attach/G5aK-in/semantic_ui.test.mjs

BASE 1 đạt / 4 lỗi transport_g14_slot_contract, exit 1; candidate 5/5,
exit 0. Bằng chứng probe_base.txt/.exit, probe_final.txt/.exit.

K4 parity:

    node /work/evidence/g5ak/kit_parity.mjs /work/base /work/repo

26 component, 71 trạng thái từ fixture gallery; VI/EN × tier 1/2, MiniGameFrame
có/không bodyElement; 288 case × render và hai update = 864 DOM snapshot.
1.440 model comparison, 35 case cho đủ 12 formatter; exports/KIT_COMPONENTS/
KIT_COPY/D1_GLYPHS bằng nhau. Port/service/food mỗi chuỗi 4 snapshot
(mount/update/setEstimate hoặc state/dispose), 0 khác biệt hành vi/DOM.
Caller guard chứng minh food còn tìm được timer/meter/abandon; port tìm header
và chuyển abandon thành leave; service tự compose không còn mini-header/
abandon. kit_parity.json/.txt/.exit giữ số đếm và từng case.

Kiểm trực tiếp qua Node file URL: 516 snapshot có tiền tố file:///work/base/
hoặc file:///work/repo/ do import.meta.url; chỉ hai tiền tố đó được chuẩn hoá
thành file:///CHECKOUT/, không bỏ field hoặc suffix URL. Giới hạn này được
kiểm thêm bằng một lượt raw-byte độc lập, không dựa vào chuẩn hoá DOM.

Chính lệnh kit_parity.mjs ở trên gọi thêm kit_byte_parity.mjs bằng built-in
SourceTextModule (Node --experimental-vm-modules). Mỗi cây nạp nguyên văn 85
module nguồn, đặt import.meta.url về cùng origin https://parity.invalid/
như khi phục vụ hai checkout tại cùng URL; không sửa mã renderer/caller,
không thay export, không fetch mạng, không chuẩn hoá serialization. Cùng
fake document, 288 case / 864 DOM snapshot và ba chuỗi caller × 4 snapshot
bằng nhau TỪNG BYTE, normalizedFields=0, diffs=0. Kết quả trong
kit_byte_parity.json và kit_parity.json.sameOriginRawDom; exit 0. Node giữ
nguyên warning nhiều instance Three/experimental VM trong log; không phải
lỗi browser hoặc một renderer thay thế.

K4 các test G14, g3h_ui, g6a_client/g6f_client/g6f_smoke, g4f_*, g4b_hud,
mọi g3*/g4*/g6* mount cùng K5 g5a_*, g5b_*, g5c_*, g5d_*, g5e_* được chọn
trong regression_command.json (42 file). BASE và candidate cùng 446 test:
442 đạt / 1 lỗi / 3 skip, exit 1 (regression_base.txt, regression_final.txt).
Các test ngoài G5 không bị sửa. g5a_ports vẫn đạt kiểm controller-shaped kit
phải ném và rollback. Lỗi duy nhất thuộc K5 được mô tả tiếp theo; K5 chưa xanh.

Lỗi kế thừa: G5a regression: generator --check verifies the actual generated
owner G5 table without writing, tests/v2/g5a_data.test.mjs:31.
Regenerate ra ngoài repo bằng:

    node tools/v2/gen_g5_data.mjs --input /work/attach/G5a-in --out-root /work/evidence/g5ak/generated_reference

Chỉ hai provenance hash khác: sources.content/v2/places.json và
sources.js/shared/constants.js; payload còn lại bằng nhau. Tracked table
BASE/candidate cùng SHA256 9cf7f839d1b645f6b4671464f522fc7e26de494b7b4482d0c896fc36c7d41fa6.
stale_data_diff.json và stale_data_minimal.diff ghi chính xác hai dòng cần
owner G5a/integration regenerate ở content/v2/jobs_transport.json:17744,
:17746. Generated reference được gzip, không nhập vào repo. File content
ngoài allowlist nên không sửa hoặc che lỗi bằng test.

Ba skip kế thừa: hai test G5b cần ancestor trước archive root (G5b flag off,
G5b hooks) và G5c supplied SVG parser thiếu /work/attach/G5c-in. Không tính
chúng là PASS.

## Các dòng test double đã đổi

Chỉ năm dòng dưới đây; mọi assertion khác giữ nguyên. Code cũ → code mới được chép chính xác theo diff:

| File:dòng | Cũ → mới |
|---|---|
| tests/v2/g5a_frame.test.mjs:28 | `if (name === 'MiniGameFrame') { assert.ok(props.header instanceof El); assert.ok(props.body instanceof El); assert.ok(props.footer instanceof El); el.append(props.header, props.body, props.footer); }` → `if (name === 'MiniGameFrame') { assert.ok(props.headerElement instanceof El); assert.ok(props.bodyElement instanceof El); assert.ok(props.footerElement instanceof El); el.append(props.headerElement, props.bodyElement, props.footerElement); }` |
| tests/v2/g5a_frame.test.mjs:54 | `frame.update({ remainingS: 59, quality: 1.2 }); assert.ok(s.updates.some(u => u.props.remainingS === 59));` → `frame.update({ remainingS: 59, quality: 1.2 }); assert.ok(s.updates.some(u => u.props.remainingMs === 59000));` |
| tests/v2/g5a_ports.test.mjs:32 | `MiniGameFrame: props => { const root = new Element(doc); root.append(props.header, props.body, props.footer); return root; },` → `MiniGameFrame: props => { const root = new Element(doc); root.append(props.headerElement, props.bodyElement, props.footerElement); return root; },` |
| tests/v2/g5c_mounts.test.mjs:27 | `const render = name => props => { calls.push(name); const e = new El(doc); e.props = props; if (name === 'MiniGameFrame') e.append(props.header, props.body, props.footer); return e; };` → `const render = name => props => { calls.push(name); const e = new El(doc); e.props = props; if (name === 'MiniGameFrame') e.append(props.headerElement, props.bodyElement, props.footerElement); return e; };` |
| tests/v2/g5d_acceptance.test.mjs:246 | `renders.push(name); const el = new Element(doc); if (name === 'MiniGameFrame') el.append(props.header, props.body, props.footer); return el;` → `renders.push(name); const el = new Element(doc); if (name === 'MiniGameFrame') el.append(props.headerElement, props.bodyElement, props.footerElement); return el;` |

Không nới assertion. Diff đầy đủ trong test_doubles.diff. Hai oracle trong
test G5aK mới được siết thêm: timer đúng từng mốc 0/503/1009 ms; meter của
fixture đứng yên đúng 1,25 (hai nghề chở khách) hoặc 1,00 (giao hàng/xe tải).
Ba file cuối đã copy lại vào BASE và chạy serial trước khi chốt.

## K6 và stock diag của K7: phiên Chromium bị ngắt

Lệnh duy nhất:

    node tools/qa/g5a_shots.mjs --out /work/evidence/g5ak/shots

Helper /opt/box/game-shot.mjs sở hữu một Chromium 156/SwiftShader; shooter
chỉ attach CDP vào đó. World được vào game, WebGL2, tier 1; hpReady 61.339 s,
startReady 78.711 s. Đây là thông tin readiness, không phải số đo hiệu năng.
World summary dừng ở phase settle, chưa có ảnh world cuối/pass.

Lúc 02:30:54 UTC, exec session 57056 kết thúc mã 143. Không còn browser/helper/
shooter process; không có runner exit file hoặc fatal cuối. Không xác định
nguyên nhân; cgroup memory.events không ghi OOM. Không khởi chạy phiên thứ hai.
browser_interruption.json giữ các sự kiện quan sát; không suy diễn lỗi sản phẩm.

8/14 cấu hình đã hoàn tất trước khi ngắt, 8 ảnh PNG:

| Ảnh trong shots/shots/ | Viewport | CSS |
|---|---|---|
| pc-day-kit-before.png | 1280×720 | Kit trước |
| portrait-day-kit-before.png | 390×844 | Kit trước |
| landscape-day-kit-before.png | 844×390 | Kit trước |
| pc-night-kit-before.png | 1280×720 | Kit trước |
| portrait-night-kit-before.png | 390×844 | Kit trước |
| landscape-night-kit-before.png | 844×390 | Kit trước |
| pc-day-kit-after.png | 1280×720 | Kit sau |
| portrait-day-kit-after.png | 390×844 | Kit sau |

Trong tám case đã ghi: nền root transparent, padding/border 0, max-width none,
shadow none; wrapper static, margin/padding/border/min-height 0 và height 0.
Slot/action rect khớp layout với tolerance 0,1 px (mạnh hơn ±1 px), gap nhỏ
nhất 8 px, C1 56 px, C2 44 px, không overlap hoặc overflow; estimate đúng một
nhãn và orientation đúng input; giá trị timer 04:12, meter 1,18; pointer action
đúng. 0 pageerror / console error / request failure đã quan sát trên stage.
Hai cặp ảnh PC/portrait day trước/sau CSS bằng cả bytes PNG.

K6 chưa đạt: thiếu bốn ảnh kit-after còn lại, hai case tay trái, phần browser
lifecycle cuối, G5c/G5d stage và helper/world final. Stock diag BASE/branch qua
CDP chưa được chạy đến: không có exit code hoặc diag_base/diag_branch log,
không thể khẳng định base == branch. Đường chạy stock assertions vẫn giữ;
shots/diag_not_run.txt ghi rõ phần chưa chạy. Không chạy tools/diag.mjs độc
lập. Host world-diagnostic gate tiếp tục MỞ; ảnh HUD/subset diag_live.json
không được ghi là world PASS. Subset đã quan sát có diag/problems rỗng,
74 xe/10 người đi bộ và các chỉ số traffic lỗi bằng 0; stockDiag=false
trong diag_live.json. Điều này không thay thế stock assertions.

## K7: flag-off và kiểm tĩnh

    node /work/evidence/g5ak/import_scan.mjs
    node tools/waterbfs.mjs
    node tools/ci_brand_grep.mjs
    git diff --check

Static scan từ index.html/js/main.js cho 431 file trong cả hai cây; graph bằng
nhau, mọi file sửa đều ngoài graph, index.html và js/main.js bằng bytes.
Danh sách đầy đủ trong import_scan.json; không sửa default boot.
Water BFS BASE/candidate đều exit 0, cả năm điểm đến được (water_base.txt,
water_final.txt); generated debug PNG không đưa vào patch.

Brand BASE/candidate cùng exit 1: một hit kế thừa js/gfx/profile.js:4, 77
allowed, 0 stale; logs bằng nhau. Hai file JS runtime sửa được quét bằng
scanBrandText nguyên gốc: 0 hit/0 skipped (brand_changed.json). Global brand
gate còn FAIL, owner graphics/brand; không sửa ngoại phạm vi.

REQUIRES trước coding 19/19 trong requires.txt; Provides 9/9 trong
provides.txt (mỗi regex chạy JS RegExp với flag m). Scope check hiện không có
file ngoài allowlist; KNOWLEDGE phần cũ nguyên bytes và đúng một section EOF;
kit.css không đổi. git diff --check cuối exit 0; scope_check.json, name_status_final.txt và
diff_stat_final.txt ghi đối chiếu cuối với allowlist. Checkpoint e8b1599
lúc 02:35:35 UTC, phút 45:45 từ mốc đầu lượt, trước hạn 110 phút.

## K8: full suite và server boundary

BASE chạy trước implementation; candidate chạy sau checkpoint, cả hai serial:

    CHROME_PATH=/work/evidence/g5ak/chromium-disabled PW_PATH=/work/evidence/g5ak/pw-disabled.mjs node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs

Hai đường browser/PW đều không tồn tại; không dùng timeout 0. Command đầy đủ
và environment ở client_final_command.json; raw TAP/exit giữ ở client_base.txt,
client_final.txt và hai file .exit. compare_suites.py đối chiếu theo tên, giữ
hierarchy, số lần xuất hiện, SKIP/TODO và chỉ chuẩn hoá prefix checkout.

| Full client | Tổng | Đạt | Fail | Cancelled | Skip | TODO | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|
| BASE | 4916 | 4738 | 31 | 1 | 138 | 8 | 1 |
| Candidate | 4945 | 4770 | 31 | 1 | 135 | 8 | 1 |

0 tên lỗi mới, 0 tên lỗi biến mất, 0 tên test bị mất; 29 test G5aK mới đều đạt.
32 tên not-ok kế thừa gồm 31 fail và 1 cancelled, không tính TODO. Ba pass
còn tăng thêm là N1 lite male/female hold and release after clip update và hai
H7/H6 male/female launch/hold: BASE không có assets_lite, candidate có asset
lite của lượt. Bốn case A12 tiếp tục skip ở cả hai nhưng lý do thiếu input
bớt A12_LITE_SOURCE_ROOT ở candidate. Đây là khác biệt đầu vào môi trường;
không dùng ba pass đó làm bằng chứng regression có đối chứng. Từng tên,
outcome và directive trước/sau có trong suite_comparison.json.

Các tên not-ok kế thừa, BY TEST NAME:

- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- club polling preserves edited form after focus moves to submit and sends the original draft
- all shipped VI/EN keys and text are complete and intact
- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- E3c1 REQUIRES verified against saved immutable BASE
- E3c1 Provides plus shapesContain
- E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged
- E3c1 gate gap coverage remains passing
- E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- vendor integrity, inert runtime imports, game isolation and WebGL2-only new code
- X0a all static shader targets exist
- XB4a runtime import allowlist, no new game imports, no network or obsolete renderer API
- XB4b modules import without browser globals and no game module imports shadows
- XB4d new modules import without DOM and contain only authorised imports, no runtime consumers
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs
- frame annotations reject allocation syntax; blank river and lazy byte budget
- a join waits for an outstanding leave instead of being deleted by its late response
- temporary offline poll preserves the room; expired presence rejoins through authority
- revoked access closes the room and never rejoins; account changes cannot restore it
- an obsolete poll cannot replace a newly joined room
- E3 scope: export and road-index contracts remain local
- shared modules stay pure, frozen exports and no live imports
- G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist
- G3c leaves dormant G3a files byte-identical to the delivered baseline
- G5a regression: generator --check verifies the actual generated owner G5 table without writing
- G9 real Chromium Fleet phone: widths, contrast, populated desktop scroll, shell detents and transaction replay
- migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS
- migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS

server_imports.txt ghi grep không tìm import file sửa trong server/**,
exit 1 của rg nghĩa không match; theo điều kiện K8 không cần chạy server
suite. Không claim một server suite đã chạy.

## Output REQUIRES / Provides

Chạy đúng regex với flag m, không chỉ tìm chuỗi gần giống:

requires.txt:

    PASS js/ui/v2kit.js :: export\s+const\s+createV2Kit\b
    PASS js/ui/v2kit.js :: export\s+const\s+KIT_COMPONENTS\b
    PASS js/ui/v2kit.js :: export\s+const\s+MiniGameFrameModel\b
    PASS js/ui/v2kit.js :: \bbodyElement\b
    PASS js/jobs4/transport/frame.js :: export\s+const\s+createTransportFrame\b
    PASS js/jobs4/transport/frame.js :: transport_g14_slot_contract
    PASS js/jobs4/transport/xe_om.js :: export\s+const\s+mountXeOm\b
    PASS js/jobs4/transport/taxi.js :: export\s+const\s+mountTaxi\b
    PASS js/jobs4/transport/giao_hang.js :: export\s+const\s+mountGiaoHang\b
    PASS js/jobs4/transport/xe_tai.js :: export\s+const\s+mountXeTai\b
    PASS js/jobs4/port/index.js :: export\s+function\s+createPortKit\b
    PASS js/jobs4/port/frame.js :: export\s+const\s+createPortFrame\b
    PASS js/jobs4/service/frame.js :: export\s+function\s+createServiceFrame\b
    PASS js/jobs4/service/index.js :: export\s+function\s+mountServiceJob\b
    PASS js/jobs4/food/hud.js :: export\s+function\s+createFoodHud\b
    PASS tests/v2/harness.mjs :: export\s+function\s+loadTables\b
    PASS css/v2/kit.css :: \.v2k-mini-header\s*\{
    PASS css/v2/transport.css :: \.g5t-frame\.g5t-frame
    PASS docs/v2/G5_TRANSPORT.md :: ^## Injected frame and G14 port
    19/19

provides.txt:

    PASS js/ui/v2kit.js :: \bheaderElement\b
    PASS js/ui/v2kit.js :: \bfooterElement\b
    PASS js/ui/v2kit.js :: v2k-mini-footer
    PASS js/jobs4/transport/frame.js :: \bheaderElement\b
    PASS js/jobs4/transport/frame.js :: \bfooterElement\b
    PASS js/jobs4/transport/frame.js :: \bremainingMs\b
    PASS tests/v2/g5aK_transport_kit.test.mjs :: \bcreateV2Kit\b
    PASS tests/v2/g5aK_kit_slots.test.mjs :: \bheaderElement\b
    PASS docs/v2/G5_TRANSPORT.md :: \bheaderElement\b

## Scope và bàn giao

17 file thuộc allowlist: KNOWLEDGE.md; css/v2/transport.css;
docs/G5aK_REPORT.md; docs/v2/G5_TRANSPORT.md; js/jobs4/transport/frame.js;
js/ui/v2kit.js; ba tests/v2/g5aK_*.test.mjs; tests/v2/g5a_frame.test.mjs;
tests/v2/g5a_ports.test.mjs; tests/v2/g5c_mounts.test.mjs;
tests/v2/g5d_acceptance.test.mjs; tools/qa/g5a_shots.mjs;
tools/qa/g5a_stage.html; tools/qa/g5c_stage.html; tools/qa/g5d_stage.html.
Không sửa content, server, shared, mount, port/service/food, test G14/G3/G4/G6,
default boot, manifest, package/lock, asset hoặc cấu hình bị cấm.

git diff --name-status so với archive BASE (17/17 đúng allowlist):

    M	KNOWLEDGE.md
    M	css/v2/transport.css
    A	docs/G5aK_REPORT.md
    M	docs/v2/G5_TRANSPORT.md
    M	js/jobs4/transport/frame.js
    M	js/ui/v2kit.js
    A	tests/v2/g5aK_callers.test.mjs
    A	tests/v2/g5aK_kit_slots.test.mjs
    A	tests/v2/g5aK_transport_kit.test.mjs
    M	tests/v2/g5a_frame.test.mjs
    M	tests/v2/g5a_ports.test.mjs
    M	tests/v2/g5c_mounts.test.mjs
    M	tests/v2/g5d_acceptance.test.mjs
    M	tools/qa/g5a_shots.mjs
    M	tools/qa/g5a_stage.html
    M	tools/qa/g5c_stage.html
    M	tools/qa/g5d_stage.html

G5gc nhận đúng chín Provides của yêu cầu; contract sản phẩm đã có test thật.
Các gap K5/brand thuộc owner khác và K6/K7 Chromium còn mở. Không bật public
hoặc chứng nhận host world/GPU từ lượt này.

STATUS: PARTIAL: K5/brand kế thừa chưa đạt; K6/K7 thiếu kiểm Chromium và stock diag sau khi phiên duy nhất bị ngắt (143).

## G5aKFU — polish và hoàn tất bằng chứng QA (2026-11-07)

Lượt này dùng snapshot một commit được cung cấp, kiểm điều kiện bằng nội dung:
stockDiag trong shooter 6 dòng, footerElement trong kit 4 dòng và
v2k-mini-footer trong kit.css 1 dòng. Không truy ancestor hoặc dựng lại cây
BASE. Primer được đọc đầu tiên; chỉ một tác tử, không cài gói, không push.
Nguồn và điều kiện ban đầu ở `/work/evidence/G5aKFU/start.json`.

### Thay đổi trong phạm vi follow-up

- Nhãn Ước tính/Estimate tăng 9 → 10 px; số và band tăng 11 → 12 px.
  Slot touch vẫn 44 px, PC vẫn 176 px; timer, model và API G14 giữ nguyên.
- Thước dọc dùng grid: các hàng chữ giữ chiều cao theo token, body là size
  container, track dài `calc(100cqh - var(--micro-line) - var(--g5t-quality-gap))`.
  Gap lấy từ `--space-1 / 2`, độ dày từ `--space-3`; bỏ width 110 px và margin
  49 px. Chỉ xoay track sau khi đã tính đúng phần cao còn lại trong slot.
- Tick `::after` nằm ở đầu mút fill, rộng `--space-1 / 2`, màu `--ink`.
  Tick di chuyển theo fill của kit; số/band vẫn do G14 tạo, không thêm prop,
  không đổi `headerElement`, `footerElement` hoặc `remainingMs`.
- Shooter chạy stock diag trước ma trận, rồi tạm freeze riêng trang world
  nền bằng CDP trong lúc kiểm HUD và resume trước khi helper hoàn tất.
  Tránh world CPU tranh render với stage; helper vẫn sở hữu Chromium.
  Ghi đủ 14 ảnh nominal (thêm hai case tay trái), đo font, nội dung meter,
  tỷ lệ fill/aria và tick; đo thêm 8 case PC ±20% chiều cao slot, ở cả hai
  theme/thứ tự CSS. Ảnh stress chỉ crop meter; các probe này tách khỏi phép
  so rect với frame.layout của 14 cấu hình nominal.

### Các test theo thứ tự nghiệm thu

Chạy BASE snapshot trước sửa, rồi candidate sau sửa CSS, cùng preload DOM
có sẵn và cùng thứ tự. Lệnh chung từ root:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5aK_*.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5a_*.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5c_mounts.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5d_acceptance.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g14_*.test.mjs
```

| Nhóm, đúng thứ tự | Snapshot ban đầu | Candidate | Exit candidate |
|---|---|---|---|
| g5aK_* | 29/29 | 29/29 | 0 |
| g5a_* | 41 pass / 1 fail / 1 skip | 41 pass / 1 fail / 1 skip | 1 |
| g5c_mounts | 14/14 | 14/14 | 0 |
| g5d_acceptance | 18/18 | 18/18 | 0 |
| g14_* | 124/124 | 124/124 | 0 |
| Tổng | 226 pass / 1 fail / 1 skip | 226 pass / 1 fail / 1 skip | — |

Lỗi duy nhất là `G5a regression: generator --check verifies the actual
generated owner G5 table without writing`, tại `g5a_data.test.mjs:31`:
`stale content/v2/jobs_transport.json`. Regenerate ra ngoài repo bằng cùng
input xác minh cho đúng hai khác biệt ở `provenance.sources`: hash của
`content/v2/places.json` và `js/shared/constants.js`; phần còn lại giống nhau.
Bảng và generator ngoài allowlist, giữ nguyên; không nới assertion hoặc
che lỗi. `stale-data-diff.json`, `generator-reference.log` và bản tham chiếu
JSON gzip lưu chứng cứ. Skip duy nhất là flag-off parity cần `HPW_G5A_BASE`;
snapshot không có cây đối chứng đó. TAP/commands/exit nằm trong
`tests-baseline/` và `tests-accepted/`. Không coi skip là pass. G5e E1 và brand
là cổng kế thừa đã ghi ở phần lịch sử, không chạy lại trong follow-up này.

### QA Chromium — hoàn tất

Lệnh cuối, sau đúng năm nhóm test trên:

```sh
node tools/qa/g5a_shots.mjs --out /work/evidence/G5aKFU/accepted
```

Runner exit 0, pass=true, đủ 14/14 cấu hình nominal và 8/8 probe chiều cao.
0 pageerror / 0 console error / 0 request failure trên stage. Helper world
cũng exit 0/pass=true, 0 pageerror / console error / JS-GLB request hỏng;
world đã được resume và có ảnh cuối. Chỉ một Chromium mỗi lượt, các lượt
chạy nối tiếp. Chromium CPU/SwiftShader, tier 1: chỉ chứng minh chức năng,
không chứng nhận hiệu năng hoặc GPU thật.

| Case | Viewport | Rect Δ max (px) | HUD gap min (px) | C1/C2 min (px) |
|---|---|---|---|---|
| pc-day-kit-before | 1280×720 | 0 | 8 | 56/44 |
| portrait-day-kit-before | 390×844 | 0 | 8 | 56/44 |
| landscape-day-kit-before | 844×390 | 0 | 8 | 56/44 |
| pc-night-kit-before | 1280×720 | 0 | 8 | 56/44 |
| portrait-night-kit-before | 390×844 | 0 | 8 | 56/44 |
| landscape-night-kit-before | 844×390 | 0 | 8 | 56/44 |
| pc-day-kit-after | 1280×720 | 0 | 8 | 56/44 |
| portrait-day-kit-after | 390×844 | 0 | 8 | 56/44 |
| landscape-day-kit-after | 844×390 | 0 | 8 | 56/44 |
| pc-night-kit-after | 1280×720 | 0 | 8 | 56/44 |
| portrait-night-kit-after | 390×844 | 0 | 8 | 56/44 |
| landscape-night-kit-after | 844×390 | 0 | 8 | 56/44 |
| portrait-left | 390×844 | 0 | 8 | 56/44 |
| landscape-left | 844×390 | 0 | 8 | 56/44 |

Rect so với frame.layout đều lệch tối đa 0 px,
trong tolerance 0,1 px (mạnh hơn ±1 px yêu cầu); không overlap, HUD gap nhỏ
nhất 8 px. Với touch, khoảng cách tới steering/throttle
nhỏ nhất 8 px. C1 nhỏ nhất 56 px;
C2 và leave đều ít nhất 44 px. C1/C2/throttle thực nhận đúng pointer actions.
Root/wrapper không tạo chrome hoặc chiều cao ngoài layout ở cả hai thứ tự CSS.
Giá trị kit thật giữ 04:12 và 1,18; nhãn estimate đúng một lần, orientation
đúng touch/keys. Font thực đo 10/12/12 px, không cần revert về cỡ cũ.

Thước PC dày 12 px, dài 120 px ở slot cao 176 px; khi slot cao 140,8/211,2 px
(80%/120%), track dài khoảng 84,8/155,2 px. Cả estimate/data/band/track/fill
nằm trong slot và không đè nhau, tỷ lệ fill khớp aria của kit (1,18/1,25),
tick hiện diện ở cả hai theme và hai thứ tự CSS. JSON lưu kích thước thô
đến subpixel; 8 ảnh crop stress lưu cạnh 14 ảnh nominal. Đã xem ảnh PC
ngày/đêm, hai chiều cao stress và phone; đây là probe riêng cho meter,
không thay đổi phép so frame.layout của 14 case nominal. Sáu cặp ảnh nominal
và bốn cặp ảnh stress trước/sau thứ tự CSS giống nhau từng byte PNG
(`image-pairs.json`).

Lifecycle G5a đạt suppression khi chat/modal/action disabled, action khi
được bật, camera reverse/restore và dispose lặp: camera/controls/bounds
về 0, host rỗng. G5c và G5d stage đều mounted, update và dispose lặp không
lỗi, camera/controls/scene về 0 và hostChildren=0; G5c còn giải phóng bounds.
Hai stage dùng fixture ports/kit doubles có sẵn; G5a stage dùng createV2Kit
thật. Không nhận là kiểm G2 authority/payment hoặc tích hợp world của hai nghề.

Stock diag chạy đầy đủ qua CDP vào cùng world, liveCompleted=true; SHA256
của stock assertions giữ nguyên. `accepted/diag_branch.txt` có kết quả xe,
giao thông, nhiệm vụ và renderer; mọi chỉ số traffic lỗi bằng 0. Exit 1 chỉ
vì thiếu `audit/herokit_keep_v1.json`, đúng lỗi kế thừa của G5aK. Không có
/work/base nên không chạy đối chứng BASE hoặc nhận hai cây bằng nhau.
Đường stockDiag đã được thực thi; stock world gate vẫn đỏ vì thiếu input,
không đổi thành PASS nhờ subset hoặc helper.

Các lượt bị ngắt được giữ nguyên: `baseline/` chạy một lần trước sửa CSS,
đủ 14 layout nhưng helper 300s đóng giữa stage G5d, stock diag chưa tới.
`final/` là candidate đầu: đủ 14 layout + 8 probe, stock diag đã chạy, nhưng
helper 300s đóng giữa evaluation G5c. Không phải lỗi layout; lỗi lifecycle
runner được sửa bằng cửa sổ 600s/watchdog1800s. Rà runner cũng bỏ yêu cầu
bounds bắt buộc cho G5d vốn không cấp listener đó, và thêm log tăng dần
trước/sau mỗi stage. Một lượt `verified/` tiếp theo được dừng chủ động sau
kiểm ảnh: slot stress 120% bị gaugeSide che trong crop. Runner nâng z-index
riêng meter lúc probe và khôi phục ngay, nên ảnh stress cuối tách khỏi card lân cận. Lượt
`accepted/` cuối kiểm lại toàn bộ mã runner đã sửa.

Bằng chứng chính ở `/work/evidence/G5aKFU/`: `acceptance-summary.json`,
`accepted/shots.json`, `accepted/shots/*.png`, `accepted/shots/world/summary.json`,
`accepted/exit.json`, `accepted/diag_branch.txt`, `tests-accepted/*.tap`,
`tests-accepted/results.json`, `tests-comparison.json`, `scope-check.json`,
`image-pairs.json`, `evidence-manifest.json` và `visual-review.json`.
Ba lượt không hoàn tất vẫn còn JSON/ảnh/log.
Chỉ sửa năm file allowlist; v2kit.js/kit.css và mọi test giữ nguyên bytes,
KNOWLEDGE chỉ append EOF. `git diff --check` đạt. Commit mã: 00fcce7 và 9e38650;
commit báo cáo/bằng chứng được ghi ở kết quả bàn giao cuối.

STATUS: PARTIAL — polish và QA HUD 14/14 + 8/8 hoàn tất; nghiệm thu toàn bộ
chưa xanh do g5a_data stale provenance (1 fail), thiếu HPW_G5A_BASE (1 skip)
và stock diag thiếu hero keep. Các điều kiện này nằm ngoài allowlist;
không có lỗi browser/layout/mount mới, không sửa hoặc che assertion kế thừa.
