-- Private object ownership and a durable deletion queue (Storage HTTP cannot participate in a DB transaction).
CREATE TABLE private_images (
  id text PRIMARY KEY CHECK(id ~ '^[a-f0-9]{32}\.png$'),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX private_images_owner ON private_images(account_id);
CREATE TABLE storage_deletions (
  id text PRIMARY KEY,
  next_attempt timestamptz NOT NULL DEFAULT now() + interval '60 seconds',
  attempts integer NOT NULL DEFAULT 0
);
CREATE FUNCTION queue_private_image_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO storage_deletions(id) VALUES(OLD.id) ON CONFLICT DO NOTHING;
  RETURN OLD;
END $$;
DO $$ BEGIN
  EXECUTE format('ALTER FUNCTION %I.queue_private_image_delete() SET search_path = %I, pg_catalog',current_schema(),current_schema());
END $$;
CREATE TRIGGER queue_private_image_delete AFTER DELETE ON private_images FOR EACH ROW EXECUTE FUNCTION queue_private_image_delete();
