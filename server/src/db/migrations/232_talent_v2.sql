-- G19: absence of a row is the one free respec entitlement. No account seeding.
CREATE TABLE game.v2_talent_free_respec (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 req_id uuid NOT NULL,
 used_at bigint NOT NULL,
 old_nodes jsonb NOT NULL,
 new_nodes jsonb NOT NULL,
 primary_role text NULL
);
