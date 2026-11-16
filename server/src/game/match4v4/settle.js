import {M4_RULES as R} from '../../../../js/shared/match4v4/consts.js';
// Account locks serialize the ONE shared cap across modes and simultaneous
// matches. Ledger, match receipt, players and profile all commit atomically.
export function createSettlement({db,economy,now=Date.now}) {
  const earned=(q,id,at)=>q.one("SELECT COALESCE(sum(amount),0) AS total FROM wallet_ledger WHERE account_id=$1 AND source='match4v4' AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=($2::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date",[id,new Date(at)]);
  async function settle(m){
    const at=now();
    return db.tx(async q=>{
      const inserted=await q.one('INSERT INTO match4v4_matches(id,channel,slot,mode,started_at,ended_at,winner,score,aborted) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO NOTHING RETURNING id',
        [m.id,m.channel,m.slot,m.mode,new Date(m.startedAt),new Date(m.endedAt),m.winner,m.score,m.aborted]);
      if(!inserted){
        const rows=(await q.query('SELECT account_id,reward FROM match4v4_players WHERE match_id=$1 AND account_id IS NOT NULL',[m.id])).rows;
        return Promise.all(rows.map(async p=>({id:p.account_id,reward:Number(p.reward),todayTotal:Number((await earned(q,p.account_id,at)).total),capped:Number((await earned(q,p.account_id,at)).total)>=R.dailyCap})));
      }
      const counts=[0,1].map(team=>m.players.filter(p=>p.accountId&&!p.npc&&p.team===team).length);
      const enough=counts.every(n=>n>=R.minHumans),rewards=new Map(),activeAccounts=new Set();
      // Stable lock order avoids a cross-match deadlock for the same people.
      for(const p of m.players.filter(p=>p.accountId).sort((a,b)=>a.accountId.localeCompare(b.accountId))){
        const account=await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[p.accountId]);
        if(!account){rewards.set(p.accountId,{id:p.accountId,reward:0,todayTotal:0,capped:false});continue;}
        activeAccounts.add(p.accountId);
        const today=Number((await earned(q,p.accountId,at)).total),key=`m4:${m.id}:${p.accountId}`;
        const eligible=enough&&!m.aborted&&!p.npc&&!p.leftEarly&&!p.flagged&&!['afk','playtime','left_early'].includes(p.outcome);
        let grant=eligible?Math.max(0,Math.min(m.winner===p.team?R.win:R.loss,R.dailyCap-today)):0;
        const old=await q.one('SELECT amount FROM wallet_ledger WHERE idempotency_key=$1',[key]);
        if(old)grant=Number(old.amount);
        else if(grant>0)await economy.creditTx(q,p.accountId,key,'match4v4',grant);
        if(!m.aborted){const mode=m.mode===1?'tug':'penalty';
          await q.query('INSERT INTO match4v4_profile(account_id) VALUES($1) ON CONFLICT DO NOTHING',[p.accountId]);
          await q.query("UPDATE match4v4_profile SET plays=jsonb_set(plays,ARRAY[$2]::text[],to_jsonb(COALESCE((plays->>$2)::integer,0)+1)),updated_at=$3 WHERE account_id=$1",[p.accountId,mode,new Date(at)]);
        }
        rewards.set(p.accountId,{id:p.accountId,reward:grant,todayTotal:today+(old?0:grant),capped:today+(old?0:grant)>=R.dailyCap});
      }
      for(const p of m.players)await q.query('INSERT INTO match4v4_players(match_id,seat,account_id,team,npc,outcome,reward,left_early,flagged,net) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
        [m.id,p.seat,activeAccounts.has(p.accountId)?p.accountId:null,p.team,p.npc,p.outcome,rewards.get(p.accountId)?.reward||0,p.leftEarly,p.flagged,activeAccounts.has(p.accountId)?p.net:{}]);
      return [...rewards.values()];
    });
  }
  async function praise({id,from,to,kind,blocked=false}){
    if(from===to||blocked||![1,2,3].includes(kind))return null;
    return db.tx(async q=>{
      const m=await q.one('SELECT ended_at FROM match4v4_matches WHERE id=$1 FOR UPDATE',[id]);
      if(!m||now()-new Date(m.ended_at).getTime()>R.resultMs)return null;
      const participants=(await q.query('SELECT account_id FROM match4v4_players WHERE match_id=$1 AND NOT npc',[id])).rows.map(p=>p.account_id);
      if(!participants.includes(from)||!participants.includes(to))return null;
      const count=Number((await q.one('SELECT count(*) AS n FROM match4v4_praise WHERE match_id=$1 AND from_account=$2',[id,from])).n);
      if(count>=R.praiseMax)return null;
      const row=await q.one('INSERT INTO match4v4_praise(match_id,from_account,to_account,kind) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING kind',[id,from,to,kind]);
      if(!row)return null;
      return Number((await q.one('SELECT count(*) AS n FROM match4v4_praise WHERE match_id=$1 AND to_account=$2',[id,to])).n);
    });
  }
  async function profile(id){return await db.one('SELECT plays,calib_touch_ms,calib_key_ms FROM match4v4_profile WHERE account_id=$1',[id]);}
  async function calibrate({id,device,calibMs}){
    const column=device==='touch'?'calib_touch_ms':'calib_key_ms';
    // Serialize with erasure: an old worker message must not recreate a profile
    // after eraseAccount has removed it and tombstoned the account.
    await db.tx(async q=>{
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))return;
      await q.query(`INSERT INTO match4v4_profile(account_id,${column}) VALUES($1,$2) ON CONFLICT(account_id) DO UPDATE SET ${column}=EXCLUDED.${column},updated_at=now()`,[id,Math.max(-120,Math.min(120,Math.round(calibMs)))]);
    });
  }
  return {settle,praise,profile,calibrate};
}
