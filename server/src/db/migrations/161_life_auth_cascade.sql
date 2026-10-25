-- Auth's FK cascade invokes account triggers as the restricted Auth role.
-- Keep game inaccessible to Auth; elevate only the existing room cleanup trigger.
DO $migration$ BEGIN
  IF current_schema() = 'game' THEN
    ALTER FUNCTION game.life_forget_account() SECURITY DEFINER;
    ALTER FUNCTION game.life_forget_account() SET search_path = pg_catalog, game, pg_temp;
  END IF;
END $migration$;
