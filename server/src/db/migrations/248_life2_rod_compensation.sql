-- Q3 decided by the orchestrator under the owner's autonomy grant, 16/11.
-- Kept separate from the schema step so this policy remains one isolated migration.
INSERT INTO life2_items(account_id,item_id,quantity)
SELECT account_id,'life2_rod_son',1 FROM life2_items WHERE item_id='life2_rod' AND quantity>0
ON CONFLICT DO NOTHING;
