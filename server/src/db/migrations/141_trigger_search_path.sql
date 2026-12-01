-- Trigger may run from Auth deletion with a different search_path than the game session.
DO $$ BEGIN
  EXECUTE format('ALTER FUNCTION %I.bump_quest_cache_version() SET search_path = %I, pg_catalog', current_schema(), current_schema());
END $$;
