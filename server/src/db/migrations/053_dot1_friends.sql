-- 053_dot1_friends.sql — Đợt 1 (D1-9), DOT1_SPEC §2.5. Bạn bè hai chiều, số bạn (fno) và mã kết bạn trao tay.
--
-- Mỗi tình bạn là HAI dòng (mỗi chiều một dòng), cùng `via`/`created_at`. `fno` là SỐ BẠN mà `account_id` dùng để gọi
-- `friend_id` — nó đi trên dây trong S2C CHAT kênh DM (`from`) và trong EVENT FRIEND, nên nó KHÔNG BAO GIỜ được dùng lại:
-- `accounts.friend_seq` chỉ tăng. Tài khoản bị xoá (bia mộ, status = 'deleted') được mọi đường của D1-9 coi như không
-- tồn tại; FK CASCADE dọn dòng khi hàng accounts bị xoá hẳn.
--
-- friend_codes: mã 8 ký tự Crockford, dùng MỘT lần, hết hạn 10 phút. CHỈ lưu sha256(mã đã chuẩn hoá) — mã thô không bao
-- giờ vào CSDL, không bao giờ vào nhật ký.
CREATE TABLE friends (                       -- HAI dòng mỗi tình bạn (mỗi chiều một dòng), cùng via/created_at
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  friend_id   uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  fno         integer NOT NULL CHECK (fno BETWEEN 1 AND 65535),   -- số account_id dùng để gọi friend_id (S2C CHAT.from kênh DM)
  via         text NOT NULL CHECK (via IN ('tea', 'code')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, friend_id),
  UNIQUE (account_id, fno),
  CHECK (account_id <> friend_id)
);
CREATE INDEX friends_friend_idx ON friends (friend_id);
ALTER TABLE accounts ADD COLUMN friend_seq integer NOT NULL DEFAULT 0;          -- fno cuối đã cấp (tăng dần, không dùng lại)
ALTER TABLE accounts ADD COLUMN show_area boolean NOT NULL DEFAULT true;        -- bạn bè thấy "gần {khu}" (chỉ áp cho 16+)
ALTER TABLE accounts ADD COLUMN show_online boolean NOT NULL DEFAULT true;      -- false = bạn bè luôn thấy "không trực tuyến", DM tới → OFFLINE
ALTER TABLE accounts ADD COLUMN tea_invites boolean NOT NULL DEFAULT true;      -- false = lời mời trà đá tới mình bị lờ (như ma trận)
CREATE TABLE friend_codes (
  code_hash   bytea PRIMARY KEY,                                   -- sha256(mã đã chuẩn hoá); mã thô không bao giờ lưu
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  used_by     uuid REFERENCES accounts(id) ON DELETE SET NULL
);
CREATE INDEX friend_codes_account_idx ON friend_codes (account_id, created_at);
-- D1-9 thêm: dọn mã hết hạn > 1 ngày chạy mỗi 6 giờ; không có chỉ mục này thì mỗi lần dọn quét cả bảng friend_codes.
CREATE INDEX friend_codes_expires_idx ON friend_codes (expires_at);
