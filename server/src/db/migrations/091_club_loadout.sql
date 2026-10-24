-- Owned club cosmetics are account-bound even after leaving a club.
CREATE TABLE game.club_loadout (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 slot text NOT NULL CHECK(slot IN ('uniform','vehicle','frame','title','salute','furniture')),
 item_id text NOT NULL,
 PRIMARY KEY(account_id,slot),
 FOREIGN KEY(account_id,item_id) REFERENCES game.club_items(account_id,item_id) ON DELETE CASCADE
);
CREATE TABLE game.club_trophies (
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 season integer NOT NULL, score integer NOT NULL CHECK(score>=0),
 PRIMARY KEY(club_id,season)
);
