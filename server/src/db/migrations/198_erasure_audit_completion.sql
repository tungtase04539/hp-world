-- An Auth-side delete can complete a pending request without the game erasure worker.
DO $migration$ BEGIN
 EXECUTE format($definition$
 CREATE FUNCTION %1$I.complete_detached_deletion() RETURNS trigger LANGUAGE plpgsql
 SET search_path=pg_catalog,%1$I,pg_temp AS $body$
 BEGIN
  IF NEW.account_id IS NULL AND OLD.account_id IS NOT NULL THEN
   NEW.status='done';NEW.done_at=COALESCE(NEW.done_at,now());NEW.done_by=COALESCE(NEW.done_by,'auth');
  END IF;
  RETURN NEW;
 END $body$
 $definition$,current_schema());
END $migration$;
CREATE TRIGGER complete_detached_deletion BEFORE UPDATE OF account_id ON deletion_requests
 FOR EACH ROW EXECUTE FUNCTION complete_detached_deletion();
UPDATE deletion_requests SET status='done',done_at=COALESCE(done_at,now()),done_by=COALESCE(done_by,'auth')
 WHERE account_id IS NULL AND status='pending';
