// Board host API v1. All presentation, input, effects, clocks and persistence
// are supplied by the host. This module imports no J13a implementation.
import * as rules from '../shared/chess_rules.js';
import {createAI, acceptsDraw, scheduleTask} from './chess-ai.js';
import {createPieceSet} from './chess-pieces.js';
export const available=true;
export const apiVersion=1;
const PROMOTIONS=[
  {kind:'q',label:{vi:'Hậu',en:'Queen'}},{kind:'r',label:{vi:'Xe',en:'Rook'}},
  {kind:'b',label:{vi:'Tượng',en:'Bishop'}},{kind:'n',label:{vi:'Mã',en:'Knight'}}
];
const REASONS={
  checkmate:{vi:'Chiếu hết',en:'Checkmate'},stalemate:{vi:'Hết nước đi',en:'Stalemate'},
  threefold:{vi:'Lặp thế ba lần',en:'Threefold repetition'},fifty:{vi:'50 nước không ăn quân, không đi Tốt',en:'50 moves without a capture or pawn move'},
  insufficient:{vi:'Không đủ quân chiếu hết',en:'Insufficient material'},timeout:{vi:'Hết giờ',en:'Time expired'},
  timeout_insufficient:{vi:'Hết giờ, bên kia không đủ quân chiếu hết',en:'Time expired; opponent cannot checkmate'},
  resign:{vi:'Xin thua',en:'Resignation'},agreed:{vi:'Hoà theo thoả thuận',en:'Draw by agreement'}
};
function validCell(cell){return Number.isInteger(cell)&&cell>=0&&cell<64;}
function hashSeed(value,text){let h=value>>>0;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);h^=h>>>16;return h>>>0 || 1;}
function validateOptions(o){return !!o && [1,2,3].includes(o.level) && [0,300000,600000].includes(o.clock) && ['light','dark','random'].includes(o.side);}
export async function createGame(host,{tableId='chess',seat=0,online=false}={}) {
  const lang=host.lang==='en'?'en':'vi',pieceSet=createPieceSet({tier:host.tier??1});
  const settings={level:2,clock:0,side:'light'},options=[
    {apiVersion:1,key:'level',label:{vi:'Mức chơi',en:'Level'},values:[[1,{vi:'Làm quen',en:'Getting started'}],[2,{vi:'Vừa sức',en:'A fair challenge'}],[3,{vi:'Chắc tay',en:'Steady hand'}]],value:2},
    {apiVersion:1,key:'clock',label:{vi:'Đồng hồ',en:'Clock'},values:[[0,{vi:'Không giờ',en:'Untimed'}],[300000,{vi:'5 phút',en:'5 minutes'}],[600000,{vi:'10 phút',en:'10 minutes'}]],value:0},
    {apiVersion:1,key:'side',label:{vi:'Quân của bạn',en:'Your pieces'},values:[['light',{vi:'Gỗ sáng',en:'Light wood'}],['dark',{vi:'Gỗ tối',en:'Dark wood'}],['random',{vi:'Ngẫu nhiên',en:'Random'}]],value:'light'}
  ];
  const grid={apiVersion:1,kind:'squares',files:8,ranks:8,pitchM:.075,surface:'fold',toFR(cell){return [cell&7,cell>>3];},fromFR(f,r){return f+8*r;}};
  const clockView={apiVersion:1,near:null,far:null,running:null};
  let pos=null,ids=new Array(64).fill(null),moves=[],startFen=rules.START_FEN,nearSide='light',farSide='dark',nearColour=1;
  let startedAt=0,seed=1,last=null,result=null,epoch=0,disposed=false,busy=false,aiPending=false,thinking=false;
  let clockLimit=0,clockAt=0,pendingFlag=0,timer=null,waitTimer=null,waitResolve=null,ai=null,lastOfferPly=-10;
  let typedFrom=-1,typedTo=-1,typedPromo=0,notice='';
  // The host compares snapshot() by identity every frame (seat.js frame/refresh, board-hud update):
  // keep one object per state and rebuild it only after a change. started=false shows the start
  // position while the player is still choosing options (no input, no clock, no save).
  let snap=null,labelCache=null,started=false;
  let activeOptions={...settings};
  // @frame
  function now() { try { const value=host.now?.();return Number.isFinite(value)?value:clockAt; } catch { return clockAt; } }
  // @frame
  function updateClock(time) {
    if(!Number.isFinite(time) || time<clockAt)return;
    const elapsed=time-clockAt;clockAt=time;
    if(disposed || !pos || result || !clockLimit || !clockView.running)return;
    if(clockView.running==='near'){clockView.near=Math.max(0,clockView.near-elapsed);if(clockView.near===0)pendingFlag=1;}
    else {clockView.far=Math.max(0,clockView.far-elapsed);if(clockView.far===0)pendingFlag=2;}
    if(pendingFlag)clockView.running=null;
  }
  // @frame
  function tick(nowMs) { updateClock(nowMs); }
  // @frame
  function clocks() { updateClock(now());return clockView; }
  function call(name,...args){try{return host[name]?.(...args);}catch{return undefined;}}
  function text(vi,en){return lang==='en'?en:vi;}
  function say(vi,en){call('status',text(vi,en));}
  function setThinking(on){if(thinking===on)return;thinking=on;call('thinking',on);}
  function stopWork(){ai?.cancel();if(timer!==null){clearTimeout(timer);timer=null;}if(waitTimer!==null){clearTimeout(waitTimer);waitTimer=null;}if(waitResolve){const done=waitResolve;waitResolve=null;done();}aiPending=false;busy=false;setThinking(false);}
  function clockStart(){clockAt=now();clockView.running=!result&&!disposed&&clockLimit?(pos.side===nearColour?'near':'far'):null;}
  function sleepThinking(since){const left=Math.max(0,450-(now()-since));if(!left)return Promise.resolve();return new Promise(resolve=>{waitResolve=resolve;waitTimer=setTimeout(()=>{waitTimer=null;waitResolve=null;resolve();},left);});}
  function armClock(){if(disposed||result||!pos||!clockLimit||timer!==null)return;timer=setTimeout(pumpClock,50);timer.unref?.();}
  function pumpClock(){timer=null;if(disposed||result)return;updateClock(now());if(pendingFlag)void finishTimeout();else armClock();}
  function discard(){try{host.store?.set('chess',null);}catch{/* Storage failure never prevents play. */}}
  function save(){
    if(!pos||!started)return;
    if(result||moves.length>600){discard();return;}
    updateClock(now());
    const data={v:1,startFen,moves:moves.slice(),options:{...activeOptions},clocks:{near:clockView.near,far:clockView.far,at:clockAt},startedAt,seed,lastOfferPly};
    try{host.store?.set('chess',data);}catch{/* Continue without saving, including quota/private-mode failures. */}
  }
  function buildIds(){
    ids=new Array(64).fill(null);const used=new Set();
    for(let cell=0;cell<64;cell++){
      const v=pos.board[rules.mailbox(cell)];if(!v)continue;
      const kind=rules.KINDS[Math.abs(v)],side=v>0?'w':'b',suffix=kind==='k'||kind==='q'?'':String.fromCharCode(97+(cell&7));
      let id=side+kind.toUpperCase()+suffix;if(used.has(id))id+=kind==='q'?rules.squareName(cell):((cell>>3)+1);used.add(id);ids[cell]=id;
    }
  }
  function pieces(){const list=[];if(!pos)return list;for(let cell=0;cell<64;cell++){const v=pos.board[rules.mailbox(cell)];if(v)list.push({apiVersion:1,id:ids[cell],kind:rules.KINDS[Math.abs(v)],side:v>0?'light':'dark',cell});}return list;}
  function reconcile(){call('setPieces',pieces(),{instant:true});}
  function labels(){return {apiVersion:1,near:{vi:'Bạn · '+(nearSide==='light'?'Gỗ sáng':'Gỗ tối'),en:'You · '+(nearSide==='light'?'Light wood':'Dark wood')},far:{vi:'Ông cụ · '+(farSide==='light'?'Gỗ sáng':'Gỗ tối'),en:'Elder · '+(farSide==='light'?'Light wood':'Dark wood')}};}
  function snapshot(){return snap||(snap={apiVersion:1,pieces:pieces(),turn:!pos||pos.side===nearColour?'near':'far',last,check:pos?rules.checkInfo(pos,last?.to):null,result,moveNo:pos?.fullmove??1});}
  function turnStatus(){if(result)return;say(pos.side===nearColour?'Lượt bạn · '+(nearSide==='light'?'Gỗ sáng':'Gỗ tối'):'Ông cụ đang nghĩ…'+(notice?' · '+notice:''),pos.side===nearColour?'Your turn · '+(nearSide==='light'?'Light wood':'Dark wood'):'The elder is thinking…'+(notice?' · '+notice:''));}
  function selectSides(){snap=null;labelCache=null;nearSide=settings.side==='random'?(seed&1?'dark':'light'):settings.side;farSide=nearSide==='light'?'dark':'light';nearColour=nearSide==='light'?1:-1;}
  function reset(fen){
    epoch++;stopWork();snap=null;pos=rules.fromFEN(fen);startFen=fen;moves=[];last=null;result=null;pendingFlag=0;lastOfferPly=-10;typedPromo=0;
    startedAt=Math.max(now(),startedAt+1);seed=hashSeed(Math.floor(startedAt),String(tableId));activeOptions={...settings};notice='';selectSides();buildIds();
    ai=createAI({level:settings.level,tier:host.tier??1,seed});clockLimit=settings.clock;clockView.near=clockView.far=clockLimit||null;clockAt=now();clockView.running=null;
  }
  function setOption(key,value){if(disposed)return false;const option=options.find(o=>o.key===key);if(!option||!option.values.some(v=>v[0]===value))return false;settings[key]=value;option.value=value;return true;}
  async function finish(reason,winner){
    if(result||disposed||!pos)return;
    updateClock(now());epoch++;stopWork();pendingFlag=0;clockView.running=null;snap=null;
    const outcome=winner==='draw'?'draw':winner===nearColour?'win':'lose';
    result={apiVersion:1,outcome,reason,reasonText:REASONS[reason],matingWord:reason==='checkmate'?{vi:'Chiếu hết!',en:'Checkmate!'}:null,moves:Math.ceil(moves.length/2),kingCell:{near:rules.cellOf(pos.kings[nearColour===1?0:1]),far:rules.cellOf(pos.kings[nearColour===1?1:0])}};
    discard();call('record',{game:'chess',outcome,key:'chess|'+startedAt+'|'+moves.length+'|'+reason});
    call('status',REASONS[reason][lang]);
    try{await host.result?.(result);}catch{/* A failed result effect cannot reopen a finished game. */}
  }
  async function finishTimeout(){if(!pendingFlag||!pos||result||disposed)return;const winner=pendingFlag===1?-nearColour:nearColour;await finish(rules.canMate(pos,winner)?'timeout':'timeout_insufficient',rules.canMate(pos,winner)?winner:'draw');}
  async function finishIfOver(){const state=rules.status(pos);if(state.over){await finish(state.reason,state.outcome==='draw'?'draw':state.outcome==='white'?1:-1);return true;}return false;}
  function preview(){if(pos||disposed)return;reset(rules.START_FEN);reconcile();}
  async function start(){if(disposed)return;started=true;reset(rules.START_FEN);reconcile();clockStart();save();turnStatus();armClock();if(pos.side!==nearColour)launchAI();}
  function canSelect(cell){return !disposed&&started&&!!pos&&!result&&!busy&&!aiPending&&!pendingFlag&&validCell(cell)&&pos.side===nearColour&&pos.board[rules.mailbox(cell)]*nearColour>0;}
  function targets(cell){
    if(!canSelect(cell))return [];
    const seen=new Set(),list=[];
    for(const m of rules.legalMoves(pos)){if(rules.moveFrom(m)!==cell)continue;const to=rules.moveTo(m);if(seen.has(to))continue;seen.add(to);list.push({apiVersion:1,to,capture:!!(m&rules.CAPTURE),captureCell:m&rules.CAPTURE?(m&rules.EP?to-pos.side*8:to):null});}
    return list;
  }
  function updateIds(m){const from=rules.moveFrom(m),to=rules.moveTo(m),side=pos.side;ids[to]=ids[from];ids[from]=null;if(m&rules.EP)ids[to-side*8]=null;if(m&rules.CASTLE){const rookFrom=to>from?from+3:from-4,rookTo=to>from?from+1:from-1;ids[rookTo]=ids[rookFrom];ids[rookFrom]=null;}}
  async function apply(m,token){
    if(disposed||result||token!==epoch)return false;
    updateClock(now());if(pendingFlag){await finishTimeout();return false;}
    const from=rules.moveFrom(m),to=rules.moveTo(m),pieceId=ids[from],capCell=m&rules.EP?to-pos.side*8:to;
    const capture=m&rules.CAPTURE?{pieceId:ids[capCell],cell:capCell}:null,also=[];
    if(m&rules.CASTLE){const rookFrom=to>from?from+3:from-4;also.push({pieceId:ids[rookFrom],from:rookFrom,to:to>from?from+1:from-1,delayMs:120});}
    const announcement=rules.spoken(pos,m,lang);updateIds(m);rules.make(pos,m);snap=null;moves.push(rules.uci(m));
    if(pos.ply>=640){const keep=Math.min(pos.halfmove,pos.ply);pos.historyLo.copyWithin(0,pos.ply-keep,pos.ply+1);pos.historyHi.copyWithin(0,pos.ply-keep,pos.ply+1);pos.ply=keep;}last={from,to};clockView.running=null;
    const event={apiVersion:1,pieceId,from,to,capture,also,promote:rules.promotion(m)?rules.KINDS[rules.promotion(m)]:null,check:rules.checkInfo(pos,to)};
    save(); // Journal before an asynchronous effect too: leaving during a slide is safe.
    try{await host.animateMove?.(event);}catch{if(token===epoch&&!disposed)reconcile();}
    if(disposed||token!==epoch)return false;
    call('announce',announcement);turnStatus();save();
    if(await finishIfOver())return true;
    if(token!==epoch||disposed)return false;
    clockStart();armClock();return true;
  }
  function launchAI(){if(disposed||result||aiPending||!pos||pos.side===nearColour)return;aiPending=true;const token=epoch;setThinking(true);const since=now();turnStatus();scheduleTask(()=>{void runAI(token,since);});}
  async function runAI(token,since){
    if(token!==epoch||disposed)return;
    let stuck=false;
    try{
      // A failed search never leaves the elder's turn hanging: fall back to a legal move.
      let answer=null;
      try{ai.reseed(hashSeed(seed,String(moves.length)));answer=await ai.search(pos,{level:activeOptions.level,tier:host.tier??1}).promise;}catch{answer=null;}
      if(answer?.cancelled||token!==epoch||disposed)return;
      await sleepThinking(since);if(token!==epoch||disposed)return;
      updateClock(now());if(pendingFlag){await finishTimeout();return;}
      // Search owns its own position; validate against the live generation too.
      const legal=rules.legalMoves(pos),chosen=answer&&legal.includes(answer.move)?answer.move:legal[0];
      notice='';if(chosen)await apply(chosen,token);else await finishIfOver();
    }catch{if(token===epoch&&!disposed){stuck=true;say('Ông cụ nghỉ một nhịp. Hãy thử ván mới.','The elder needs a moment. Please try a new game.');}}
    finally{if(token===epoch&&!disposed){aiPending=false;setThinking(false);if(!stuck)turnStatus();}}
  }
  async function move(from,to){
    updateClock(now());if(pendingFlag){await finishTimeout();return {ok:false,error:'timeout'};}
    // Host error vocabulary (Board host API v1): 'illegal_move' has its own player text.
    if(!canSelect(from)||!validCell(to))return {ok:false,error:'illegal_move'};
    const candidates=rules.legalMoves(pos).filter(m=>rules.moveFrom(m)===from&&rules.moveTo(m)===to);
    if(!candidates.length){call('error','illegal_move');return {ok:false,error:'illegal_move'};}
    const token=epoch;busy=true;let chosen=candidates[0],fallback=false;
    try{
      if(candidates.length>1){
        let kind;
        if(typedFrom===from&&typedTo===to&&typedPromo)kind=rules.KINDS[typedPromo];
        else if(host.pickPromotion){try{kind=await host.pickPromotion(to,PROMOTIONS);}catch{kind=null;}}
        else{kind='q';fallback=true;}
        typedPromo=0;
        if(token!==epoch||disposed||result)return {ok:false,error:'cancelled'};
        if(kind===null||!PROMOTIONS.some(x=>x.kind===kind))return {ok:false,error:'cancelled'};
        chosen=candidates.find(m=>rules.KINDS[rules.promotion(m)]===kind);
      }
      notice=fallback?text('Tốt tự phong Hậu.','Pawn automatically promoted to Queen.'):'';
      const ok=await apply(chosen,token);if(!ok)return {ok:false,error:result?.reason??'cancelled'};
      if(fallback&&!result)turnStatus();
      return {ok:true};
    }finally{if(token===epoch&&!disposed){busy=false;if(!result&&pos.side!==nearColour)launchAI();}}
  }
  function parseTyped(input){if(!pos||result||disposed)return null;const m=rules.parseMove(pos,input);if(!m)return null;typedFrom=rules.moveFrom(m);typedTo=rules.moveTo(m);typedPromo=rules.promotion(m);return {apiVersion:1,from:typedFrom,to:typedTo,...(typedPromo?{promo:rules.KINDS[typedPromo]}:{})};}
  async function resign(){if(!started||!pos||result||disposed)return;updateClock(now());if(pendingFlag)await finishTimeout();else await finish('resign',-nearColour);}
  async function offerDraw(){
    if(!started||!pos||result||disposed||busy||aiPending||pos.side!==nearColour||moves.length-lastOfferPly<10)return {accepted:false};
    updateClock(now());if(pendingFlag){await finishTimeout();return {accepted:false};}
    lastOfferPly=moves.length;busy=true;setThinking(true);const token=epoch,since=now();
    // The elder's deliberation, including a draw decision, uses the elder's time.
    if(clockLimit){clockView.running='far';clockAt=since;}
    try{
      const answer=await ai.search(pos,{level:2,depth:2,random:false}).promise;
      if(answer.cancelled||token!==epoch||disposed)return {accepted:false};
      await sleepThinking(since);if(token!==epoch||disposed)return {accepted:false};
      updateClock(now());if(pendingFlag){await finishTimeout();return {accepted:false};}
      const score=answer.score*(pos.side===-nearColour?1:-1),accepted=acceptsDraw(score,moves.length);
      if(accepted){try{host.sound?.play?.('draw',{});}catch{/* Optional audio. */}await finish('agreed','draw');}
      else say('Ông cụ: Chưa đâu, đánh tiếp đã.','Elder: Not yet. Let’s keep playing.');
      return {accepted};
    }finally{if(token===epoch&&!disposed){updateClock(now());busy=false;setThinking(false);clockStart();save();}}
  }
  async function qaLoad(data){
    if(disposed||typeof data?.fen!=='string')return false;
    try{rules.fromFEN(data.fen);}catch{return false;}
    started=true;reset(data.fen);reconcile();if(await finishIfOver())return true;clockStart();save();turnStatus();armClock();if(pos.side!==nearColour)launchAI();return true;
  }
  async function resume(){
    if(disposed)return false;
    let saved;try{saved=host.store?.get('chess');}catch{preview();return false;}
    if(!saved){preview();return false;}
    try{
      if(saved.v!==1||!validateOptions(saved.options)||!Array.isArray(saved.moves)||saved.moves.length>600||!Number.isFinite(saved.startedAt)||saved.startedAt<0||!Number.isInteger(saved.seed)||saved.seed<0||saved.seed>0xffffffff||typeof saved.startFen!=='string')throw new Error('Invalid save');
      if(saved.lastOfferPly!==undefined && (!Number.isInteger(saved.lastOfferPly)||saved.lastOfferPly < -10||saved.lastOfferPly>saved.moves.length))throw new Error('Invalid draw cooldown');
      const cp=saved.clocks;
      if(!cp||!Number.isFinite(cp.at)||!['near','far'].every(k=>saved.options.clock?Number.isFinite(cp[k])&&cp[k]>0&&cp[k]<=saved.options.clock:cp[k]===null))throw new Error('Invalid clocks');
      const replay=rules.fromFEN(saved.startFen);
      for(const text of saved.moves){if(typeof text!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(text)||rules.status(replay).over)throw new Error('Invalid replay');const m=rules.parseMove(replay,text);if(!m)throw new Error('Illegal replay');rules.make(replay,m);}
      if(rules.status(replay).over)throw new Error('Finished replay');
      epoch++;stopWork();settings.level=saved.options.level;settings.clock=saved.options.clock;settings.side=saved.options.side;activeOptions={...settings};notice='';for(const option of options)option.value=settings[option.key];
      pos=rules.fromFEN(saved.startFen);startFen=saved.startFen;startedAt=saved.startedAt;seed=saved.seed;selectSides();buildIds();moves=[];last=null;result=null;pendingFlag=0;lastOfferPly=saved.lastOfferPly??-10;typedPromo=0;
      for(const text of saved.moves){const m=rules.parseMove(pos,text);updateIds(m);rules.make(pos,m);moves.push(text);last={from:rules.moveFrom(m),to:rules.moveTo(m)};}
      snap=null;started=true;
      clockLimit=settings.clock;clockView.near=cp.near;clockView.far=cp.far;clockAt=now();ai=createAI({level:settings.level,tier:host.tier??1,seed});
      reconcile();clockStart();turnStatus();armClock();if(pos.side!==nearColour)launchAI();return true;
    }catch{discard();preview();return false;}
  }
  function dispose(){if(disposed)return;save();disposed=true;epoch++;stopWork();clockView.running=null;pieceSet.dispose();}
  return {apiVersion:1,id:'chess',grid,pieceSet,get nearSide(){return nearSide;},get farSide(){return farSide;},get labels(){return labelCache||(labelCache=labels());},options,setOption,start,resume,snapshot,canSelect,targets,move,resign,clocks,parseTyped,offerDraw,qaLoad,tick,dispose};
}
