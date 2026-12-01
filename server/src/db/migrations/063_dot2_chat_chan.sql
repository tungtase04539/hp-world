-- 063_dot2_chat_chan.sql — Đợt 2 (sửa sau phản biện F2): kênh game (Kênh N) của mỗi dòng chat_log, để ngữ cảnh/bằng chứng
-- báo cáo vẫn tách kênh sau khi dòng rơi khỏi vòng đệm RAM. NULL = dòng viết trước 063 (không biết kênh). Cột cho phép
-- NULL, không default → không ghi lại bảng cũ.
ALTER TABLE chat_log ADD COLUMN IF NOT EXISTS chan smallint;
