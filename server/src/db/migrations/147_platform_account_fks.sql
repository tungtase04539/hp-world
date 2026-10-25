-- C2: preserve applied D11 migration checksums, repair its three restrictive FKs.
-- Also used by the migration runner before the per-migration D14 FK guard.
DO $platform_fks$ DECLARE f record; BEGIN
  FOR f IN
    SELECT c.conrelid::regclass AS tbl, c.conname, a.attname
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    WHERE c.contype='f' AND c.confrelid=to_regclass('game.accounts')
      AND c.confdeltype NOT IN ('c','n') AND cardinality(c.conkey)=1
      AND ((c.conrelid=to_regclass('game.party') AND a.attname='leader_id')
        OR (c.conrelid=to_regclass('game.party_invite') AND a.attname IN ('from_id','to_id')))
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', f.tbl, f.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES game.accounts(id) ON DELETE CASCADE', f.tbl, f.conname, f.attname);
  END LOOP;
END $platform_fks$;
