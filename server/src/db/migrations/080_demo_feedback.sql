CREATE TABLE demo_consent (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false, changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE demo_feedback (
 id bigserial PRIMARY KEY, account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
 at timestamptz NOT NULL DEFAULT now(), kind text NOT NULL, description text NOT NULL,
 diagnostics jsonb NOT NULL, screenshot text, status text NOT NULL DEFAULT 'new'
);
CREATE INDEX demo_feedback_at ON demo_feedback(at);
CREATE TABLE demo_errors (
 fingerprint text PRIMARY KEY, message text NOT NULL, version text NOT NULL,
 hits bigint NOT NULL DEFAULT 1, first_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE demo_survey (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 day date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
 score smallint NOT NULL CHECK(score BETWEEN 1 AND 5), favorite text NOT NULL,
 annoyance text NOT NULL, will_return boolean NOT NULL, PRIMARY KEY(account_id,day)
);
CREATE TABLE demo_sessions (
 id uuid PRIMARY KEY, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE demo_events (
 id bigserial PRIMARY KEY, session_id uuid NOT NULL REFERENCES demo_sessions(id) ON DELETE CASCADE,
 at timestamptz NOT NULL DEFAULT now(), event jsonb NOT NULL
);
CREATE INDEX demo_sessions_account ON demo_sessions(account_id,at);
CREATE INDEX demo_events_session ON demo_events(session_id,id);
CREATE TABLE demo_voice_evidence (
 report_id bigint PRIMARY KEY REFERENCES reports(id) ON DELETE CASCADE,
 at timestamptz NOT NULL DEFAULT now(), mime text NOT NULL, audio jsonb NOT NULL
);
