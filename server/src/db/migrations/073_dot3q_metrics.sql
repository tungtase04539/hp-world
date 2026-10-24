-- Anonymous aggregate only: no account, IP, device, chat or exact event time.
CREATE TABLE economy_daily (
  day date NOT NULL,
  job_id text NOT NULL,
  flow text NOT NULL CHECK (flow IN ('income', 'expense', 'grant', 'refund')),
  source text NOT NULL,
  transactions integer NOT NULL DEFAULT 0 CHECK (transactions >= 0),
  total_amount bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day, job_id, flow, source)
);
