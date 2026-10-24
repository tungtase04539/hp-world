# D9 — Chơi ngay và lưu nhân vật

## Hợp đồng dữ liệu

Danh tính mới dùng Supabase Anonymous Auth; dữ liệu game vẫn qua máy chủ game. `linkIdentity({provider:'google'})` giữ nguyên Supabase UUID. Migration `086_supabase_identity.sql` chạy bằng runner hiện có, theo `search_path` do D14 cấu hình (`game` trên Supabase Postgres); không mở kết nối Postgres cục bộ và không thêm truy vấn đồng bộ trong tick. Tài khoản mới dùng `accounts.id = sub` đã xác minh, phù hợp FK `game.accounts.id → auth.users.id` của D14. Đã đối chiếu worktree d-db: D14 dùng 082–085 nên D9 chọn 086. Không sửa migration đã áp dụng trên máy chủ vận hành.

`supabase_accounts`: UUID Supabase → UUID tài khoản game, UNIQUE cả hai chiều, trạng thái Google lấy từ JWT đã xác minh. `account_terms`: tài khoản, phiên bản và thời điểm máy chủ. Không lưu năm sinh, email, Google profile, CAPTCHA hoặc access token. Từ chối dưới 16 trước mọi ghi dữ liệu game. Tên 3–16 ký tự theo bộ lọc hiện có, thêm danh sách chống giả danh người nổi tiếng (danh sách cần tiếp tục duy trì khi kiểm duyệt), kiểm trùng không phân biệt hoa thường và khoá giao dịch theo tên. Khi Supabase bật, endpoint tạo khách cũ trả `supabase_required`; phiên cũ vẫn làm mới/khôi phục bình thường.

Nếu D14 đã có nhân vật theo chính UUID Auth đó trước khi cài D9, lần đồng ý điều khoản mới chỉ bổ sung ánh xạ và bằng chứng; tên, giới tính, vị trí, kinh tế và giờ chơi cũ giữ nguyên. Không nhận UUID do client tự khai và không nhận nhân vật của UUID khác. Bộ kiểm thử dựng FK Auth và kiểm cả trường hợp này.

JWKS tải lười, cache bởi jose; chỉ ES256/RS256, issuer dự án + `/auth/v1`, audience `authenticated`, `exp/iat/sub` bắt buộc, UUID và role kiểm rõ. Không tin `user_metadata`. Google chỉ được xác nhận khi `is_anonymous=false` và `app_metadata.providers` có `google`. Nếu gửi token game hiện có, tài khoản đó phải đã ánh xạ đúng `sub`; không có đường chuyển tiền/đồ hoặc gắn danh tính người khác. Cùng `sub` gọi lại không tạo nhân vật/đồng ý mới. Đăng nhập ở máy khác tra cùng ánh xạ.

Khách Supabase chưa liên kết bị giới hạn trust level 0 (câu nói nhanh), không có mic. Liên kết bỏ giới hạn riêng này; vẫn phải đạt luật tuổi/giờ chơi/kiểm duyệt Đợt 1/2 và mọi giới hạn của chủ dự án. `supabaseIdentity.canMic(accountId)` là cổng máy chủ cho nhánh mic; **worktree này chưa chứa bộ truyền mic/Cloudflare Realtime**, cần nhánh mic gọi cổng này khi cấp quyền. Không khẳng định mic thật đã được tích hợp hoặc kiểm thử.

## Cấu hình

- Chỉ đọc `C:/Users/Admin/.supabase/phocang.json` (`url`, `anonKey`) và file service role đã chỉ định. Không dùng dự án bot-ai-demo. Chỉ chấp nhận host `jenbqabgxlnefxaoxeoc.supabase.co` trong loader vận hành.
- Docker/máy khác: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SITE_KEY`. Chuyển bí mật bằng cấu hình vận hành, không đưa vào image/repo. API options chỉ công khai URL/anon key/site key/phiên bản điều khoản.
  Hỗ trợ cùng layout D14: `SUPABASE_CONFIG_FILE=/run/secrets/supabase.json`, `SUPABASE_SERVICE_ROLE_FILE=/run/secrets/storage_key`. Stack D3 cô lập mạng cũ cần đường HTTPS tới đúng host Supabase trước khi dùng Auth; stack D14 có kết nối từ xa. Không tự mở mạng hoặc đổi firewall trong D9.
- Thiếu URL/anon key: endpoint options báo `enabled:false`, exchange báo `supabase_disabled`; không tự gọi dự án khác. Tests không đọc file cá nhân.
- SDK MIT `@supabase/supabase-js` **2.79.0**, UMD tự host `lib/supabase/`, chỉ tải sau thao tác chơi/Google. API game được chọn qua cấu hình mạng hiện có; chưa tự bật địa chỉ máy chủ công khai hoặc phát hành.
  Nguồn `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.79.0/dist/umd/supabase.js`; SHA-256 `94c675049531a45f9c3e1a4b54e8ca7f558354965c5948f0e9ceb7a39de13d76`. MIT notice từ tag v2.79.0 của repo Supabase, nằm trong `lib/supabase/LICENSE.txt` và allowlist Pages.
- Supabase: bật Anonymous sign-ins, Google, manual linking; CAPTCHA Turnstile phải khớp widget phocang-demo. Redirect allowlist phải chứa URL chính xác của trang game/localhost khi kiểm. PKCE dùng code một lần; không access/refresh token trên URL.
- Client giữ phiên Supabase có tự làm mới và phiên game trong localStorage theo thiết kế hiện có; yêu cầu persistent storage khi trình duyệt hỗ trợ. Không hứa khách sống sót sau xoá dữ liệu hoặc đổi máy. Bản sao phiên khách khi liên kết chỉ giữ tạm trong sessionStorage và được dọn sau thành công/lỗi.

## Xoá và xung đột

Luồng xoá hiện có gọi Admin DELETE Supabase trước khi hoàn thành xoá dữ liệu game. Lỗi từ xa khiến thao tác báo thất bại để thử lại, không báo xoá hoàn tất. Chỉ máy chủ đọc service role. Dọn ánh xạ/đồng ý và giữ HMAC không đảo ngược để JWT cũ chưa hết hạn không tái tạo danh tính vừa xoá; xoá lặp idempotent. Schema public giữ bia mộ theo luồng cũ. Trên D14, FK Auth xoá hàng game qua cascade; trigger 085 của D14 bảo toàn bằng chứng báo cáo đang mở. Bộ D9 kiểm thêm trường hợp cascade làm mất ánh xạ trước khi Admin API trả về.

Khi Google đã thuộc nhân vật khác, giao diện cho giữ khách hoặc đăng nhập nhân vật Google; không gộp kinh tế. Callback so sánh UUID trước/sau và có bản sao phiên khách để trở lại. Người chơi chọn đăng nhập Google từ trang đầu khi đang có khách cũng thấy lựa chọn này. Không tự chọn hoặc xoá một trong hai tài khoản.

## Kiểm thử tự động và kiểm thật

Kết quả chốt: server toàn bộ 673 kiểm thử, 670 pass/2 skip/chỉ SO-9; nhóm D9 + đóng gói Docker 13/13; D9 client + D5 8/8; pages + wave7 + D5 + D9 85 pass/1 skip. E2E desktop 1280×800 full vào game **14,872 giây**, điện thoại mô phỏng 390×844 lite đăng nhập Google **11,307 giây**; cả hai vào lại cùng id/tên/nhân vật nữ, 0 lỗi JS. Vòng trước desktop full 21,156 giây và mobile lite 9,873 giây cũng dưới 30 giây. Kiểm biểu mẫu, từ chối tuổi, khôi phục khách khi callback lỗi, hai mốc nhắc độc lập, reduced-motion, SDK ghim thật và widget Turnstile khoá thử chính thức đã đạt. Supabase/Google identity trong E2E được giả lập; máy chủ game HTTP/WS/JWKS và DB giao dịch chạy thật trong fixture RAM.

Diag full TIER3 (hpReady 9799 ms/start12749 ms) và lite TIER1 (8227/10048 ms) trên Radeon 890M đều 0 lỗi JS. Harness ghi `D9_BROWSER_EXIT=0`, `D9_FULL_EXIT=0`, `D9_LITE_EXIT=0`, `D9_QA_EXIT=0`; lệnh bọc xác nhận exit0. Cổng9693–9695 và tiến trình server/Chrome của lượt đã dọn. Log cuối tại `%TEMP%/d9-final-check.log`, `%TEMP%/d9-live-acceptance.log`, `%TEMP%/d9-server-final.log`, `%TEMP%/d9-pages-ui-final.log`; ảnh `%TEMP%/d9-entry-1280.png`, `d9-entry-390.png`, `d9-1280.png`, `d9-390.png`. Các GLB local phục vụ QA liên kết cứng tới bản có sẵn ở repo chính/N1 ở d-ui, không đổi byte hay ASSETS_SHA và không commit asset nặng.

`node --test server/test/d9_supabase.test.js` chạy từ repo (Node resolve jose từ server), `node --test tests/d9_identity.test.mjs`; bộ đầy đủ `cd server && npm test`. Bộ D9 tự sinh ES256/JWKS, không chấp nhận chữ ký giả ở môi trường chạy thật. Kiểm sai signature/exp/aud/iss/sub/role, đồng ý/tuổi, tên trùng, idempotency, chiếm tài khoản, giữ vị trí/giờ chơi và xoá idempotent/chặn JWT cũ.

`node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/d9.sh`: HTTP tĩnh 9693, game fixture RAM 9694/admin 9695, desktop/mobile và diag full/lite. Fixture chỉ loopback, không đọc khoá thật và không phát hành. Mock chỉ thay Supabase/Turnstile; game HTTP/WS, JWT/JWKS và lưu nhân vật chạy thật trong fixture. Chrome đóng trong finally; shell trap tắt hai server. Đảm bảo các cổng trống trước khi chạy. Ảnh/log ở TEMP, không commit.

`node tools/qa/d9_live.mjs`: chỉ dự án Phố Cảng, kiểm public settings/JWKS, CAPTCHA thiếu token; Admin generate_link tạo identity dùng một lần **không gửi email**, xác minh JWT thật rồi Admin DELETE trong finally. Không in token/khoá. Kiểm này không chứng minh đã đi qua Google hoặc CAPTCHA đăng ký khách thật.

Quan sát thật ngày 25/10: Google bật, JWKS ES256; signup không CAPTCHA trả 400 `captcha_failed`. Public settings hiện quảng bá **`external.anonymous_users=false`**. Dùng JWT thật gọi endpoint mà SDK `linkIdentity` sử dụng trả **404 `manual_linking_disabled`**. Cả hai khác thông tin ngày 24/10; cần bật lại Anonymous và Allow manual linking trong cấu hình Auth của đúng dự án trước chơi thử. Công cụ live trả mã thoát khác 0 khi các cổng này chưa mở; không thay thiết lập dashboard hay bỏ qua CAPTCHA. Lượt JWT thật đã tạo phiên, xác minh đúng `sub` bằng JWKS và xoá identity thử thành công. Các lượt thử link email đầu bị `otp_expired` do Supabase chuyển loại xác minh thành `signup`; công cụ nay dùng `verification_type` trả về, mọi identity thử đều đã xoá.

Kiểm tay khi chủ dự án chơi thử:

1. Chọn API game thật và URL redirect đã allowlist. Trình duyệt sạch trên máy tính: CHƠI NGAY → một màn tên/năm sinh/nam-nữ/đồng ý; hoàn thành Turnstile thật. Dưới 16 bị từ chối, không có dữ liệu game mới.
2. Kiểm tên tục/giả danh và tên đã dùng bị từ chối. Vào chơi, ghi UUID tài khoản và số dư/đồ/cấp/vị trí. Không chụp hoặc chia sẻ token.
3. Sau khoảng 10 phút hoặc lần lương/mua đồ/lên cấp đầu, nút lưu phát ba nhịp bóng nhẹ; reduced-motion không chạy animation. Nhắc lại sau 10 phút khi tạm ẩn. Khách chỉ dùng câu nhanh, không cấp mic.
4. Bấm Lưu nhân vật · Google, hoàn thành consent Google. Kiểm UUID Supabase, UUID game, số dư/đồ/cấp giữ nguyên; nút nhắc tắt hẳn. Tiếp tục chịu luật tin cậy hiện có.
5. Trên điện thoại/máy khác, Đăng nhập bằng Google → đúng nhân vật và tiến độ. Không hỏi lại đồng ý khi chỉ đăng nhập cùng tài khoản. Thử đóng/mở trình duyệt và làm mới token.
6. Google đã gắn nhân vật khác: thử hai lựa chọn giữ khách/đăng nhập Google; hai bộ tiền/đồ không cộng với nhau. Huỷ Google vẫn quay lại khách.
7. Gửi yêu cầu xoá từ tài khoản thử, chủ dự án xử lý qua quản trị; xác nhận cả identity Supabase và dữ liệu game đã dọn, token cũ bị từ chối. Chỉ xoá tài khoản thử được chỉ định.

Nếu headless không qua Turnstile thật, dùng **site key thử chính thức** `1x00000000000000000000AA` trên localhost để kiểm widget, cùng secret thử chính thức ở môi trường thử riêng. Không thay CAPTCHA secret trên dự án thật, không dùng token thử để tuyên bố đã qua CAPTCHA production. Luồng Google thật cần thao tác chủ tài khoản; không tự nhập mật khẩu hoặc tạo tài khoản Google.

Tài liệu chính: [Supabase Anonymous](https://supabase.com/docs/guides/auth/auth-anonymous), [Identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking), [JWT/JWKS](https://supabase.com/docs/guides/auth/jwts).

## F-D9-auth — sửa sau soát (25/10/2026)

- CHƠI NGAY resume phiên game đã lưu trước tạo khách Supabase; lỗi resume dừng luồng, không exchange sang UUID khác.
- Instance net mới/refresh gửi `supabaseAccessToken` hiện tại từ SDK theo D14, kiểm UUID trùng nhân vật; lỗi danh tính không xoá refresh token game. Test HTTP mô phỏng hợp đồng D14 và access hết hạn; test máy chủ giữ FK Auth/cascade. Chưa chạy bản gộp D14 trên DB Supabase thật.
- Đồng bộ `identities(provider='google')`, mapping Supabase và google_linked_at trong cùng giao dịch. Subject Google thật lấy từ `/auth/v1/user` bằng JWT đã xác minh, kiểm UUID/non-anonymous/identity provider, băm bằng cùng hàm HMAC với Google cũ. Không lấy user_metadata hay bịa subject từ UUID. Cổng Hội/mic đọc identities nhận projection này mà không kéo mã Hội chưa gộp vào nhánh auth; giữ điều kiện tuổi/status/tin cậy. Xung đột sở hữu từ chối; unlink gỡ projection.
- Resolver nhẹ ở `js/server-config.js`; net/config tái xuất giữ API. PUBLIC_SOLO chặn import entry auth và Google/callback; entry cũng chặn trước import động net. Khi gộp rel-solo giữ solo.js không import net tĩnh. CPU browser kiểm storage sạch/cũ với cờ public solo ghim true.
- Kiểm public settings thật: HTTP200, Google=true, Anonymous=false. Cần bật Anonymous và xác nhận manual linking qua thao tác chủ tài khoản trước chơi thử; không tự đổi dashboard. OAuth/Turnstile production chưa xác nhận lại.
- Hồi quy: `node --test tests/d9_review.test.mjs server/test/d9_supabase.test.js`; `bash tools/qa/d9_solo.sh` kiểm desktop/mobile, 0 request net/auth/Supabase, 0 lỗi JS. QA D9 GPU chuyển sang cổng9803–9805; CPU solo9808. Lượt này không dùng cổng9600–9699.

Kết quả kiểm F-D9-auth: hồi quy cuối `tests/d9_review.test.mjs` + `server/test/d9_supabase.test.js` **8/8**; Pages + wave7 + D9 **83 qua/1 skip** (84 test); D5 **6/6**; session nhiều tab **18/18**; mp2_c1_unit **342/342**; CPU browser desktop/mobile, sạch/cũ **4/4**, 0JS/0net-auth. `npm test` máy chủ chạy hết **669 test: 663 qua, 2 skip, 4 lỗi**: SO-9 đã biết; một crash native V8 `jit_page_->allocations_.erase` ở emote_roleplay; một kiểm playtime (SYSTEM code12 thay1); một kiểm tốc độ filter (p99=1,186ms >1ms). Không sửa/giảm ngưỡng các test ngoài phạm vi: chạy lại emote_roleplay **7/7**, playtime + safety_filter **16/16**, exit0; chỉ SO-9 còn tái hiện. Không gọi lượt đầy đủ đầu tiên là xanh. Log `%TEMP%/d9-fix-server.log`, `d9-fix-emote-retry.log`, `d9-fix-timing-retry.log`, `d9-fix-regression.log`, `d9-fix-pages.log`, `d9-fix-session.log`, `d9-fix-mp2.log`, `d9-fix-d5.log`, `d9-fix-solo.log`.

Không chạy lại E2E/diag GPU: yêu cầu lượt sửa lấy phần không cần GPU; hai khoá GPU đang do tiến trình khác giữ, đã huỷ lượt xếp hàng của mình trước khi mở server/Chrome GPU. Chỉ chạy CPU browser bằng `.sh`, cổng9808; Chrome và HTTP của lượt đã dọn. Script E2E/diag đã đổi sang9803–9805 cho lần chạy có gpulock sau. Không dùng cổng9600–9699, không push/phát hành, không in/commit khoá.
