-- Runner applies private-schema RLS/role protection after this migration.
CREATE TABLE game.homes (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 access text NOT NULL DEFAULT 'friends' CHECK(access IN ('friends','club','public','locked')),
 guest_limit integer NOT NULL DEFAULT 8 CHECK(guest_limit BETWEEN 0 AND 8),
 layout jsonb NOT NULL DEFAULT '[]', revision integer NOT NULL DEFAULT 0,
 CHECK(jsonb_typeof(layout)='array' AND jsonb_array_length(layout)<=32)
);
CREATE TABLE game.home_blocks (
 owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 target_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL DEFAULT 'infinity',
 PRIMARY KEY(owner_id,target_id), CHECK(owner_id<>target_id)
);
CREATE TABLE game.home_invites (
 owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 target_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, PRIMARY KEY(owner_id,target_id)
);
CREATE TABLE game.home_presence (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 x integer NOT NULL DEFAULT 0, z integer NOT NULL DEFAULT 0, seat text,
 expires_at timestamptz NOT NULL
);
CREATE INDEX home_room_presence ON game.home_presence(owner_id,expires_at);
CREATE TABLE game.home_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, intent jsonb NOT NULL, result jsonb NOT NULL,
 PRIMARY KEY(account_id,request_id)
);
