# SITE1 — Cẩm nang, Nhật ký, Góp ý, Tải về (21/11/2026)

**Tóm tắt cho chủ dự án**
- **Cẩm nang** (`/cam-nang/`): khối “Bắt đầu trong 3 bước”, 12 chủ đề có liên kết thẳng (tài khoản, phím bấm và cảm ứng, điện thoại trong phố, bản đồ và xe, kiếm tiền, ví và trang phục, nhà và quán, hoạt động, bạn bè và mic, địa danh, sự kiện trường, an toàn), phần gỡ rối (máy yếu, màn đen, tải chậm, đăng nhập, mất nhân vật, “chưa đủ tuổi”, kèm hướng dẫn bật tăng tốc đồ hoạ) và hỏi đáp. Chỉ ghi những gì đang chạy. Việc làm trong phố ghi là “sắp có”. Thẻ sự kiện trường tự ẩn sau 23:59 ngày 30/11.
- **Nhật ký** (`/nhat-ky/`): khối “Tuần này ở Phố Cảng” gồm Vừa xong, Đang làm, Sắp tới (không hứa ngày). Bên dưới là 9 mốc ngắn từ 28/10 tới 21/11, chia Mới, Mượt hơn, Đã sửa, lọc được theo chủ đề. Lời văn để gợi tò mò, không kể hết.
- **Tải về** (`/download.html`): ba thẻ iOS, Android và máy tính, tự mở đúng thẻ theo máy người xem. Từng bước có hình vẽ đơn giản: chuyển từ Zalo hay Facebook sang trình duyệt, Chia sẻ, “Thêm vào MH chính”, menu ⋮, Samsung Internet, biểu tượng cài trên thanh địa chỉ. Có phần hỏi đáp: không thấy mục cài, cập nhật, gỡ, bộ nhớ.
- **Góp ý** (`/gop-y/`): 4 loại góp ý, ô viết 10–2000 ký tự có bộ đếm, tên trong phố không bắt buộc, nhắc không ghi thông tin cá nhân, chặn spam. Có báo gửi thành công. Khi lỗi (mất mạng, gửi quá nhiều, máy chủ) thì gợi ý chuyển sang nhóm Zalo.
- Trang đầu, menu điện thoại và chân trang có thêm Nhật ký và Góp ý. Các trang mới đều có cùng đầu trang, chân trang và nút nhóm Zalo.
- **Đề xuất thêm đã làm:** mỗi chủ đề có một ô “Mẹo”; nút “Có gì mới”; dải “Bạn báo — chúng tôi sửa”; nút “Cài ngay” khi trình duyệt cho phép; nhắc rằng biểu tượng trên màn hình chính của iOS giữ dữ liệu riêng với Safari.
- **Đề xuất cho sau này:**
  - mỗi tuần cập nhật Nhật ký một lần;
  - thêm nhãn “Đã làm theo góp ý” cho mục Nhật ký nào sinh ra từ góp ý;
  - cho phép ghi tên nhà cung cấp đăng nhập trong cẩm nang (cần anh duyệt, xem câu hỏi mở số 1).
- **Để bật hộp góp ý:** cần chạy tệp `tools/site1/idea_box.sql` trên Supabase. Trước khi chạy, trang góp ý sẽ báo “Hộp góp ý đang bận hoặc chưa mở” kèm liên kết nhóm Zalo.

## Tệp
| Loại | Tệp |
|---|---|
| Trang | `cam-nang/index.html` (khung mới), `nhat-ky/index.html` (mới), `gop-y/index.html` (mới), `download.html` (khung mới, không còn qua `renderDemoPage`; bản solo `soloPage('download')` không đổi) |
| Mã | `js/guide.js` (viết lại), `js/site/chrome.js`, `js/site/names.js`, `js/site/guide_data.js`, `js/site/devlog.js`, `js/site/devlog_data.js`, `js/site/ideas.js`, `js/site/ideas_page.js`, `js/site/install.js`, `js/site/install_data.js` |
| CSS | `css/site.css` (mới, chỉ biến UI3), `css/guide.css` (thêm khối SITE1) |
| Trang đầu | `index.html` (+2 link menu, +2 link chân trang), `js/brand.js` (+2 khoá nhãn vi/en); gzip tăng thêm 80 B, tổng 10 361 / 10 752 B |
| Phát hành | `tools/pages_manifest.json` (+`nhat-ky/index.html`, `gop-y/index.html`), `tools/data/brand_grep_allow.json` (+3 dòng ghim `line_sha256` cho `js/site/names.js`: Zalo ×2, Samsung ×1) |
| Hộp góp ý | `tools/site1/idea_box.sql`, `tools/site1/read_ideas.mjs` |
| Kiểm | `tests/site1_pages.test.mjs`, `tests/site1_content.test.mjs`, `tests/site1_ideas.test.mjs`, `tests/site1_sql.test.mjs`, `tools/site1/shots.mjs` (ảnh headless), `tests/gpuhelp2_oracles.mjs` (bỏ ghim byte `js/guide.js`) |
| Sổ tay | `KNOWLEDGE.md` mục “2026-11-21 SITE1” |

Không sửa `js/main.js`, không đẩy, không phát hành, không chạm máy chủ hay cơ sở dữ liệu thật.

## Đối chiếu “chỉ mô tả cái đang chạy”
Đối chiếu bằng mã trên nhánh này:
- Chơi trực tuyến: BẬT, nhờ `defaultServer` của site phocang. Bản dựng ghi `DEFAULT_SERVER="wss://play.phocang.app"`.
- `ENTRY_V2_DEFAULT=false`.
- `V2_DEFAULT=false` (`js/v2/flag.js`). Không mô tả lối chơi v2.
- `WEATHER_LIVE=false`. Cẩm nang ghi “trời luôn quang đãng”.
- Không có trao đổi đồ giữa người chơi. Cẩm nang ghi “Chưa”.
- `QUEST3_ENABLED` mặc định false, và compose production không bật. Các nghề Đợt 3 ghi “sắp có”. Thu nhập đang có: Quán ở Chợ Sắt và bán cá.
- Người mới xuất hiện ở sân trường theo `NQYARD_EVENT` từ 20/11 00:00 tới trước 01/12 00:00 +07.
- Đèn đêm: `night_glow` luôn cài.
- Camera trên điện thoại có trần (`CAM_MAX` 90 khi TIER ≤ 1). Cẩm nang không ghi con số.
- Phím bấm lấy từ `js/input.js` và `js/ui/hud-pc.js`. Cẩm nang cũ ghi F1–F7, nhưng mã không còn gán các phím này nên đã bỏ.
- Không có mã khôi phục. Cẩm nang nói rõ điều này và hướng người chơi liên kết tài khoản qua khung “Lưu nhân vật” (`js/ui/save-character.js`).
- Bảng, cô giáo và quầy hoa của lễ 20/11 tự tắt sau 21/11 (`decorOn`). Thẻ sự kiện trong cẩm nang chỉ nhắc những thứ còn tới 30/11: sân trường, lớp học, trống, chụp ảnh.

## Kiểm thử
- `tests/site1_*.test.mjs`: **28/28 đạt**. Các nhóm kiểm:
  - Có tệp và được manifest đóng gói.
  - Qua `checkContent`, cổng tên thương hiệu và kiểm tra token màu.
  - Dữ liệu không có chữ “game”, không có “iPhone” hay “iPad”, không có mã việc hay tên công cụ AI.
  - Thẻ sự kiện đúng mốc 30/11 23:59 +07.
  - Kiểm dữ liệu nhập của biểu mẫu, dạng gói gửi (fetch giả) và thời gian chờ.
  - SQL kiểm tĩnh và chạy thật trên PGlite (xem dưới).
- Các bài bắt buộc đều xanh: `ld_invite`, `ui3_out`, `ui3_brand`, `zalo1_fab`, `solo_public`, `entry1_fix`, `gpuhelp1_release`, `gpuhelp2_block`, `pubfix1_regressions`, `landing_tri_an`, `j11_phone_fit`, `e10_hermetic_census`, `gfx_patch_audit`. Thêm `d5_brand`, `legal1_pages`, `ui3_fonts`, `ui3_tokens`, `hudfix3_crawlers`, `e11_audio_import`, `gpuhelp1_card`.
- `entry1_release`: vẫn đúng 1 ca đỏ như trên nền (`existing byte oracles`, băm `tools/build_pages.mjs`), không tệ hơn.
- `gpuhelp2_provenance`: ca `js/brand.js` đã đỏ trên nền từ ZALO1 và vẫn đỏ. Ca `js/guide.js` đã bỏ ghim byte vì tệp này được viết lại.
- Quét rộng các bài có nhắc tên tệp đã sửa (không gồm bài mở trình duyệt): 170 tệp kiểm (mọi bài nhắc `guide.js`, `guide.css`, `brand.js`, `download.html`, `brand_grep_allow.json`, `gpuhelp2_oracles`, `pages_manifest.json`, `index.html`).
  - 137 bài xanh, 33 bài đỏ.
  - Cả 33 bài đỏ đã chạy lại trên nền `22997081a` để so: 32 bài cho đúng cùng số ca đỏ, tức là lỗi có sẵn từ trước. Nguyên nhân gồm: thiếu gói `three` ngoài trình nạp, đường dẫn hoặc symlink trên Windows, băm `tools/build_pages.mjs`, manifest bị ghim từ trước LANDING2, và hết giờ 300 s khi dựng.
  - Bài duy nhất khác nền là `tests/pages/nx17f_text_context`: bài này cần dòng chữ in hoa “CHÀO MỪNG TỚI HẢI PHÒNG” trong HTML cẩm nang. Đã sửa ở commit 8df2879, giờ 4/4 đạt.
  - Danh sách đầy đủ: `C:/Users/Admin/hp-world-work/jobs-out/SITE1/tests_all_results.txt` (nhánh) và `tests_base.txt` (nền).
- **SQL**: `tests/site1_sql.test.mjs` chạy tệp SQL 2 lần trên PGlite 0.5.10 (Postgres trong bộ nhớ) với vai `anon` và `authenticated` tự tạo. Đã kiểm:
  - Chạy lại không lỗi.
  - Thêm dòng hợp lệ được. Ký tự điều khiển bị gỡ, giữ xuống dòng.
  - `ip_hash` là sha256 hex, không chứa IP.
  - `anon` bị chặn SELECT, UPDATE, DELETE và không được ghi cột `ip_hash`.
  - Lỗi khi: nội dung dưới 10 hoặc trên 2000 ký tự, loại sai, tên dài hơn 40, hoặc chỉ toàn ký tự điều khiển.
  - Dòng thứ 6 trong một giờ từ cùng một IP (lấy qua `x-forwarded-for`) bị từ chối với `PT429 rate_limited`.
  - Từ dòng thứ 301 trong giờ bị từ chối với `rate_limited_global`. Sau một giờ lại gửi được.
- **Chưa kiểm được với SQL:** PostgREST và Supabase thật. Cụ thể chưa kiểm: `PT429` có thành HTTP 429 không, `request.headers` thật có `cf-connecting-ip` không, cấp quyền mặc định của Supabase, và `notify pgrst`. Phía trang đã xử lý cả 429 lẫn 400 có chữ `rate_limited`.

## Bản dựng thử
`HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out C:/Users/Admin/hp-world-work/jobs-out/SITE1/dist`
- Kết quả: đã dựng `C:/Users/Admin/hp-world-work/jobs-out/SITE1/dist`, gồm 4678 tệp, 1374,7 MB, ở commit 8df2879. Lưới nội dung, nguồn gốc, chữ biển và thương hiệu đều không báo lỗi.
- Mã thoát 2 là do bước kiểm đăng nhập wrangler giả (`/usr/bin/false`), xảy ra sau khi dựng xong. Bản dựng có đủ `nhat-ky/index.html`, `gop-y/index.html`, `cam-nang/index.html`, `download.html`, `js/site/*`, `css/site.css`.
- Bản dựng không sinh sitemap. `robots.txt` là `Allow: /` nên không cần thêm gì.
- Log nằm ở `C:/Users/Admin/hp-world-work/jobs-out/SITE1/dryrun.log`.

## Ảnh headless
`node tools/site1/shots.mjs` mở thư mục `dist` qua máy chủ tĩnh cục bộ bằng Chrome `--disable-gpu`. Không bấm Vào phố. Mạng ngoài bị chặn. `options` và `idea_box` dùng bản giả (trả 201).
- Có 17 ảnh cả trang ở 1366×768 và 390×844, gồm:
  - trang đầu và menu điện thoại;
  - cẩm nang (thêm bản tiếng Anh và bản ngày 01/12, khi thẻ sự kiện đã ẩn);
  - nhật ký;
  - tải về (thẻ máy tính; iOS khi giả UA iOS; Android tiếng Anh);
  - góp ý: lúc trống, khi gửi thành công (cả 2 cỡ màn hình), khi lỗi.
- Kết quả: có 17 ảnh, **0 lỗi trang** (pageerror), không trang nào tràn ngang. Kiểm thêm:
  - Bản dựng ngày 01/12 không còn thẻ sự kiện.
  - UA iOS tự mở thẻ iOS; Android mở thẻ Android; máy tính mở thẻ máy tính.
  - Gửi góp ý tạo đúng 1 lệnh POST tới `/rest/v1/idea_box` với header `Prefer: return=minimal` và có `apikey`. Body là `{category, body, nickname, lang, page:"gop-y", ua_class}`.
- Thư mục ảnh: `C:/Users/Admin/hp-world-work/jobs-out/SITE1/shots/` (kèm `report.json`).

## Việc điều phối phải làm để bật hộp góp ý
1. Mở Supabase SQL Editor của dự án `jenbqabgxlnefxaoxeoc` với vai `postgres` và dán toàn bộ `tools/site1/idea_box.sql`. Tệp chạy lại được.
2. Kiểm thử nhanh bằng khoá anon, với khoá lấy từ `GET https://play.phocang.app/v1/auth/supabase/options`:
   - `POST /rest/v1/idea_box` với headers `apikey`, `Authorization: Bearer`, `Prefer: return=minimal` và body `{"category":"other","body":"thử hộp góp ý SITE1","page":"gop-y"}` phải trả 201.
   - `GET /rest/v1/idea_box` bằng khoá anon phải bị chặn: lỗi 401 hoặc 403 (permission denied), hoặc mảng rỗng.
3. Đọc góp ý: `node tools/site1/read_ideas.mjs 30`, thêm `--json` nếu cần. Script đọc `C:/Users/Admin/.supabase/phocang_db_url.txt` cùng CA trong cùng thư mục, chạy giao dịch READ ONLY và không in địa chỉ hay `ip_hash`. Sau đó xoá dòng thử bằng tay nếu muốn.
4. Phát hành web như thường lệ, gồm trang đầu, 4 trang và `js/site/*`. Phải phát hành web thì trang mới có trên phocang.app.

## Câu hỏi mở
1. **Tên nhà cung cấp đăng nhập.**
   - Lưới phát hành chỉ cho chữ “Google” trong những cụm đã duyệt (`authenticationAllowed`). Danh sách này bị ghim bởi `tests/entry1_fix` và `tests/entry1_release`.
   - Vì vậy cẩm nang không viết tên mà hướng dẫn theo nút người chơi thấy: khung “Lưu nhân vật” và nút đăng nhập cạnh “Vào phố”.
   - Nhật ký mục 21/11 cũng chỉ ghi “Đăng nhập bằng tài khoản đã liên kết chạy ổn định trở lại”.
   - Nếu anh muốn ghi rõ tên, cần anh duyệt cụm chữ, thêm vào manifest và ghim lại hai bài kiểm.
2. **Ngày trong nhật ký 21/11.** Mục này viết trên giả định rằng bản vá máy yếu, bản sửa đăng nhập và nút Zalo sẽ lên web cùng đợt phát hành này. Nếu chưa phát hành thì nên dời ngày cho khớp.
3. **Ứng dụng Thiên phú và Hội** được liệt kê theo `js/phone/routes.js`. Chưa kiểm trên máy thật xem khách có thấy đủ hay không.
4. **Mẹo “ghé sân trường lúc chiều tối”** dựa vào biển tên trường và đèn đêm. Nếu muốn bất ngờ hơn, có thể đặt một thứ nhỏ ở sân trường vào buổi tối.
5. **Cho phép tên “Zalo” và “Samsung” trong mã** qua 3 dòng ghim ở `brand_grep_allow.json`, cùng kiểu “OWNER QUESTION” như ZALO1. Cần anh xác nhận.
