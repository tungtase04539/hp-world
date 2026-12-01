CREATE TABLE game.interior_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), location text NOT NULL, shard integer NOT NULL CHECK(shard>=0),
 capacity integer NOT NULL DEFAULT 16 CHECK(capacity BETWEEN 1 AND 32), UNIQUE(location,shard)
);
CREATE TABLE game.interior_presence (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 room_id uuid NOT NULL REFERENCES game.interior_rooms(id) ON DELETE CASCADE,
 x integer NOT NULL DEFAULT 2 CHECK(x BETWEEN 0 AND 23), z integer NOT NULL DEFAULT 7 CHECK(z BETWEEN 0 AND 15),
 cell integer NOT NULL DEFAULT 0 CHECK(cell BETWEEN 0 AND 5), expires_at timestamptz NOT NULL
);
CREATE INDEX interior_occupancy ON game.interior_presence(room_id,expires_at);
CREATE TABLE game.interior_items (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, item text NOT NULL, quantity integer NOT NULL CHECK(quantity BETWEEN 0 AND 999),
 PRIMARY KEY(account_id,item)
);
CREATE TABLE game.interior_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, request_id uuid NOT NULL,
 intent jsonb NOT NULL,result jsonb NOT NULL, PRIMARY KEY(account_id,request_id)
);
CREATE TABLE game.interior_messages (
 id bigserial PRIMARY KEY, room_id uuid NOT NULL REFERENCES game.interior_rooms(id) ON DELETE CASCADE,
 sender uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, payload jsonb NOT NULL, expires_at timestamptz NOT NULL
);
CREATE INDEX interior_chat_expiry ON game.interior_messages(expires_at);
ALTER TABLE player_quan ADD COLUMN mode text NOT NULL DEFAULT 'cart' CHECK(mode IN ('cart','indoor','mall'));
ALTER TABLE player_quan ADD COLUMN facade text;
CREATE TABLE game.interior_phone (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 phone_case boolean NOT NULL DEFAULT false, phone_wallpaper boolean NOT NULL DEFAULT false
);
