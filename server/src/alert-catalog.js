// Only authored operational messages reach the durable journal: never player names,
// report context, exception strings, URLs, request bodies or inherited credentials.
export const ALERT_CATALOG = Object.freeze({
  anticheat_db_quota: ['warning', 'DB chống gian lận gần ngưỡng dung lượng đã cấu hình.', 'Xem dung lượng toàn DB, hạn giữ 30/180 ngày và hàng đợi Storage; kiểm tra trước khi tăng hạn mức.'],
  anticheat_storage_quota: ['warning', 'Storage chống gian lận gần ngưỡng dung lượng đã cấu hình.', 'Kiểm tra tệp hết hạn và hàng đợi xoá; đối chiếu tổng dung lượng dự án trong Supabase.'],
  anticheat_backlog: ['warning', 'Hàng đợi chống gian lận bị đầy hoặc chưa ghi đủ dữ liệu.', 'Kiểm tra DB/Storage và metric anticheat_queue_dropped_total; không dùng dữ liệu thiếu để kết luận gian lận.'],
  db: ['critical', 'CSDL hoặc hàng đợi đồng bộ đang lỗi/tồn đọng.', 'Kiểm tra kết nối CSDL và hàng đợi xoá Auth/Storage; thử lại sau khi khôi phục.'],
  storage: ['warning', 'Dung lượng lưu trữ gần hoặc vượt hạn mức.', 'Kiểm tra dung lượng DB/Storage, dọn bản sao đã hết hạn; không xoá biên nhận chống lặp.'],
  disk: ['critical', 'Ổ đĩa sắp đầy hoặc không đọc được dung lượng.', 'Giải phóng dung lượng an toàn và kiểm tra ổ chứa dữ liệu/sao lưu.'],
  backup: ['critical', 'Sao lưu lỗi, thiếu hoặc quá hạn 26 giờ.', 'Kiểm tra lịch sao lưu, đích chép và bản sao gần nhất; chạy lại và thử khôi phục.'],
  backup_ok: ['info', 'Sao lưu đã được kiểm tra khôi phục.', 'Kiểm tra bản sao ngoài máy theo lịch.'],
  crash: ['critical', 'Máy chủ dừng bất thường hoặc vừa khởi động lại sau sự cố.', 'Xem nhật ký máy chủ và khoảng gián đoạn; kiểm tra CSDL trước khi mở lại.'],
  health: ['critical', 'Máy chủ không trả health hợp lệ.', 'Kiểm tra game, portal và Docker; xem khoảng gián đoạn khi máy lên lại.'],
  tunnel: ['critical', 'Tunnel không hoạt động.', 'Kiểm tra connector và đường truyền; xác nhận người chơi vào lại được.'],
  health_down: ['critical', 'Máy chủ mất health.', 'Kiểm tra game/portal; watchdog vẫn ghi nhật ký khi game dừng.'],
  tunnel_down: ['critical', 'Tunnel mất kết nối.', 'Kiểm tra cloudflared và đường truyền.'],
  health_recovered: ['warning', 'Máy chủ đã hoạt động lại sau gián đoạn.', 'Đối chiếu khoảng ngừng dưới đây, kiểm tra CSDL và người chơi kết nối lại.'],
  tunnel_recovered: ['warning', 'Tunnel đã hoạt động lại sau gián đoạn.', 'Đối chiếu khoảng ngừng và kiểm tra truy cập qua tunnel.'],
  capacity: ['warning', 'Sắp đầy sức chứa, hàng chờ dài hoặc kho biên nhận lớn.', 'Xem Tổng quan và trạng thái vận hành; kiểm tra tải trước khi tăng sức chứa.'],
  latency: ['warning', 'Vòng lặp hoặc tick máy chủ chậm.', 'Xem tick/event-loop, CPU và RAM; kiểm tra tác vụ nặng đang chạy.'],
  errors: ['critical', 'Lỗi máy chủ tăng trong phút vừa qua.', 'Kiểm tra nhật ký máy chủ, CSDL và bản dựng đang chạy.'],
  safety: ['critical', 'Nhiều báo cáo an toàn/vi phạm đang chờ.', 'Mở Báo cáo, ưu tiên an toàn trẻ vị thành niên và các báo cáo khẩn cấp.'],
  grooming: ['critical', 'Có báo cáo về việc dò thông tin cá nhân.', 'Mở Báo cáo ngay; xem bằng chứng ở đó và xử lý theo quy tắc bảo vệ trẻ em.'],
  selfharm: ['critical', 'Có báo cáo an toàn cần xem ngay.', 'Mở Báo cáo, đọc bằng chứng và hướng dẫn hỗ trợ an toàn.'],
  report: ['warning', 'Có báo cáo vi phạm mới.', 'Mở Báo cáo để xem bằng chứng và quyết định xử lý.'],
  flag: ['warning', 'Bộ lọc đánh dấu nội dung cần xem.', 'Mở Báo cáo để xem bằng chứng; không suy luận từ thông báo ngắn này.'],
  automute: ['warning', 'Bộ kiểm duyệt đã tạm hạn chế chat.', 'Mở Báo cáo và kiểm tra quyết định tự động.'],
  party_chat: ['warning', 'Tin nhắn nhóm cần quản trị xem lại.', 'Mở hàng chờ kiểm duyệt để xem bằng chứng.'],
  delete_request: ['warning', 'Có yêu cầu xoá tài khoản đang chờ.', 'Mở Xoá tài khoản, kiểm tra và xử lý các yêu cầu theo thứ tự thời gian.'],
  degrade: ['warning', 'Máy chủ đang giảm tải.', 'Xem tick, event-loop, sức chứa và hàng chờ trước khi thay cấu hình.'],
  start: ['info', 'Máy chủ đã khởi động.', 'Kiểm tra health và nhật ký nếu đây là lần khởi động ngoài kế hoạch.'],
  stop: ['info', 'Máy chủ đang dừng.', 'Đối chiếu kế hoạch bảo trì và kiểm tra máy lên lại.'],
  restart: ['warning', 'Đã có thông báo khởi động lại máy chủ.', 'Kiểm tra lịch bảo trì và máy chủ sau khi khởi động lại.'],
  ops: ['warning', 'Có sự kiện vận hành cần kiểm tra.', 'Xem nhật ký vận hành trên máy chủ.'],
  info: ['info', 'Có thông tin vận hành mới.', 'Xem nhật ký vận hành nếu cần.'],
});
export function alertDefinition(kind) { return Object.hasOwn(ALERT_CATALOG, kind) ? ALERT_CATALOG[kind] : ALERT_CATALOG.ops; }
export const safeNote = value => String(value ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
  .replace(/https?:\/\/\S+/gi, '[link]')
  .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[email]')
  .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '[id]')
  .replace(/(?:\+?\d[\d .()/-]{7,}\d)/g, '[phone]').slice(0, 500);
