// Uses CORE migration192, never creates or alters schema. All operations use q.
const ended=s=>['completed','cancelled','expired'].includes(s.state);
function query(q,sql,args=[]) {
  if(typeof q?.query!=='function') throw Object.assign(new Error('service_unavailable'),{code:'service_unavailable'});
  return q.query(sql,args);
}
function unpack(row) {return row?.config?.roles ?? null;}
export function createRoleStore() {
  async function members(q,s) {
    for(const m of s.members) try {await query(q,`INSERT INTO game.talent_members(instance_id,account_id,role_id,consented_at,joined_at,left_at)
      VALUES($1,$2,$3,$4,$4,$5) ON CONFLICT(instance_id,account_id) DO UPDATE SET left_at=$5`,
      [s.id,m.accountId,s.roleId,m.consentedAt,ended(s)?s.endedAt:null]);
    } catch(error) {
      if(error.code==='23505') throw Object.assign(new Error('active_session'),{code:'active_session',retryable:false});
      throw error;
    }
  }
  return {
    async insert(q,s) {
      await query(q,`INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state,revision,config,roster_snapshot,catalog_version,lease_until)
        VALUES($1,'role',$2,$3,$4,$5,$6,$7,'talent-1',$8)`,[s.id,s.roleId,s.ownerId,s.state,s.revision,JSON.stringify({roles:s}),JSON.stringify(s.members),s.leaseUntil]);
      await members(q,s);
    },
    async lock(q,id) {return unpack((await query(q,"SELECT config FROM game.talent_instances WHERE id=$1 AND kind='role' FOR UPDATE",[id])).rows[0]);},
    async save(q,s) {
      await query(q,`UPDATE game.talent_instances SET state=$2,revision=$3,config=$4,roster_snapshot=$5,lease_until=$6,ended_at=$7 WHERE id=$1 AND kind='role'`,
        [s.id,s.state,s.revision,JSON.stringify({roles:s}),JSON.stringify(s.members),s.leaseUntil,s.endedAt??null]);
      await members(q,s);
      for(const step of s.steps) await query(q,`INSERT INTO game.talent_instance_steps(instance_id,step_id,account_id,source_id,result)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT(instance_id,step_id,account_id) DO NOTHING`,
        [s.id,step.id,step.accountId,`talent_role:${s.id}:${step.id}:${step.accountId}`,JSON.stringify(step.evidence)]);
    },
    async activeFor(q,id) {return (await query(q,"SELECT instance_id FROM game.talent_members WHERE account_id=$1 AND left_at IS NULL",[id])).rows[0]??null;},
    async live(q) {return (await query(q,"SELECT id FROM game.talent_instances WHERE kind='role' AND ended_at IS NULL ORDER BY lease_until,id LIMIT 100")).rows;},
    async forAccount(q,id) {return (await query(q,`SELECT i.config FROM game.talent_instances i JOIN game.talent_members m ON m.instance_id=i.id
      WHERE i.kind='role' AND m.account_id=$1 AND m.left_at IS NULL`,[id])).rows.map(unpack);},
    async erase(q,id) {
      // Retained completion/source receipts belong to CORE; remove shared roster evidence.
      await query(q,`DELETE FROM game.talent_instances WHERE kind='role' AND (owner_id=$1 OR id IN
        (SELECT instance_id FROM game.talent_members WHERE account_id=$1))`,[id]);
    },
  };
}
