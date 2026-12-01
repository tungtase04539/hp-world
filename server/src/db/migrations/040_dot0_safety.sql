-- 040_dot0_safety.sql — Đợt 0 (tuân thủ + an toàn trẻ em), DOT0_SPEC §2.5.
-- age_band        nhóm tuổi người chơi TỰ KHAI; NULL = chưa khai (mọi tài khoản có trước Đợt 0). Chỉ lưu NHÓM,
--                 không bao giờ lưu ngày/năm sinh (accounts.birth_year giữ NULL, không ghi).
-- age_set_at      lần khai/hạ nhóm tuổi gần nhất (đồng hồ máy chủ).
-- reporter_trusted / escalated  cờ leo thang báo cáo (D0-6); index phục vụ hàng chờ báo cáo đang mở.
ALTER TABLE accounts ADD COLUMN age_band text CHECK (age_band IN ('u12','12-13','14-15','16-17','18+'));
ALTER TABLE accounts ADD COLUMN age_set_at timestamptz;
ALTER TABLE reports  ADD COLUMN reporter_trusted boolean NOT NULL DEFAULT false;
ALTER TABLE reports  ADD COLUMN escalated boolean NOT NULL DEFAULT false;
CREATE INDEX reports_escalated_idx ON reports (escalated, at) WHERE status = 'open';
