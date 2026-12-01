-- 051_dot1_chat_channels.sql — D1-7: private and bench chat columns on chat_log (§2.5).
-- to_account = the recipient of a DM (NULL for SAY/BENCH); ON DELETE SET NULL so erasing the RECIPIENT never deletes
-- evidence of what somebody else said. bench = bench index + 1 for BENCH lines (x/z hold the SEAT coordinates).
ALTER TABLE chat_log ADD COLUMN to_account uuid REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE chat_log ADD COLUMN bench smallint;
CREATE INDEX chat_log_to_idx ON chat_log (to_account, at) WHERE to_account IS NOT NULL;
CREATE INDEX chat_log_dm_pair_idx ON chat_log (account_id, to_account, at) WHERE channel = 3;
