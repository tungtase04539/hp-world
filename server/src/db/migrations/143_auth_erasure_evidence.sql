-- Auth deletion must preserve open safety evidence, matching the existing game erase policy.
-- Public/local legacy schema keeps its established deletion workflow.
DO $migration$ BEGIN
IF current_schema() = 'game' THEN
  ALTER TABLE game.reports ALTER COLUMN target_id DROP NOT NULL;
  ALTER TABLE game.reports DROP CONSTRAINT reports_target_id_fkey;
  ALTER TABLE game.reports ADD CONSTRAINT reports_target_id_fkey FOREIGN KEY(target_id) REFERENCES game.accounts(id) ON DELETE SET NULL;
  EXECUTE $definition$
  CREATE FUNCTION game.erase_auth_account_evidence() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path=game,pg_catalog AS $body$
  BEGIN
    -- Open reports are a legal hold; detach their cited chat from the deleting parent.
    UPDATE chat_log c SET account_id=NULL WHERE c.account_id=OLD.id AND EXISTS (
      SELECT 1 FROM reports r WHERE r.target_id=OLD.id AND r.status='open'
      AND (r.chat_ref=c.ref OR EXISTS(SELECT FROM jsonb_array_elements(r.context) e WHERE e->>'ref'=c.ref::text)));
    UPDATE reports SET reporter_id=NULL,reporter_name=NULL,reporter_ip=NULL WHERE reporter_id=OLD.id;
    UPDATE reports r SET context=COALESCE((SELECT jsonb_agg(
      CASE WHEN e.value->>'accountId'=OLD.id::text THEN
        (e.value-'name'-'accountId'-'raw'-'reasons') || jsonb_build_object('name','người chơi đã xoá','text','[đã xoá]','erased',true)
      ELSE e.value END ORDER BY e.ordinality)
      FROM jsonb_array_elements(r.context) WITH ORDINALITY e(value,ordinality)),'[]'::jsonb)
      WHERE r.target_id IS DISTINCT FROM OLD.id
      AND EXISTS(SELECT FROM jsonb_array_elements(r.context) e WHERE e->>'accountId'=OLD.id::text);
    DELETE FROM reports WHERE target_id=OLD.id AND status<>'open';
    RETURN OLD;
  END $body$
  $definition$;
  CREATE TRIGGER auth_account_evidence BEFORE DELETE ON game.accounts FOR EACH ROW EXECUTE FUNCTION game.erase_auth_account_evidence();
END IF;
END $migration$;
