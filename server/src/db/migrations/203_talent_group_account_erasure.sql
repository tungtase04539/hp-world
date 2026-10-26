-- Direct/Auth account deletes do not pass through admin/erase.js. Release the
-- still-reserved GROUP items before the instance and reservation FKs cascade.
CREATE OR REPLACE FUNCTION game.talent_group_release_before_account_delete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=game,public AS $fn$
DECLARE inst jsonb; reservation jsonb; item jsonb; owner uuid; rid text; ritems jsonb; rstate text;
BEGIN
  FOR inst IN SELECT config->'moduleState' FROM game.talent_instances
    WHERE kind='group' AND (owner_id=OLD.id OR id IN (SELECT instance_id FROM game.talent_members WHERE account_id=OLD.id)) LOOP
    FOR reservation IN SELECT value FROM jsonb_array_elements(COALESCE(inst->'reservations','[]'::jsonb)) LOOP
      owner := (reservation->>'accountId')::uuid; rid := reservation->>'reservationId';
      SELECT items,state INTO ritems,rstate FROM talent_group_inventory_reservations WHERE account_id=owner AND reservation_id=rid FOR UPDATE;
      IF rstate='reserved' THEN
        FOR item IN SELECT value FROM jsonb_array_elements(COALESCE(ritems,'[]'::jsonb)) LOOP
          IF item->>'itemId' LIKE 'ingredient_%' THEN
            UPDATE player_quan SET ingredients=LEAST(80,ingredients+GREATEST(0,(item->>'qty')::integer)) WHERE account_id=owner;
          ELSE
            INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES(owner,item->>'itemId',LEAST(40,GREATEST(0,(item->>'qty')::integer)))
              ON CONFLICT(account_id,dish_id) DO UPDATE SET quantity=LEAST(40,player_quan_food.quantity+EXCLUDED.quantity);
          END IF;
        END LOOP;
        UPDATE talent_group_inventory_reservations SET state='released',pending_items='[]'::jsonb
          WHERE account_id=owner AND reservation_id=rid AND state='reserved';
      END IF;
    END LOOP;
  END LOOP;
  DELETE FROM talent_group_inventory_reservations WHERE account_id=OLD.id;
  RETURN OLD;
END $fn$;
DROP TRIGGER IF EXISTS talent_00_group_account_erasure ON accounts;
CREATE TRIGGER talent_00_group_account_erasure BEFORE DELETE ON accounts
FOR EACH ROW EXECUTE FUNCTION game.talent_group_release_before_account_delete();
