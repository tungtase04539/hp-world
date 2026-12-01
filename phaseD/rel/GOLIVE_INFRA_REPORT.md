# GOLIVE-INFRA — 26/10/2026

**Hạ tầng thật đã xác định; online chưa hoạt động. Không ghi Cloudflare/DNS/Supabase, không deploy/push, không tạo tác tử con.**

- Zone phocang.app active. Tài khoản chỉ có Worker haiphong3d; Pages, Worker Custom Domains và routes zone phocang.app đều rỗng. Apex chưa có A/AAAA/CNAME web.
- Đã có tunnel **phocang-game**, UUID `08558516-4edf-40e2-92ad-848085071008`, remote-managed, inactive/0connector. Hai DNS CNAME proxied **play.phocang.app**, **status.phocang.app** đã trỏ đúng UUID; ingress remote version2 tới **http://game:9100**, fallback404. Không cần tạo tunnel hoặc hostname game mới.
- URL online sau khi mở: `https://phocang.app/?server=wss%3A%2F%2Fplay.phocang.app`. DEFAULT_SERVER rỗng vẫn dùng được link này, có bước xác nhận host. Không sửa cấu hình global vì haiphong3d phải giữ public solo. NET_DEFAULT_ON cũng phải đổi đồng bộ nếu sau này chọn online mặc định theo site.
- GET công khai: apex chưa truy cập được; play/healthz và status/status HTTP530; solo version HTTP200, SHA `16fde8cd618446e2f14c6db1d652f56636db54aa`. Không coi healthy của tunnel khác là bằng chứng game online.

Đã đọc CLAUDE.md, phần vận hành/§10 KNOWLEDGE, REL_PREP_REPORT, RELEASE_CHECKLIST, DEPLOY_COMMANDS, build/deploy code, Compose/tunnel và VAN_HANH/SERVER. `deploy_pages.mjs` thực tế dùng Wrangler OAuth; khảo sát API dùng api_token.json trực tiếp, không in khóa. API đọc đều HTTP200/success; DNS đủ7/7. Các tunnel khác và hostname cũng đã liệt kê trong kế hoạch, không thay đổi chúng.

Hồ sơ bàn giao:

- [GOLIVE_PLAN.md](GOLIVE_PLAN.md): bảng hiện trạng, API/lệnh chính xác cho build hai site, Worker/custom domain, tái dùng DNS/tunnel, token vào file private, Compose, người thực hiện, mở/kiểm5phút/lùi bản và rủi ro. Mọi lệnh ghi chỉ là kế hoạch sau duyệt phát hành.
- [GOLIVE_INFRA_SNAPSHOT.json](GOLIVE_INFRA_SNAPSHOT.json): bằng chứng GET đã lược email/account metadata, không chứa credential.
- [GOLIVE_HTTP_CHECK.json](GOLIVE_HTTP_CHECK.json): kết quả đọc URL công khai.

Máy game/VPS thực tế, secret runtime, quyền điều khiển host và khả năng WRITE của token chưa xác nhận. Chỉ chủ dự án mới cần xử lý đăng nhập/cấp quyền/chỉ định máy nếu thiếu; Claude có thể chạy API/build/deploy sau duyệt bằng credential đã bàn giao. C2/giấy phép/Auth/restore production vẫn là gate riêng; không đóng gate dựa trên khảo sát hạ tầng.

## Kiểm bản dựng

Đã thử buildPages hai site tại SHA d3f9fbf8c4c8a70aceb5ab67f86713eeb3d66ec1. Lượt đầu thiếu esbuild; đã chạy npm ci --no-audit --no-fund trong tools/qa theo lockfile rồi chạy lại. Không đổi dependency manifest/lockfile.

- haiphong3d SOLO: đạt 2621 tệp, 1291.9 MiB; version.json đúng SHA, PUBLIC_SOLO_SITE=true, canonical đúng workers.dev.
- phocang ONLINE: guard từ chối js/demo_content_online.js vì 10 chữ Google sau gỡ chú thích; chưa có dist online hợp lệ. Không sửa nội dung/danh sách provenance để vượt guard. Đây là blocker REL-PREP vẫn tái hiện ở snapshot này, cần C2-C xử lý đúng chính sách trước build SHA cuối.

Chi tiết [GOLIVE_BUILD_RESULTS.json](GOLIVE_BUILD_RESULTS.json). Dist solo và attempt thiếu esbuild nằm ngoài repo tại C:/Users/Admin/hp-world-work/phaseD/rel/golive-build/. Không chạy deploy. Kiểm JSON API trong kế hoạch, đối chiếu snapshot và git diff --check đạt.

Không sửa mã game hay cấu hình dựng trong repo. Chỉ bổ sung hồ sơ và KNOWLEDGE §10 trong một commit trên d-golive. Không mở listener; không chạy connector hay Docker production.
