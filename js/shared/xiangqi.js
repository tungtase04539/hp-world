// Original Xiangqi engine. Coordinates: black palace at rows 0–2, red at 7–9.
export const PIECES = {k:'Tướng',a:'Sĩ',e:'Tượng',r:'Xe',c:'Pháo',h:'Mã',p:'Tốt'};
export const GLYPHS = {k:'將',a:'士',e:'象',r:'車',c:'砲',h:'馬',p:'卒',K:'帥',A:'仕',E:'相',R:'俥',C:'炮',H:'傌',P:'兵'};
export const side = p => p ? (p === p.toUpperCase() ? 'red' : 'black') : null;
export const other = s => s === 'red' ? 'black' : 'red';
export function initialBoard() {
  return ['rheakaehr','.........','.c.....c.','p.p.p.p.p','.........','.........','P.P.P.P.P','.C.....C.','.........','RHEAKAEHR'].join('').split('').map(p=>p==='.'?null:p);
}
const inside = n => Number.isInteger(n) && n>=0 && n<90;
function pseudo(b,from,to) {
  if(!inside(from)||!inside(to)||from===to||!b[from]||side(b[from])===side(b[to]))return false;
  const p=b[from].toLowerCase(),s=side(b[from]),x=from%9,y=Math.floor(from/9),u=to%9,v=Math.floor(to/9),dx=u-x,dy=v-y,ax=Math.abs(dx),ay=Math.abs(dy);
  const palace = u>=3&&u<=5&&(s==='red'?v>=7:v<=2);
  let screens=0;
  if(dx===0||dy===0){const step=dx===0?Math.sign(dy)*9:Math.sign(dx);for(let n=from+step;n!==to;n+=step)if(b[n])screens++;}
  switch(p){
    case 'k': return (b[to]?.toLowerCase()==='k'&&dx===0&&screens===0)||(palace&&ax+ay===1);
    case 'a': return palace&&ax===1&&ay===1;
    case 'e': return ax===2&&ay===2&&(s==='red'?v>=5:v<=4)&&!b[(y+dy/2)*9+x+dx/2];
    case 'r': return (dx===0||dy===0)&&screens===0;
    case 'c': return (dx===0||dy===0)&&screens===(b[to]?1:0);
    case 'h': return ax*ay===2&&!b[ay===2?(y+Math.sign(dy))*9+x:y*9+x+Math.sign(dx)];
    case 'p': return (dx===0&&dy===(s==='red'?-1:1))||((s==='red'?y<=4:y>=5)&&ay===0&&ax===1);
    default:return false;
  }
}
export function inCheck(b,s) {
  const king=b.indexOf(s==='red'?'K':'k');if(king<0)return true;
  return b.some((p,i)=>p&&side(p)!==s&&pseudo(b,i,king));
}
export function legalMove(b,from,to,s) {
  if(!Array.isArray(b)||b.length!==90||side(b[from])!==s||!pseudo(b,from,to))return false;
  const next=b.slice();next[to]=next[from];next[from]=null;return !inCheck(next,s);
}
export function moves(b,s) {
  const result=[];for(let f=0;f<90;f++)if(side(b[f])===s)for(let t=0;t<90;t++)if(legalMove(b,f,t,s))result.push([f,t]);return result;
}
export function newGame(clock=0,now=0) {return {board:initialBoard(),turn:'red',winner:null,reason:null,ply:0,quiet:0,history:[],checks:[],last:null,moveLog:[],clock:[clock,clock],at:now};}
// Same Vietnamese notation as the approved Board.dc.html. No presentation state
// is trusted by the authority; these fields describe an already validated move.
export function notation(piece,s,from,to) {
  const t=piece.toLowerCase(),num=f=>s==='red'?9-f:f+1;
  const ff=from%9,fr=Math.floor(from/9),tf=to%9,tr=Math.floor(to/9);
  const direction=(s==='red'?tr<fr:tr>fr)?'tiến ':'thoái ';
  return PIECES[t]+' '+num(ff)+' '+(fr===tr?'bình '+num(tf):direction+('aeh'.includes(t)||ff!==tf?num(tf):Math.abs(tr-fr)));
}
export function expire(g,now) {
  if(g.winner||!g.clock.some(Boolean))return g;
  const i=g.turn==='red'?0:1, remaining=g.clock[i]-(now-g.at);
  if(remaining<=0){const clock=g.clock.slice();clock[i]=0;return {...g,clock,at:now,winner:other(g.turn),reason:'timeout'};}
  return g;
}
export function play(g,from,to,now=0) {
  const timed=expire(g,now);if(timed.winner)return timed;
  if(!legalMove(g.board,from,to,g.turn))throw new Error('illegal_move');
  const board=g.board.slice(),capture=board[to];board[to]=board[from];board[from]=null;
  const clock=g.clock.slice();if(clock.some(Boolean))clock[g.turn==='red'?0:1]-=Math.max(0,now-g.at);
  const turn=other(g.turn), key=board.map(p=>p||'.').join('')+turn,history=[...g.history,key].slice(-120),quiet=capture?0:g.quiet+1;
  const checks=[...(g.checks||[]),{side:g.turn,check:inCheck(board,turn)}].slice(-120);
  let winner=null,reason=null;
  if(!moves(board,turn).length){winner=g.turn;reason=inCheck(board,turn)?'checkmate':'stalemate';}
  else if(history.filter(k=>k===key).length>=3){
    const first=history.findIndex(k=>k===key),cycle=checks.slice(first+1),perpetual=['red','black'].filter(s=>{const own=cycle.filter(c=>c.side===s);return own.length>=2&&own.every(c=>c.check);});
    winner=perpetual.length===1?other(perpetual[0]):'draw';reason=perpetual.length===1?'perpetual_check':'repetition';
  }else if(quiet>=120){winner='draw';reason='quiet';}
  const move={ply:g.ply+1,from,to,piece:g.board[from],capture: capture||null,side:g.turn,text:notation(g.board[from],g.turn,from,to)};
  return {...g,board,turn,winner,reason,clock,at:now,ply:g.ply+1,quiet,history,checks,last:{from,to},moveLog:[...(g.moveLog||[]),move].slice(-240)};
}
const value={k:100000,r:900,c:450,h:400,e:200,a:200,p:100};
export function chooseMove(g,level=1) {
  const s=g.turn,options=moves(g.board,s);let best=null,score=-Infinity;
  for(const [f,t] of options){const b=g.board.slice(),gain=value[b[t]?.toLowerCase()]||0;b[t]=b[f];b[f]=null;
    let n=gain+(inCheck(b,other(s))?25:0);
    if(level>=2){let loss=0;for(const [a,z] of moves(b,other(s)))loss=Math.max(loss,value[b[z]?.toLowerCase()]||0);n-=loss;}
    if(level>=3)n+=b.reduce((sum,p,i)=>sum+(side(p)===s&&p?.toLowerCase()==='p'?(s==='red'?9-Math.floor(i/9):Math.floor(i/9))*4:0),0);
    if(n>score){score=n;best=[f,t];}
  }return best;
}
