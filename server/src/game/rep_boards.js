import {createHash} from 'node:crypto';
import {BOARDS, jobBoardScore, weekKey} from '../../../js/shared/v2/rep.js';
import {REP_PROPOSALS, jobSkillRows, homeVoteRows, shopRows, collectorRows, voteCheck} from '../../../js/shared/v2/rep/boards.js';
import {freezeData} from '../../../js/shared/v2/econ.js';
import {trustFor} from '../../../js/shared/trust.js';
import {isUuid} from '../chat/util.js';

const weekMs=7*24*60*60*1000;
const homeRule=BOARDS.find(row=>row.id==='nice_home');
const boardIds=Object.freeze(['job_skill','busy_shop','nice_home','collector']);
const fail=(code,status=400)=>{throw Object.assign(Error(code),{code,status});};
const hash=device=>createHash('sha256').update(device).digest('hex');
const voteRow=row=>({voter:row.voter_id,target:row.target_id,weekKey:row.week_key,counted:row.counted,voterDevices:row.voter_devices});
const displaySql=`SELECT r.rank,r.subject,r.account_id,r.value,r.detail,
 COALESCE(NULLIF(ch.display_name,''),'Người chơi') AS name,c.name AS club
 FROM v2_rep_rank r LEFT JOIN characters ch ON ch.account_id=r.account_id
 LEFT JOIN game.club_members cm ON cm.account_id=r.account_id
 LEFT JOIN game.clubs c ON c.id=cm.club_id AND c.dissolved_at IS NULL`;

/** Trusted sources are injected by I1; null means unavailable, never invented progress. */
export function createRepBoards({db,now=Date.now,tables,trust,sessions,sources=null,bus}={}) {
  if(!db?.tx||typeof now!=='function'||!Array.isArray(tables?.jobs?.rows))throw TypeError('rep_dependencies');
  const jobs=tables.jobs.rows.filter(row=>!row.seaGated).map(({id,name})=>({id,name:{vi:name.vi,en:name.en}}));
  const clock=()=>{const at=Math.floor(now());if(!Number.isSafeInteger(at)||at<weekMs)fail('invalid_time');return at;};
  const times=at=>({current:weekKey(at),previous:weekKey(at-weekMs)});
  const sourceAvailable=kind=>kind==='busy_shop'?typeof sources?.shopVisits==='function':kind==='collector'?typeof sources?.collector==='function':true;
  const scopeList=at=>jobs.map(row=>({board:'job_skill',key:'job:'+row.id})).concat(
    ['busy_shop','nice_home'].flatMap(board=>Object.values(times(at)).map(w=>({board,key:'week:'+w}))),[{board:'collector',key:'all'}]);
  async function trustLevel(accountId,at) {
    try {
      const session=(typeof sessions==='function'?sessions():sessions)?.byAccount?.get(accountId);
      if(session?.trust && Object.hasOwn(session.trust,'level'))return [0,1,2].includes(session.trust.level)?session.trust.level:0;
      const service=typeof trust==='function'?trust():trust;
      if(typeof service?.inputs!=='function')return 0;
      return trustFor(await service.inputs(accountId),at,service.config).level;
    } catch {return 0;}
  }
  async function devices(q,accountId) {
    // Include revoked refresh rows: rotating/revoking a token must not erase device evidence.
    const rows=(await q.query(`SELECT device_id AS device FROM refresh_tokens WHERE account_id=$1
      UNION SELECT subject AS device FROM identities WHERE account_id=$1 AND provider='device'`,[accountId])).rows;
    return [...new Set(rows.map(row=>row.device).filter(d=>typeof d==='string'&&d.length).map(hash))].sort();
  }
  async function histories(q,job,account) {
    const rows=(await q.query(`SELECT account_id,quality,valid,flags FROM v2_jobs4_task
      WHERE status='done' AND job_id=$1${account?' AND account_id=$2':''}
      ORDER BY finished_at,id`,account?[job,account]:[job])).rows;
    const grouped=new Map();
    for(const row of rows){const shifts=grouped.get(row.account_id)||[];shifts.push({valid:row.valid,quality:row.quality===null?null:Number(row.quality),flags:row.flags});grouped.set(row.account_id,shifts);}
    return [...grouped].map(([accountId,shifts])=>({accountId,shifts}));
  }
  async function lockScope(q,board,key) {
    await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['v2.rep.snapshot:'+board+':'+key]);
  }
  async function refreshScope(q,board,key,at) {
    await lockScope(q,board,key);
    let rows=[],available=sourceAvailable(board);
    if(board==='job_skill')rows=jobSkillRows(await histories(q,key.slice(4)));
    else if(board==='nice_home')rows=homeVoteRows((await q.query(
      'SELECT voter_id,target_id,week_key,counted FROM v2_rep_vote WHERE week_key=$1 AND counted',[key.slice(5)])).rows.map(voteRow),key.slice(5));
    else if(board==='busy_shop'&&available)rows=shopRows(await sources.shopVisits(q,{weekKey:key.slice(5)}),key.slice(5));
    else if(board==='collector'&&available)rows=collectorRows(await sources.collector(q));
    if(!Array.isArray(rows))fail(rows.code||'invalid_source',503);
    // Rank inserts take FK key-share locks. Acquire those accounts in the same
    // order as votes, before score order can turn two refresh/vote locks around.
    if(rows.length)await q.query('SELECT id FROM accounts WHERE id=ANY($1::uuid[]) ORDER BY id FOR KEY SHARE',
      [[...new Set(rows.map(row=>row.ownerId??row.accountId))]]);
    await q.query('DELETE FROM v2_rep_rank WHERE board=$1 AND scope_key=$2',[board,key]);
    for(const row of rows) {
      const subject=row.shopId??row.accountId,account=row.ownerId??row.accountId;
      const value=board==='job_skill'?row.meanQuality:board==='nice_home'?row.votes:board==='busy_shop'?row.weighted:row.confirmedPct;
      const detail=board==='job_skill'?{meanQuality:row.meanQuality,shiftCount:row.shiftCount,sampleCount:row.sampleCount}:
        board==='nice_home'?{votes:row.votes}:board==='busy_shop'?{customers:row.customers,weighted:row.weighted,players:row.players,npcs:row.npcs}:
        {confirmedPct:row.confirmedPct,rareItems:row.rareItems};
      await q.query(`INSERT INTO v2_rep_rank(board,scope_key,subject,account_id,rank,value,detail)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[board,key,subject,account,row.rank,value,JSON.stringify(detail)]);
    }
    const meta=await q.one(`INSERT INTO v2_rep_refresh(board,scope_key,revision,computed_at,available) VALUES($1,$2,1,$3,$4)
      ON CONFLICT(board,scope_key) DO UPDATE SET revision=v2_rep_refresh.revision+1,computed_at=EXCLUDED.computed_at,available=EXCLUDED.available
      RETURNING revision`,[board,key,new Date(at),available]);
    return {board,scope:key,available,revision:Number(meta.revision),rows:rows.length};
  }
  async function refresh() {
    const at=clock(),results=[];
    for(const scope of scopeList(at))results.push(await db.tx(q=>refreshScope(q,scope.board,scope.key,at)));
    return freezeData(results);
  }
  async function sampleVisits() {
    const at=clock();
    const result=await db.query(`INSERT INTO v2_rep_visit(week_key,visitor_id,owner_id,first_at)
      SELECT $1::date,account_id,owner_id,$2::timestamptz FROM game.home_presence
      WHERE expires_at>$2 AND account_id<>owner_id ON CONFLICT DO NOTHING`,[weekKey(at),new Date(at)]);
    return freezeData({sampled:result.rowCount});
  }
  async function voterContext(q,accountId,at,level) {
    const w=times(at);
    return {votes:(await q.query('SELECT voter_id,target_id,week_key,counted,voter_devices FROM v2_rep_vote WHERE voter_id=$1 AND week_key=$2',[accountId,w.current])).rows.map(voteRow),
      voterDevices:await devices(q,accountId),voter:accountId,weekKey:w.current,trust:level};
  }
  async function eligibility(q,context,target,at) {
    const w=times(at);
    const visited=!!await q.one(`SELECT 1 FROM v2_rep_visit WHERE visitor_id=$1 AND owner_id=$2 AND week_key IN ($3::date,$4::date)
      UNION ALL SELECT 1 FROM game.home_presence WHERE account_id=$1 AND owner_id=$2 AND expires_at>$5 LIMIT 1`,
      [context.voter,target,w.current,w.previous,new Date(at)]);
    const deviceVotes=(await q.query(`SELECT voter_id,target_id,week_key,counted,voter_devices FROM v2_rep_vote
      WHERE target_id=$1 AND week_key=$2 AND counted`,[target,w.current])).rows.map(voteRow);
    // Include devices linked since a prior vote, as well as the immutable receipt evidence.
    for(const vote of deviceVotes)vote.voterDevices=[...new Set([...vote.voterDevices,...await devices(q,vote.voter)])];
    return voteCheck({...context,target,visited,targetDevices:await devices(q,target),deviceVotes});
  }
  function resolve(kind,job,scope,at) {
    if(!boardIds.includes(kind))fail('invalid_board');
    if(kind==='job_skill') {
      if(!jobs.some(row=>row.id===job)||scope!==undefined&&scope!=='all')fail('invalid_scope');
      return 'job:'+job;
    }
    if(job!==undefined)fail('invalid_scope');
    if(kind==='collector'){if(scope!==undefined&&scope!=='all')fail('invalid_scope');return 'all';}
    if(scope!==undefined&&!['current','previous'].includes(scope))fail('invalid_scope');
    return 'week:'+times(at)[scope??'current'];
  }
  async function board(accountId,{board:kind,job,scope}={}) {
    if(!isUuid(accountId))fail('invalid_account');
    accountId=accountId.toLowerCase();
    const at=clock();
    if(kind===undefined) {
      const metadata=(await db.query('SELECT board,scope_key,available,revision,computed_at FROM v2_rep_refresh')).rows;
      return freezeData({boards:boardIds.map(id=>({id,available:sourceAvailable(id),scopes:scopeList(at).filter(s=>s.board===id).map(s=>{
        const m=metadata.find(m=>m.board===id&&m.scope_key===s.key);
        return {key:s.key,available:sourceAvailable(id)&&(m?.available??true),revision:Number(m?.revision??0),computedAt:m?.computed_at?.getTime()??null};
      })})),jobs:structuredClone(jobs)});
    }
    const key=resolve(kind,job,scope,at),level=kind==='nice_home'?await trustLevel(accountId,at):0;
    return db.tx(async q=>{
      await lockScope(q,kind,key);
      const meta=await q.one('SELECT available,computed_at,revision FROM v2_rep_refresh WHERE board=$1 AND scope_key=$2',[kind,key]);
      const available=sourceAvailable(kind)&&(meta?.available??true);
      if(!available)return freezeData({board:kind,scope:key,available:false,rows:[],me:null,computedAt:meta?.computed_at?.getTime()??null,revision:Number(meta?.revision??0)});
      const top=(await q.query(displaySql+' WHERE r.board=$1 AND r.scope_key=$2 ORDER BY r.rank,r.subject LIMIT $3',[kind,key,REP_PROPOSALS.top])).rows;
      const own=await q.one(displaySql+' WHERE r.board=$1 AND r.scope_key=$2 AND r.account_id=$3 ORDER BY r.rank,r.subject LIMIT 1',[kind,key,accountId]);
      const context=kind==='nice_home'?await voterContext(q,accountId,at,level):null;
      async function view(row) {
        const result={rank:row.rank,subject:row.subject,name:row.name,club:row.club??null,value:kind==='job_skill'?row.detail.meanQuality:Number(row.value),detail:row.detail};
        if(context){const check=await eligibility(q,context,row.account_id,at);result.canVote=key==='week:'+times(at).current&&check.ok;result.reason=check.code??null;}
        return result;
      }
      const rows=[];for(const row of top)rows.push(await view(row));
      let me=own?await view(own):null;
      if(kind==='job_skill'&&!own){const h=await histories(q,job,accountId);me={unranked:true,need:REP_PROPOSALS.minShifts,have:jobBoardScore(h[0]?.shifts??[]).shiftCount};}
      return freezeData({board:kind,scope:key,available:true,rows,me,computedAt:meta?.computed_at?.getTime()??null,revision:Number(meta?.revision??0)});
    });
  }
  async function votes(accountId) {
    if(!isUuid(accountId))fail('invalid_account');
    accountId=accountId.toLowerCase();
    const at=clock(),w=times(at),level=await trustLevel(accountId,at);
    return db.tx(async q=>{
      const context=await voterContext(q,accountId,at,level),voted=context.votes.filter(v=>v.counted!==false).map(v=>v.target);
      const recent=(await q.query(`SELECT v.target,COALESCE(NULLIF(ch.display_name,''),'Người chơi') AS name,MAX(v.at) AS last_at
        FROM (SELECT owner_id AS target,first_at AS at FROM v2_rep_visit WHERE visitor_id=$1 AND week_key IN ($2::date,$3::date)
          UNION ALL SELECT owner_id AS target,$4::timestamptz AS at FROM game.home_presence WHERE account_id=$1 AND expires_at>$4 AND account_id<>owner_id) v
        JOIN game.homes h ON h.account_id=v.target LEFT JOIN characters ch ON ch.account_id=v.target
        GROUP BY v.target,ch.display_name ORDER BY last_at DESC,v.target LIMIT 20`,[accountId,w.current,w.previous,new Date(at)])).rows;
      const visited=[];
      for(const row of recent){const result=await eligibility(q,context,row.target,at);visited.push({target:row.target,name:row.name,canVote:result.ok,reason:result.code??null});}
      const weekEndMs=Date.parse(w.current+'T00:00:00+07:00')+weekMs;
      return freezeData({remaining:Math.max(0,homeRule.voterLimit-voted.length),limit:homeRule.voterLimit,voted,weekKey:w.current,weekEndMs,visited});
    });
  }
  async function vote(accountId,{target,reqId}={}) {
    if(!isUuid(accountId)||!isUuid(target)||!isUuid(reqId))fail('bad_request');
    accountId=accountId.toLowerCase();target=target.toLowerCase();reqId=reqId.toLowerCase();
    // The trust service may use the global DB; resolve before entering its transaction.
    const level=await trustLevel(accountId,clock());
    const receipt=await db.tx(async q=>{
      // Lock both FK accounts in a stable order: two owners may vote for each other.
      const locked=(await q.query('SELECT id FROM accounts WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[...new Set([accountId,target])].sort()])).rows;
      if(!locked.some(row=>row.id===accountId))fail('not_eligible',403);
      const at=clock(),w=times(at);
      await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['v2.rep.vote:'+target+':'+w.current]);
      const replay=await q.one('SELECT id,target_id,week_key FROM v2_rep_vote WHERE voter_id=$1 AND request_id=$2',[accountId,reqId]);
      if(replay){if(replay.target_id!==target)fail('idempotency_conflict',409);return {result:{ok:true,id:replay.id,target:replay.target_id,weekKey:replay.week_key,replay:true}};}
      if(accountId!==target&&!await q.one('SELECT account_id FROM game.homes WHERE account_id=$1',[target]))fail('target_not_found',404);
      const context=await voterContext(q,accountId,at,level),checked=await eligibility(q,context,target,at);
      if(!checked.ok)fail(checked.code,409);
      const row=await q.one(`INSERT INTO v2_rep_vote(week_key,voter_id,target_id,voter_devices,request_id,created_at)
        VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,[w.current,accountId,target,context.voterDevices,reqId,new Date(at)]);
      // Invalidate the durable snapshot; periodic refresh owns rank replacement.
      // Do not acquire its scope lock while account rows are held: rank FKs may
      // need those same accounts in a concurrent refresh transaction.
      const meta=await q.one(`INSERT INTO v2_rep_refresh(board,scope_key,revision,computed_at,available)
        VALUES('nice_home',$1,1,$2,true) ON CONFLICT(board,scope_key) DO UPDATE
        SET revision=v2_rep_refresh.revision+1 RETURNING revision`,['week:'+w.current,new Date(at)]);
      return {result:{ok:true,id:row.id,target,weekKey:w.current,replay:false},revision:Number(meta.revision)};
    });
    if(!receipt.result.replay){try{await bus?.emit('v2.rep.updated',{accountId:target,board:'nice_home',revision:receipt.revision});}catch{ /* post-commit notification is advisory */ }}
    return freezeData(receipt.result);
  }
  return Object.freeze({refresh,sampleVisits,board,votes,vote});
}
