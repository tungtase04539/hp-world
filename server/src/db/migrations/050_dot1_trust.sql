-- 050_dot1_trust.sql — Đợt 1 (D1-6a), DOT1_SPEC §2.5. Nền thang tin cậy: dữ liệu để tính lại mức từ CSDL.
-- Mức KHÔNG lưu thành quyền đã cấp: máy chủ tính lại từ các cột dưới đây + đồng hồ + chế tài + báo cáo.
-- trust_since    mốc tính tuổi hiệu dụng; NULL = created_at (vắng ≥ 60 ngày → đặt lại now()).
-- trust_cap      trần mức do chủ dự án đặt (0–2); NULL = không trần.
-- trust_l1_at / trust_l2_at / trust_free_at  lần ĐẦU đạt mức 1 / mức 2 / quyền chữ tự do (miễn van tải).
-- idle_seconds   giây phiên active nhưng đứng không (§0.1 chống nuôi tài khoản); play thật = play_seconds − idle_seconds.
-- last_play_at   CHỈ persist.js (phiên chơi) ghi; /v1/auth/refresh và /recover chỉ ghi last_seen.
ALTER TABLE accounts ADD COLUMN trust_since timestamptz;                                   -- NULL = created_at (vắng ≥ 60 ngày → đặt lại)
ALTER TABLE accounts ADD COLUMN trust_cap smallint CHECK (trust_cap BETWEEN 0 AND 2);       -- trần do chủ dự án đặt; NULL = không trần
ALTER TABLE accounts ADD COLUMN trust_l1_at timestamptz;                                   -- lần đầu đạt mức 1 (đo "thời gian mở khoá")
ALTER TABLE accounts ADD COLUMN trust_l2_at timestamptz;                                   -- lần đầu đạt mức 2 (miễn van tải)
ALTER TABLE accounts ADD COLUMN trust_free_at timestamptz;                                 -- lần đầu có quyền chữ tự do bất kỳ (miễn van tải ghế đá)
ALTER TABLE accounts ADD COLUMN idle_seconds integer NOT NULL DEFAULT 0 CHECK (idle_seconds >= 0); -- giây active nhưng đứng không (§0.1)
ALTER TABLE accounts ADD COLUMN last_play_at timestamptz;                                  -- CHỈ persist.js (phiên chơi) ghi; dùng cho rơi mức vắng
UPDATE accounts SET last_play_at = last_seen;                                              -- nền cho tài khoản cũ
CREATE INDEX reports_target_status_idx ON reports (target_id, status, resolved_at);
CREATE INDEX reports_open_player_idx ON reports (reporter_id, target_id) WHERE status = 'open' AND source = 'player' AND evidence;
CREATE INDEX reports_reporter_at_idx ON reports (reporter_id, at) WHERE source = 'player';
