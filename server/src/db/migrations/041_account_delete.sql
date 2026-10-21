-- 041_account_delete.sql — Đợt 0 D0-15S (DOT0_SPEC §3 D0-15): yêu cầu xoá tài khoản trong game.
-- accounts.deleted_at   lúc chủ dự án xoá thật (status = 'deleted' đã có trong CHECK của 001)
-- deletion_requests     hàng chờ của chủ dự án. KHÔNG có cột chữ tự do: không email, không điện thoại,
--                       không lý do, không IP. Mỗi tài khoản ≤ 1 yêu cầu đang chờ (chỉ mục một phần).
ALTER TABLE accounts ADD COLUMN deleted_at timestamptz;
CREATE TABLE deletion_requests (
  id            bigserial PRIMARY KEY,
  account_id    uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  done_at       timestamptz,
  done_by       text
);
CREATE UNIQUE INDEX deletion_requests_pending_idx ON deletion_requests (account_id) WHERE status = 'pending';
CREATE INDEX deletion_requests_status_idx ON deletion_requests (status, requested_at);
