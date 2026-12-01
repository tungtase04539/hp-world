// Ông cụ: original formula evaluation and a cooperative, main-thread search.
// No borrowed engine, piece-square table or opening book. No Worker: xiangqi is main-thread too.
import {fromFEN, toFEN, generateLegal, make, unmake, inCheck, insufficient, repetition,
  PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, CAPTURE, EP, promotion} from '../shared/chess_rules.js';
export const apiVersion = 1;
export const MATE = 30000;
const INF = 32000, TABLE_SIZE = 1 << 16, MAX_SEARCH = 64;
const VALUE = new Int16Array([0,100,320,330,500,900,0]);
const PHASE = new Int8Array([0,0,1,1,2,4,0]);
const N = new Int8Array([-33,-31,-18,-14,14,18,31,33]);
const B = new Int8Array([-17,-15,15,17]), R = new Int8Array([-16,-1,1,16]);
const D = new Int8Array([-17,-16,-15,-1,1,15,16,17]);
const pawns = new Int8Array(16);
export const LEVELS = Object.freeze([
  null,
  Object.freeze({depth:1, timeMs:150, label:{vi:'Làm quen',en:'Getting started'}}),
  Object.freeze({depth:2, timeMs:500, label:{vi:'Vừa sức',en:'A fair challenge'}}),
  Object.freeze({depth:4, timeMs:1500, label:{vi:'Chắc tay',en:'Steady hand'}})
]);
// Positive means good for the side to move. All positional terms are formulas.
export function evaluate(p) {
  pawns.fill(0); let phase=0, score=0, whiteB=0, blackB=0;
  for (let sq=0;sq<128;sq++) {
    if (sq & 0x88) { sq+=7; continue; }
    const v=p.board[sq], k=Math.abs(v); if (!v) continue;
    phase+=PHASE[k]; if (k===PAWN) pawns[(v>0?0:8)+(sq&7)]++;
    if (k===BISHOP) { if (v>0) whiteB++; else blackB++; }
  }
  const middle=Math.min(24,phase)/24;
  for (let sq=0;sq<128;sq++) {
    if (sq & 0x88) { sq+=7; continue; }
    const v=p.board[sq]; if (!v) continue;
    const side=v>0?1:-1, k=Math.abs(v), f=sq&7, rank=side===1?sq>>4:7-(sq>>4), offset=side===1?0:8;
    const centre=7-Math.abs(f-3.5)-Math.abs((sq>>4)-3.5), fileCentre=3.5-Math.abs(f-3.5);
    let value=VALUE[k];
    if (k===PAWN) {
      value+=8*(rank-1)+fileCentre*(3+rank*1.5);
      if (pawns[offset+f]>1) value-=14*(pawns[offset+f]-1)/pawns[offset+f];
      if ((f===0 || !pawns[offset+f-1]) && (f===7 || !pawns[offset+f+1])) value-=12;
      // A passed pawn is more valuable the closer it gets to promotion.
      let passed=true;
      for (let r= (sq>>4)+side; r>=0 && r<8 && passed; r+=side) for (let file=Math.max(0,f-1);file<=Math.min(7,f+1);file++) if (p.board[r*16+file]===-side) passed=false;
      if (passed) value+=rank*rank*2*(1-middle*.6);
    } else if (k===KING) {
      let shelter=0;
      for (let df=-1;df<=1;df++) { const at=sq+side*16+df; if (!(at&0x88) && p.board[at]===side) shelter++; }
      const safe=shelter*15-rank*12+(f<=2 || f>=6?16:0);
      value+=middle*safe+(1-middle)*centre*18;
    } else {
      value+=centre*(k===KNIGHT?14:k===BISHOP?7:k===QUEEN?3:0);
      const dirs=k===KNIGHT?N:k===BISHOP?B:k===ROOK?R:D;
      let mobility=0;
      for (let i=0;i<dirs.length;i++) {
        let at=sq+dirs[i];
        while (!(at&0x88)) { if (p.board[at]*side>0) break; mobility++; if (p.board[at] || k===KNIGHT) break; at+=dirs[i]; }
      }
      value+=mobility*(k===KNIGHT?3:k===BISHOP?2:1);
      if (k===ROOK) { if (!pawns[offset+f]) value+=pawns[(8-offset)+f]?12:22; if (rank===6) value+=24; }
    }
    score+=side*value;
  }
  if (whiteB>=2) score+=28; if (blackB>=2) score-=28;
  return Math.round(score*p.side);
}
let channel=null;
const queue=[];
export function scheduleTask(fn) {
  if (typeof setImmediate==='function') { setImmediate(fn); return; }
  if (typeof MessageChannel!=='undefined') {
    if (!channel) { channel=new MessageChannel(); channel.port1.onmessage=()=>{ const next=queue.shift(); next?.(); }; }
    queue.push(fn); channel.port2.postMessage(0);
  } else setTimeout(fn,0);
}
// Copy every field of a position into an existing one: typed arrays in place, the
// per-ply move buffers are scratch and left as they are. No allocation.
function copyInto(target, source) {
  for (const key in source) {
    const value=source[key];
    if (key==='buffers') continue;
    if (ArrayBuffer.isView(value)) target[key].set(value); else target[key]=value;
  }
  return target;
}
function copyPosition(source) {
  const p=fromFEN(toFEN(source));
  return copyInto(p, source);
}
export function createAI({seed=0x48503344, tier=2, level=2, now=()=>performance.now(), schedule=scheduleTask}={}) {
  let rng=seed>>>0 || 1, active=null;
  // One reusable search position per AI (~0.8 MB of per-ply buffers). A search that
  // starts while the previous one is still unwinding gets a fresh copy instead.
  let scratch=null, scratchBusy=false;
  function acquire(source) {
    if (scratchBusy) return {p:copyPosition(source), own:false};
    scratchBusy=true;
    try { scratch=scratch ? copyInto(scratch, source) : copyPosition(source); }
    catch (error) { scratchBusy=false; throw error; }
    return {p:scratch, own:true};
  }
  const lo=new Uint32Array(TABLE_SIZE), hi=new Uint32Array(TABLE_SIZE), ttMove=new Int32Array(TABLE_SIZE);
  const ttValue=new Int32Array(TABLE_SIZE), ttDepth=new Int8Array(TABLE_SIZE), ttFlag=new Uint8Array(TABLE_SIZE), ttHalf=new Uint16Array(TABLE_SIZE);
  const killers=new Int32Array(MAX_SEARCH*2), order=Array.from({length:MAX_SEARCH},()=>new Int32Array(256));
  function random() { rng^=rng<<13; rng^=rng>>>17; rng^=rng<<5; return (rng>>>0)/4294967296; }
  function search(source, config={}) {
    active?.cancel();
    const lease=acquire(source), p=lease.p, rootPly=p.ply, selectedLevel=config.level??level, low=(config.tier??tier)<=1;
    const preset=LEVELS[selectedLevel]||LEVELS[2];
    const maxDepth=Math.min(preset.depth,config.depth??preset.depth);
    const timeCap=Math.min(selectedLevel===3 && low?1000:preset.timeMs,config.timeMs??Infinity);
    const nodeCap=Math.min(low?80000:150000,config.nodeLimit??Infinity);
    const sliceMs=Math.min(6,Math.max(.25,config.sliceMs??3));
    const roots=new Int32Array(256), scores=new Int32Array(256), completedScores=new Int32Array(256);
    // Include the reversible history in TT verification. A position reached with
    // different repetition counts must not borrow another line's draw score.
    const historyLo=new Uint32Array(MAX_SEARCH), historyHi=new Uint32Array(MAX_SEARCH);
    for(let i=Math.max(0,p.ply-p.halfmove);i<=p.ply;i++) { historyLo[0]^=p.historyLo[i]; historyHi[0]^=p.historyHi[i]; }
    let rootCount=generateLegal(p); roots.set(p.buffers[p.ply].subarray(0,rootCount));
    let partialMove=0, partialScore=-INF;
    let nodes=0, completed=0, bestMove=roots[0]||0, bestScore=0, done=false, cancelled=false, settled=false, started=false, start=0;
    const slices=[]; let resolvePromise;
    const promise=new Promise(resolve=>{resolvePromise=resolve;});
    function countHistory(ply) {
      historyLo[ply]=p.halfmove ? historyLo[ply-1]^p.keyLo : p.keyLo;
      historyHi[ply]=p.halfmove ? historyHi[ply-1]^p.keyHi : p.keyHi;
    }
    function sortMoves(n, ply, hashMove) {
      const moves=p.buffers[p.ply], weights=order[ply];
      for(let i=0;i<n;i++) {
        const m=moves[i], victim=m&EP?PAWN:Math.abs(p.board[(m>>>7)&127]), attacker=Math.abs(p.board[m&127]);
        weights[i]=m===hashMove?1000000:(m&CAPTURE?10000+VALUE[victim]*16-VALUE[attacker]:m===killers[ply*2]?8000:m===killers[ply*2+1]?7000:0)+VALUE[promotion(m)];
      }
      for(let i=1;i<n;i++) { const move=moves[i], weight=weights[i]; let j=i-1; while(j>=0 && weights[j]<weight) { moves[j+1]=moves[j]; weights[j+1]=weights[j]; j--; } moves[j+1]=move; weights[j+1]=weight; }
    }
    function* visit(depth, alpha, beta, ply, qply) {
      nodes++; yield 0;
      const check=inCheck(p);
      if(ply>=MAX_SEARCH-2) return evaluate(p);
      // Draws are tested after mate/stalemate. This also handles a mating 100th halfmove.
      const n=generateLegal(p,depth<=0 && !check), moves=p.buffers[p.ply];
      if(!n) {
        if(check) return -MATE+ply;
        if(depth>0 || !generateLegal(p)) return 0;
      }
      if(p.halfmove>=100 || repetition(p) || insufficient(p)) return 0;
      const quiescent=depth<=0, originalAlpha=alpha;
      const keyLo=(p.keyLo^((historyLo[ply]<<7)|(historyLo[ply]>>>25)))>>>0, keyHi=(p.keyHi^((historyHi[ply]<<11)|(historyHi[ply]>>>21)))>>>0;
      const index=p.keyLo&(TABLE_SIZE-1);
      let hashMove=0;
      if(!quiescent && ttFlag[index] && lo[index]===keyLo && hi[index]===keyHi && ttHalf[index]===p.halfmove) {
        hashMove=ttMove[index];
        if(ttDepth[index]>=depth) {
          let value=ttValue[index]; if(value>MATE-100) value-=ply; else if(value<-MATE+100) value+=ply;
          if(ttFlag[index]===1 || (ttFlag[index]===2 && value>=beta) || (ttFlag[index]===3 && value<=alpha)) return value;
        }
      }
      let value=-INF, chosen=0;
      if(quiescent && !check) {
        value=evaluate(p);
        if(value>=beta || qply>=6) return value;
        if(value>alpha) alpha=value;
      }
      // generateLegal used to distinguish stalemate overwrote the capture buffer;
      // n=0 means there are no tactical candidates, so no iteration in that case.
      sortMoves(n,ply,hashMove);
      for(let i=0;i<n;i++) {
        const m=moves[i]; make(p,m); countHistory(ply+1);
        let child;
        try { child=-(yield* visit(depth-1,-beta,-alpha,ply+1,quiescent?qply+1:0)); }
        finally { unmake(p); }
        if(child>value) { value=child; chosen=m; }
        if(child>alpha) alpha=child;
        if(alpha>=beta) {
          if(!(m&CAPTURE) && killers[ply*2]!==m) { killers[ply*2+1]=killers[ply*2]; killers[ply*2]=m; }
          break;
        }
      }
      if(!quiescent) {
        lo[index]=keyLo; hi[index]=keyHi; ttHalf[index]=p.halfmove; ttMove[index]=chosen; ttDepth[index]=depth;
        ttValue[index]=value>MATE-100?value+ply:value<-MATE+100?value-ply:value;
        ttFlag[index]=value<=originalAlpha?3:value>=beta?2:1;
      }
      return value;
    }
    function* run() {
      rootCount=generateLegal(p); roots.set(p.buffers[p.ply].subarray(0,rootCount));
      bestMove=roots[0]||0; bestScore=evaluate(p);
      if(!rootCount) { bestScore=inCheck(p)?-MATE:0; return; }
      // A complete root mate scan precedes relaxed selection at every level.
      for(let i=0;i<rootCount;i++) {
        nodes++; if((i&3)===3) yield 0;
        const m=roots[i]; make(p,m); let mate;
        try { mate=inCheck(p) && generateLegal(p)===0; if(!mate) scores[i]=-evaluate(p); } finally { unmake(p); }
        if(mate) { bestMove=m; bestScore=MATE-1; completed=1; return; }
      }
      // Slow devices may hit the time cap before depth 1 completes. Order the roots by a
      // one-ply static score so that fallback (and the partial depth-1 best) is a sensible move,
      // never simply the first generated move.
      for(let i=1;i<rootCount;i++) { const m=roots[i], s=scores[i]; let j=i-1; while(j>=0 && scores[j]<s) { roots[j+1]=roots[j]; scores[j+1]=scores[j]; j--; } roots[j+1]=m; scores[j+1]=s; }
      bestMove=roots[0]; partialMove=roots[0]; partialScore=-INF;
      for(let depth=1;depth<=maxDepth;depth++) {
        let iterationBest=-INF, iterationMove=bestMove;
        for(let i=0;i<rootCount;i++) {
          const m=roots[i]; make(p,m); countHistory(1); let value;
          try { value=-(yield* visit(depth-1,-INF,selectedLevel===3 && i>0?-iterationBest:INF,1,0)); }
          finally { unmake(p); }
          scores[i]=value; if(value>iterationBest) { iterationBest=value; iterationMove=m; }
          if(depth===1 && value>partialScore) { partialScore=value; partialMove=m; }
        }
        completed=depth; bestScore=iterationBest; bestMove=iterationMove; completedScores.set(scores);
        if(iterationBest>MATE-100) break;
        // Root ordering from the previous completed iteration. Keep scores paired.
        if(depth<maxDepth) for(let i=1;i<rootCount;i++) { const m=roots[i], s=scores[i]; let j=i-1; while(j>=0 && scores[j]<s) { roots[j+1]=roots[j]; scores[j+1]=scores[j]; completedScores[j+1]=completedScores[j]; j--; } roots[j+1]=m; scores[j+1]=s; completedScores[j+1]=s; }
      }
      if(completed && bestScore<MATE-100 && config.random!==false && selectedLevel<3) {
        const window=selectedLevel===1?(random()<1/6?250:120):25;
        let sum=0;
        for(let i=0;i<rootCount;i++) if(bestScore-completedScores[i]<=window) sum+=selectedLevel===1?1+(window-bestScore+completedScores[i])/40:1;
        let pick=random()*sum;
        for(let i=0;i<rootCount;i++) if(bestScore-completedScores[i]<=window) { pick-=selectedLevel===1?1+(window-bestScore+completedScores[i])/40:1; if(pick<=0) { bestMove=roots[i]; break; } }
      }
    }
    const iterator=run();
    // Always settles the promise, even after an internal error, so the caller's turn can
    // never hang. `failed` tells the caller to fall back to its own legal move.
    let failed=false;
    function finish() {
      if(settled) return; settled=true;
      try { iterator.return(); } catch { failed=true; }
      const balanced=p.ply===rootPly;
      if(!balanced) failed=true;
      // An unbalanced scratch position is never reused.
      if(lease.own) { if(!balanced) scratch=null; scratchBusy=false; }
      if(!completed && partialMove) bestMove=partialMove;
      if(active===task) active=null;
      let elapsedMs=0; try { elapsedMs=now()-start; } catch { failed=true; }
      resolvePromise({apiVersion:1, move:cancelled||failed?null:(bestMove||null), score:bestScore, depth:completed, nodes,
        elapsedMs, slices, cancelled, failed, timeCap, nodeCap});
    }
    function pump() {
      if(settled) return;
      try {
        if(!started) { start=now(); started=true; }
        if(cancelled) { finish(); return; }
        const sliceStart=now();
        while(!done && !cancelled && nodes<nodeCap && now()-start<timeCap && now()-sliceStart<sliceMs) done=iterator.next().done;
        slices.push(now()-sliceStart);
        if(done || cancelled || nodes>=nodeCap || now()-start>=timeCap) { finish(); return; }
        // Avoid another scheduling gap when less than one slice remains.
        if(timeCap-(now()-start)<sliceMs) { finish(); return; }
      } catch { failed=true; finish(); return; }
      schedule(pump);
    }
    const task={apiVersion:1, promise, cancel(){cancelled=true;}};
    active=task; schedule(pump); return task;
  }
  return {apiVersion:1, search, reseed(value){rng=value>>>0 || 1;}, cancel(){active?.cancel();}, get seed(){return rng>>>0;}};
}
export function acceptsDraw(score, plies) { return score<=-150 || (plies>=80 && Math.abs(score)<=30); }
export async function assessDraw(ai, position, plies, elderSide=position.side) {
  const result=await ai.search(position,{level:2,depth:2,random:false}).promise;
  const score=result.score*(position.side===elderSide?1:-1);
  return {...result, score, accepted:!result.cancelled && acceptsDraw(score,plies)};
}
