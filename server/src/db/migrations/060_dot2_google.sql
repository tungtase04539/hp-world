-- 060_dot2_google.sql — Đợt 2 D2-3 (DOT2_SPEC §2.10): liên kết Google (chỉ mã băm có khoá, email luôn NULL).
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS google_linked_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS identities_google_one_per_account ON identities (account_id) WHERE provider = 'google';
-- (identities (provider, subject) đã UNIQUE từ 001; subject 'g1:…' 46 ký tự; email luôn NULL — CHECK:)
ALTER TABLE identities ADD CONSTRAINT identities_google_no_email CHECK (provider <> 'google' OR email IS NULL) NOT VALID;
