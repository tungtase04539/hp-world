-- Cache trigger can be invoked by Supabase Auth's cross-schema FK cascade.
-- Only this narrowly scoped trigger runs as its owner; runtime retains NOBYPASSRLS and no DDL.
ALTER FUNCTION bump_quest_cache_version() SECURITY DEFINER;
