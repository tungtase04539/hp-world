import { newGame,play,chooseMove,expire } from './shared/xiangqi.js';
import { DRINKS,LAP_POINTS,near,morning,beatScore } from './shared/life.js';
// Public solo never imports network code. Its wallet and awards stay on this device.
let soloLifeWallet=null;
export const soloLifeWalletRef=()=>soloLifeWallet;
export function attachSoloLifeWallet(wallet){soloLifeWallet=wallet;}
export const soloLifeWalletRef=()=>soloLifeWallet;
export function createSoloLife({storage,now=Date.now,hour,position}) {
  let state;try{state=JSON.parse(storage.getItem('hp3d.life.solo.v1'));}catch{}
  if(!state||state.version!==1)state={version:1,balance:100000,rooms:{},progress:{},awards:{},receipts:{}};
  const award=k=>{state.awards[k]=(state.awards[k]||0)+1;};
  return {
    boardGet(key) { const value=state.boards?.[key];return value===undefined?null:JSON.parse(JSON.stringify(value)); },
    boardSet(key,value) {
      if(typeof key!=='string'||!key||key.length>96||['__proto__','constructor','prototype','records'].includes(key))throw new Error('bad_board_key');
      let json;try{json=JSON.stringify(value,(_,v)=>{if(typeof v==='number'&&!Number.isFinite(v)||typeof v==='undefined'||typeof v==='function'||typeof v==='symbol')throw new Error('bad_board_value');return v;});}catch{throw new Error('bad_board_value');}
      if(!json||new TextEncoder().encode(json).length>16384)throw new Error('board_value_too_large');
      state.boards||={};state.boards[key]=JSON.parse(json);try{storage.setItem('hp3d.life.solo.v1',JSON.stringify(state));}catch{}return true;
    },
    boardRecord({game,outcome,key}) {
      if(!['xiangqi','chess'].includes(game)||!['win','lose','draw'].includes(outcome)||typeof key!=='string'||key.length>512)throw new Error('bad_board_record');
      state.boards||={};const r=state.boards.records||={xiangqi:{w:0,l:0,d:0},chess:{w:0,l:0,d:0},recent:[]},id=game+'|'+key;
      if(r.recent.includes(id))return false;
      r[game][outcome==='win'?'w':outcome==='lose'?'l':'d']++;r.recent.push(id);if(r.recent.length>64)r.recent.shift();
      try{storage.setItem('hp3d.life.solo.v1',JSON.stringify(state));}catch{}return true;
    },
    async command(b,point){
    const wallet=soloLifeWallet;
    if(!near(position(),point,b.action==='walk'?1800:8))return {ok:false,error:'come_closer'};
    if(wallet&&state.receipts[b.requestId])return {...structuredClone(state.receipts[b.requestId]),balance:wallet.balance()};
    if(state.receipts[b.requestId])return state.receipts[b.requestId];
    const t=now(),p=state.progress,r=state.rooms[point.id]||={joined:false,game:null,hits:0};
    try{
      if(b.action==='join'){
        r.joined=true;if(point.kind==='chess'&&(!r.game||r.game.winner)){r.game=newGame(b.clock||0,t);r.level=b.level||1;r.rewarded=false;}
        if(point.kind==='shuttle'&&!r.flight)r.flight={at:t,from:1,to:0};
      }else if(b.action==='leave')r.joined=false;
      else if(b.action==='drink'){
        if(!r.joined)throw Error('join_first');const d=DRINKS.find(d=>d.id===b.item);if(!d)throw Error('bad_drink');
        if(wallet){if(!wallet.debit('life:'+b.requestId,d.price,'solo_life').ok)throw Error('insufficient_funds');}
        else{if(state.balance<d.price)throw Error('insufficient_funds');state.balance-=d.price;}
        p.drink={item:d.id,balance:wallet?wallet.balance():state.balance,at:t};award('cafe_regular');
      }else if(b.action==='move'){
        if(!r.joined||!r.game||r.game.turn!=='red'||r.game.winner)throw Error('join_first');r.game=play(r.game,b.from,b.to,t);
        if(!r.game.winner){const m=chooseMove(r.game,r.level);if(m)r.game=play(r.game,...m,t);}
      }else if(b.action==='resign'){if(r.game&&!r.game.winner){r.game.winner='black';r.game.reason='resign';}}
      else if(b.action==='exercise'){if(!morning(hour()))throw Error('morning_only');r.joined=true;p.exercise={start:t,last:0,hits:0,point:point.id};}
      else if(b.action==='beat'){
        const e=p.exercise;if(!e||!morning(hour())||e.point!==point.id||t-e.start>180000)throw Error('start_exercise');if(!r.joined)throw Error('join_first');if(t-e.last<650)throw Error('too_fast');e.last=t;
        if(beatScore(t,e.start)){e.hits++;if(e.hits%16===0)award('morning_rhythm');}
      }else if(b.action==='walk'){
        if(!morning(hour()))throw Error('morning_only');const pos=position();if(pos.mode!==undefined&&pos.mode!==0)throw Error('on_foot_only');const w=p.walk||{next:0,start:t,at:t};if(!near(pos,LAP_POINTS[w.next],14))throw Error('next_waypoint');
        if(w.next>0&&(t-w.at<3000||Math.hypot(pos.x-LAP_POINTS[w.next-1].x,pos.z-LAP_POINTS[w.next-1].z)/((t-w.at)/1000)>5))throw Error('walk_slowly');w.next++;w.at=t;
        if(w.next===LAP_POINTS.length){if(t-w.start<180000)throw Error('walk_slowly');award('lake_lap');p.walk=null;}else p.walk=w;
      }else if(b.action==='kick'){
        if(!r.joined||!r.flight||r.flight.to!==0||Math.abs(t-r.flight.at-1600)>240)throw Error('missed');
        r.hits++;r.flight={at:t,from:0,to:1};
      }
      if(r.game){r.game=expire(r.game,t);if(r.game.winner&&!r.rewarded){if(r.game.winner==='red')award('garden_chess');r.rewarded=true;}}
      if(r.flight){if(r.flight.to===1&&t>=r.flight.at+1600&&t<r.flight.at+3000){r.flight={at:r.flight.at+1600,from:1,to:0};r.hits++;}if(t>r.flight.at+1900){r.flight={at:t,from:1,to:0};r.hits=0;r.rallyAwarded=0;}const milestones=Math.floor(r.hits/10);if(milestones>(r.rallyAwarded||0)){award('shuttle_ten');r.rallyAwarded=milestones;}}
      const result={ok:true,serverAt:t,hour:hour(),point:point.id,players:r.joined?1:0,you:r.joined?0:-1,seat:0,game:r.game,flight:r.flight,hits:r.hits,progress:p,balance:wallet?wallet.balance():state.balance,achievements:Object.entries(state.awards).map(([achievement,value])=>({achievement,value}))};
      if(b.action!=='poll'){state.receipts[b.requestId]=structuredClone(result);const keys=Object.keys(state.receipts);if(keys.length>100)delete state.receipts[keys[0]];}
      try{storage.setItem('hp3d.life.solo.v1',JSON.stringify(state));}catch{}
      return structuredClone(result);
    }catch(e){return {ok:false,error:e.message};}
  }};
}
