-- D9: runner/search_path selects game in D14; never depends on a local database.
CREATE TABLE supabase_accounts (
  subject uuid PRIMARY KEY,
  account_id uuid NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  google_linked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE account_terms (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,version)
);
-- Non-reversible revocation marker prevents unexpired JWTs recreating an erased identity.
CREATE TABLE revoked_supabase_subjects (subject_hash text PRIMARY KEY);
