-- Restart unfinished legacy chapters. Claimed chapter-end IDs are never removed.
-- All legacy main-scene rewards were empty; wallet/entitlement ledgers stay intact.
DELETE FROM quest_progress p
WHERE p.quest_id ~ '^story\.[1-6]\.[1-3]$' AND p.quest_version < 30
  AND NOT EXISTS (
    SELECT 1 FROM quest_progress receipt
    WHERE receipt.account_id = p.account_id
      AND receipt.quest_id = 'story.' || split_part(p.quest_id, '.', 2) || '.3'
      AND receipt.status = 'claimed'
  );

-- A returning player may have claimed old C1 while deferring the old tutorial.
-- Complete that existing starter entitlement once, without re-claiming C1 or cash.
INSERT INTO account_entitlements(account_id,item_id,quantity)
SELECT DISTINCT p.account_id,i.item_id,1
FROM quest_progress p CROSS JOIN (VALUES
  ('starter_jacket'),('starter_helmet'),('starter_bag'),('starter_ticket')
) AS i(item_id)
WHERE p.quest_id='story.1.3' AND p.status='claimed'
ON CONFLICT(account_id,item_id) DO NOTHING;

INSERT INTO onboarding AS o(account_id,step,skipped,finished,starter_granted_at,appearance_pending,revision,started_at,completed_at,history)
SELECT DISTINCT p.account_id,NULL::smallint,0,true,now(),false,1,now(),now(),
  jsonb_build_array(jsonb_build_object('at',now(),'step',NULL,'skipped',0,'finished',true,'story30',true))
FROM quest_progress p WHERE p.quest_id='story.1.3' AND p.status='claimed'
ON CONFLICT(account_id) DO UPDATE SET step=NULL,finished=true,
  starter_granted_at=COALESCE(o.starter_granted_at,now()),completed_at=COALESCE(o.completed_at,now()),
  revision=o.revision+1,updated_at=now(),
  history=o.history||jsonb_build_array(jsonb_build_object('at',now(),'step',NULL,'skipped',o.skipped,'finished',true,'story30',true))
WHERE NOT o.finished OR o.starter_granted_at IS NULL;
