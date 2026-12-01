-- Durable owner settings; built-in filter defaults stay versioned in source.
CREATE TABLE server_documents (
  key text PRIMARY KEY,
  body text NOT NULL CHECK (octet_length(body) <= 262144),
  updated_at timestamptz NOT NULL DEFAULT now()
);
