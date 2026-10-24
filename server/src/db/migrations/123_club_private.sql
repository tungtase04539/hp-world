-- Supabase REST/anon clients must never write game authority tables. The
-- trusted server connection owns these tables (or uses a BYPASSRLS role).
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['clubs','club_members','club_merit','club_requests',
  'club_receipts','club_ledger','club_log','club_items','club_events','club_entries',
  'club_votes','club_weekly','club_seasons','club_reports','club_loadout','club_trophies']
 LOOP
  EXECUTE format('ALTER TABLE game.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON game.%I FROM PUBLIC',t);
 END LOOP;
END $$;
