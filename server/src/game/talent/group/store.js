// Uses CORE migration192 only; no separate group/club tables or connection.
// Caller locks all affected accounts in UUID order before loading an instance.
const unavailable=()=>{throw Object.assign(Error('service_unavailable'),{code:'service_unavailable',status:503});};
const requireQ=q=>{if(typeof q?.query!=='function'||typeof q?.one!=='function')unavailable();};
export function createGroupStore({now=Date.now}={}) {
  return {
    async load(q,id) {
      requireQ(q);
      const row=await q.one("SELECT config FROM talent_instances WHERE id=$1 AND kind='group' FOR UPDATE",[id]);
      return row?.config?.groupState??null;
    },
    async claim(q,accountId,instanceId) {
      requireQ(q);
      await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
      const active=await q.one('SELECT instance_id FROM talent_members WHERE account_id=$1 AND left_at IS NULL',[accountId]);
      if(active&&active.instance_id!==instanceId)throw Object.assign(Error('active_session'),{code:'active_session',status:409});
    },
    async save(q,s) {
      requireQ(q);
      await q.query(`INSERT INTO talent_instances(id,kind,definition_id,owner_id,state,revision,config,roster_snapshot,catalog_version,lease_until,ended_at)
        VALUES($1,'group',$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT(id) DO UPDATE SET owner_id=$3,state=$4,revision=$5,config=$6,roster_snapshot=$7,lease_until=$9,ended_at=$10
        WHERE talent_instances.kind='group'`,[s.id,s.definitionId,s.ownerId,s.state,s.revision,JSON.stringify({groupState:s}),s.roster?JSON.stringify(s.roster):null,s.catalogVersion,s.replacementUntil??null,s.endedAt??null]);
      const terminal=['completed','cancelled','expired'].includes(s.state);
      for(const m of s.members) {
        await q.query(`INSERT INTO talent_members(instance_id,account_id,role_id,consented_at,joined_at,left_at) VALUES($1,$2,$3,$4,$4,$5)
          ON CONFLICT(instance_id,account_id) DO UPDATE SET role_id=$3,left_at=$5`,[s.id,m.accountId,m.roleId??'',m.joinedAt,terminal?(s.endedAt??now()):m.leftAt??null]);
      }
      for(const step of s.steps)await q.query(`INSERT INTO talent_instance_steps(instance_id,step_id,account_id,source_id,result) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(instance_id,step_id,account_id) DO NOTHING`,[s.id,step.stepId,step.accountId,step.sourceId,JSON.stringify(step)]);
    },
    async release(q,accountId,instanceId) {
      requireQ(q);await q.query('UPDATE talent_members SET left_at=COALESCE(left_at,$3) WHERE account_id=$1 AND instance_id=$2',[accountId,instanceId,now()]);
    },
    async erase(q,accountId) {
      requireQ(q);
      // Remove the erased identity from other members' immutable completion receipts.
      // Intent hashes and the surviving account's reward/revision remain unchanged.
      await q.query(`WITH affected AS (
          SELECT id::text FROM talent_instances WHERE kind='group' AND id IN (SELECT instance_id FROM talent_members WHERE account_id=$1)
        ) UPDATE talent_receipts r SET response=jsonb_set(jsonb_set(r.response,'{result,members}',
          (SELECT COALESCE(jsonb_agg(m),'[]'::jsonb) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.response#>'{result,members}')='array' THEN r.response#>'{result,members}' ELSE '[]'::jsonb END) m WHERE m->>'accountId' IS DISTINCT FROM $1::text),false),
          '{result,ownerId}',CASE WHEN r.response#>>'{result,ownerId}'=$1::text THEN 'null'::jsonb ELSE COALESCE(r.response#>'{result,ownerId}','null'::jsonb) END,false)
        WHERE r.account_id<>$1 AND r.response#>>'{result,instanceId}' IN (SELECT id FROM affected)`,[accountId]);
      // module.erase releases reservations/peer claims before this delete.
      await q.query("DELETE FROM talent_instances WHERE kind='group' AND id IN (SELECT instance_id FROM talent_members WHERE account_id=$1)",[accountId]);
    },
    async forAccount(q,accountId) {
      requireQ(q);
      const rows=await q.query("SELECT config FROM talent_instances WHERE kind='group' AND id IN (SELECT instance_id FROM talent_members WHERE account_id=$1) ORDER BY id FOR UPDATE",[accountId]);
      return rows.rows.map(r=>r.config.groupState);
    },
  };
}
