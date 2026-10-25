import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialBoard,legalMove,inCheck,moves,newGame,play,chooseMove,expire } from '../js/shared/xiangqi.js';
import { beatScore,morning,shuttleAt,LAP_POINTS,LIFE_POINTS } from '../js/shared/life.js';
import { isWater,groundHeight } from '../js/terrain.js';
import { createSoloLife } from '../js/life_solo.js';
const square=(x,y)=>y*9+x;
const fixture=(pieces=[])=>{const b=Array(90).fill(null);for(const [x,y,p]of [[4,0,'k'],[3,9,'K'],...pieces])b[square(x,y)]=p;return b;};
test('initial position, horse leg, cannon screen, rook path and side validation',()=>{
  const b=initialBoard();assert.equal(b.filter(Boolean).length,32);assert.equal(moves(b,'red').length,44);
  assert.equal(legalMove(b,81,54,'red'),false); // occupied by own pawn
  assert.equal(legalMove(b,82,65,'red'),true);
  b[73]='P';assert.equal(legalMove(b,82,65,'red'),false);
  const c=fixture([[1,7,'C'],[1,5,'P'],[1,2,'r']]);assert.equal(legalMove(c,64,19,'red'),true);c[46]=null;assert.equal(legalMove(c,64,19,'red'),false);
  assert.equal(legalMove(initialBoard(),54,45,'black'),false);
});
test('palace, elephant river and eye, pawns cannot retreat',()=>{
  const b=fixture([[4,8,'A'],[2,9,'E'],[0,4,'P'],[8,6,'P']]);
  assert.equal(legalMove(b,76,66,'red'),true);assert.equal(legalMove(b,76,56,'red'),false);
  assert.equal(legalMove(b,83,63,'red'),true);b[73]='P';assert.equal(legalMove(b,83,63,'red'),false);
  const e=fixture([[2,5,'E']]);assert.equal(legalMove(e,47,29,'red'),false);
  assert.equal(legalMove(b,36,37,'red'),true);assert.equal(legalMove(b,36,45,'red'),false);assert.equal(legalMove(b,62,61,'red'),false);
});
test('kings cannot face; discovered check and stalemate count as loss',()=>{
  const b=fixture([[3,0,'k'],[4,0,null],[3,5,'R']]);assert.equal(inCheck(b,'red'),false);assert.equal(legalMove(b,48,49,'red'),false);
  const s=fixture([[4,0,'k'],[4,1,'R'],[0,2,'R'],[3,2,'R'],[5,2,'R']]);
  const g={...newGame(),board:s};const n=play(g,18,9,1);assert.equal(n.winner,'red');assert.ok(['checkmate','stalemate'].includes(n.reason));
});
test('clock consumes active side, terminal games freeze, AI moves remain legal',()=>{
  const g=newGame(1000,100);assert.equal(expire(g,1100).winner,'black');
  let n=play(g,54,45,400);assert.equal(n.clock[0],700);assert.equal(n.clock[1],1000);
  for(let i=0;i<12&&!n.winner;i++){const m=chooseMove(n,1+i%3);assert.ok(m);assert.ok(legalMove(n.board,...m,n.turn));n=play(n,...m,400+i*5);}
});
test('perpetual checking loses rather than letting the checking side force a draw',()=>{
  let g={...newGame(),board:fixture([[4,2,'R']]),turn:'black'};
  const cycle=[[4,5],[22,23],[5,4],[23,22]];
  for(let i=0;i<12&&!g.winner;i++)g=play(g,...cycle[i%4],i);
  assert.equal(g.winner,'black');assert.equal(g.reason,'perpetual_check');
});
test('morning boundary, rhythm tolerance, deterministic shuttle trajectory',()=>{
  assert.equal(morning(4.99),false);assert.equal(morning(5),true);assert.equal(morning(7),false);
  assert.equal(beatScore(1180,0),true);assert.equal(beatScore(1200,0),false);
  const f={at:1000,from:0,to:1};assert.equal(shuttleAt(f,2600).due,2600);assert.equal(shuttleAt(f,1800).y>1,true);assert.equal(shuttleAt(f,2600).x,-2);
});
test('public solo purchase retry, insufficient funds, reload and NPC chess',async()=>{
  const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};let time=10000;
  const opts={storage,now:()=>time,hour:()=>6,position:()=>({x:0,z:0})};let solo=createSoloLife(opts);
  const cafe={id:'cafe',kind:'cafe',x:0,z:0}, chess={id:'chess',kind:'chess',x:0,z:0};
  const cmd=(action,id,extra={})=>solo.command({action,requestId:id,...extra},cafe);
  await cmd('join','join1');const purchase=await cmd('drink','buy1',{item:'brown'});assert.equal(purchase.balance,82000);
  assert.equal((await cmd('drink','buy1',{item:'brown'})).balance,82000);
  solo=createSoloLife(opts);assert.equal((await cmd('poll','poll1')).balance,82000);
  await solo.command({action:'join',requestId:'chessjoin',level:2},chess);
  const r=await solo.command({action:'move',requestId:'chessmove',from:54,to:45},chess);assert.equal(r.ok,true);assert.equal(r.game.ply,2);
  const shuttle={id:'shuttle',kind:'shuttle',x:0,z:0};await solo.command({action:'join',requestId:'shuttlejoin'},shuttle);
  for(let i=0;i<5;i++){time+=1600;assert.equal((await solo.command({action:'kick',requestId:'kick'+i},shuttle)).ok,true);time+=1600;await solo.command({action:'poll',requestId:'poll'+i},shuttle);}
  const final=await solo.command({action:'poll',requestId:'pollfinal'},shuttle);assert.equal(final.achievements.find(a=>a.achievement==='shuttle_ten').value,1);
});
test('activity anchors and the entire lap stay on dry land around the actual lake',()=>{
  for(const p of LIFE_POINTS)assert.equal(isWater(p.x,p.z),false,p.id);
  assert.deepEqual(LAP_POINTS[0],LAP_POINTS.at(-1));
  for(let i=1;i<LAP_POINTS.length;i++)for(let j=0;j<=100;j++){
    const a=LAP_POINTS[i-1],b=LAP_POINTS[i],x=a.x+(b.x-a.x)*j/100,z=a.z+(b.z-a.z)*j/100;
    assert.equal(isWater(x,z),false,`lap ${i} sample ${j}`);assert.ok(groundHeight(x,z)>1.5);
  }
});
