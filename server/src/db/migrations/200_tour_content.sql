-- Unfinished chapters restart at the new manuscript. Keep every claimed receipt
-- and all wallet, talent, inventory and starter-entitlement ledgers intact.
DELETE FROM quest_progress p
WHERE p.quest_id ~ '^story\.[1-6]\.[1-3]$' AND p.quest_version < 33
  AND NOT EXISTS (
    SELECT 1 FROM quest_progress receipt
    WHERE receipt.account_id=p.account_id
      AND receipt.quest_id='story.' || split_part(p.quest_id,'.',2) || '.3'
      AND receipt.status='claimed'
  );
