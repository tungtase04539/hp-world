-- Deleted blobs still count toward quota until the durable worker removes them.
ALTER TABLE storage_deletions ADD COLUMN bytes bigint NOT NULL DEFAULT 8388608 CHECK(bytes>=0);
DO $migration$ BEGIN
 EXECUTE format($definition$
 CREATE OR REPLACE FUNCTION %1$I.queue_private_image_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,%1$I,pg_temp AS $body$
 BEGIN
  INSERT INTO %1$I.storage_deletions(id,bytes) VALUES(OLD.id,OLD.bytes) ON CONFLICT DO NOTHING;
  RETURN OLD;
 END $body$
 $definition$,current_schema());
END $migration$;
