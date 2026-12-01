import { npcId } from '../../../../../js/shared/v2/npc.js';

export const source = 'quest3';
const TOKEN = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/;
function identity(completionId) {
  if (typeof completionId !== 'string' || !TOKEN.test(completionId)) return null;
  const match = /^(v2vp\.[a-z0-9_.]{1,91}):([a-zA-Z0-9_.:-]+):pay$/.exec(completionId);
  return match ? { questId: match[1], cycle: match[2] } : null;
}

export async function list(q, accountId, ctx) {
  const rows = (await q.query(`SELECT quest_id||':'||cycle||':pay' AS "completionId"
    FROM quest_progress WHERE account_id=$1 AND status='claimed' AND quest_id LIKE 'v2vp.%'
    AND EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(choices->'v2Effects')='array'
      THEN choices->'v2Effects' ELSE '[]'::jsonb END) effect WHERE effect->>'key'='pay' AND effect->>'status'='pending')
    ORDER BY quest_id,cycle LIMIT $2`, [accountId, ctx.limit])).rows;
  return rows.map(row => row.completionId);
}

export async function resolve(q, accountId, completionId, ctx) {
  const key = identity(completionId);
  if (!key) return null;
  const row = await q.one('SELECT status,quest_version,choices FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle=$3', [accountId, key.questId, key.cycle]);
  if (row?.status !== 'claimed') return null;
  const definition = row.choices?.definition, pay = definition?.v2?.pay;
  const records = row.choices?.v2Effects;
  const matching = Array.isArray(records) ? records.filter(record => record?.key === 'pay') : [];
  if (definition?.id !== key.questId || definition.version !== row.quest_version || definition.kind !== 'daily' ||
      definition.v2?.source !== 'G13c' || definition.v2.task !== key.questId.slice(5) || pay?.rel !== 10 || matching.length !== 1) return null;
  const record = matching[0], effects = record.effects;
  if (!['pending', 'applied', 'refused'].includes(record.status) || !Array.isArray(effects) || effects.length !== 1 ||
      effects[0]?.kind !== 'rel' || effects[0].npc !== pay.giver || effects[0].delta !== 10) return null;
  const giver = npcId(pay.giver);
  if (typeof giver !== 'string' || !ctx.records.some(row => row.id === giver)) return null;
  return { kind: 'favour', npcId: giver, completionId };
}

export async function acknowledge(q, accountId, completionId, _ctx, { ok }) {
  const key = identity(completionId);
  if (!key) return;
  const row = await q.one('SELECT status,choices FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle=$3 FOR UPDATE', [accountId, key.questId, key.cycle]);
  if (row?.status !== 'claimed' || !Array.isArray(row.choices?.v2Effects)) return;
  let changed = false;
  const v2Effects = row.choices.v2Effects.map(record => {
    if (record?.key !== 'pay' || record.status !== 'pending') return record;
    changed = true;
    return { ...record, status: ok === true ? 'applied' : 'refused' };
  });
  if (changed) await q.query(`UPDATE quest_progress SET choices=$4,revision=revision+1,updated_at=now()
    WHERE account_id=$1 AND quest_id=$2 AND cycle=$3`, [accountId, key.questId, key.cycle, JSON.stringify({ ...row.choices, v2Effects })]);
}
