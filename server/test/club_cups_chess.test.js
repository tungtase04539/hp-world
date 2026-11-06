import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createClubCups} from '../src/game/club_cups.js';
import {setup, MONDAY, DAY} from '../../tests/v2/fixtures/g17b_server.mjs';
import {WEEKLY_CUPS} from '../../js/shared/v2/rep.js';
import {knockoutPlaces} from '../../js/shared/v2/cups/rules.js';

const req = extra=>({reqId:randomUUID(),...extra});

test('weekly chess uses existing tournaments, frozen divisions, trusted LIFE results and automatic points only',async t=>{
  const f=await setup(t,{factory:createClubCups}),{db,cups,clubs}=f;
  const players=[];for(let i=0;i<6;i++){const c=await f.club('Hoi '+['Neo','Song','Ben','Cau','Pho','Hoa'][i]);players.push(await f.actor({clubId:c,role:'leader'}));}
  const baseline=await f.counts();let ts;
  await t.test('three system tournaments are created once and registration closes Friday VN',async()=>{
    await cups.tick();await cups.tick();ts=(await db.query('SELECT c.*,t.* FROM v2_cup_chess c JOIN game.club_tournaments t ON t.id=c.tournament_id WHERE week_key=$1',['2026-11-02'])).rows;
    assert.equal(ts.length,3);assert.equal(new Set(ts.map(t=>t.tournament_id)).size,3);
    assert.ok(ts.every(t=>t.club_id===null && t.discipline==='chess' && t.format==='knockout' && +new Date(t.starts_at)===MONDAY+4*DAY));
  });
  const rookie=ts.find(t=>t.division==='rookie'),skilled=ts.find(t=>t.division==='skilled'),expert=ts.find(t=>t.division==='expert');
  await t.test('wrong division is rejected before entry; one representative per club per division',async()=>{
    f.powers.set(players[5],6);await assert.rejects(f.cmd(players[5],'tournament_register',{tournamentId:rookie.tournament_id}),{code:'wrong_division',status:409});
    await f.cmd(players[5],'tournament_register',{tournamentId:skilled.tournament_id});
    for(const p of players.slice(0,5))await f.cmd(p,'tournament_register',{tournamentId:rookie.tournament_id});
    const m=await db.one('SELECT club_id FROM game.club_members WHERE account_id=$1',[players[0]]),sameClub=await f.actor({clubId:m.club_id});
    await assert.rejects(f.cmd(sameClub,'tournament_register',{tournamentId:rookie.tournament_id}));
    f.powers.set(players[0],14);assert.equal((await db.one('SELECT bracket FROM game.club_tournament_entries WHERE tournament_id=$1 AND account_id=$2',[rookie.tournament_id,players[0]])).bracket,'rookie');
    f.powers.set(players[0],0);
  });
  await t.test('Friday 00:00 systemDraw builds each division once; fewer than two cancelled',async()=>{
    await assert.rejects(db.tx(q=>clubs.tournaments.systemDraw(q,rookie.tournament_id)),{code:'registration_open'});
    f.set(MONDAY+4*DAY);await cups.tick();await cups.tick();
    assert.equal((await db.one('SELECT state FROM game.club_tournaments WHERE id=$1',[rookie.tournament_id])).state,'active');
    for(const tid of [skilled.tournament_id,expert.tournament_id])assert.equal((await db.one('SELECT state FROM game.club_tournaments WHERE id=$1',[tid])).state,'cancelled');
    const ms=(await db.query('SELECT * FROM game.club_tournament_matches WHERE tournament_id=$1',[rookie.tournament_id])).rows;
    assert.equal(ms.length,4);assert.equal(ms.filter(m=>m.state==='bye').length,3);assert.ok(ms.every(m=>m.bracket==='rookie'));
    await assert.rejects(f.cmd(players[5],'tournament_register',{tournamentId:rookie.tournament_id}),{code:'registration_closed'});
    await assert.rejects(f.cmd(players[0],'tournament_draw',{tournamentId:rookie.tournament_id}),{code:'role_required'});
  });
  await t.test('recordLife plus tournament_result advances verified games to the final',async()=>{
    let played=0;
    for(let n=0;n<5;n++){
      const match=await db.one("SELECT * FROM game.club_tournament_matches WHERE tournament_id=$1 AND state='scheduled' ORDER BY round,slot LIMIT 1",[rookie.tournament_id]);if(!match)break;
      f.set(Math.max(f.now(),+new Date(match.starts_at)));
      const es=(await db.query('SELECT * FROM game.club_tournament_entries WHERE id=ANY($1::uuid[])',[[match.a,match.b]])).rows;
      const a=es.find(e=>e.id===match.a),b=es.find(e=>e.id===match.b);
      const bound=await db.tx(q=>clubs.tournaments.validateLife(q,a.account_id,match.id,{kind:'chess',id:'chess-opera'}));
      assert.equal(bound.b,b.account_id);
      await db.tx(q=>clubs.tournaments.recordLife(q,{tournament:bound,game:{winner:'red'}},'chess'));
      await f.cmd(a.account_id,'tournament_result',{matchId:match.id});played++;
    }
    assert.equal(played,4);assert.equal((await db.one('SELECT state FROM game.club_tournaments WHERE id=$1',[rookie.tournament_id])).state,'completed');
  });
  await t.test('settlement gives dense top 3 places, tied places and no claim/merit/wallet path',async()=>{
    await assert.rejects(f.cmd(players[0],'tournament_claim',{tournamentId:rookie.tournament_id}),{code:'cup_reward_auto',status:409});
    f.set(MONDAY+6*DAY+16*60000);await cups.tick();const first=await f.counts();await cups.tick();assert.deepEqual(await f.counts(),first);
    const es=(await db.query('SELECT * FROM game.club_tournament_entries WHERE tournament_id=$1',[rookie.tournament_id])).rows;
    const ms=(await db.query('SELECT * FROM game.club_tournament_matches WHERE tournament_id=$1',[rookie.tournament_id])).rows;
    const want=knockoutPlaces(ms),awards=(await db.query("SELECT * FROM v2_cup_award WHERE kind='chess' ORDER BY account_id")).rows;
    assert.equal(awards.length,want.length);
    for(const p of want){const a=awards.find(a=>a.account_id===es.find(e=>e.id===p.id).account_id);assert.equal(a.place,p.place);assert.equal(a.points,WEEKLY_CUPS.rewards.chess.reputationPoints);}
    assert.equal(first.ledger,awards.length);assert.equal(first.titles,awards.length);assert.equal(first.wallet,baseline.wallet);assert.deepEqual(first.merit,baseline.merit);assert.deepEqual(first.seasons,baseline.seasons);assert.deepEqual(first.events,baseline.events);
    assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='cup' AND currency<>'points'")).n,0);
    t.diagnostic('chess proof '+JSON.stringify({places:awards.map(a=>a.place).sort(),counts:first}));
  });
  await t.test('ordinary tournaments retain officer draw, system rejection and manual champion claim',async()=>{
    const tid=(await f.cmd(players[0],'tournament_create',{name:'Cup Ben Song',discipline:'chess',format:'knockout',startsAt:new Date(f.now()+61000).toISOString()})).tournamentId;
    for(const p of players.slice(0,2))await f.cmd(p,'tournament_register',{tournamentId:tid});
    f.advance(62000);await assert.rejects(f.cmd(players[1],'tournament_draw',{tournamentId:tid}),{code:'role_required'});
    await assert.rejects(db.tx(q=>clubs.tournaments.systemDraw(q,tid)),{code:'system_tournament_required'});
    await f.cmd(players[0],'tournament_draw',{tournamentId:tid});
    const m=await db.one('SELECT * FROM game.club_tournament_matches WHERE tournament_id=$1',[tid]),e=await db.one('SELECT * FROM game.club_tournament_entries WHERE id=$1',[m.a]);
    f.set(+new Date(m.starts_at));const bound=await db.tx(q=>clubs.tournaments.validateLife(q,e.account_id,m.id,{kind:'chess',id:'chess-opera'}));
    await db.tx(q=>clubs.tournaments.recordLife(q,{tournament:bound,game:{winner:'red'}},'chess'));await f.cmd(e.account_id,'tournament_result',{matchId:m.id});
    await f.cmd(e.account_id,'tournament_claim',{tournamentId:tid});assert.ok(await db.one('SELECT 1 FROM game.club_items WHERE account_id=$1 AND item_id=$2',[e.account_id,`tournament-${tid}-title`]));
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger')).n,baseline.wallet);
  });
});
