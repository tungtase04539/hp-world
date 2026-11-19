-- 263_sanction_voice.sql — ADMIN1 (chủ dự án 19/11/2026): chế tài "cắt đàm thoại".
-- kind 'voice': the account may not use voice (calls / proximity / club rooms) until `until`; text chat is untouched.
-- Only the CHECK list grows. Existing rows keep passing, old code never writes 'voice' and every existing reader
-- filters by an explicit kind list, so this file is safe to apply before OR after the code that uses it.
-- Idempotent: the constraint is dropped if present and created again (the sanctions table is small).
ALTER TABLE sanctions DROP CONSTRAINT IF EXISTS sanctions_kind_check;
ALTER TABLE sanctions ADD CONSTRAINT sanctions_kind_check
  CHECK (kind IN ('mute', 'shadow', 'ban', 'kick', 'warn', 'voice'));
