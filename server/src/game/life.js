import { LIFE_POINTS,DRINKS,LAP_POINTS,near,morning } from '../../../js/shared/life.js';
import { newGame,play,expire,chooseMove } from '../../../js/shared/xiangqi.js';
import { vnHour } from '../../../js/game_time.js';
import { createEconomy } from './economy.js';
import {randomUUID} from 'node:crypto';
import {v2bus} from './v2/bus.js';
const fail=(m,status=409)=>{throw Object.assign(new Error(m),{status});};
export function createLife({db,position,now=Date.now,hour=()=>vnHour(now()),seated=()=>true,tournaments=()=>null}) {
  const walkers=new Map();
  const debit=createEconomy({db,now}).debitTx;
  const talentParameters=async(q,id,activity,base)=>db.talentHooks?.lifeParameters?db.talentHooks.lifeParameters(q,id,activity,base):base;
  async function chessClock(q,room,id,seat) {
    if(!room.baseClockMs)return;
    const frozen=room.tournament?.modifiers?.[id];
    const timing=frozen?{clockMs:room.baseClockMs*(1+(frozen['sport.clock_pct']||0)/100)}:await talentParameters(q,id,'chess',{clockMs:room.baseClockMs});
    room.game.clock[seat]=timing.clockMs;
  }
  function observe(){
    const t=now();for(const [id,w]of walkers){const p=position(id);
      if(t-w.started>1800000){walkers.delete(id);continue;}
      if(!p||p.mode!==0||p.epoch!==w.epoch||p.channel!==w.channel||t-w.at>2500||Math.hypot(p.x-w.x,p.z-w.z)>Math.max(2,(t-w.at)/1000*4))w.invalid=true;
      if(p){w.x=p.x;w.z=p.z;w.at=t;}
    }
  }
  const achieve=async(q,id,key)=>q.query(`INSERT INTO life_achievements(account_id,achievement) VALUES($1,$2)
    ON CONFLICT(account_id,achievement) DO UPDATE SET value=life_achievements.value+1,updated_at=now()`,[id,key]);
  async function command(id,b) {
    if(!b||Array.isArray(b)||!['poll','join','leave','drink','move','kick','beat','walk','exercise','resign'].includes(b.action)||!LIFE_POINTS.some(p=>p.id===b.point)||typeof b.requestId!=='string'||!/^[a-z0-9_-]{8,80}$/.test(b.requestId)||Object.keys(b).some(k=>!['action','point','requestId','item','from','to','npc','level','clock','matchId'].includes(k)))fail('bad_request',400);
    if(b.matchId!==undefined&&(typeof b.matchId!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.matchId)))fail('bad_request',400);
    if(b.npc!==undefined&&typeof b.npc!=='boolean'||b.level!==undefined&&![1,2,3].includes(b.level)||b.clock!==undefined&&![0,180000,300000].includes(b.clock))fail('bad_request',400);
    const point=LIFE_POINTS.find(p=>p.id===b.point);
    let v2Fact; const committed = await db.tx(async q=>{
      // One bounded, HTTP-only critical section. No database work enters the simulation tick.
      await q.query('SELECT pg_advisory_xact_lock($1)',[72420160]);
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))fail('not_eligible',403);
      const intent={...b};delete intent.requestId;
      const receipt=await q.one('SELECT intent,result FROM life_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
      if(receipt){
        if(Object.keys(intent).length!==Object.keys(receipt.intent).length||Object.keys(intent).some(k=>receipt.intent[k]!==intent[k]))fail('idempotency_conflict');
        return receipt.result;
      }
      const t=now(),pos=position(id);
      if(!near(pos,point,b.action==='walk'?1800:8))fail('come_closer');
      const wantNpc=b.npc===true&&point.kind==='chess';
      let binding=null;
      if(b.matchId){
        if(!tournaments())fail('service_unavailable',503);
        const tm=await q.one('SELECT attempt FROM game.club_tournament_matches WHERE id=$1',[b.matchId]);if(!tm)fail('match_missing',404);
        binding={attempt:tm.attempt};
        if(b.npc)fail('not_eligible',403);
        binding=await tournaments().validateLife(q,id,b.matchId,point);
      }
      const key=b.matchId?`${point.id}:tournament:${b.matchId}:${binding.attempt}`:point.id+':'+(pos.channel||1);
      let room=(await q.one('SELECT state FROM life_rooms WHERE id=$1',[key]))?.state||{players:[],seen:{},game:null,flight:null,hits:0};
      room.players=room.players.filter(p=>t-(room.seen[p]||0)<30000);
      room.seen=Object.fromEntries(room.players.map(p=>[p,room.seen[p]]));
      // An abandoned opponent forfeits a started online game, without awarding a free win.
      if(room.game&&!room.game.winner&&(!room.tournament||room.tournamentStarted)&&room.seats?.some(p=>p&&p!=='npc'&&!room.players.includes(p))){room.game.winner='draw';room.game.reason='abandoned';}
      if(b.matchId){
        if(b.action==='join'&&!room.tournament)room.tournament=binding;
        if(!room.tournament||![room.tournament.a,room.tournament.b].includes(id))fail('entry_required',403);
        if((room.tournamentWinner||room.tournamentStarted&&room.game?.winner)&&b.action!=='poll')fail('game_over');
        if(!room.tournamentStarted&&!['join','poll','leave'].includes(b.action))fail('waiting_opponent');
      }
      if(room.players.includes(id))room.seen[id]=t;
      const p=(await q.one('SELECT state FROM life_progress WHERE account_id=$1',[id]))?.state||{};
      if(point.kind==='chess'&&room.game&&!room.talentMatch)room.talentMatch=randomUUID();
      let talentAction=false;
      const member=()=>{if(!room.players.includes(id))fail('join_first');};
      if(b.action==='join') {
        if(!room.players.includes(id)){
          const max=point.kind==='chess'?(room.game&&!room.game.winner&&room.seats?.[1]==='npc'?1:2):point.kind==='cafe'?4:point.kind==='shuttle'?6:32;
          if(room.players.length>=max)fail('full');room.players.push(id);room.seen[id]=t;
        }
        if(point.kind==='chess'&&(!room.game||room.game.winner)){
          if(b.clock!==undefined&&![0,180000,300000].includes(b.clock))fail('bad_clock',400);
          if(b.level!==undefined&&![1,2,3].includes(b.level))fail('bad_level',400);
          room.baseClockMs=b.clock||0;room.game=newGame(room.baseClockMs,t);room.level=b.level||1;room.rewarded=false;room.talentMatch=randomUUID();
          room.seats=[id,wantNpc?'npc':room.players.find(p=>p!==id)||null];
          room.players=room.seats.filter(p=>p&&p!=='npc');
          await chessClock(q,room,id,0);
          if(room.seats[1]&&room.seats[1]!=='npc')await chessClock(q,room,room.seats[1],1);
        }else if(point.kind==='chess'&&!room.seats[1]&&room.seats[0]!==id){room.seats[1]=id;room.game.at=t;await chessClock(q,room,id,1);}
        if(point.kind==='shuttle'&&!room.flight){room.flight={at:t,from:1,to:0};room.hits=0;}
        if(room.tournament&&room.players.length===2&&!room.tournamentStarted){
          room.players=[room.tournament.a,room.tournament.b];room.seats=[...room.players];room.tournamentStarted=true;
          if(point.kind==='chess'){room.baseClockMs=180000;room.game=newGame(180000,t);await chessClock(q,room,room.seats[0],0);await chessClock(q,room,room.seats[1],1);}
          else {room.flight={at:t,from:1,to:0};room.hits=0;}
        }
      } else if(b.action==='leave') {room.players=room.players.filter(p=>p!==id);delete room.seen[id];if(room.seats?.includes(id)&&room.game&&!room.game.winner){room.game.winner='draw';room.game.reason='left';}}
      else if(b.action==='drink') {
        if(point.kind!=='cafe')fail('wrong_activity');member();if(!seated(id,point.id))fail('sit_first');const item=DRINKS.find(d=>d.id===b.item);if(!item)fail('bad_drink',400);
        const balance=await debit(q,id,`life:${id}:${b.requestId}`,'life_drink',item.price);
        p.drink={item:item.id,at:t,balance:Number(balance)};await achieve(q,id,'cafe_regular');
        v2Fact={accountId:id,pointId:point.id,itemId:item.id,amount:item.price,requestId:b.requestId};
      }else if(b.action==='move'||b.action==='resign') {
        if(point.kind!=='chess'||!room.game||!room.seats?.[1])fail('waiting_opponent');member();
        const seat=room.seats.indexOf(id),s=seat===0?'red':'black';if(seat<0||room.game.winner)fail('game_over');
        room.game=expire(room.game,t);
        if(!room.game.winner){
          if(b.action==='resign'){room.game.winner=s==='red'?'black':'red';room.game.reason='resign';}
          else {if(room.game.turn!==s)fail('wait_turn');try{room.game=play(room.game,b.from,b.to,t);talentAction=true;}catch{fail('illegal_move',400);}
          if(room.seats[1]==='npc'&&!room.game.winner){const m=chooseMove(room.game,room.level);if(m)room.game=play(room.game,...m,t);}}
        }
      }else if(b.action==='kick') {
        if(point.kind!=='shuttle')fail('wrong_activity');member();
        const f=room.flight,n=Math.max(2,room.players.length),index=room.players.indexOf(id);
        const frozen=room.tournament?.modifiers?.[id],timing=frozen?{shuttleWindowMs:240*(1+(frozen['sport.shuttle_window_pct']||0)/100)}:await talentParameters(q,id,'shuttle',{shuttleWindowMs:240});
        if(!f||f.to!==index||Math.abs(t-f.at-1600)>timing.shuttleWindowMs)fail('missed');
        let to=(index+1)%n,kind='inside';
        if(!room.tournament){
          if(b.to!==undefined){if(!Number.isInteger(b.to)||b.to<0||b.to>=n||b.to===index)fail('bad_receiver',400);to=b.to;}
          const receiver=room.players[to],unlocked=['inside'];
          if(receiver){const rows=(await q.query('SELECT level,bits FROM shuttle_progress WHERE account_id=$1 AND level IN (3,5)',[receiver])).rows;if(rows.some(r=>r.level===3&&(r.bits&1)))unlocked.push('outside');if(rows.some(r=>r.level===5&&(r.bits&1)))unlocked.push('heel');}
          let h=2166136261;for(const c of key+':'+t)h=Math.imul(h^c.charCodeAt(0),16777619);kind=unlocked[(h>>>0)%unlocked.length];
        }
        // R16: online HTTP judging retains 240ms * frozen talent for all kinds.
        room.hits++;room.flight={at:t,from:index,to,...(!room.tournament?{kind}:{})};talentAction=true;
      }else if(b.action==='exercise') {
        if(point.kind!=='exercise'||!morning(hour()))fail('morning_only');
        if(!room.players.includes(id)){if(room.players.length>=32)fail('full');room.players.push(id);room.seen[id]=t;}
        p.exercise={start:t,last:0,hits:0,point:point.id};
      }else if(b.action==='beat') {
        const e=p.exercise;if(point.kind!=='exercise'||!morning(hour())||!e||e.point!==point.id||t-e.start>180000)fail('start_exercise');member();
        if(t-e.last<650)fail('too_fast');e.last=t;
        const timing=await talentParameters(q,id,'rhythm',{rhythmWindowMs:180});
        const phase=((t-e.start)%1000+1000)%1000;
        if(Math.min(phase,1000-phase)<=timing.rhythmWindowMs){e.hits++;talentAction=true;if(e.hits%16===0)await achieve(q,id,'morning_rhythm');}
      }else if(b.action==='walk') {
        if(point.id!=='exercise-lake'||!morning(hour()))fail('morning_only');
        if(pos.mode!==undefined&&pos.mode!==0)fail('on_foot_only');
        let w=p.walk||{next:0,at:t,start:t};
        if(w.next>0&&(!walkers.has(id)||walkers.get(id).invalid)){
          if(!near(pos,LAP_POINTS[0],14))fail('restart_lap');w={next:0,at:t,start:t};
        }
        const target=LAP_POINTS[w.next];
        if(!near(pos,target,14))fail('next_waypoint');
        if(w.next>0&&(t-w.at<3000||Math.hypot(pos.x-LAP_POINTS[w.next-1].x,pos.z-LAP_POINTS[w.next-1].z)/((t-w.at)/1000)>5))fail('walk_slowly');
        if(w.next===0){delete p.talentActivity;if(walkers.size>=2000&&!walkers.has(id))fail('busy');walkers.set(id,{x:pos.x,z:pos.z,at:t,started:t,epoch:pos.epoch,channel:pos.channel,invalid:false});}
        talentAction=true;
        w.next++;w.at=t;if(w.next===LAP_POINTS.length){if(t-w.start<180000)fail('walk_slowly');await achieve(q,id,'lake_lap');p.walk=null;walkers.delete(id);}else p.walk=w;
      }
      if(point.kind==='chess'&&room.game){if(room.seats?.[1]&&(!room.tournament||room.tournamentStarted))room.game=expire(room.game,t);if(room.game.winner&&!room.rewarded){
        const winner=room.seats?.[room.game.winner==='red'?0:room.game.winner==='black'?1:-1];
        if(winner&&winner!=='npc'&&(room.game.ply|0)>=2)await achieve(q,winner,'garden_chess');room.rewarded=true;
      }}
      if(room.tournament&&point.kind==='shuttle'&&room.tournamentStarted&&!room.tournamentWinner){
        if(room.players.length!==2)room.tournamentWinner='draw';
        else {const receiver=room.players[room.flight.to],frozen=room.tournament.modifiers[receiver],timing={shuttleWindowMs:240*(1+(frozen['sport.shuttle_window_pct']||0)/100)};if(t>room.flight.at+1600+timing.shuttleWindowMs)room.tournamentWinner=room.flight.to===0?'black':'red';}
      }
      if(!room.tournament&&point.kind==='shuttle'&&room.flight){const n=Math.max(2,room.players.length);
        if(room.flight.to>=room.players.length&&t>=room.flight.at+1600&&t<room.flight.at+3000){room.flight={at:room.flight.at+1600,from:room.flight.to,to:0};room.hits++;}
        if(t>room.flight.at+1900){room.flight={at:t,from:(room.flight.to+1)%n,to:room.flight.to%n};room.hits=0;room.rallyAwarded=0;}
        const milestones=Math.floor(room.hits/10);
        if(milestones>(room.rallyAwarded||0)){for(const player of room.players)await achieve(q,player,'shuttle_ten');room.rallyAwarded=milestones;}
      }
      if(['join','leave','exercise','resign'].includes(b.action))delete p.talentActivity;
      if(talentAction&&db.talentHooks?.lifeAction){
        // NPC games share one per-account opponent budget and never count an NPC as a peer.
        const opponentId=point.kind==='chess'?(room.seats.find(player=>player!==id&&player!=='npc')||id):undefined;
        p.talentActivity=await db.talentHooks.lifeAction(q,{
          id,requestId:b.requestId,kind:b.action==='move'?'chess':b.action==='beat'?'rhythm':b.action==='kick'?'shuttle':'walk',
          // A lap spans the lake; endpoints alone do not prove co-location with peers.
          scope:key+':'+(b.action==='walk'?'walk:'+id:point.kind==='chess'?room.talentMatch:point.kind),
          epoch:Number(pos.epoch)||0,opponentId,cursor:p.talentActivity
        });
      }
      if(room.tournament&&room.tournamentStarted)await tournaments().recordLife(q,room,point.kind);
      await q.query(`INSERT INTO life_rooms(id,state) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET state=$2,updated_at=now()`,[key,room]);
      await q.query(`INSERT INTO life_progress(account_id,state) VALUES($1,$2) ON CONFLICT(account_id) DO UPDATE SET state=$2,updated_at=now()`,[id,p]);
      const achievements=(await q.query('SELECT achievement,value FROM life_achievements WHERE account_id=$1',[id])).rows;
      const result={ok:true,serverAt:t,hour:hour(),point:point.id,players:room.players.length,you:room.players.indexOf(id),seat:room.seats?.indexOf(id)??-1,npc:room.seats?.[1]==='npc',game:room.game,tournamentWinner:room.tournamentWinner,flight:room.flight,hits:room.hits,progress:p,achievements};
      if(b.action!=='poll')await q.query('INSERT INTO life_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',[id,b.requestId,intent,result]);
      return result;
    });
    if(v2Fact)v2bus.emit('v2.legacy.life.drink',v2Fact);
    return committed;
  }
  return {command,observe,async erase(q,id){
    walkers.delete(id);
    await q.query("DELETE FROM life_rooms WHERE state->'players' ? $1::text OR state->'seats' ? $1::text OR state->'tournament'->>'a'=$1 OR state->'tournament'->>'b'=$1",[id]);
    for(const table of ['life_receipts','life_achievements','life_progress'])await q.query(`DELETE FROM ${table} WHERE account_id=$1`,[id]);
  }};
}
