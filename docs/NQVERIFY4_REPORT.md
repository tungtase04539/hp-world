# NQVERIFY4 — nghiệm thu gói phát hành ngày 19/11/2026

Commit sản phẩm: `28d1dd9c163ec0b8cab08596e4ba75daa6816f19` (LIVE HOTFIX LINE); nhánh công việc `mac/NQVERIFY4`. Báo cáo là thay đổi Git duy nhất. Không push/deploy/release, không chạm production hoặc Docker.

## Kết luận

Kết luận tại 2026-11-19T02:52:59.520698+00:00: **NO-GO: H1 — CSS font hỏng vẫn chặn khởi động trên Chrome và Safari**. Đã chạy 28/28 ô khởi động bình thường, trong đó 28 đạt; 2/2 ô CSS cố tình hỏng, trong đó 0 đạt; hoàn tất 3/3 hành trình dài.

Ngưỡng GO của chỉ thị verification-only là không có blocker/high được xác nhận trên gói. Các lỗi mức thấp được giữ nguyên, có bằng chứng và đề xuất sửa; job không sửa sản phẩm.

## Phát hiện xếp hạng

## Phát hiện đã xác nhận

Một HIGH được xác nhận ở đối chứng CSS hỏng; CSS nguyên trạng không gây lỗi boot này. Không sửa sản phẩm trong job kiểm chứng.

### H1 — HIGH: font fallback vẫn làm vòng vẽ thành phố lỗi liên tục

- Vị trí: `js/schools/signs.js:92` yêu cầu một face 700 đã tải đủ dải dấu; `js/schools/signs.js:117` lưu lỗi; `js/schools/signs.js:215` ném lại trong `paintPending`. Caller `js/schools/index.js:277` chạy từ updater ở `js/world.js:21540`; catch lúc khởi tạo world không bao quanh tick về sau. `js/bootguard.js:41` chuyển lỗi trong lúc boot thành hộp “Chưa tải được phố”.
- Tái hiện trên **dist ghim**, Chrome/Metal 1366×768, vào bằng landing/năm sinh/nhân vật/VÀO PHỐ; chỉ response `/css/ui3/fonts.css` bị thay bằng một comment không có khai báo font, HTTP 200, cả page và worker; không đổi tệp trên đĩa. Thành phố không vẽ, hiện hộp lỗi. Observer ghi 275 page errors trong lượt này, cùng thông báo `Loaded school sign font face with full accent range is required`; không có unhandled rejection. Ảnh `E/owner/chrome_broken_css_city.png`, dữ liệu `E/chrome_matrix.json` ca `chrome_broken_css`.
- Safari thật 932×430 TIER 1 cũng tái hiện: một page error cùng thông báo, `font700Loaded=0`, DOM `bootLoopDialog` có “Chưa tải được phố”, `boot=false`; probe thêm 0 face và không reject. Ảnh `E/owner/safari_broken_css_city.png` còn có hộp lựa chọn dữ liệu phía trước hộp failure; chữ failure đầy đủ được lưu ở `E/safari_matrix.json` → `state.failureDialog`. Không coi overlay đó là nguyên nhân của lỗi font.
- Loader HOTFIX-F1 tại `js/lm/thcsnq_materials.js:27` đã catch đúng: import probe resolve và thêm 0 face. Nhưng atlas biển trường dùng cùng fontset còn rỗng, ném lại mỗi frame. Có renderer, bootPct=100, title đã ẩn và toast “Đã vào thành phố…” vẫn **không** chứng minh city đã hoạt động; raw `boot:true` của harness Chrome được giữ nguyên làm bằng chứng và được phân loại lại bằng error/screenshot trong báo cáo.
- Phép thử CSS bình thường thêm đúng ba face loaded và vào phố. Đây là lỗi phục hồi khi font hỏng mà mục 6 yêu cầu kiểm tra, không phải kết luận CSS của gói hiện tại tự hỏng. B1 do regex CSS nén đã được sửa; yêu cầu “font must never stop the city” vẫn chưa đạt ở consumer phía sau.
- Sửa tối thiểu đề xuất: khi font fail, ngừng thử vẽ atlas bằng font chưa hợp lệ và bỏ qua/ẩn riêng biển cho tới khi tải lại được; ghi cảnh báo một lần, không ném lỗi vào tick chung. Giữ yêu cầu font Việt cho biển hiển thị bình thường, không đơn giản xóa kiểm tra chất lượng chữ. Bổ sung gate boot GPU với response font hỏng và kiểm tra failure dialog/page errors, không chỉ import module.
- Regression mới `E/packaged_font_survival.test.mjs` dùng module atlas thật, fontset rỗng như đối chứng browser; cả source đã đối chiếu byte với pinned base và module dist đều thất bại tại assert “không được ném vào frame loop”, cả plain/preload. Test được giữ đỏ vì job không được sửa sản phẩm; không đổi oracle cũ.

### L1 — LOW: catalogue kits ghim SHA của mã nguồn, không khớp bytes sau đóng gói

- Vị trí: `js/gfx/kits/runtime.js:29`, `js/gfx/kits/runtime.js:36`, dữ liệu `js/gfx/kits/cards_data.js:3`.
- Tái hiện trên dist bằng Chrome/Metal: nhập module runtime đóng gói và gọi `prepareKits({search:'?gfx2=kits',headless:true})`. Kết quả `false`; `kitsState().source` là `plan/catalogue source SHA mismatch`, `on=false`.
- Catalogue và tệp nguồn plan cùng SHA `a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243`; plan trong dist là `a92dcab07bf5997930b584f864231d41e999738a308bec7df48947d34b9d6043`.
- Đây là cùng lớp lỗi “đọc tệp phát hành nhưng giả định bytes/định dạng nguồn”. Nhánh mặc định không bật kits; lỗi được bắt và trả về legacy, không chặn thành phố. Chỉ phép thử tùy chọn bật kits mới chạm lỗi.
- Sửa tối thiểu đề xuất: đồng bộ digest trong catalogue với bytes sau build, hoặc chuẩn hóa dữ liệu trước khi hash; giữ kiểm tra toàn vẹn. Job này không sửa sản phẩm.
- Bằng chứng: `E/chrome_classes.json`, `E/class_byte_probes.json`, scratch regression `E/packaged_kits.test.mjs`.

### L2 — LOW: nút gửi sticky chồng ô chọn của bảng tri ân ở màn hình ngang

- Vị trí: `css/nq.css:51`; phần form ở `js/nq/board/ui.js:58` và `js/nq/board/ui.js:89`.
- Tái hiện trên dist: Safari thật, iOS-like 932×430, vào lớp và mở bảng tri ân ở scrollTop=0. Nút “Ghi lời tri ân” có `position:sticky; bottom:...; z-index:2`, nổi lên trên một phần vùng “Người nhận”/“Lời chúc” thay vì một footer riêng. Ảnh `E/owner/safari_journey2_board_post.png` ghi hiện tượng.
- Đo DOM trên Safari sharp cùng gói: nút đè vùng 129,75×12 CSS px của “Người nhận” và 129,75×24 CSS px của “Lời chúc”; ở 430×932 không giao nhau. Event `board_post`/`portrait_board_post` trong `E/events.jsonl` và ảnh tương ứng giữ số đo.
- Form vẫn cuộn được, gửi bài vẫn thành công; chưa thấy mất dữ liệu hoặc kẹt thao tác. Đây là lỗi chồng hình mức thấp, không phải lỗi font hay boot.
- Sửa tối thiểu đề xuất: dành footer/action rail có nền và khoảng đệm rõ, hoặc bỏ sticky trên khung ngắn; không để nút nằm đè phần form đang nhìn thấy.

### L3 — LOW: HUD trường vẫn vẽ trên bản đồ và khung kết quả trống

- Vị trí: `js/nq/vase/overlay.js:13`, `js/nq/vase/overlay.js:23`; `js/nq/glue/view.js:43`, `js/nq/glue/view.js:54`; `js/nq/world/drum_ui.js:5`, `js/nq/world/drum_ui.js:17`.
- Tái hiện trên dist: đang ở sân THPT, mở bản đồ ở 430×932; nhãn “Hôm nay cả trường gửi 0 bông…” vẫn phủ một dải bản đồ. Ảnh `E/owner/pc_journey2_portrait_map.png`. Overlay hoa chỉ tránh HUD, chưa xét điện thoại đang mở.
- Tái hiện thứ hai: Safari 932×430, hoàn tất trống; lịch lễ ở z-index của controls trường nằm trên góc phải khung kết quả trống. Ảnh `E/owner/safari_journey2_drum_activity.png`. Drum dùng z-index 145 và role=dialog nhưng không aria-modal, nên guard của controls không ẩn lịch.
- Đo trên Safari sharp: lịch giao khung trống 116×44,375 CSS px ở 932×430, không giao ở portrait; nhãn hoa chiếm x=19,469/y=126/w=391,063/h=44,5 trên bản đồ 430×932. Các event `drum_activity`, `portrait_drum_activity`, `portrait_map` và ảnh cùng tên lưu đủ số đo.
- Chưa thấy nút chỉ đường, chơi lại hoặc đóng bị khóa; các lớp chồng ở đây chủ yếu che hình. Không gộp hiện tượng này với NQVERIFY3 M3 trong pha biểu diễn, vốn chưa được kiểm lại ở job này.
- Sửa tối thiểu đề xuất: ẩn nhãn hoa khi điện thoại mở, và ẩn/bố trí lại controls/lịch trường khi panel trống mở; dùng trạng thái modal hiện có để thống nhất lớp giao diện.

### L4 — LOW: GET life2 đầu tiên trả 403 thoáng qua ở năm ca Safari

- Vị trí gọi: `js/net/net.js:1876`; guard phía fixture tại `server/src/api/life2.js:24`. URL `http://127.0.0.1:54446/v1/life2`, referrer `http://127.0.0.1:54448/?case=…` với đủ query trong `E/request_audit.json`.
- Tái hiện quan sát trên dist, GET sau join 200: `safari_broken_css` 403 ở t=13,772 → 200 ở 17,277 s; `safari_portrait_vi_day` 11,910 → 15,413; `safari_portrait_vi_night` 13,012 → 16,517; `safari_portrait_en_night` 11,946 → 15,449; `safari_sharp_portrait_en_night` 12,301 → 15,804. Cả năm tự hồi sau khoảng 3,5 s. Bằng chứng `api_response`/`http_error` trong `E/safari_matrix.json` và `E/events.jsonl`. Không đọc response body hoặc thông tin xác thực.
- Không có 404 asset tương ứng; đây là API động, không phải tệp thiếu trong dist. Server có guard eligibility 403, nhưng dữ liệu thu chưa xác định điều kiện nào gây lần từ chối. Bốn ca CSS bình thường vẫn vào phố, không có page error/rejection; hiện tượng không riêng ca CSS hỏng. Không nâng thành lỗi đăng ký hoặc xác thực tổng quát.
- Đề xuất tối thiểu sau khi xác định eligibility: chỉ tải life2 khi tài khoản đã đủ điều kiện, hoặc giữ retry có giới hạn cho trạng thái đang vào phố. Giữ nguyên guard server. Ghi riêng theo yêu cầu liệt kê mọi request thất bại; chưa có cơ sở đề xuất thay đổi quyền truy cập.

## Phương pháp và giới hạn

- Commit kiểm chứng: `28d1dd9c163ec0b8cab08596e4ba75daa6816f19`; HEAD trước khi commit báo cáo chính là base. Không rebase. Không sửa mã sản phẩm.
- Build: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Gói có 4.605 tệp, 1.368,9 MiB; bước CLI kết thúc mã 2 ở lệnh whoami của chương trình false theo chủ đích, sau khi dist đã hoàn tất. `version.json` ghi đúng SHA trên.
- Static host chỉ đọc E/dist; không có fallback về source. Safari dùng iframe cùng origin có kích thước chính xác và một observer nạp trước game. Chỉ observer/điều khiển kiểm tra là tệp E/. Không sửa tệp dist.
- Máy chủ fixture: production mode, PGLITE memory, invite tắt; NQ_ID/BOARD/LOOK/FLOWERS/CLASSPHOTO bật. Bí mật fixture sinh mới trong bộ nhớ, không đọc cấu hình danh tính bên ngoài.
- CSP của fixture, chặn route Chrome và fetch của server cấm HTTP ngoài loopback. Landing cố gọi status mặc định ra ngoài; CSP chặn trước khi gửi. Không liên lạc máy chủ công khai.
- Chrome dùng ANGLE Metal; Safari là /usr/bin/safaridriver và WebKit hệ thống. Tất cả browser chạy trong GPU lease. Safari override maxTouchPoints=5, devicePixelRatio=3; đây là WebKit Mac giả điều kiện iOS, không phải iPhone thật. Chrome touch dùng qaTier=1 kèm quality=lite vì qaTier đơn lẻ cần qa=1.
- Không URL nào dùng qa=1. Đường vào là landing → Vào dạo phố → năm sinh 2000 → nhân vật → VÀO PHỐ → xác nhận tuổi/đóng lời chào. Dữ liệu trình duyệt được làm mới cho từng ca.
- Dùng selector của entry công khai; nhãn thực trong gói/pha có thể là “Vào phố”, “CHƠI NGAY”, “Tôi đã lưu mã — vào thành phố” hoặc “Vào thành phố”. Event click giữ nhãn thực từng bước; không dùng URL bỏ qua landing.
- Chặng xa dùng handle localhost `__hp.teleport` và dịch chuyển entity fixture tương ứng, ghi từng tọa độ trong events.jsonl; bước qua cổng dùng vật lý đi bộ thật. Tương tác dùng handler UI hiện hữu; classroom dùng nq.qa.walkTo/act để chọn đúng điểm. Ảnh cận biển dùng camera phụ trong renderer thật. Đây là kiểm tra có hỗ trợ định vị, không phải 15 phút đi bộ liên tục bằng tay.
- First spawn online không cố định ở Nhà hát: server chọn trong danh sách spawn. Lượt Safari pilot rơi gần Nhà hát; PC đầu rơi gần Ga. Sau đó hành trình đưa nhân vật về Nhà hát để kiểm biển và hướng dẫn. Không biến khác biệt này thành lỗi đóng gói.

## Hồi quy và đối chứng

`TEST_SELECT pass=887 fail=2 files=62 ms=435657 skip=8` (63 được chọn trước Darwin skip, full=no). Không chạy full suite.

Hai lỗi có ngay trong lần chạy tại HEAD=base, khi diff js/server/tools/tests/assets/content/lib/css/index.html so với base rỗng:

| Phép thử | Lỗi | Phân loại |
|---|---|---|
| tests/pages/build_pages.test.mjs:175 | assets/art/cde/D_portrait_man_ga.webp, 10650 != 42648 | base: oracle số byte ảnh cũ, đã thấy trong NQVERIFY3 |
| tests/nqo/nqoc_build.test.mjs:236 | remoteSoleMatrices is not defined tại tools/char/nqo/runtime_motion.mjs:16 | base: helper trích hàm thiếu biến closure |

Darwin skip của selector là base/env; không sửa oracle. Các test còn lại được selector thực thi đúng lựa chọn.

Scratch regression E/packaged_font.test.mjs tự nạp register ngay dòng đầu, trích AST từ chính module dist và dùng CSS dist. Sáu ca chạy plain và preload đều đạt: đủ ba face, CSS hỏng không reject module, FontFace.load reject không reject module. Đối chứng mã trước HOTFIX-F1 c0c52f76fb770513e0763d7b01dde7c29458314d thất bại 6/6 ở cả hai cách chạy.

Giới hạn quan trọng của sáu ca này: chỉ kiểm module loader, không kiểm atlas và frame loop. Đối chứng browser đã phát hiện H1 sau khi loader resolve. Regression bổ sung `E/packaged_font_survival.test.mjs` tự nạp register ngay dòng đầu rồi dynamic-import module thật: **0 pass / 2 fail** ở cả plain và preload, gồm source khớp byte pinned base và chính module dist. Lỗi đúng là `Loaded school sign font face with full accent range is required`, không phải lỗi harness/import.

Yêu cầu chung “đỏ trên pinned base, xanh sau sửa” không thể đồng thời đạt với chỉ thị sau cùng “verification only”: pinned base đã chứa hotfix và không được sửa sản phẩm. Báo cáo sử dụng commit NQVERIFY3 thực sự hỏng làm negative control, không gọi nó là pinned base và không tuyên bố có bản sửa mới.

Scratch regression thứ hai `E/packaged_kits.test.mjs` kiểm SHA catalogue so với bytes plan thật của dist. Phép thử **đỏ trên pinned base/current dist** ở cả plain và preload, khớp L1. Không có “sau sửa xanh” vì nhiệm vụ này cấm sửa sản phẩm. Đây là test phát hiện lỗi còn tồn tại, không bị bỏ qua để làm báo cáo xanh.

Lệnh selector dùng timeout 5.400 giây theo quy tắc suất Mac. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do phụ thuộc `/proc`; các dòng WAIT trong log được giữ nguyên. Không chọn FULL, nên không có SELECTOR_FULL_SKIPPED.

Các lượt thử harness không dùng làm lượt nghiệm thu: Chrome pilot chưa qua chuỗi modal; PC journey đầu có lệnh Escape mở HUD che đường và URL `content/dot3q/spots.json` không tồn tại do script; Safari journey đầu bị giới hạn 300 giây mặc định của wrapper gpulock. Lượt thay thế dùng `gpulock.mjs run --timeout-sec 4500`, hoàn tất lại hành trình. Không coi các lỗi điều khiển đó là lỗi sản phẩm. Safari default bổ sung ảnh `portrait_tasks_verified` vì lần chụp đầu bấm menu quá sớm; ảnh chứng minh được đưa vào gallery.

Lượt Safari mặc định xóa local/session storage; các lượt Safari sau còn xóa cookie, unregister SW và xóa cache cùng origin. Origin kiểm tra chỉ từng phục vụ một dist của SHA ghim; SW hiện hành không cache HTML/JS/CSS (`sw.js:4`). Chrome dùng context mới và chặn SW. Không đọc hay xuất nội dung kho xác thực.

Ma trận còn nạp lại module THCS với query probe riêng để đếm trực tiếp các FontFace mới được thêm trong browser thật (ba face loaded ở CSS nguyên trạng, không thêm face khi CSS cố tình hỏng). Query không đổi bytes được phục vụ.

NQVERIFY3 còn có M1 (cụm tên không mong muốn lọt chính sách), M2 (độ trễ outbox sau lỗi GET đầu) và M3 (phụ đề lễ chồng trống trong pha biểu diễn). Job này không kiểm lại hai kịch bản hostile-name/reconnect, cũng không ép pha lễ ngày 20/11; không coi ba finding cũ là đã được sửa. B1 được tái kiểm trực tiếp và đối chứng CSS hỏng đã mở ra H1 downstream.

## Ma trận khởi động công khai

Tất cả ca đi qua landing, năm sinh, lựa chọn nhân vật và nút vào phố. Chrome dùng ANGLE Metal trên Apple M5 Ultra. Safari 27.2 là WebKit hệ thống, override iOS-like maxTouchPoints=5/DPR khai báo 3. Cột PR là pixel ratio render thực, không phải DPR khai báo. Ngày 08:00 có thể hiển thị 07:59 vì làm tròn.

| Ca | Khung | TIER | Ngôn ngữ | Giờ | PR | AA | Kết quả | page / reject / console JS | console native |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chrome_broken_css | 1366×768 | 3 | vi | 09:00 | 1.0 | False | KHÔNG ĐẠT: H1 | 275/0/0 | 2 |
| chrome_1920_vi_day | 1920×1080 | 3 | vi | 07:59 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1920_vi_night | 1920×1080 | 3 | vi | 20:00 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1920_en_day | 1920×1080 | 3 | en | 07:59 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1920_en_night | 1920×1080 | 3 | en | 20:00 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1366_vi_day | 1366×768 | 3 | vi | 07:59 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1366_vi_night | 1366×768 | 3 | vi | 20:00 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1366_en_day | 1366×768 | 3 | en | 07:59 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_1366_en_night | 1366×768 | 3 | en | 20:00 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_touch_vi_day | 932×430 | 1 | vi | 07:59 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_touch_vi_night | 932×430 | 1 | vi | 20:00 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_touch_en_day | 932×430 | 1 | en | 07:59 | 1.0 | False | vào phố | 0/0/0 | 2 |
| chrome_touch_en_night | 932×430 | 1 | en | 20:00 | 1.0 | False | vào phố | 0/0/0 | 2 |
| safari_broken_css | 932×430 | 1 | vi | 07:59 | 1.0 | False | KHÔNG ĐẠT: H1 | 1/0/0 | không có API |
| safari_landscape_vi_day | 932×430 | 1 | vi | 07:59 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_landscape_vi_night | 932×430 | 1 | vi | 20:00 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_landscape_en_day | 932×430 | 1 | en | 07:59 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_landscape_en_night | 932×430 | 1 | en | 20:00 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_sharp_landscape_vi_day | 932×430 | 1 | vi | 07:59 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_sharp_landscape_vi_night | 932×430 | 1 | vi | 20:00 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_sharp_landscape_en_day | 932×430 | 1 | en | 07:59 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_sharp_landscape_en_night | 932×430 | 1 | en | 20:00 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_portrait_vi_day | 430×932 | 1 | vi | 07:59 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_portrait_vi_night | 430×932 | 1 | vi | 20:00 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_portrait_en_day | 430×932 | 1 | en | 07:59 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_portrait_en_night | 430×932 | 1 | en | 20:00 | 1.0 | False | vào phố | 0/0/0 | không có API |
| safari_sharp_portrait_vi_day | 430×932 | 1 | vi | 07:59 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_sharp_portrait_vi_night | 430×932 | 1 | vi | 20:00 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_sharp_portrait_en_day | 430×932 | 1 | en | 07:59 | 1.5 | True | vào phố | 0/0/0 | không có API |
| safari_sharp_portrait_en_night | 430×932 | 1 | en | 20:00 | 1.5 | True | vào phố | 0/0/0 | không có API |


`console native` của Chrome gồm thông báo CSP cho lần gọi status bên ngoài đã bị chặn; danh sách nguyên văn phía dưới. Safari không cung cấp log console native qua WebDriver: observer ghi mọi console.error từ JavaScript, error, rejection và vi phạm CSP; không tuyên bố đã đọc được toàn bộ console của trình duyệt.

### Probe B1 và CSS hỏng

| Browser/ca | Vào phố | FontFace mới | Trạng thái face | Module |
| --- | --- | --- | --- | --- |
| chrome_broken_css | False | 0 |  | không reject |
| chrome_1920_vi_day | True | 3 | loaded,loaded,loaded | không reject |
| safari_broken_css | False | 0 |  | không reject |
| safari_landscape_vi_day | True | 3 | loaded,loaded,loaded | không reject |


Ba face là ba subset 700 được loader thêm; count 6 lúc boot gồm thêm ba khai báo CSS đang dùng. Response override chỉ áp cho ca `broken_css`; dist trên đĩa không đổi. **B1 với CSS nén nguyên trạng đã qua; khả năng sống khi CSS hỏng chưa đạt (H1).** Import module vẫn resolve/0 face nhưng atlas biển trường ném lỗi về sau, hình thành failure dialog và vòng vẽ không hoàn tất. Báo cáo xét page errors và ảnh thực, không chỉ raw renderer-ready. Các bài Node loader 6/6 chỉ chứng minh catch ở module; regression survival mới kiểm consumer phía sau và còn đỏ.

## Hành trình người chơi mới

| Lượt | Giây sau vào phố | Bước đạt | Bước đã chạy | page error | rejection | console.error JS | Lỗi hành trình |
| --- | --- | --- | --- | --- | --- | --- | --- |
| pc_journey2 | 901.5 | 14 | 14 | 0 | 0 | 0 | không có |
| safari_journey2 | 900.5 | 14 | 14 | 0 | 0 | 0 | không có |
| safari_sharp_journey | 900.5 | 15 | 15 | 0 | 0 | 0 | không có |


| Chặng | pc_journey2 | safari_journey2 | safari_sharp_journey |
| --- | --- | --- | --- |
| spawn_coach | đạt | đạt | đạt |
| landmark_card_vi_en | đạt | đạt | đạt |
| map_search_directions | đạt | đạt | đạt |
| ride_vehicle | đạt | đạt | đạt |
| city_two_interiors | đạt | đạt | đạt |
| talk_two_npcs | đạt | đạt | đạt |
| thcs_two_gates | đạt | đạt | đạt |
| exhibition_park | đạt | đạt | đạt |
| thpt_role_name_cohort | đạt | đạt | đạt |
| classroom_board_teacher | đạt | đạt | đạt |
| classphoto_solo | đạt | đạt | đạt |
| drum_mini_activity | đạt | đạt | đạt |
| phone_portrait_ui | đạt | đạt | đạt |
| hall_preview | xem bổ sung / giới hạn | xem bổ sung / giới hạn | đạt |
| ceremony_preview_night | đạt | đạt | đạt |


| Lượt | Bổ sung | Đạt / đã rời phòng | Bằng chứng |
| --- | --- | --- | --- |
| pc_journey2 | Cẩm nang / gợi ý | True | Đi vài bước quanh quảng trường cho quen chân. · WASD |
| pc_journey2 | Xem tiết mục | True | [{'id': 'gate', 'done': True}, {'id': 'flag', 'done': False}, {'id': 'exhibits', 'done': False}, {'id': 'seat_write', 'done': False}, {'id': 'show', 'done': True}, {'id': 'flower', 'done': False}, {'id': 'photo', 'done': True}] |
| safari_sharp_journey | Xem tiết mục | True | [{'id': 'gate', 'done': True}, {'id': 'flag', 'done': False}, {'id': 'exhibits', 'done': False}, {'id': 'seat_write', 'done': False}, {'id': 'show', 'done': True}, {'id': 'flower', 'done': False}, {'id': 'photo', 'done': True}] |


Chi tiết tương tác và các hỗ trợ:

- Spawn online được server phân bố giữa tám điểm (`js/shared/spawns.js`, `server/src/game/spawn.js`), không cam kết Nhà hát. Safari pilot đã xuất hiện gần Nhà hát; các lượt dài có thể ở Chợ Sắt/Ga. Sau đó đi tới Nhà hát bằng định vị fixture để đọc biển. Không ghi nhầm điểm xuất hiện thành Nhà hát.
- Dạo phố không tự mở chuỗi coach vì `storyMode` đợi chương 1 (`js/coach/runtime.js:33`). Bổ sung mở Cẩm nang công khai, chọn tập bước đi bộ rồi đóng điện thoại để quan sát gợi ý; đây là hướng dẫn có thể truy cập, không ép trạng thái chương truyện.
- Map tìm đúng “THPT Ngô Quyền”, tạo route 17 điểm; xe máy di chuyển hơn 12 m; vào/ra hai nội thất `rb-20832`, `rb-20835`; hội thoại Cô Ba và Bà Năm hiện thật.
- Cả hai cổng THCS đi vào và đi ra bằng vật lý/input. Biển A/B có ảnh cận đầu gallery; không dùng ảnh nguồn hay SVG thay cho chữ trong game.
- Chọn cựu học sinh, tên mẫu “Nguyễn Văn An”, khóa 2000–2003; vào lớp, gửi lời tri ân mẫu, gặp giáo viên, rời lớp; ảnh lớp solo tạo được PNG xem trước, có NPC làm nền; trống hoàn tất đến kết quả. Chặn download tự động trong harness và lưu blob PNG vào evidence.
- Lịch lễ sân trường ngày 19/11 hiển thị các giờ của 20/11; không có nút preview ceremony tại sân ở thời điểm này. Bổ sung thử “Xem tiết mục” trong hội trường bằng controller hành lang, link phòng và handler có sẵn; không giả ngày 20/11. Bảng kết quả/hình riêng xác định lượt nào thực sự hoàn tất.
- Ảnh dọc gồm thẻ địa danh, vai/tên, hội thoại, bảng tri ân, ảnh lớp, trống, hoạt động và bản đồ ở các lượt có bổ sung. Thao tác bên trong có hỗ trợ DOM/handler; không phải toàn bộ hành trình dùng touch vật lý.


| Lượt | Cổng THCS | Còn tới đích phía trong (m) | Còn tới đích phía ngoài (m) |
| --- | --- | --- | --- |
| pc_journey2 | A | 0.4 | 0.3 |
| pc_journey2 | B | 0.4 | 0.4 |
| safari_journey2 | A | 0.4 | 0.5 |
| safari_journey2 | B | 0.3 | 0.3 |
| safari_sharp_journey | A | 0.5 | 0.3 |
| safari_sharp_journey | B | 0.4 | 0.4 |


POST tới API fixture (chỉ method/path/status, không ghi header/body xác thực):

| Lượt | Đường API | HTTP |
| --- | --- | --- |
| pc_journey2 | nq/look | 200 |
| pc_journey2 | nq/id | 200 |
| pc_journey2 | nq/board | 200 |
| pc_journey2 | nq/classphoto | 200 |
| safari_sharp_journey | nq/look | 200 |
| safari_sharp_journey | nq/id | 200 |
| safari_sharp_journey | nq/board | 200 |
| safari_sharp_journey | nq/classphoto | 200 |


## Top-level await và khả năng chặn boot

AST quét 1.171 module nguồn, tìm 28 biểu thức await cấp module; 1.166 module JS được phát hành đều parse được sau nén. Bảng dùng dòng nguồn ở pinned commit; dist đã nén nên không dùng số dòng dist để đối chiếu. Một module được tải không đồng nghĩa mọi nhánh trong module đều chạy.

Những top-level await còn có thể làm boot mặc định dừng nếu dependency reject, xếp theo khả năng chạm: (1) dependency tĩnh `gfx/veg/gfx2.js:5` (import device, cùng graph mặc định); (2) `main.js:307` dựng world. `bootguard.js:36` bắt import main thất bại và hiện hộp lỗi; không tiếp tục vào thành phố. Không quan sát reject ở hai đường này khi CSS dist nguyên trạng. Các font barrier có catch nên module tiếp tục, nhưng **không bảo đảm boot sống**: H1 xác nhận atlas `schools/signs.js:215` ném lỗi ở tick về sau khi không có font hợp lệ. Đây là lỗi downstream, không phải một top-level await thứ 29.

| Module:dòng | Chờ gì | Đường đi | Khi reject / giới hạn |
|---|---|---|---|
| js/gfx/veg/gfx2.js:5 | import device.js | Browser mặc định | Không catch ở module; lỗi graph làm main import thất bại. Device thường đã là dependency tĩnh của main. |
| js/lm/thcsnq_materials.js:27 | CSS font + ba FontFace.load | THCS mặc định, trước khi main hoàn tất | catch → console.warn → module tiếp tục; downstream atlas vẫn có thể chặn city (H1). Không có timeout riêng cho promise đang pending. |
| js/main.js:246 | net/config và net/net | Khi chọn server | try/catch → bỏ mạng, giữ solo. |
| js/main.js:305 | workerReady | Mặc định | Promise.resolve/race, hết 800 ms trả false, không reject theo implementation. |
| js/main.js:306 | boot.step(code) | Mặc định | Nhường vẽ; promise chỉ resolve, fallback timer 250 ms. |
| js/main.js:307 | buildWorld(scene, boot.step) | Mặc định | Không catch; reject làm boot dừng ở failure dialog. |
| js/main.js:314 | boot.step(freeze) | Mặc định | Như dòng 306. |
| js/main.js:327 | boot.step(actors) | Mặc định | Như dòng 306. |
| js/main.js:344 | tutorial/npcs/main JSON | Mặc định | try/catch; mỗi fetch có timeout 5 giây; thiếu quest content vẫn free play. |
| js/main.js:383 | createNpc4 | NPC4 mặc định bật | catch → phục hồi crowd legacy. |
| js/main.js:965 | waitForPlayerMeshy → waitForN1 | Mặc định | n1_character.js:379 bắt ready reject, deadline 8 giây, chọn fallback rồi tiếp tục. |
| js/lm/viettiep.js:24 | CSS font + ba FontFace.load | Landmark tùy chọn, không tải ở boot mặc định; probe riêng đã tải | catch → warn → tiếp tục; thêm đúng ba face bằng bytes dist. |
| js/main.js:1721 | import cityx.js | Chỉ CITYX_ON | try/catch chung → hủy CITYX, tiếp tục. |
| js/main.js:1722 | createCityx | Chỉ CITYX_ON | Như dòng 1721; manifest bị loại khỏi release, 404 được trả null có chủ đích. |
| js/main.js:1724 | cityx.warmup | Chỉ CITYX_ON | Như dòng 1721. |
| js/main.js:1740 | player.ready hiện hành | Chỉ parity warmup QA | Không catch ở đây; reject có thể dừng boot QA, không chạy trong public journey. |
| js/main.js:1746 | requestAnimationFrame | Chỉ parity warmup QA | Chỉ resolve; tab bị ẩn có thể chờ, không có reject chủ động. |
| js/main.js:1751 | __hpEntryWarmGate | TIER ≤1 và entryOwner=card | Không catch; reject có thể dừng nhánh này. Entry card đang tắt ở gói hiện tại. |
| js/gfx/kits/batch.js:4 | materials/kit_emit | Kits tùy chọn | Reject import lan tới prepareKits; catch chuyển OFF, boot mặc định không phụ thuộc. |
| js/gfx/kits/card_details.js:5 | materials/tokens | Kits tùy chọn | Reject module con; không chạy mặc định. |
| js/gfx/kits/cards.js:7 | materials/tokens | Kits tùy chọn | Reject import lan tới prepareKits catch/OFF. |
| js/gfx/kits/cards_data.js:3 | expandCardCatalog gzip | Kits tùy chọn | Reject import lan tới prepareKits catch/OFF; dist thực tế giải được 108 sets. |
| js/gfx/kits/dialects.js:6 | materials/tokens | Kits tùy chọn | Reject import lan tới prepareKits catch/OFF. |
| js/gfx/kits/lod0.js:10 | tokens + trim | Kits tùy chọn | Reject import lan tới prepareKits catch/OFF. |
| js/gfx/kits/lod1.js:9 | materials/tokens | Kits tùy chọn | Reject import lan tới prepareKits catch/OFF. |
| js/gfx/kits/lod2.js:8 | materials/tokens | Kits tùy chọn | Reject import lan tới prepareKits catch/OFF. |
| js/gfx/kits/worker.js:84 | node:worker_threads | Chỉ process.versions.node | Không chạy trong browser; lỗi có thể làm worker Node không nạp. |
| js/gfx/street/decal_render.js:8 | materials/decal | Street tùy chọn | Không catch trong module, reject lan tới caller của nhánh street; không thuộc boot mặc định. |

Đây là bảng hành vi khi lỗi xảy ra, không phải danh sách 28 lỗi được phát hiện. Không kết luận rằng mọi dependency trên mạng đều có thể hỏng mà boot vẫn tiếp tục.

## Tìm lỗi do giả định định dạng nguồn

| Ứng viên | Kiểm chứng với gói | Kết quả |
|---|---|---|
| thcsnq_materials.js:16 và viettiep.js:16, regex CSS | AST chức năng lấy từ module dist + CSS dist; FontFace thực trên browser | Ba subset 700 đều tìm được; exception được catch ở loader. CSS hỏng vẫn làm consumer atlas lỗi (H1). |
| lm/idle_build.js:420, tải mã rồi viết lại import thành blob | So 1.166 module dist với AST: toàn bộ static import/export edges khớp workerImportSpecifiers; worker dựng landmark thực trong các lượt boot | Không lệch cạnh import; không worker_error ở các lượt bình thường. |
| lm/idle_build.js:424, font CSS cho worker | landmarkFontFaces với CSS nén trả đủ ba URL/Unicode range; tệp URL đều tồn tại | Đạt. |
| gfx/kits/runtime.js:29/36, hash mã plan | So SHA nguồn/dist và gọi runtime thật trên dist | L1 đã xác nhận; nhánh kits OFF vì digest cũ. |
| gfx/kits/cards.js:14 và cards_data.js:3, gzip JSON trong literal | Import module dist thực và giải catalogue | 108 sets, không lỗi. |
| v2/integration/ports.js:47, text → JSON | createI1Content().preflight() thực trên dist, gồm rules/schema/NPC và tuyến đường | Đạt; toàn bộ URL nằm trong E/chrome_classes.json. |
| v2/world.js:55, SVG → DOMParser → symbol → image | XML dist có đủ 198 symbol; createWorldIcons.image() giải mã ảnh 24 px | Đạt. |
| cityx_worker.js:31, gzip text → JSON | Release chủ đích không chứa content/cityx; createCityx:23 dừng ở manifest 404 trước worker | Không có đường chạy trên gói mặc định; không giả vờ đã giải một tile không phát hành. |
| gfx/caps.js:49/53, Function và split dòng GLSL | Đọc shader source do WebGL cung cấp; JS minifier giữ nội dung string/escape | Không phải eval mã JS tải từ tệp; chỉ nhánh chẩn đoán shader tùy chọn. |
| cellsink.js:146, số dòng world.js từ stack | Chỉ CELLSINK_MODE=dump, lưu metadata chẩn đoán | Số dòng dist khác nguồn, không dùng để điều khiển boot/gameplay. |

Không tìm thấy consumer `document.styleSheets`/`cssRules`, parser HTML từ fetch, hoặc new Function chạy JavaScript vừa fetch trong js/. Dữ liệu JSON không được phân tách bằng khoảng trắng/dòng. Không đổi build_pages/source_text_context/pre_c2c_content để bỏ qua phát hiện.

## URL, 404 và lỗi console

Đã ghi 42656 request tới static host, 1409 pathname khác nhau; 1401 pathname ánh xạ tới tệp dist. `/__*` thuộc harness, `/v1/*`/WebSocket thuộc fixture động. `E/request_audit.json` giữ URL/path, HTTP status và referrer; `E/requests.jsonl` giữ từng lần. Danh sách resource trong kết quả browser bổ sung cả request lấy từ cache.

| URL/path | HTTP/sự kiện | Số bản ghi | Referrer/ca | Phân loại |
| --- | --- | --- | --- | --- |
| /favicon.ico | 404 | 3 | http://127.0.0.1:53702/__done; http://127.0.0.1:53702/__host; http://127.0.0.1:54448/__done | helper-page favicon; not a game asset reference |
| /content/dot3q/spots.json | 404 | 1 | http://127.0.0.1:53702/ | harness typo in initial PC run; removed before accepted reruns |
| https://play.phocang.app/v1/status | fetch_failed | 39 | http://127.0.0.1:53702/; http://127.0.0.1:54448/ | outbound deliberately blocked; no connection permitted |
| https://play.phocang.app/v1/status | outbound_blocked | 39 | chrome_1366_en_day; chrome_1366_en_night; chrome_1366_vi_day; chrome_1366_vi_night; chrome_1920_en_day; chrome_1920_en_night; chrome_1920_vi_day; chrome_1920_vi_night; chrome_broken_css; chrome_classes; chrome_pilot; chrome_pilot2; chrome_touch_en_day; chrome_touch_en_night; chrome_touch_vi_day; chrome_touch_vi_night; pc_journey; pc_journey2; safari_broken_css; safari_journey; safari_journey2; safari_landscape_en_day; safari_landscape_en_night; safari_landscape_vi_day; safari_landscape_vi_night; safari_pilot; safari_portrait_en_day; safari_portrait_en_night; safari_portrait_vi_day; safari_portrait_vi_night; safari_sharp_journey; safari_sharp_landscape_en_day; safari_sharp_landscape_en_night; safari_sharp_landscape_vi_day; safari_sharp_landscape_vi_night; safari_sharp_portrait_en_day; safari_sharp_portrait_en_night; safari_sharp_portrait_vi_day; safari_sharp_portrait_vi_night | outbound deliberately blocked; no connection permitted |
| http://127.0.0.1:53702/content/dot3q/spots.json | 404 | 1 | http://127.0.0.1:53702/ | harness typo in initial PC run; removed before accepted reruns |
| http://127.0.0.1:54446/v1/life2 | 403 | 5 | http://127.0.0.1:54448/ | L4: initial GET 403; same case recovers with GET 200 after about 3.5s |


Một lỗi có thể có nhiều bản ghi (request host + fetch observer + CSP); cột số bản ghi không phải số người chơi bị lỗi. Lần status ngoài loopback bị chặn trước network, nằm tại `js/brand.js:74`. Không liên hệ production.

### Page errors và unhandled rejections

error: 275 lần; chrome_broken_css=275.

```text
Uncaught Error: Loaded school sign font face with full accent range is required
Error: Loaded school sign font face with full accent range is required
    at schoolSignFontReady (http://127.0.0.1:54448/js/schools/signs.js:1:3591)
```

error: 1 lần; safari_broken_css=1.

```text
Error: Loaded school sign font face with full accent range is required
schoolSignFontReady@http://127.0.0.1:54448/js/schools/signs.js:1:3600
```

### Mọi console.error đã thu được trong các lượt nghiệm thu

```text
Connecting to 'https://play.phocang.app/v1/status' violates the following Content Security Policy directive: "connect-src 'self' blob: data: http://127.0.0.1:* ws://127.0.0.1:*". The action has been blocked.
```

chrome_broken_css: 1; chrome_1920_vi_day: 1; chrome_1920_vi_night: 1; chrome_1920_en_day: 1; chrome_1920_en_night: 1; chrome_1366_vi_day: 1; chrome_1366_vi_night: 1; chrome_1366_en_day: 1; chrome_1366_en_night: 1; chrome_touch_vi_day: 1; chrome_touch_vi_night: 1; chrome_touch_en_day: 1; chrome_touch_en_night: 1; pc_journey2: 1.

```text
Fetch API cannot load https://play.phocang.app/v1/status. Refused to connect because it violates the document's Content Security Policy.
```

chrome_broken_css: 1; chrome_1920_vi_day: 1; chrome_1920_vi_night: 1; chrome_1920_en_day: 1; chrome_1920_en_night: 1; chrome_1366_vi_day: 1; chrome_1366_vi_night: 1; chrome_1366_en_day: 1; chrome_1366_en_night: 1; chrome_touch_vi_day: 1; chrome_touch_vi_night: 1; chrome_touch_en_day: 1; chrome_touch_en_night: 1; pc_journey2: 1.

## Bộ nhớ Safari thật

Lấy physical footprint bằng proc_pid_rusage và đối chiếu `footprint -p`, mỗi 10 s, không sudo. Tổng = WebContent lớn nhất + GPU lớn nhất **trong cùng mẫu**; steady là trung bình 60 s cuối; slope là OLS từ t ≥ 90 s, MiB/phút. Cùng cách tổng hợp NQVERIFY3.

| Lượt | Mẫu | Giây | Đỉnh WC | Đỉnh GPU | Đỉnh tổng | Steady WC | Steady GPU | Steady tổng | Dốc tổng |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NQVERIFY4 mặc định | 92 | 910.0 | 2864.3 | 954.9 | 3685.7 | 1451.2 | 863.9 | 2315.1 | 0.7 |
| NQVERIFY4 sharp=1 | 92 | 910.0 | 2621.9 | 1002.5 | 3507.8 | 1983.5 | 873.3 | 2856.8 | -3.3 |
| NQVERIFY3 mặc định (diagnostic) | 50 | 490 | 2542.5 | 973.0 | 3515.5 | 1970.2 | 860.4 | 2830.7 | -42.48 |
| NQVERIFY3 sharp (diagnostic) | 50 | 490 | 2497.7 | 1010.0 | 3507.7 | 2117.5 | 855.8 | 2973.4 | -20.65 |
| WEBKITMEM release 2 r2_t1 | — | 360 | 3496 | 1010 | 4497 | — | — | — | -18.2 |
| WEBKITMEM release 2 r2_t1b | — | 360 | 2488 | 1042 | 3518 | — | — | — | -28.2 |


NQVERIFY4 mặc định: đỉnh tổng **3.685,7 MiB (3,60 GiB)**, steady 2.315,1 MiB, slope +0,70 MiB/phút; sharp=1: đỉnh tổng **3.507,8 MiB (3,43 GiB)**, steady 2.856,8 MiB, slope −3,30 MiB/phút. Đỉnh từng process trong bảng có thể ở hai thời điểm khác nhau, nên không cộng hai cột peak để tái tạo peak tổng.

So với NQVERIFY3 diagnostic: default peak +4,8% nhưng steady −18,2%; sharp peak gần như bằng nhau, steady −3,9%. So với WEBKITMEM release 2, default peak thấp hơn lượt r2_t1 khoảng 18%, cao hơn lượt lặp r2_t1b khoảng 4,8%; sharp gần bằng r2_t1b. **Chưa có bằng chứng tăng rủi ro jetsam nhất quán so với khoảng dao động release 2.** Tuy nhiên mức tuyệt đối 3,5–3,7 nghìn MiB vẫn lớn; không thể suy ra an toàn cho mọi iPhone từ override trên Mac.

Sharp steady cao hơn default của job này khoảng 542 MiB. Lượt sharp có thêm hội trường và nhiều panel dọc nên không tách được nguyên nhân riêng của sharp. Slope riêng WC/GPU lần lượt +0,26/+0,44 MiB/phút ở default và +4,69/−7,99 ở sharp. Không thấy tổng tăng đều trong cả hai lượt; khoảng theo dõi chỉ 15 phút.

Mỗi lượt có 92 mẫu trong 910 giây gồm khởi động. WebContent chính: PID 65312 (default), 98937 (sharp); WebContent lượt trước còn trong mẫu đầu, GPU PID 31179 dùng chung. Lifetime peak WC được hệ điều hành giữ là 2.906,2/2.694,2 MiB, khác peak mẫu 10 giây 2.864,3/2.621,9 MiB. Không kết thúc process cũ hoặc process dùng chung. Các số này là physical footprint, không thay bằng RSS.

GPU process dùng chung và Mac có nhiều job; WebContent cũ có thể còn sống sau navigation. `E/memory_analysis.json` lưu PID được chọn, từng mẫu và lifetime max. Một lượt default và một lượt sharp, tuyến dài khác NQVERIFY3/release 2, không phải A/B cô lập hay đo jetsam trên iPhone. Slope của đoạn đi nhiều điểm không tự chứng minh leak.

## Bằng chứng và phạm vi thay đổi

Gallery: `E/owner/index.html`, chú thích HTML tiếng Việt; ảnh cận THCS A/B đứng đầu. `E/owner/tom_tat.txt` không quá tám dòng. Ảnh Safari gốc giữ nguyên khung; bản `_game.png` chỉ crop đúng vùng iframe, không sửa pixels trong game. Bản dist và evidence được giữ tại `/Users/macstudio/hp-world-work/jobs-out/NQVERIFY4/E/`; tệp dist hard-link cùng bytes theo 4.605 dòng manifest, không dựng lại gói khác. SHA256 các tệp trọng yếu ở `E/package_hashes.json`.

Báo cáo giữa kỳ đã ghi đúng mốc 45 phút: `E/NQVERIFY4_PARTIAL.md`, 02:07:21 UTC. Lúc đó chưa có blocker/high được xác nhận, đã ghi L1. Báo cáo cuối đồng nhất giữa docs, E và jobs-out.

Chỉ commit `docs/NQVERIFY4_REPORT.md`; toàn bộ scratch script/test ở E, không commit evidence. Không đổi oracle; không có incidental edit hoặc sửa ngoài WRITE_SET. Kiểm ESM các scratch JS/MJS bằng `node --input-type=module --check < file`; kết quả ở `E/syntax_checks.json`.

## Đối soát cuối

28/28 ca CSS nguyên trạng qua kiểm city, tier, viewport, ngôn ngữ, ngày/đêm và chính sách sharp; 0 page error, 0 unhandled rejection, 0 console.error JavaScript. Chrome còn đúng hai thông báo CSP native mỗi ca do yêu cầu chặn status ngoài loopback. Hai ca CSS hỏng đều không đạt H1. Ba hành trình dài lần lượt 901,5 s (PC), 900,5 s (Safari mặc định) và 900,5 s (Safari sharp); tất cả bước đã chạy đều hoàn tất.

`E/acceptance_checks.json`: **226/230** kiểm tra đạt. Bốn mục đỏ đều thuộc đối chứng H1: tổng hai boot CSS hỏng, clock Chrome không đến giờ yêu cầu do vòng vẽ lỗi, page errors Chrome và page error/failure dialog Safari. Không che những mục đỏ bằng cờ renderer-ready. Request audit không còn URL chưa phân loại; năm 403 life2 được giữ dưới L4, không đổi thành 200 trong dữ liệu.

ESM syntax: 15 scratch JS/MJS, 0 lỗi. `git diff --check` đạt; diff sản phẩm so với SHA ghim rỗng. Không có sửa test oracle, incidental hoặc ngoài WRITE_SET. Các log regression, selector, probe AST/bytes và ảnh gốc được giữ ở E; báo cáo là tệp Git duy nhất.

GPU suite kết thúc 02:51:16 UTC, khoảng 89 phút từ lúc bắt đầu 01:22:21 UTC. Đã đóng WebDriver của job, GPU suite exit 0; fixture localhost dừng qua endpoint riêng và exit 0. Đã xóa đúng `/Users/macstudio/hp-world-work/tmp/NQVERIFY4`; không phát tín hiệu cho process chia sẻ. `E/cleanup.json` giữ mốc dọn dẹp. Không push, deploy hoặc truy cập production.

STATUS: NO-GO: H1 — CSS font hỏng vẫn chặn khởi động trên Chrome và Safari
