import {randomUUID} from 'node:crypto';
import {WEEKLY_CUPS, BOARDS} from '../../../js/shared/v2/rep.js';
import {freezeData} from '../../../js/shared/v2/econ.js';
import {validateBusEvent} from '../../../js/shared/v2/bus_events.js';
import {WEEK} from '../../../js/shared/club.js';
import {rankFor, partyRank} from '../../../js/talent/group/rank.js';
import {CUP_DISCIPLINE, cupWeek, jobScore, fishScore, relayChain, standings, clubStanding, awardsFor, knockoutPlaces, formStartMs} from '../../../js/shared/v2/cups/rules.js';

// G17 proposals: one lock for maintenance and cup commands; 15 real minutes of settlement grace.
const LOCK = 90101737, GRACE_MS = 15 * 60000;
const need = (value, code, status = 409) => { if (!value) throw Object.assign(Error(code), {code, status}); };
const uuid = s => typeof s === 'string' && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(s);
const stamp = value => value === null || value === undefined ? null : +new Date(value);
const canonical = value => JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)));
const rounded = n => Math.round(n * 10000) / 10000;

/** G2's durable server-scored, finished tasks. No event/client quality is accepted. */
export async function jobShifts(q, {accountIds, jobId, fromMs, toMs}) {
  if (!accountIds.length) return [];
  const rows = (await q.query("SELECT id,account_id,job_id,status,quality,valid,flags,accepted_at,finished_at FROM v2_jobs4_task WHERE account_id=ANY($1::uuid[]) AND job_id=$2 AND status='done' AND finished_at >= $3 AND finished_at < $4 ORDER BY finished_at,id",
    [accountIds, jobId, new Date(fromMs), new Date(toMs)])).rows;
  return rows.map(s => ({id:s.id, accountId:s.account_id, jobId:s.job_id, status:s.status, quality:Number(s.quality),
    valid:s.valid, flags:s.flags, acceptedAtMs:stamp(s.accepted_at), finishedAtMs:stamp(s.finished_at)}));
}

export function createClubCups({db, now = Date.now, tables = {}, identityKey, rankSnapshot, entry, tournaments, sources = {}, bus} = {}) {
  const table = tables.cups ?? WEEKLY_CUPS, boards = tables.boards ?? BOARDS;
  const source = {jobShifts, fishCatches:null, ...sources};
  const available = kind => kind !== 'fishing' || typeof source.fishCatches === 'function';
  let strongestCache;
  const advisory = q => q.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
  async function lockAccounts(q, ids) {
    const sorted = [...new Set(ids.filter(Boolean))].sort();
    if (sorted.length) await q.query('SELECT id FROM accounts WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [sorted]);
  }
  async function active(q, id) {
    const a = await q.one('SELECT status,age_band FROM accounts WHERE id=$1', [id]);
    need(a?.status === 'active' && ['16-17','18+'].includes(a.age_band), 'not_eligible', 403);
  }
  async function member(q, id) {
    await active(q, id);
    const m = await q.one('SELECT m.*,c.dissolved_at FROM game.club_members m JOIN game.clubs c ON c.id=m.club_id WHERE m.account_id=$1', [id]);
    need(m && !m.dissolved_at, 'membership_required', 403);
    const c = await q.one('SELECT dissolved_at FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE', [m.club_id]);
    need(c && !c.dissolved_at, 'membership_required', 403);
    return m;
  }
  async function linked(q, id) { const key = await identityKey(q, id); need(typeof key === 'string' && key.length, 'link_required', 403); return key; }
  async function division(q, id, discipline) {
    need(rankSnapshot, 'service_unavailable', 503);
    const s = await rankSnapshot(q, id, discipline);
    return rankFor({earnedPoints:s.earnedPoints, modifiers:s.modifiers, rankFloor:s.floor ?? 'rookie', discipline});
  }
  async function continuous(q, e) {
    const m = await q.one('SELECT m.club_id,m.joined_at,a.status,a.age_band,c.dissolved_at FROM accounts a LEFT JOIN game.club_members m ON m.account_id=a.id LEFT JOIN game.clubs c ON c.id=m.club_id WHERE a.id=$1', [e.account_id]);
    return !!(m?.status === 'active' && ['16-17','18+'].includes(m.age_band) && !m.dissolved_at && m.club_id === e.club_id &&
      stamp(m.joined_at) === stamp(e.club_joined_at) && await identityKey(q,e.account_id) === e.identity_key);
  }
  function windowFor(at, kind) { const w = cupWeek(table,at); need(w?.windows?.[kind], 'bad_request', 400); return {week:w, window:w.windows[kind]}; }
  function open(week, kind, at) { need(at < week.windows[kind].endMs, 'cup_closed'); need(available(kind), 'cup_unavailable'); }
  async function teamMembers(q, teamId) { return (await q.query('SELECT m.*,ch.display_name AS name FROM v2_cup_team_member m LEFT JOIN characters ch ON ch.account_id=m.account_id WHERE team_id=$1 ORDER BY ord', [teamId])).rows; }
  async function write(id, body, action, run) {
    need(uuid(id) && body && uuid(body.reqId), 'bad_request', 400);
    if (body.teamId !== undefined) need(uuid(body.teamId), 'bad_request', 400);
    const intent = {action, ...Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'reqId'))}, at = now();
    return db.tx(async q => {
      await advisory(q);
      const members = body.teamId ? await teamMembers(q,body.teamId) : [];
      await lockAccounts(q, [id, ...members.map(m=>m.account_id)]);
      await active(q,id);
      const prior = await q.one('SELECT intent,result FROM v2_cup_receipt WHERE account_id=$1 AND request_id=$2', [id,body.reqId]);
      if (prior) { need(canonical(prior.intent) === canonical(intent), 'idempotency_conflict'); return prior.result; }
      const result = await run(q, at);
      await q.query('INSERT INTO v2_cup_receipt(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [id,body.reqId,JSON.stringify(intent),JSON.stringify(result)]);
      return result;
    });
  }
  async function insertEntry(q, {week,kind,id,m,key,band,at,jobId=null,teamId=null,detail={}}) {
    const eid = randomUUID();
    need(!await q.one('SELECT 1 FROM v2_cup_entry WHERE week_key=$1 AND kind=$2 AND (account_id=$3 OR identity_key=$4)', [week.weekKey,kind,id,key]), 'already_registered');
    await q.query('INSERT INTO v2_cup_entry(id,week_key,kind,division,account_id,club_id,club_joined_at,identity_key,team_id,registered_at,job_id,detail) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
      [eid,week.weekKey,kind,band,id,m.club_id,m.joined_at,key,teamId,new Date(at),jobId,JSON.stringify({sinceMs:at,...detail})]);
    return eid;
  }
  async function register(id, body) {
    need(['job','fishing'].includes(body?.kind), 'bad_request', 400);
    return write(id,body,'register',async(q,at)=>{
      const m = await member(q,id), key = await linked(q,id), {week} = windowFor(at,body.kind);
      open(week,body.kind,at);
      const jobId = body.kind === 'job' ? week.days.find(d=>d.kind==='job').jobId : null;
      const band = await division(q,id,body.kind === 'job' ? CUP_DISCIPLINE.job[jobId] : CUP_DISCIPLINE.fishing);
      const entryId = await insertEntry(q,{week,kind:body.kind,id,m,key,band,at,jobId});
      return {ok:true,entryId,division:band,weekKey:week.weekKey};
    });
  }
  const relay = Object.freeze({
    create(id,body) { return write(id,body,'relay.create',async(q,at)=>{
      const m = await member(q,id); await linked(q,id); const {week} = windowFor(at,'delivery_relay'); open(week,'delivery_relay',at);
      need(!await q.one('SELECT 1 FROM v2_cup_team_member WHERE week_key=$1 AND account_id=$2',[week.weekKey,id]),'already_registered');
      const teamId = randomUUID();
      await q.query('INSERT INTO v2_cup_team(id,week_key,club_id,creator_id,created_at) VALUES($1,$2,$3,$4,$5)',[teamId,week.weekKey,m.club_id,id,new Date(at)]);
      await q.query('INSERT INTO v2_cup_team_member(team_id,week_key,account_id,ord,joined_at) VALUES($1,$2,$3,0,$4)',[teamId,week.weekKey,id,new Date(at)]);
      return {ok:true,teamId,weekKey:week.weekKey};
    }); },
    join(id,body) { return write(id,body,'relay.join',async(q,at)=>{
      const m = await member(q,id); await linked(q,id);
      const t = await q.one('SELECT * FROM v2_cup_team WHERE id=$1 FOR UPDATE',[body.teamId]);need(t,'team_missing',404);
      const {week} = windowFor(at,'delivery_relay');need(t.week_key === week.weekKey,'cup_closed');open(week,'delivery_relay',at);
      need(!t.started_at,'team_started');need(t.club_id === m.club_id,'club_changed',403);
      const members = await teamMembers(q,t.id);need(members.length < 4,'team_full');
      need(!await q.one('SELECT 1 FROM v2_cup_team_member WHERE week_key=$1 AND account_id=$2',[week.weekKey,id]),'already_registered');
      // Account deletion can leave a gap; compact existing join order before appending.
      for (const [ord,m] of members.entries()) if (m.ord !== ord) await q.query('UPDATE v2_cup_team_member SET ord=$3 WHERE team_id=$1 AND account_id=$2',[t.id,m.account_id,ord]);
      await q.query('INSERT INTO v2_cup_team_member(team_id,week_key,account_id,ord,joined_at) VALUES($1,$2,$3,$4,$5)',[t.id,t.week_key,id,members.length,new Date(at)]);
      return {ok:true,teamId:t.id};
    }); },
    start(id,body) { return write(id,body,'relay.start',async(q,at)=>{
      const t = await q.one('SELECT * FROM v2_cup_team WHERE id=$1 FOR UPDATE',[body.teamId]);need(t,'team_missing',404);
      need(t.creator_id === id,'role_required',403);need(!t.started_at,'team_started');
      const {week,window} = windowFor(at,'delivery_relay');need(t.week_key === week.weekKey,'cup_closed');open(week,'delivery_relay',at);need(at >= window.startMs,'cup_not_open');
      const members = await teamMembers(q,t.id);need(members.length >= 2,'not_enough_members');
      const roster = [];
      for (const row of members) { const m = await member(q,row.account_id), key = await linked(q,row.account_id);need(m.club_id === t.club_id,'club_changed',403);
        roster.push({id:row.account_id,m,key,rank:await division(q,row.account_id,CUP_DISCIPLINE.delivery_relay)}); }
      const band = partyRank(roster);
      await q.query('UPDATE v2_cup_team SET started_at=$2,division=$3 WHERE id=$1',[t.id,new Date(at),band]);
      for (const r of roster) await insertEntry(q,{week,kind:'delivery_relay',id:r.id,m:r.m,key:r.key,band,at,teamId:t.id,jobId:'giao_hang',detail:{members:roster.map(r=>r.id)}});
      return {ok:true,teamId:t.id,division:band};
    }); },
  });
  const emit = events => { for (const payload of events) if (validateBusEvent('v2.cup.updated',payload) === true) { try { bus?.emit('v2.cup.updated',payload); } catch {} } };
  async function ensureChess(week,at) {
    if (!tournaments?.createSystem) return;
    await db.tx(async q=>{
      await advisory(q);
      for (const d of table.divisions) if (!await q.one('SELECT 1 FROM v2_cup_chess WHERE week_key=$1 AND division=$2',[week.weekKey,d.id])) {
        const result = await tournaments.createSystem(q,{name:`Giải Hội tuần · Cờ tướng · Bảng ${d.title.vi}`,startsAt:week.windows.chess.startMs});
        await q.query('INSERT INTO v2_cup_chess(week_key,division,tournament_id) VALUES($1,$2,$3)',[week.weekKey,d.id,result.tournamentId]);
      }
    });
  }
  async function drawChess(week,at) {
    if (!tournaments?.systemDraw || at < week.windows.chess.startMs) return;
    await db.tx(async q=>{
      await advisory(q);
      const rows = (await q.query("SELECT t.id FROM v2_cup_chess c JOIN game.club_tournaments t ON t.id=c.tournament_id WHERE c.week_key=$1 AND t.state='registration' ORDER BY t.id",[week.weekKey])).rows;
      const ids = rows.length ? (await q.query('SELECT account_id FROM game.club_tournament_entries WHERE tournament_id=ANY($1::uuid[])',[rows.map(r=>r.id)])).rows.map(r=>r.account_id) : [];
      await lockAccounts(q,ids);
      for (const t of rows) await tournaments.systemDraw(q,t.id);
    });
  }
  async function refreshScores(week,at) {
    const events = await db.tx(async q=>{
      await advisory(q);
      const rows = (await q.query('SELECT e.* FROM v2_cup_entry e WHERE week_key=$1 AND NOT EXISTS(SELECT 1 FROM v2_cup_settle s WHERE s.week_key=e.week_key AND s.kind=e.kind) ORDER BY id',[week.weekKey])).rows;
      await lockAccounts(q,rows.map(e=>e.account_id));
      const events = [], teams = new Map();
      for (const e of rows) {
        const w = week.windows[e.kind];if (at < w.startMs || !available(e.kind)) continue;
        const args = {accountIds:[e.account_id],jobId:e.job_id,fromMs:w.startMs,toMs:Math.min(w.endMs,at+1)}, sinceMs = e.detail.sinceMs;
        let result;
        if (e.kind === 'job') result = jobScore(await source.jobShifts(q,args),{...args,sinceMs});
        if (e.kind === 'fishing') result = fishScore(await source.fishCatches(q,args),{...args,sinceMs,count:table.rows.find(r=>r.kind==='fishing').fishCount});
        if (e.kind === 'delivery_relay') {
          if (!teams.has(e.team_id)) teams.set(e.team_id,relayChain(await source.jobShifts(q,{...args,accountIds:e.detail.members}),{...args,sinceMs,members:e.detail.members,legs:table.rows.find(r=>r.kind==='delivery_relay').legs}));
          result = teams.get(e.team_id);
        }
        if (!Number.isFinite(result?.score) || !Number.isSafeInteger(result.atMs)) continue;
        const score = rounded(result.score), old = e.score === null ? null : Number(e.score);
        if (old !== null && !(e.kind === 'delivery_relay' ? score < old : score > old) && !(score === old && result.atMs < stamp(e.score_at))) continue;
        const updated = await q.one('UPDATE v2_cup_entry SET score=$2,score_at=$3,detail=$4,revision=revision+1 WHERE id=$1 RETURNING revision', [e.id,score,new Date(result.atMs),JSON.stringify({...e.detail,result})]);
        events.push({accountId:e.account_id,kind:e.kind,weekKey:week.weekKey,revision:updated.revision});
      }
      return events;
    });
    emit(events);
  }
  async function readEntries(q,weekKey,kind,historical=false) {
    const rows = (await q.query('SELECT e.*,t.creator_id,ch.display_name,c.name AS club_name FROM v2_cup_entry e LEFT JOIN v2_cup_team t ON t.id=e.team_id JOIN game.clubs c ON c.id=e.club_id LEFT JOIN characters ch ON ch.account_id=e.account_id WHERE e.week_key=$1 AND e.kind=$2 ORDER BY e.id',[weekKey,kind])).rows;
    const awarded = historical ? new Set((await q.query('SELECT account_id FROM v2_cup_award WHERE week_key=$1 AND kind=$2',[weekKey,kind])).rows.map(a=>a.account_id)) : null;
    const valid = [];for (const e of rows) if (awarded ? awarded.has(e.account_id) : await continuous(q,e)) valid.push(e);
    return valid;
  }
  const ranked = (rows,kind) => standings(rows.filter(e=>e.score !== null && (kind !== 'delivery_relay' || e.account_id === e.creator_id))
    .map(e=>({id:e.team_id ?? e.id,entryId:e.id,teamId:e.team_id,accountId:e.account_id,clubId:e.club_id,division:e.division,score:Number(e.score),atMs:stamp(e.score_at),name:e.display_name ?? '',club:{id:e.club_id,name:e.club_name}})),kind);
  async function chessEntries(q,weekKey,historical=false) {
    const awarded = historical ? new Set((await q.query("SELECT account_id FROM v2_cup_award WHERE week_key=$1 AND kind='chess'",[weekKey])).rows.map(a=>a.account_id)) : null;
    const ts = (await q.query('SELECT c.division,t.id,t.state FROM v2_cup_chess c JOIN game.club_tournaments t ON t.id=c.tournament_id WHERE c.week_key=$1 ORDER BY c.division',[weekKey])).rows, out = [];
    for (const t of ts) {
      if (t.state === 'cancelled') continue;
      const es = (await q.query('SELECT e.*,c.name AS club_name,ch.display_name FROM game.club_tournament_entries e JOIN game.clubs c ON c.id=e.club_id LEFT JOIN characters ch ON ch.account_id=e.account_id WHERE tournament_id=$1 ORDER BY e.id',[t.id])).rows;
      const ms = (await q.query('SELECT * FROM game.club_tournament_matches WHERE tournament_id=$1 ORDER BY round,slot',[t.id])).rows;
      for (const p of knockoutPlaces(ms)) {
        const e = es.find(e=>e.id===p.id);if (!e || !(awarded ? awarded.has(e.account_id) : await tournaments.entryStillValid(q,e))) continue;
        out.push({id:e.id,accountId:e.account_id,clubId:e.club_id,division:t.division,place:p.place,rank:p.place,score:p.won,atMs:weekStart(weekKey),name:e.display_name ?? '',club:{id:e.club_id,name:e.club_name}});
      }
    }
    return out;
  }
  const weekStart = key => Date.parse(`${key}T00:00:00+07:00`);
  async function settle(week,kind,at) {
    if (at < week.windows[kind].endMs + GRACE_MS) return;
    const events = await db.tx(async q=>{
      await advisory(q);
      const marker = await q.one('INSERT INTO v2_cup_settle(week_key,kind,settled_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING kind',[week.weekKey,kind,new Date(at)]);
      if (!marker) return [];
      const ids = kind === 'chess' ? (await q.query('SELECT e.account_id,e.club_id FROM game.club_tournament_entries e JOIN v2_cup_chess c ON c.tournament_id=e.tournament_id WHERE c.week_key=$1',[week.weekKey])).rows :
        (await q.query('SELECT account_id,club_id FROM v2_cup_entry WHERE week_key=$1 AND kind=$2',[week.weekKey,kind])).rows;
      await lockAccounts(q,ids.map(e=>e.account_id));
      const lockedClubs = [...new Set(ids.map(e=>e.club_id).filter(Boolean))].sort();
      if (lockedClubs.length) await q.query('SELECT id FROM game.clubs WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[lockedClubs]);
      const valid = kind === 'chess' ? [] : await readEntries(q,week.weekKey,kind);
      const placed = kind === 'chess' ? await chessEntries(q,week.weekKey) : ranked(valid,kind);
      const awards = [];
      for (const p of placed.filter(p=>p.place)) {
        if (kind !== 'delivery_relay') awards.push(...awardsFor(table,kind,[p]));
        else for (const e of valid.filter(e=>e.team_id === p.teamId)) awards.push(...awardsFor(table,kind,[{...p,accountId:e.account_id}]).map(a=>({...a,points:e.account_id === e.creator_id ? a.points : 0,teamId:p.teamId})));
      }
      // Existing club mutations also lock accounts before clubs. Lock every affected club in a stable order.
      const clubs = [...new Set(awards.map(a=>a.clubId))].sort();
      if (clubs.length) await q.query('SELECT id FROM game.clubs WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[clubs]);
      const events = [];
      for (const a of awards) {
        const inserted = await q.one('INSERT INTO v2_cup_award(week_key,kind,division,account_id,club_id,place,title_id,points,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING account_id',
          [week.weekKey,kind,a.division,a.accountId,a.clubId,a.place,a.titleId,a.points,new Date(at)]);
        if (!inserted) continue;
        for (const item of [a.titleId,a.decoration].filter(Boolean)) await q.query('INSERT INTO game.club_items(account_id,item_id,badge) SELECT $1,$2,badge FROM game.clubs WHERE id=$3 ON CONFLICT DO NOTHING',[a.accountId,item,a.clubId]);
        if (a.points > 0) {
          const key = `cup:${week.weekKey}:${kind}:${a.division}:${a.teamId ?? a.accountId}`;
          await entry(q,{id:a.clubId},a.accountId,'points',a.points,'cup',key);
          await q.query('UPDATE game.club_ledger SET created_at=$2 WHERE event_key=$1',[key,new Date(at)]);
        }
        const revised = kind === 'chess' ? null : await q.one('UPDATE v2_cup_entry SET revision=revision+1 WHERE week_key=$1 AND kind=$2 AND account_id=$3 RETURNING revision',[week.weekKey,kind,a.accountId]);
        events.push({accountId:a.accountId,kind,weekKey:week.weekKey,revision:revised?.revision ?? 1});
      }
      if (kind === 'chess') await q.query("UPDATE game.club_tournaments SET state='completed' WHERE id IN (SELECT tournament_id FROM v2_cup_chess WHERE week_key=$1) AND state<>'cancelled'",[week.weekKey]);
      strongestCache = null;
      return events;
    });
    emit(events);
  }
  async function tick() {
    const at = now(), current = cupWeek(table,at), previous = cupWeek(table,at-WEEK);
    await ensureChess(current,at);
    for (const week of [previous,current]) {
      await drawChess(week,at);await refreshScores(week,at);
      for (const row of table.rows) await settle(week,row.kind,at);
    }
  }
  async function strongest(nowMs = now()) {
    const start = formStartMs(nowMs,boards.find(b=>b.id==='strongest_club').formWeeks);
    if (strongestCache && strongestCache.start === start && nowMs >= strongestCache.at && nowMs-strongestCache.at < 60000) return strongestCache.value;
    const rows = (await db.query("SELECT c.id,c.name,COALESCE(sum(l.amount),0)::bigint AS all_time,COALESCE(sum(CASE WHEN l.created_at >= $1 THEN l.amount ELSE 0 END),0)::bigint AS form FROM game.clubs c LEFT JOIN game.club_ledger l ON l.club_id=c.id AND l.currency='points' AND l.amount>0 WHERE c.dissolved_at IS NULL GROUP BY c.id,c.name",[new Date(start)])).rows;
    const list = column => rows.map(r=>({clubId:r.id,name:r.name,value:Number(r[column])})).sort((a,b)=>b.value-a.value || (a.clubId < b.clubId ? -1 : a.clubId > b.clubId ? 1 : 0)).map((r,i)=>({...r,rank:i+1}));
    const value = freezeData({allTime:list('all_time'),form:list('form')});strongestCache={at:nowMs,start,value};return value;
  }
  async function state(id) {
    const at = now(), week = cupWeek(table,at), strength = await strongest(at);
    return db.tx(async q=>{
      const m = await q.one('SELECT m.club_id,c.name FROM game.club_members m JOIN game.clubs c ON c.id=m.club_id WHERE m.account_id=$1 AND c.dissolved_at IS NULL',[id]);
      const board = {}, clubPos = {}, all = [];
      for (const row of table.rows) {
        const entries = row.kind === 'chess' ? await chessEntries(q,week.weekKey) : ranked(await readEntries(q,week.weekKey,row.kind),row.kind);
        board[row.kind] = Object.fromEntries(table.divisions.map(d=>[d.id,entries.filter(e=>e.division === d.id).slice(0,20).map(e=>({rank:e.rank,name:e.name,club:e.club,value:e.score}))]));
        const clubs = clubStanding(entries,row.kind), mine = clubs.find(c=>c.clubId === m?.club_id);
        clubPos[row.kind] = {rank:mine?.rank ?? null,count:clubs.length};all.push(...entries.map(e=>({...e,kind:row.kind})));
      }
      const own = (await q.query('SELECT e.kind,e.division,e.score,e.team_id,a.place FROM v2_cup_entry e LEFT JOIN v2_cup_award a ON a.week_key=e.week_key AND a.kind=e.kind AND a.account_id=e.account_id AND a.division=e.division WHERE e.account_id=$1 AND e.week_key=$2',[id,week.weekKey])).rows;
      const chessOwn = await q.one('SELECT c.division FROM v2_cup_chess c JOIN game.club_tournament_entries e ON e.tournament_id=c.tournament_id WHERE c.week_key=$1 AND e.account_id=$2',[week.weekKey,id]);
      if (chessOwn) own.push({kind:'chess',division:chessOwn.division,score:all.find(e=>e.kind === 'chess' && e.accountId === id)?.score ?? null,place:all.find(e=>e.kind === 'chess' && e.accountId === id)?.place ?? null});
      const team = await q.one('SELECT t.* FROM v2_cup_team t JOIN v2_cup_team_member m ON m.team_id=t.id WHERE m.account_id=$1 AND m.week_key=$2',[id,week.weekKey]);
      const members = team ? (await teamMembers(q,team.id)).map(r=>({accountId:r.account_id,ord:r.ord,name:r.name ?? ''})) : [];
      const meTeam = team ? {id:team.id,creatorId:team.creator_id,creatorName:members.find(r=>r.accountId===team.creator_id)?.name ?? '',isCreator:team.creator_id===id,division:team.division,startedAt:stamp(team.started_at),members,score:own.find(e=>e.kind==='delivery_relay')?.score === null ? null : Number(own.find(e=>e.kind==='delivery_relay')?.score) || null} : null;
      // Match the club roster's display-name source; list only joinable teams in this club/week.
      const openTeams = [];
      if(m && !team){
        const open = (await q.query('SELECT t.id,t.club_id,t.creator_id,ch.display_name AS creator_name FROM v2_cup_team t JOIN game.club_members cm ON cm.account_id=t.creator_id AND cm.club_id=t.club_id LEFT JOIN characters ch ON ch.account_id=cm.account_id WHERE t.club_id=$1 AND t.week_key=$2 AND t.started_at IS NULL AND (SELECT count(*) FROM v2_cup_team_member tm WHERE tm.team_id=t.id)<4 ORDER BY t.created_at,t.id',[m.club_id,week.weekKey])).rows;
        for(const row of open)openTeams.push({id:row.id,clubId:row.club_id,creatorId:row.creator_id,creatorName:row.creator_name ?? '',members:(await teamMembers(q,row.id)).map(r=>({accountId:r.account_id,ord:r.ord,name:r.name ?? ''}))});
      }
      const previous = cupWeek(table,at-WEEK), lastWeek = [];
      for (const row of table.rows) {
        const entries = row.kind === 'chess' ? await chessEntries(q,previous.weekKey,true) : ranked(await readEntries(q,previous.weekKey,row.kind,true),row.kind);
        const first = clubStanding(entries,row.kind)[0];if (first) lastWeek.push({kind:row.kind,club:{id:first.clubId,name:entries.find(e=>e.clubId===first.clubId)?.club.name ?? ''},rank:first.rank,value:first.value});
      }
      const chess = (await q.query('SELECT c.division,c.tournament_id,t.state FROM v2_cup_chess c JOIN game.club_tournaments t ON t.id=c.tournament_id WHERE c.week_key=$1 ORDER BY c.division',[week.weekKey])).rows.map(r=>({division:r.division,tournamentId:r.tournament_id,state:r.state}));
      const googleLinked = !!await identityKey(q,id);
      const chessDivision = chessOwn?.division ?? (m && googleLinked ? await division(q,id,CUP_DISCIPLINE.chess) : null);
      return {weekKey:week.weekKey,serverAt:at,days:week.days,current:{...week.current,available:available(week.current.kind)},windows:Object.fromEntries(Object.entries(week.windows).map(([k,v])=>[k,{...v,available:available(k)}])),
        me:{googleLinked,club:m ? {id:m.club_id,name:m.name} : null,entries:own.map(e=>({kind:e.kind,division:e.division,score:e.score === null ? null : Number(e.score),place:e.place ?? all.find(p=>p.kind === e.kind && (p.accountId === id || p.teamId && p.teamId === e.team_id))?.place ?? null})),team:meTeam,chessDivision},
        openTeams,standings:board,clubPos,lastWeek,chess,strongest:{allTime:strength.allTime.slice(0,50),form:strength.form.slice(0,50),mine:m ? {allTime:strength.allTime.find(r=>r.clubId===m.club_id),form:strength.form.find(r=>r.clubId===m.club_id)} : null},rewards:{kinds:['decoration','title','club_points']}};
    });
  }
  return Object.freeze({state,register,relay,tick,strongest});
}
