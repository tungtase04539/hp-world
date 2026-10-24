-- D11. Durable platform data; the game schema is owned by the shared migration runner.
CREATE SCHEMA IF NOT EXISTS game;
CREATE TABLE game.platform_config (
  revision bigserial PRIMARY KEY, value jsonb NOT NULL, actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), restored_from bigint
);
CREATE TABLE game.platform_content (
  kind text NOT NULL CHECK (kind IN ('whats_new','faq','known_issue','announcement')),
  id text NOT NULL, vi text NOT NULL, en text NOT NULL, active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind,id)
);
CREATE TABLE game.mail_campaign (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_vi text NOT NULL, subject_en text NOT NULL,
  body_vi text NOT NULL, body_en text NOT NULL, attachment jsonb NOT NULL,
  audience jsonb NOT NULL, expires_at timestamptz NOT NULL,
  state text NOT NULL CHECK (state IN ('draft','sent','cancelled')) DEFAULT 'draft',
  prepared_by text NOT NULL, approved_by text, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz
);
CREATE TABLE game.mail_receipt (
  campaign_id uuid NOT NULL REFERENCES game.mail_campaign(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  claimed_at timestamptz, PRIMARY KEY (campaign_id,account_id)
);
CREATE INDEX mail_receipt_account ON game.mail_receipt(account_id,campaign_id);
CREATE TABLE game.platform_grant (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  grant_key text NOT NULL, kind text NOT NULL, item_id text, amount integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_id,grant_key)
);
CREATE TABLE game.party (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), leader_id uuid NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE game.party_member (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  party_id uuid NOT NULL REFERENCES game.party(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX party_member_party ON game.party_member(party_id);
CREATE TABLE game.party_invite (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), party_id uuid NOT NULL REFERENCES game.party(id) ON DELETE CASCADE,
  from_id uuid NOT NULL REFERENCES accounts(id), to_id uuid NOT NULL REFERENCES accounts(id),
  expires_at timestamptz NOT NULL, accepted_at timestamptz,
  UNIQUE(party_id,to_id)
);
CREATE TABLE game.party_reward (
  event_id text NOT NULL, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  amount integer NOT NULL, PRIMARY KEY(event_id,account_id)
);
CREATE TABLE game.profile (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  title_id text, photo_id uuid, highlight_id text, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE game.race_flag (
  id bigserial PRIMARY KEY, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  race_id text NOT NULL, reason text NOT NULL, detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz
);
CREATE TABLE game.push_subscription (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  endpoint text PRIMARY KEY, p256dh text NOT NULL, auth text NOT NULL,
  enabled boolean NOT NULL DEFAULT true, sent_day date, sent_count integer NOT NULL DEFAULT 0
);
CREATE TABLE game.referral (
  invitee_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  device_hash text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
  CHECK(invitee_id <> inviter_id)
);
CREATE UNIQUE INDEX referral_device_once ON game.referral(device_hash);
CREATE TABLE game.settings (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
