CREATE TABLE nq_board_entries (
  id bigserial PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  surface text NOT NULL CHECK (surface IN ('board','wall')),
  client_id text NOT NULL CHECK (client_id ~ '^[A-Za-z0-9_.:-]{1,64}$'),
  kind text NOT NULL CHECK (kind IN ('tpl','free')),
  tpl jsonb,
  text text,
  sig text,
  khoa text,
  day date NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(account_id,surface,client_id),
  CHECK ((kind='tpl' AND text IS NULL AND tpl IS NOT NULL AND jsonb_typeof(tpl)='object'
    AND tpl ?& ARRAY['o','t','w'] AND tpl - ARRAY['o','t','w']='{}'::jsonb
    AND jsonb_typeof(tpl->'o')='string' AND jsonb_typeof(tpl->'t')='string' AND jsonb_typeof(tpl->'w')='string')
    OR (kind='free' AND tpl IS NULL AND text IS NOT NULL AND length(btrim(text))>0 AND char_length(text)<=140)),
  CHECK ((surface='board' AND sig IS NOT NULL AND sig IN ('student','alumni','parent') AND khoa IS NULL)
    OR (surface='wall' AND sig IS NULL AND khoa IS NOT NULL AND khoa ~ '^[0-9]{4}–[0-9]{4}$')),
  CHECK (surface<>'wall' OR CASE WHEN khoa ~ '^[0-9]{4}–[0-9]{4}$' THEN
    substring(khoa,1,4)::integer>=1920 AND substring(khoa,6,4)::integer-substring(khoa,1,4)::integer BETWEEN 2 AND 4
    AND substring(khoa,6,4)::integer<=extract(year FROM day) ELSE false END)
);
CREATE INDEX nq_board_feed ON nq_board_entries(surface,created_at DESC,id DESC) WHERE NOT hidden;
CREATE INDEX nq_board_daily ON nq_board_entries(account_id,surface,day);
ALTER TABLE nq_board_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nq_board_entries FROM PUBLIC;
REVOKE ALL ON SEQUENCE nq_board_entries_id_seq FROM PUBLIC;
