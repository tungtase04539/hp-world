import { newGame, side, other, legalMove, inCheck, play, chooseMove, PIECES, notation } from '../shared/xiangqi.js';
import { createChessPrediction, readLabels, saveLabels } from '../ui3/chess-state.js';
import { copy, REASONS, englishXqMove } from './board-copy.js';
import { qaAllowed } from '../qagate.js';
export const available = true;
export const apiVersion = 1;
let context = null;
export function bindLife(ctx) { context = ctx; }
export const XQ_GRID = {apiVersion:1,kind:'points',files:9,ranks:10,pitchM:.08,surface:'stone',toFR:cell=>[cell%9,9-Math.floor(cell/9)],fromFR:(f,r)=>(9-r)*9+f};
export const resultIdentity=(tableId,g)=>tableId+'|'+g.ply+'|'+g.reason+'|'+g.board.map(p=>p||'.').join('');
export function reconcileXq(before, after) {
  if(!before || !after || after.ply < before.ply) return {type:'reset',moves:[]};
  if(before.board.every((p,i)=>p===after.board[i]))return {type:'same',moves:[]};
  let changes=(after.moveLog||[]).filter(m=>m.ply>before.ply);
  if(!changes.length&&after.last&&after.ply===before.ply+1)changes=[{...after.last,ply:after.ply,piece:before.board[after.last.from],side:before.turn,capture:before.board[after.last.to]}];
  const board=before.board.slice();let ply=before.ply;
  for(const m of changes){if(m.ply!==++ply||!board[m.from]||m.piece&&board[m.from]!==m.piece)return {type:'reset',moves:[]};board[m.to]=board[m.from];board[m.from]=null;}
  return changes.length&&ply===after.ply&&board.every((p,i)=>p===after.board[i])?{type:'moves',moves:changes}:{type:'reset',moves:[]};
}
export function checkInfo(board, turn) {
  if(!inCheck(board,turn))return null;
  const kingCell=board.indexOf(turn==='red'?'K':'k');if(kingCell<0)return null;
  const attacker=board.findIndex((p,i)=>p&&side(p)!==turn&&legalMove(board,i,kingCell,side(p)));
  const path=attacker<0?[kingCell]:[attacker];
  if(attacker>=0&&board[attacker].toLowerCase()==='h'){
    const dx=kingCell%9-attacker%9,dy=Math.floor(kingCell/9)-Math.floor(attacker/9);
    path.push(attacker+(Math.abs(dx)===2?Math.sign(dx):9*Math.sign(dy)));
  }
  if(attacker>=0)path.push(kingCell);return {kingCell,path};
}
export function mapResult(g,mine) {
  if(!g?.winner)return null;
  const text=REASONS[g.reason]||[g.reason,g.reason],near=g.board.indexOf(mine==='red'?'K':'k'),far=g.board.indexOf(mine==='red'?'k':'K');
  return {apiVersion:1,outcome:g.winner==='draw'?'draw':g.winner===mine?'win':'lose',reason:g.reason,reasonText:{vi:text[0],en:text[1]},matingWord:g.reason==='checkmate'?{vi:'Chiếu bí!',en:'Checkmate!'}:null,moves:Math.ceil(g.ply/2),kingCell:{near:near>=0?near:g.last?.to??85,far:far>=0?far:g.last?.to??4}};
}
export function createXqAdapter(host, {tableId,seat=0,online=false}, life, pieceSet, {wait=ms=>new Promise(r=>setTimeout(r,ms)),allowQA=false,storage}={}) {
  const point=life.points.find(p=>p.id===tableId);if(!point)throw new Error('unknown_table');
  let mine=seat===1?'black':'red',dead=false,busy=false,shown=null,pieces=[],nextId=0,cached=null,state=life.states.get(tableId),seen=state,qaGame=null,resultKey='',lastNow=host.now();
  const prediction=createChessPrediction(),clock={near:null,far:null,running:null};
  let labels=readLabels(storage);pieceSet.setLabels?.(labels);
  const option=(key,ids)=>({key,label:{vi:copy(key),en:copy(key,'en')},values:ids.map(([v,k])=>[v,{vi:copy(k),en:copy(k,'en')}]),get value(){return life.options[key];}});
  const options=[...(online?[option('npc',[[false,'player'],[true,'elder']])]:[]),option('level',[[1,'beginner'],[2,'intermediate'],[3,'advanced']]),option('clock',[[0,'untimed'],[180000,'min3'],[300000,'min5']])];
  function refresh() {
    const g=shown||newGame();cached={apiVersion:1,pieces,turn:g.turn===mine?'near':'far',last:g.last||null,check:checkInfo(g.board,g.turn),result:mapResult(g,mine),moveNo:g.ply};
  }
  function reset(g,prior=pieces) {
    const used=new Set();pieces=g.board.flatMap((p,cell)=>{
      if(!p)return [];
      let old=prior.find(v=>v.cell===cell&&v.kind===p.toLowerCase()&&v.side===side(p)&&!used.has(v.id));
      old ||= prior.find(v=>v.kind===p.toLowerCase()&&v.side===side(p)&&!used.has(v.id));
      const id=old?.id??'xq-'+nextId++;used.add(id);return [{id,kind:p.toLowerCase(),side:side(p),cell}];
    });shown=g;refresh();host.setPieces(pieces,{instant:true});
  }
  async function applyPly(m,next) {
    const piece=pieces.find(p=>p.cell===m.from),victim=pieces.find(p=>p.cell===m.to);if(!piece){reset(next);return;}
    pieces=pieces.filter(p=>p!==victim).map(p=>p===piece?{...p,cell:m.to}:p);shown=next;refresh();
    await host.animateMove({pieceId:piece.id,from:m.from,to:m.to,capture:victim?{pieceId:victim.id,cell:m.to}:null,also:[],promote:null,check:cached.check});
    if(!dead)host.announce(host.lang==='en'?englishXqMove(m.piece||'P',m.from,m.to,m.capture):m.text||notation(m.piece||'P',m.side,m.from,m.to));
  }
  async function terminal(g) {
    const result=mapResult(g,mine);if(!result)return;
    const key=resultIdentity(tableId,g);
    if(key===resultKey)return;resultKey=key;
    if(!qaGame&&state?.you>=0)host.record({game:'xiangqi',outcome:result.outcome,key});
    if(!dead)await host.result(result);
  }
  async function reconcile(g) {
    const plan=reconcileXq(shown,g);
    if(plan.type==='reset')reset(g);
    else if(plan.type==='same'){shown=g;refresh();}
    else {
      for(const m of plan.moves){
        if(dead)return;
        if((!online||state?.npc)&&m.side!==mine){host.thinking(true);await wait(450);host.thinking(false);if(dead)return;}
        const b=shown.board.slice();b[m.to]=b[m.from];b[m.from]=null;
        await applyPly(m,{...g,board:b,ply:m.ply,turn:other(m.side),winner:m.ply===g.ply?g.winner:null,reason:m.ply===g.ply?g.reason:null,last:{from:m.from,to:m.to}});
      }
      shown=g;refresh();
    }
    await terminal(g);
  }
  async function receipt(r) {
    if(dead)return;
    if(!r?.ok){host.error(r?.error||'network');return;}
    state=r;seen=life.states.get(tableId);if(r.seat>=0)mine=r.seat===1?'black':'red';prediction.sync(r.game);if(r.game)await reconcile(r.game);
  }
  async function start() {
    if(busy||dead)return;busy=true;resultKey='';qaGame=null;
    try{const r=await life.command(point,'join');if(r?.ok&&r.game){state=r;seen=life.states.get(tableId);mine=r.seat===1?'black':'red';prediction.sync(r.game);reset(r.game);await terminal(r.game);}else host.error(r?.error||'network');}finally{busy=false;}
  }
  async function move(from,to) {
    if(busy||dead||!api.canSelect(from)||!legalMove(shown.board,from,to,mine))return {ok:false,error:'illegal_move'};
    const base=shown,prior=pieces.slice(),pred=prediction.begin(from,to,mine,host.now());if(!pred)return {ok:false,error:'wait_turn'};
    busy=true;
    try{
      const m={from,to,piece:base.board[from],side:mine,capture:base.board[to],text:notation(base.board[from],mine,from,to)},animation=applyPly(m,pred);
      let r;
      if(qaGame){let g=play(qaGame,from,to,host.now());if(!g.winner){const reply=chooseMove(g,life.options.level);if(reply)g=play(g,...reply,host.now());}qaGame=g;r={...state,ok:true,game:g};}
      else r=await life.command(point,'move',{from,to});
      await animation;if(dead)return {ok:false,error:'disposed'};
      const authority=prediction.settle(r);
      if(!r?.ok){
        const mover=prior.find(p=>p.cell===from);
        if(mover)await host.animateMove({pieceId:mover.id,from:to,to:from,capture:null,also:[],promote:null,check:null});
        reset(authority||base,prior);host.status(copy('rollback',host.lang));host.error('rollback');return {ok:false,error:r?.error||'network'};
      }
      state=r;seen=life.states.get(tableId);await reconcile(authority);return {ok:true};
    }finally{busy=false;}
  }
  const pollReceipt=r=>receipt(r).catch(()=>host.error('network')).finally(()=>{busy=false;});
  // @frame
  function tick(nowMs) {
    lastNow=nowMs;
    if(!dead&&!busy&&life.states.get(tableId)!==seen&&!qaGame){seen=life.states.get(tableId);if(seen){busy=true;pollReceipt(seen);}}
    if(!shown)return;
    const own=mine==='red'?0:1,opp=1-own,hasClock=shown.clock[0]>0||shown.clock[1]>0;
    clock.near=hasClock?Math.max(0,shown.clock[own]-(shown.turn===mine&&!shown.winner?Math.max(0,lastNow-shown.at):0)):null;
    clock.far=hasClock?Math.max(0,shown.clock[opp]-(shown.turn!==mine&&!shown.winner?Math.max(0,lastNow-shown.at):0)):null;
    clock.running=hasClock&&!shown.winner?(shown.turn===mine?'near':'far'):null;
  }
  const api={apiVersion:1,id:'xiangqi',grid:XQ_GRID,pieceSet,get nearSide(){return mine;},get farSide(){return other(mine);},
    get labels(){const near=mine==='red'?['Đỏ','Red']:['Đen','Black'],far=mine==='red'?['Đen','Black']:['Đỏ','Red'],elder=!online||state?.npc;return {apiVersion:1,near:{vi:near[0],en:near[1]},far:{vi:(elder?'Ông cụ · ':'Bạn cờ · ')+far[0],en:(elder?'Elder · ':'Opponent · ')+far[1]}};},
    options,setOption(key,value){if(key==='labels'){labels=saveLabels(storage,value);pieceSet.setLabels?.(labels);return;}const o=options.find(o=>o.key===key);if(o&&o.values.some(v=>v[0]===value))life.options[key]=value;},
    get labelMode(){return labels;},get started(){return state?.you>=0;},get elder(){return !online||!!state?.npc;},
    start,async resume(){state=life.states.get(tableId);seen=state;const g=state?.game||newGame();prediction.sync(g);reset(g);if(state?.you>=0)await terminal(g);return state?.you>=0&&!!state?.game;},
    snapshot:()=>cached,canSelect:cell=>!dead&&!busy&&state?.you>=0&&!shown?.winner&&shown?.turn===mine&&side(shown?.board[cell])===mine,
    targets(cell){const list=[];if(!shown)return list;for(let to=0;to<90;to++)if(legalMove(shown.board,cell,to,mine))list.push({to,capture:!!shown.board[to],captureCell:shown.board[to]?to:null});return list;},
    move,async resign(){if(busy||dead)return;busy=true;try{await receipt(await life.command(point,'resign'));}finally{busy=false;}},
    // Xiangqi-only extension: an explicit departure receives its authority before
    // the session disappears. Passive dispose never calls this or sends commands.
    async leave(){const played=state?.you>=0,r=await life.command(point,'leave');if(r?.ok){if(played&&!qaGame&&r.game?.winner)host.record({game:'xiangqi',outcome:mapResult(r.game,mine).outcome,key:resultIdentity(tableId,r.game)});state=r;seen=life.states.get(tableId);}return r;},
    clocks:()=>clock,
    async qaLoad(data){if(!allowQA||online||!Array.isArray(data.board)||data.board.length!==90)return false;qaGame={...newGame(),...data,board:data.board.slice()};state={ok:true,you:0,seat,game:qaGame};prediction.sync(qaGame);resultKey='';reset(qaGame);return true;},
    tick,dispose(){dead=true;host.thinking(false);pieceSet.dispose();},
  };
  return api;
}
export async function createGame(host, options) {
  if(!context?.life)throw new Error('life_not_bound');
  const {createXqPieces}=await import('./xq-pieces.js');
  return createXqAdapter(host,options,context.life,await createXqPieces({tier:host.tier}),{allowQA:qaAllowed()});
}
