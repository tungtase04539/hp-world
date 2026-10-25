-- Private evidence produced only after a LIFE action passes its source rules.
CREATE TABLE game.talent_life_facts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 source_id text NOT NULL CHECK(length(source_id)<=160),
 scope text NOT NULL,
 from_ms bigint NOT NULL,
 to_ms bigint NOT NULL CHECK(to_ms>=from_ms),
 fact jsonb NOT NULL,
 club jsonb,
 PRIMARY KEY(account_id,source_id)
);
CREATE INDEX talent_life_scope ON game.talent_life_facts(scope,to_ms);
