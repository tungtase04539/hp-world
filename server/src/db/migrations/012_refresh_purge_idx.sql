-- 012_refresh_purge_idx.sql — S2 (game / auth). The refresh housekeeping (api/auth.js purgeRefreshTokens) deletes expired
-- rows and rows revoked past the reuse-detection retention, and the refresh lookup asks whether a row has a successor
-- (`EXISTS (… WHERE x.rotated_from = rt.id)`). Without the rotated_from index that EXISTS and the FK's ON DELETE SET NULL
-- scan are sequential — a purge of many rows is quadratic.
CREATE INDEX refresh_tokens_rotated_from_idx ON refresh_tokens (rotated_from);
-- Partial index for the revoked_at arm of the purge (live rows are not indexed).
CREATE INDEX refresh_tokens_revoked_partial_idx ON refresh_tokens (revoked_at) WHERE revoked_at IS NOT NULL;
