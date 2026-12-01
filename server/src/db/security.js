// Invoked in the SAME transaction as each migration, including tables added by later branches.
export async function protectGameSchema(q) {
  await q.exec(`
    REVOKE ALL ON SCHEMA game FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON ALL TABLES IN SCHEMA game FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA game FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA game FROM PUBLIC, anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA game REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA game REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA game REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
    GRANT USAGE ON SCHEMA game TO hp_game;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA game TO hp_game;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA game TO hp_game;
    DO $secure$ DECLARE t record; p record; f record; BEGIN
      FOR f IN SELECT fn.oid::regprocedure AS signature FROM pg_proc fn JOIN pg_namespace n ON n.oid=fn.pronamespace WHERE n.nspname='game' AND fn.prokind='f' LOOP
        EXECUTE format('ALTER FUNCTION %s SET search_path = pg_catalog, game, pg_temp', f.signature);
      END LOOP;
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'game' LOOP
        EXECUTE format('ALTER TABLE game.%I ENABLE ROW LEVEL SECURITY', t.tablename);
        EXECUTE format('ALTER TABLE game.%I FORCE ROW LEVEL SECURITY', t.tablename);
        FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='game' AND tablename=t.tablename LOOP
          EXECUTE format('DROP POLICY %I ON game.%I', p.policyname, t.tablename);
        END LOOP;
        EXECUTE format('CREATE POLICY server_only ON game.%I TO hp_game USING (true) WITH CHECK (true)', t.tablename);
      END LOOP;
    END $secure$;
    REVOKE INSERT, UPDATE, DELETE ON game.schema_migrations FROM hp_game;
    DO $fk_check$ DECLARE bad text; BEGIN
      SELECT string_agg(conrelid::regclass::text || '.' || conname, ', ') INTO bad
        FROM pg_constraint WHERE contype='f' AND confrelid=to_regclass('game.accounts') AND confdeltype NOT IN ('c','n');
      IF bad IS NOT NULL THEN RAISE EXCEPTION 'C2: unsafe account deletion FK: %. Fix owning branch (d-platform 090_platform.sql party/party_invite): ON DELETE CASCADE or nullable SET NULL', bad; END IF;
    END $fk_check$;
    DO $temp$ BEGIN
      EXECUTE format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC, hp_game', current_database());
    EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'Database owner must revoke TEMPORARY'; END $temp$;
    DO $auth_link$ BEGIN
      IF to_regclass('auth.users') IS NOT NULL AND to_regclass('game.accounts') IS NOT NULL
         AND NOT EXISTS(SELECT FROM pg_constraint WHERE conname='accounts_auth_user_fk' AND conrelid=to_regclass('game.accounts')) THEN
        ALTER TABLE game.accounts ADD CONSTRAINT accounts_auth_user_fk FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE CASCADE;
      END IF;
    END $auth_link$;
  `);
  // Existing accidental Realtime publication entries must be removed too.
  const published = await q.query("SELECT pubname, tablename FROM pg_publication_tables WHERE schemaname='game'");
  for (const r of published.rows) {
    const id = s => '"' + s.replaceAll('"', '""') + '"';
    await q.exec(`ALTER PUBLICATION ${id(r.pubname)} DROP TABLE game.${id(r.tablename)}`);
  }
}
