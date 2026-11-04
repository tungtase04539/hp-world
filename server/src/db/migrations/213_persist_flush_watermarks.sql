CREATE TABLE persist_flush_watermarks (
  writer_id uuid PRIMARY KEY,
  sequence bigint NOT NULL CHECK (sequence >= 0),
  missing jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE persist_position_watermarks (
  writer_id uuid NOT NULL,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  sequence bigint NOT NULL CHECK (sequence > 0),
  PRIMARY KEY (writer_id, account_id)
);
