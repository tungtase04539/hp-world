-- G6 job catches are records, never saleable inventory or another wallet.
CREATE TABLE v2_fish_catch (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  task_id text NOT NULL,
  idx smallint NOT NULL,
  species_id text NOT NULL,
  weight_g integer NOT NULL CHECK (weight_g >= 0),
  rare boolean NOT NULL,
  caught_at timestamptz NOT NULL,
  PRIMARY KEY (task_id, idx)
);
CREATE INDEX v2_fish_catch_account_species_weight ON v2_fish_catch (account_id, species_id, weight_g DESC);
ALTER TABLE v2_fish_catch ENABLE ROW LEVEL SECURITY;
