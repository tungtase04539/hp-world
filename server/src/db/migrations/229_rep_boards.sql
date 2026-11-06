-- G17a: unqualified feature tables follow the migration runner's search_path.
CREATE TABLE v2_rep_vote (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_key date NOT NULL,
  voter_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  voter_devices text[] NOT NULL,
  request_id uuid NOT NULL,
  counted boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (week_key,voter_id,target_id),
  UNIQUE (voter_id,request_id),
  CHECK (voter_id<>target_id)
);
CREATE INDEX v2_rep_vote_target ON v2_rep_vote(week_key,target_id) WHERE counted;
CREATE TABLE v2_rep_rank (
  board text NOT NULL CHECK (board IN ('job_skill','busy_shop','nice_home','collector')),
  scope_key text NOT NULL,
  subject text NOT NULL,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  rank integer NOT NULL CHECK (rank>=1),
  value numeric(12,4) NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY (board,scope_key,subject)
);
CREATE INDEX v2_rep_rank_board ON v2_rep_rank(board,scope_key,rank);
CREATE TABLE v2_rep_refresh (
  board text NOT NULL CHECK (board IN ('job_skill','busy_shop','nice_home','collector')),
  scope_key text NOT NULL,
  revision bigint NOT NULL,
  computed_at timestamptz NOT NULL,
  available boolean NOT NULL,
  PRIMARY KEY (board,scope_key)
);
CREATE TABLE v2_rep_visit (
  week_key date NOT NULL,
  visitor_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  first_at timestamptz NOT NULL,
  PRIMARY KEY (week_key,visitor_id,owner_id),
  CHECK (visitor_id<>owner_id)
);
CREATE INDEX v2_rep_visit_visitor ON v2_rep_visit(visitor_id,week_key);
ALTER TABLE v2_rep_vote ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_rep_rank ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_rep_refresh ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_rep_visit ENABLE ROW LEVEL SECURITY;
-- protectGameSchema supplies FORCE RLS and server-only policies in game mode.
