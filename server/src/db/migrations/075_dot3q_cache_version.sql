-- Generation is shared by all workers and updated atomically with every projection change.
ALTER TABLE accounts ADD COLUMN quest_cache_version bigint NOT NULL DEFAULT 0;
CREATE FUNCTION bump_quest_cache_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE accounts SET quest_cache_version=quest_cache_version+1 WHERE id=OLD.account_id;
    RETURN OLD;
  END IF;
  UPDATE accounts SET quest_cache_version=quest_cache_version+1 WHERE id=NEW.account_id;
  IF TG_OP = 'UPDATE' AND NEW.account_id IS DISTINCT FROM OLD.account_id THEN
    UPDATE accounts SET quest_cache_version=quest_cache_version+1 WHERE id=OLD.account_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER quest_progress_cache_version AFTER INSERT OR UPDATE OR DELETE ON quest_progress FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
CREATE TRIGGER onboarding_cache_version AFTER INSERT OR UPDATE OR DELETE ON onboarding FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
CREATE TRIGGER passport_cache_version AFTER INSERT OR UPDATE OR DELETE ON passport_stamps FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
CREATE TRIGGER wallet_cache_version AFTER INSERT OR UPDATE OR DELETE ON wallet_ledger FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
CREATE TRIGGER job_levels_cache_version AFTER INSERT OR UPDATE OR DELETE ON job_levels FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
CREATE TRIGGER contracts_cache_version AFTER INSERT OR UPDATE OR DELETE ON job_contracts FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
CREATE TRIGGER entitlements_cache_version AFTER INSERT OR UPDATE OR DELETE ON account_entitlements FOR EACH ROW EXECUTE FUNCTION bump_quest_cache_version();
