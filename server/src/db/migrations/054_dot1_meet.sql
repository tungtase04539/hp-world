-- 054_dot1_meet.sql — OWNER: D1-11. Link "gặp tôi ở đây" (§2.5, DOT1_SPEC).
-- Only sha256 of the normalised 10-char code is stored; the raw code is shown to its creator exactly once. An 'area'
-- link is a public place with x = z = NULL (the CHECK makes a coordinate on a child's link impossible); an 'exact'
-- link carries the server's position at creation time and is never exposed by any HTTP route (only /v1/join uses it,
-- and only for a joiner the server allows). Expired links are purged a day later.
CREATE TABLE meet_links (
  code_hash   bytea PRIMARY KEY,                                   -- sha256(mã); mã thô chỉ trả cho người tạo một lần
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('exact', 'area')),
  place       text NOT NULL,                                       -- SPAWNS[].id
  x           real, z real,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  CHECK ((kind = 'exact') = (x IS NOT NULL AND z IS NOT NULL))     -- link khu KHÔNG BAO GIỜ có toạ độ
);
CREATE INDEX meet_links_account_idx ON meet_links (account_id, created_at);
