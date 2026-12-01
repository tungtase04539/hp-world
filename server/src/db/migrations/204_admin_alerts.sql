-- Durable owner-facing operational alert journal.  Alert text is deliberately short and
-- contains no player content; repeated events are folded by the application.
CREATE TABLE admin_alerts (
  id bigserial PRIMARY KEY,
  fingerprint text NOT NULL UNIQUE,
  kind text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1000),
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  repeat_count integer NOT NULL DEFAULT 1 CHECK (repeat_count >= 1),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  note text,
  acknowledged_at timestamptz,
  acknowledged_by text,
  resolved_at timestamptz,
  resolved_by text,
  outage_from timestamptz,
  outage_to timestamptz
);
CREATE INDEX admin_alerts_last_idx ON admin_alerts (last_at DESC);
CREATE INDEX admin_alerts_filter_idx ON admin_alerts (severity, status, last_at DESC);
CREATE INDEX admin_alerts_fingerprint_idx ON admin_alerts (fingerprint, last_at DESC);
-- Import each host/spool event exactly once, including after restart or a failed response.
CREATE TABLE admin_alert_sources (source_id text PRIMARY KEY, alert_id bigint REFERENCES admin_alerts(id));
ALTER TABLE storage_deletions ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
