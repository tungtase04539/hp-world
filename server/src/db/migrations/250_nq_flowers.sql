-- R8/R9: one anonymous contribution per account/VN day; no cohort or teacher history.
CREATE TABLE nq_flower_gifts (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  day date NOT NULL,
  PRIMARY KEY(account_id, day)
);
CREATE TABLE nq_flower_totals (
  day date NOT NULL,
  khoa_label text NULL CHECK (khoa_label IS NULL OR khoa_label ~ '^[0-9]{4}–[0-9]{4}$'),
  n integer NOT NULL CHECK (n >= 0)
);
CREATE UNIQUE INDEX nq_flower_school_daily ON nq_flower_totals(day) WHERE khoa_label IS NULL;
CREATE UNIQUE INDEX nq_flower_cohort_daily ON nq_flower_totals(day, khoa_label) WHERE khoa_label IS NOT NULL;
ALTER TABLE nq_flower_gifts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nq_flower_gifts FROM PUBLIC;
ALTER TABLE nq_flower_totals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nq_flower_totals FROM PUBLIC;
