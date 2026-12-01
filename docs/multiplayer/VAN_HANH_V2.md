# Vận hành v2

Sổ tay bổ sung cho [old-doc](VAN_HANH.md) và [ops-doc](OPS1_VAN_HANH.md), không thay thế quy trình phát hành hay quyết định của chủ dự án. Các liên kết mã như [main-src](../../server/src/main.js) dẫn tới mã của checkout; danh mục cuối bài gắn từng mã tham chiếu với đường dẫn và biểu thức ổn định. Chúng mô tả nguồn noibo tại snapshot nghiên cứu ad37da55eb9216e1214e1d3bed643e2f106bee81, không chứng minh máy đang chạy bản đó.

## 1. Nhận diện bản đang chạy trước

1. Người được phép đối chiếu bản triển khai đã ghi nhận với trường version, build, transport, workers và giờ máy chủ trong `GET /healthz` [health-route](../../server/src/main.js). Build lấy từ `HPMP_BUILD` [build-env](../../server/src/config.js), mặc định là dev: chuỗi này không tự chứng minh image và mã nguồn khớp nhau. Health ghi rõ DB chưa được thăm dò [main-src](../../server/src/main.js).
2. Trên cổng quản trị được bảo vệ, xem `GET /admin/api/status` [status-route](../../server/src/admin/index.js): health, metrics, dịch vụ và cấu hình công khai. Giá trị bí mật được che, URL DB chỉ báo đã đặt hay chưa; không yêu cầu hay chép tệp bí mật [config-src](../../server/src/config.js). Đối chiếu cấu hình thực tế và override được phép với hồ sơ triển khai; mặc định trong mã không phải giá trị đang chạy. Quyết định bật v2 có thứ tự ưu tiên cấu hình/môi trường riêng, không tự suy ra từ health [registry-src](../../server/src/game/v2/registry.js).
3. Các route quản trị nội bộ đi qua kiểm tra IP, Host, Origin; yêu cầu ghi phải là JSON. Xác thực bằng Bearer hoặc phiên cookie; phiên cookie ghi cần thêm CSRF. Chỉ dùng kênh quản trị đã được cấp quyền, không đưa token vào bằng chứng hoặc lời nhắn [admin-src](../../server/src/admin/index.js).

## 2. Tín hiệu G22: điều tra, không kết án

- Bộ đánh giá ca có các nhóm phản ứng sát ngưỡng hoặc quá đều, khoảng thao tác tuần hoàn, lệch thời gian, chuỗi sai số bằng 0, chuỗi chất lượng tối đa và nhật ký lặp. Mỗi tín hiệu có mã, giá trị, ngưỡng và cỡ mẫu; dữ liệu thiếu/hỏng, mẫu ít, giới hạn quét hoặc lỗi có thể cho ra danh sách rỗng. Một số chỉ số độ chính xác không có ở mọi nghề; không có cảnh báo không chứng minh trong sạch [plaus-src](../../server/src/game/jobs4/plausibility.js).
- Bốn họ cảnh báo là tính hợp lý ca, lạm dụng dịch vụ, bình chọn và việc nhóm: xem các dấu ghép cặp, tập trung, tài khoản mới, dồn phiếu, nhật ký giống nhau hoặc đồng bộ thao tác cùng bằng chứng, cửa sổ và số mẫu [abuse-src](../../server/src/game/v2/abuse.js). Đây là thống kê gợi ý; trần dịch vụ vẫn là luật riêng, phiếu không tự loại và thưởng nhóm không tự thu hồi.
- Thu thập chống gian lận có `ANTICHEAT_LOG_ENABLED` mặc định tắt [anticheat-env](../../server/src/config.js); monitor v2 chỉ khởi tạo khi v2 được bật và collector hiện diện, bật [abuse-src](../../server/src/game/v2/abuse.js). Trong cây nguồn snapshot này chưa thấy nơi gọi trực tiếp chức năng quan sát ca tức thời: cần xác minh tích hợp thực tế trước khi kỳ vọng mọi tín hiệu trực tiếp xuất hiện [integration-src](../../server/src/game/v2/integration/server.js). Không bật cờ chỉ để xử lý một khiếu nại.
- Xem `GET /admin/api/anticheat/suspects` [suspects-route](../../server/src/admin/index.js) để biết collector báo enabled và danh sách. Xem chi tiết `GET /admin/api/anticheat/accounts/:id` [anticheat-route](../../server/src/admin/index.js), thay id bằng UUID tài khoản và tùy chọn khoảng from/to; lưu ý lượt xem này ghi audit, không hoàn toàn chỉ đọc. Lỗi 404 có thể là thiếu dịch vụ, không phải kết luận về người chơi. Chủ/người quản trị được ủy quyền xem ngữ cảnh và quyết định thủ công; điểm hay cảnh báo đơn lẻ không phải căn cứ tự động cấm [abuse-src](../../server/src/game/v2/abuse.js).

## 3. Khiếu nại hết giờ dưới 18 tuổi

1. Ghi thời điểm theo đồng hồ máy chủ và ngày Việt Nam UTC+7; không dùng đồng hồ hay số phút do máy người chơi tự báo. Chỉ phiên active còn socket được tính; dịch vụ cộng phần chưa flush trong RAM với số đã tải từ DB, qua nửa đêm tính sang ngày Việt Nam mới [play-src](../../server/src/game/playtime.js).
2. Tìm người chơi bằng `GET /admin/api/players` [players-route](../../server/src/admin/index.js), hoặc xem `GET /admin/api/players/:id` [player-route](../../server/src/admin/index.js). Trường todayMin là số phút làm tròn xuống từ tổng giây hiện tại; null nghĩa là dịch vụ thiếu hoặc đọc lỗi, **không** phải 0. Bản ghi DB riêng có thể chưa gồm phần đang ở RAM [admin-src](../../server/src/admin/index.js).
3. Đối chiếu nhóm tuổi, trạng thái tài khoản, lý do bị chặn và cấu hình thật. `PLAYTIME_MINOR_DAILY_S` mặc định 3.600 giây; cận dưới production là 600 giây, không khẳng định máy đang dùng mặc định [play-env](../../server/src/config.js). `PLAYTIME_ENFORCE` mặc định true [enforce-env](../../server/src/config.js); kiểm tra giá trị thực tế, không thay cờ. Thiếu nhóm tuổi được tính theo diện vị thành niên; nhóm không đủ điều kiện vào game, tài khoản bị xóa/không active hoặc ban, lỗi đọc DB và hết ngân sách là các nguyên nhân khác nhau [gateway-src](../../server/src/game/gateway.js).
4. Nếu lý do là hết giờ, giải thích thời điểm sang ngày Việt Nam mới; nếu lệch ngày, null, nhóm tuổi/trạng thái sai hoặc lỗi DB, giữ bằng chứng tối thiểu đã che danh tính và chuyển người có quyền kiểm tra. Không đề nghị đổi tuổi, tạo tài khoản khác, tắt enforcement, xóa hay đặt lại bộ đếm để vượt giới hạn [play-src](../../server/src/game/playtime.js).

## 4. Chat, hàng chờ và quyết định xử lý

Máy chủ tính trust từ tuổi tài khoản, thời gian chơi thực, chế tài và báo cáo; các ngưỡng là cấu hình, không phải lời hứa rằng cứ chờ đủ là mở. Mặc định bậc 1 cần 24 giờ tuổi tài khoản, 60 phút chơi thực, 7 ngày sạch; bậc 2 cần bậc 1, nhóm 16–17 hoặc 18+, 72 giờ tuổi tài khoản, 120 phút chơi thực, 14 ngày sạch và không có báo cáo đã xử lý trong cửa sổ tương ứng. Chủ có thể đặt trần trust [trust-policy](../../js/shared/trust.js), [trust-src](../../server/src/social/trust.js).

Người chưa đủ điều kiện dùng câu soạn sẵn. Chữ tự do còn phụ thuộc công tắc `CHAT_FREE_TEXT` [chat-env](../../server/src/config.js), loại kênh và phía tuổi của hai người trong tin riêng; quyền ở ghế và quanh đây không đồng nhất [trust-policy](../../js/shared/trust.js). Xem `GET /admin/api/safety` [safety-route](../../server/src/admin/index.js) để phân biệt giá trị hiện tại, cấu hình lúc khởi động và override trong RAM; override mất khi khởi động lại [admin-src](../../server/src/admin/index.js). Khi hàng chờ vượt `TRUST_BACKLOG_OPEN_MAX` [backlog-env](../../server/src/config.js), điều kiện tuổi tài khoản và thời gian chơi cho quyền mới có thể nhân đôi; đếm cặp người báo/người bị báo khác nhau có bằng chứng, không phải đếm mọi dòng. Xem `GET /admin/api/social` [social-route](../../server/src/admin/index.js) để đối chiếu backlog open/over/max và công tắc hiện tại. Lỗi truy vấn hàng chờ được coi là quá tải để đóng an toàn [trust-src](../../server/src/social/trust.js).

Xem `GET /admin/api/reports` [reports-route](../../server/src/admin/index.js), mặc định open, có status open/actioned/dismissed/all và limit 1–200. Ưu tiên báo cáo đã escalated và dấu hiệu an toàn; đọc ngữ cảnh trước khi quyết định. Với ba người báo khác tài khoản và IP công khai có bằng chứng trong 10 phút, hệ thống có thể tự khóa chat tạm và đưa việc lên đầu; nếu không có người báo đủ điều kiện tin cậy thì chỉ bậc đầu 10 phút. Đây là ngoại lệ tự động của kiểm duyệt chat, không phải G22 tự kết án [chat-src](../../server/src/chat/index.js).

Quyết định có tác động dùng `POST /admin/api/reports/:id/action` [action-route](../../server/src/admin/index.js), qua đúng ranh giới quản trị nêu ở mục 1.

- id là số báo cáo; body JSON có action và note tùy chọn.
- Dismiss trả ok và revoked là số lệnh tự khóa gắn với chính báo cáo đó đã được thu hồi; ghi audit report_dismiss.
- Các action warn, mute10m, mute1h, mute24h, mute_forever, shadow, kick, ban áp dụng chế tài; shadow/ban cần days là số không âm, 0 có nghĩa vô thời hạn, không được để trống.
- Kết quả có ok, sanction và closed; báo cáo người chơi đang mở cùng đối tượng có thể cùng được đóng, cờ bộ lọc vẫn mở.
- Thiếu báo cáo trả 404 not_found; action sai trả 400 bad_action, thiếu/sai days trả 400 days_required; lỗi có body JSON với trường error [router-src](../../server/src/http/router.js).
- Lỗi xác thực, IP/Host/Origin hoặc định dạng JSON phải xử lý tại ranh giới bảo mật [admin-src](../../server/src/admin/index.js). Lệnh xử phạt ghi audit sanction, nhưng lỗi ghi audit chỉ được log và không tự hủy quyết định: cần xác minh cả bản ghi.
- Chủ hoặc người được ủy quyền quyết định sau khi xem bằng chứng, không tự diễn giải một cảnh báo thành án [admin-src](../../server/src/admin/index.js).

## 5. Sao lưu, diễn tập và bằng chứng quay lui

Chỉ người vận hành được ủy quyền trên host phù hợp thực hiện. Kiểm release, quyền, cài đặt và trạng thái khóa; config OPS1 nằm ngoài repo, chỉ chứa đường dẫn tới bí mật, không để khóa hay token trong argv/log. Xác nhận đích thực sự ngoài máy, khóa giải mã được giữ riêng và có khả năng phục hồi; bản sao trên cùng ổ không đủ. Đích đồng bộ chỉ được tính khi thực sự xác nhận đồng bộ hoàn tất; readiness không tự liên hệ đích SSH [ops-doc](OPS1_VAN_HANH.md), [readiness-src](../../server/ops/prod/readiness.mjs).

Bốn ví dụ sau là argv, chạy từ gốc repo/export tương ứng trên host được phép: thay CONFIG.json bằng đường dẫn cấu hình ngoài repo và TARGET bằng id đích đã xác nhận. Không đặt bí mật trong tham số. Các lệnh chưa được chạy trong công việc tài liệu này:

- `node server/ops/prod/backup.mjs plan --config CONFIG.json` [backup-cmd](../../server/ops/prod/backup.mjs): chỉ kế hoạch, không phải bản backup mới.
- `node server/ops/prod/restore-drill.mjs plan --config CONFIG.json --from TARGET --set latest` [drill-cmd](../../server/ops/prod/restore-drill.mjs): chỉ kế hoạch, không phải drill đã thành công; latest ở chế độ plan có thể là giá trị giả lập.
- `node server/ops/prod/readiness.mjs audit --config CONFIG.json --json` [readiness-cmd](../../server/ops/prod/readiness.mjs): đọc trạng thái và kiểm tra các đích thư mục; không chứng minh đồng bộ cloud hay truy cập SSH hiện tại.
- `node server/ops/prod/rollback-image.mjs plan --config CONFIG.json --dry-run` [rollback-cmd](../../server/ops/prod/rollback-image.mjs): kế hoạch dùng dữ liệu giả lập, không chứng minh đã xuất hay pin ảnh thật.

Drill thật là thao tác riêng được duyệt trên môi trường tạm, không phải lệnh phục hồi production: lấy đúng bộ từ đích ngoài máy, xác thực manifest và ciphertext trước SQL, khôi phục Auth/game vào PostgreSQL tạm, kiểm migration version/checksum, số dòng và hash bảng so với archive, FORCE RLS, accounts không rỗng, Storage và cleanup [drill-src](../../server/ops/prod/restore-drill.mjs), [drill-db](../../server/ops/prod/drill-db.mjs). Receipt thành công cần thời gian thành công, set, nguồn, không degraded, không lastError và cleanup complete; đối chiếu readiness và bằng chứng từng bước. Bản Auth stub degraded không phải drill đầy đủ; plan hoặc thông báo backup không chứng minh restore [ops-doc](OPS1_VAN_HANH.md), [readiness-src](../../server/ops/prod/readiness.mjs).

Thứ tự khi có sự cố: giữ nguyên hiện trạng và receipt; xem lỗi backup/retention, đích, đồng bộ, khóa và lock; kiểm drill đầy đủ; sau đó kiểm receipt rollback, export/hash ngoài máy, định danh image và kết quả compatible với migration của drill mới nhất [backup-src](../../server/ops/prod/backup.mjs), [rollback-src](../../server/ops/prod/rollback-image.mjs), [readiness-src](../../server/ops/prod/readiness.mjs). Compatible chỉ chứng minh tập migration version/checksum, không chứng minh hành vi cũ với dữ liệu mới; rollback image không tự đảo migration hay phục hồi DB [ops-doc](OPS1_VAN_HANH.md). Dừng và chuyển chủ/người phụ trách khi thiếu khóa/quyền, nguồn không thật sự ngoài máy, hash/identity sai, drill degraded, cleanup lỗi hoặc chưa rõ tương thích; không tự khôi phục Auth lên production, xóa theo wildcard hay khởi động/dừng game. Phục hồi sự cố thật cần quy trình riêng đã được duyệt [ops-doc](OPS1_VAN_HANH.md).

## 6. Sức chứa: dữ kiện lịch sử, chưa phải phê duyệt

Ngày 23/10/2026, thử tải Docker trên máy nhà: bản thử TestMode, project hpmp-load, container 4 CPU, bot cùng máy đi qua portal, mời bắt buộc tắt; các nguồn chỉ nêu nhánh dot2int, không nêu SHA chính xác của bản đo hoặc cấu hình phần cứng máy chi tiết. Với `NET_WORKERS` = 0 [workers-env](../../server/src/config.js), khoảng 550–600 CCU là kết luận trong môi trường đó, không phải phép đo v2 mới hay số cho điện thoại/máy khác. Ramp 1.144/1.200 vào được có tick p99 59,2 và 59,3 ms trong hai lượt, không đạt cổng dưới 25 ms; không phải phê duyệt cho 1.000+ CCU [capacity-server](SERVER.md), [capacity-knowledge](../../KNOWLEDGE.md). Dòng 2823 của SERVER và 3586–3587 của KNOWLEDGE chỉ để đối chiếu snapshot nghiên cứu ad37da55eb9216e1214e1d3bed643e2f106bee81; biểu thức trong danh mục mới là mốc kiểm tra. Kết quả capacity NX114 về sau **còn chờ**, không phụ thuộc công việc đó và không đoán nơi lưu hay endpoint.

## Danh mục nguồn và hợp đồng kiểm tra

Mỗi id bên dưới liên kết tới đường dẫn thật, còn biểu thức anchor trong JSON xác định vị trí ổn định. Kiểm tra tự động chỉ xác nhận tham chiếu/khai báo, không thay việc người có chuyên môn rà ý nghĩa từng quy trình.

- Nguồn cấu hình và nền: [main-src](../../server/src/main.js), [config-src](../../server/src/config.js), [registry-src](../../server/src/game/v2/registry.js), [admin-src](../../server/src/admin/index.js), [router-src](../../server/src/http/router.js).
- Nguồn tính hợp lý và an toàn: [plaus-src](../../server/src/game/jobs4/plausibility.js), [abuse-src](../../server/src/game/v2/abuse.js), [integration-src](../../server/src/game/v2/integration/server.js), [play-src](../../server/src/game/playtime.js), [gateway-src](../../server/src/game/gateway.js), [trust-src](../../server/src/social/trust.js), [trust-policy](../../js/shared/trust.js), [chat-src](../../server/src/chat/index.js).
- Nguồn OPS1 và tải lịch sử: [backup-src](../../server/ops/prod/backup.mjs), [drill-src](../../server/ops/prod/restore-drill.mjs), [drill-db](../../server/ops/prod/drill-db.mjs), [readiness-src](../../server/ops/prod/readiness.mjs), [rollback-src](../../server/ops/prod/rollback-image.mjs), [old-doc](VAN_HANH.md), [ops-doc](OPS1_VAN_HANH.md), [capacity-server](SERVER.md), [capacity-knowledge](../../KNOWLEDGE.md).

```json nx141-references-v1
{
  "version": 1,
  "references": [
    {"id":"main-src","kind":"path","path":"server/src/main.js","source":"server/src/main.js","anchor":"const health = async"},
    {"id":"config-src","kind":"path","path":"server/src/config.js","source":"server/src/config.js","anchor":"export function publicConfig\\("},
    {"id":"registry-src","kind":"path","path":"server/src/game/v2/registry.js","source":"server/src/game/v2/registry.js","anchor":"export const resolveV2Enabled"},
    {"id":"admin-src","kind":"path","path":"server/src/admin/index.js","source":"server/src/admin/index.js","anchor":"export function register\\(app\\)"},
    {"id":"router-src","kind":"path","path":"server/src/http/router.js","source":"server/src/http/router.js","anchor":"export function httpError\\("},
    {"id":"plaus-src","kind":"path","path":"server/src/game/jobs4/plausibility.js","source":"server/src/game/jobs4/plausibility.js","anchor":"export const PLAUSIBILITY_POLICY"},
    {"id":"abuse-src","kind":"path","path":"server/src/game/v2/abuse.js","source":"server/src/game/v2/abuse.js","anchor":"export const V2_ABUSE_ALERT_KINDS"},
    {"id":"integration-src","kind":"path","path":"server/src/game/v2/integration/server.js","source":"server/src/game/v2/integration/server.js","anchor":"export const I1_FEATURES"},
    {"id":"play-src","kind":"path","path":"server/src/game/playtime.js","source":"server/src/game/playtime.js","anchor":"async function usedTodayS\\("},
    {"id":"gateway-src","kind":"path","path":"server/src/game/gateway.js","source":"server/src/game/gateway.js","anchor":"KICK_REASON\\.PLAYTIME"},
    {"id":"trust-src","kind":"path","path":"server/src/social/trust.js","source":"server/src/social/trust.js","anchor":"export function createTrust\\("},
    {"id":"trust-policy","kind":"path","path":"js/shared/trust.js","source":"js/shared/trust.js","anchor":"export const TRUST_DEFAULTS"},
    {"id":"chat-src","kind":"path","path":"server/src/chat/index.js","source":"server/src/chat/index.js","anchor":"async function recheckReports\\("},
    {"id":"backup-src","kind":"path","path":"server/ops/prod/backup.mjs","source":"server/ops/prod/backup.mjs","anchor":"export async function backup\\("},
    {"id":"drill-src","kind":"path","path":"server/ops/prod/restore-drill.mjs","source":"server/ops/prod/restore-drill.mjs","anchor":"export async function restoreDrill\\("},
    {"id":"drill-db","kind":"path","path":"server/ops/prod/drill-db.mjs","source":"server/ops/prod/drill-db.mjs","anchor":"export async function checkRestored\\("},
    {"id":"readiness-src","kind":"path","path":"server/ops/prod/readiness.mjs","source":"server/ops/prod/readiness.mjs","anchor":"export async function audit\\("},
    {"id":"rollback-src","kind":"path","path":"server/ops/prod/rollback-image.mjs","source":"server/ops/prod/rollback-image.mjs","anchor":"export function subsetVerdict\\("},
    {"id":"old-doc","kind":"path","path":"docs/multiplayer/VAN_HANH.md","source":"docs/multiplayer/VAN_HANH.md","anchor":"# Sổ tay vận hành"},
    {"id":"ops-doc","kind":"path","path":"docs/multiplayer/OPS1_VAN_HANH.md","source":"docs/multiplayer/OPS1_VAN_HANH.md","anchor":"## Thử khôi phục và phục hồi sự cố"},
    {"id":"capacity-server","kind":"path","path":"docs/multiplayer/SERVER.md","source":"docs/multiplayer/SERVER.md","anchor":"59,2 / 59,3 ms"},
    {"id":"capacity-knowledge","kind":"path","path":"KNOWLEDGE.md","source":"KNOWLEDGE.md","anchor":"an toàn ~550–600 CCU \\(NW0\\)"},
    {"id":"build-env","kind":"env","key":"HPMP_BUILD","source":"server/src/config.js","anchor":"g\\.str\\('HPMP_BUILD', 'dev'\\)"},
    {"id":"anticheat-env","kind":"env","key":"ANTICHEAT_LOG_ENABLED","source":"server/src/config.js","anchor":"g\\.bool\\('ANTICHEAT_LOG_ENABLED', false\\)"},
    {"id":"play-env","kind":"env","key":"PLAYTIME_MINOR_DAILY_S","source":"server/src/config.js","anchor":"g\\.int\\('PLAYTIME_MINOR_DAILY_S', 3600, nodeEnv === 'production' \\? 600 : 1"},
    {"id":"enforce-env","kind":"env","key":"PLAYTIME_ENFORCE","source":"server/src/config.js","anchor":"g\\.bool\\('PLAYTIME_ENFORCE', true\\)"},
    {"id":"chat-env","kind":"env","key":"CHAT_FREE_TEXT","source":"server/src/config.js","anchor":"g\\.bool\\('CHAT_FREE_TEXT', true\\)"},
    {"id":"backlog-env","kind":"env","key":"TRUST_BACKLOG_OPEN_MAX","source":"server/src/config.js","anchor":"g\\.int\\('TRUST_BACKLOG_OPEN_MAX', 150"},
    {"id":"workers-env","kind":"env","key":"NET_WORKERS","source":"server/src/config.js","anchor":"g\\.int\\('NET_WORKERS', 0"},
    {"id":"health-route","kind":"route","surface":"public","method":"GET","route":"/healthz","source":"server/src/main.js","anchor":"http\\.get\\('/healthz'"},
    {"id":"status-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/status","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/status'"},
    {"id":"suspects-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/anticheat/suspects","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/anticheat/suspects'"},
    {"id":"anticheat-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/anticheat/accounts/:id","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/anticheat/accounts/:id'"},
    {"id":"players-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/players","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/players'"},
    {"id":"player-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/players/:id","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/players/:id'"},
    {"id":"safety-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/safety","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/safety'"},
    {"id":"social-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/social","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/social'"},
    {"id":"reports-route","kind":"route","surface":"admin","method":"GET","route":"/admin/api/reports","source":"server/src/admin/index.js","anchor":"r\\.get\\('/admin/api/reports'"},
    {"id":"action-route","kind":"route","surface":"admin","method":"POST","route":"/admin/api/reports/:id/action","source":"server/src/admin/index.js","anchor":"r\\.post\\('/admin/api/reports/:id/action'"},
    {"id":"backup-cmd","kind":"command","source":"server/ops/prod/backup.mjs","anchor":"if\\(isMain\\(import\\.meta\\.url\\)\\)","argv":["node","server/ops/prod/backup.mjs","plan","--config","CONFIG.json"]},
    {"id":"drill-cmd","kind":"command","source":"server/ops/prod/restore-drill.mjs","anchor":"if\\(isMain\\(import\\.meta\\.url\\)\\)","argv":["node","server/ops/prod/restore-drill.mjs","plan","--config","CONFIG.json","--from","TARGET","--set","latest"]},
    {"id":"readiness-cmd","kind":"command","source":"server/ops/prod/readiness.mjs","anchor":"args\\.unshift\\('audit'\\)","argv":["node","server/ops/prod/readiness.mjs","audit","--config","CONFIG.json","--json"]},
    {"id":"rollback-cmd","kind":"command","source":"server/ops/prod/rollback-image.mjs","anchor":"if\\(isMain\\(import\\.meta\\.url\\)\\)","argv":["node","server/ops/prod/rollback-image.mjs","plan","--config","CONFIG.json","--dry-run"]}
  ]
}
```
