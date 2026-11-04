CREATE TABLE persist_flush_watermarks (
  writer_id uuid PRIMARY KEY,
  sequence bigint NOT NULL CHECK (sequence >= 0),
  missing jsonb NOT NULL DEFAULT '[]'::jsonb
);
