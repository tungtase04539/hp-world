await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {PK,autoOrder,validOrder,packOrder,unpackOrder,packAim,unpackAim,aimPoint,needleAt,needleZone,ringDelta,coverage,pointBox,outcomeAt,resolveKick,autoPick,maxPossible,winnerAfter,ballAt}=await import('../../js/shared/match4v4/penalty.js');
test('five-order constraints include every seat, exactly one repeats; auto puts humans first',()=>{
 const seats=[null,{id:1},null,{id:3},{id:4},null,{id:6},null];
 assert.deepEqual(autoOrder(seats),[1,3,0,2,1]);assert.deepEqual(autoOrder(seats,1),[0,2,1,3,0]);
 for(const row of [[0,1,2,3,0],[3,2,1,0,3]]){assert.ok(validOrder(row));assert.deepEqual(unpackOrder(packOrder(row)),row);}
 for(const row of [[0,1,2,3],[0,0,0,1,2],[0,1,2,3,4],[-1,0,1,2,3]])assert.equal(validOrder(row),false);
});
test('normalised aim spans the mouth plus 15% of its width outside EACH post and 15% above',()=>{
 assert.deepEqual(aimPoint(-1000,0),{x:-4.758,y:0});assert.ok(Math.abs(aimPoint(1000,1000).y-2.806)<1e-12);
 for(const ax of [-1000,0,1000])for(const ay of [0,501,1000])assert.deepEqual(unpackAim(packAim(ax,ay)),{ax,ay});
 for(const v of [-1,2001,2**31,NaN])assert.equal(unpackAim(v),null);
});
test('closed-form needle has inclusive green/yellow boundaries from SERVER press time',()=>{
 const t=10000;assert.equal(needleAt(t+1000,t),0);assert.equal(needleAt(t+1700,t),1);assert.equal(needleAt(t+2400,t),0);
 for(const dt of [1294,1350,1406])assert.equal(needleZone(t+dt,t),0,String(dt));
 assert.equal(needleZone(t+1293,t),1);assert.equal(needleZone(t+1407,t),1);
 assert.equal(needleZone(t+1504,t),1);assert.equal(needleZone(t+1505,t),2);
 for(let dt=1000;dt<2400;dt+=7)assert.equal(needleAt(t+dt,t),needleAt(t+dt+1400*10000,t));
});
test('ring covers horizontal neighbours at 149/150 ms inclusive; 151 covers only chosen box',()=>{
 for(const dt of [-151,-150,-149,149,150,151]){
  assert.equal(ringDelta(1500+dt,0),dt);
  assert.deepEqual(coverage(4,1500+dt,0),Math.abs(dt)<=150?[4,3,5]:[4]);
 }
 assert.deepEqual(coverage(0,500,0),[0,1]);assert.deepEqual(coverage(8,500,0),[8,7]);
 assert.deepEqual(coverage(9,500,0),[]);assert.equal(ringDelta(0,0),-500);
});
test('frame geometry prioritises ball-radius outside, then the 12cm post/bar band, then save boxes',()=>{
 const O=PK.outcome;
 assert.equal(outcomeAt({x:0,y:1}),O.GOAL);assert.equal(outcomeAt({x:0,y:1},[4]),O.SAVE);
 for(const x of [3.54,3.66,3.77,-3.54,-3.77])assert.equal(outcomeAt({x,y:1}),O.POST,String(x));
 assert.equal(outcomeAt({x:3.77001,y:1}),O.WIDE);assert.equal(outcomeAt({x:3.53999,y:1}),O.GOAL);
 for(const y of [2.32,2.44,2.55])assert.equal(outcomeAt({x:0,y}),O.BAR,String(y));
 assert.equal(outcomeAt({x:0,y:2.55001}),O.OVER);assert.equal(outcomeAt({x:0,y:2.31999}),O.GOAL);
 assert.equal(outcomeAt({x:0,y:-.11001}),O.WIDE);
 for(let row=0;row<3;row++)for(let col=0;col<3;col++)assert.equal(pointBox({x:(col-1)*2.44,y:(row+.5)*2.44/3}),row*3+col);
});
test('R20 early end accounts for unspent gold, and sudden death only ends after equal kicks',()=>{
 assert.equal(maxPossible(1,4,false),3);assert.equal(winnerAfter([3,1],[5,4],[true,false]),null);
 assert.equal(winnerAfter([3,1],[5,4],[true,true]),0);
 assert.equal(winnerAfter([5,4],[6,5],[true,true]),null);assert.equal(winnerAfter([5,4],[6,6],[true,true]),0);
 assert.equal(winnerAfter([5,5],[5,5],[false,false]),null);
 assert.equal(maxPossible(1,5,false),1,'gold cannot be spent without another regulation kick');
});
test('same seed/turn always produces the same error, timeout and NPC choice, independent of call order',()=>{
 const params={seed:284,turn:3,ax:400,ay:700,press:1350,box:3,dive:1500,turnStart:0,gold:true};
 const first=resolveKick(params);for(let i=0;i<20;i++){resolveKick({...params,seed:i});assert.deepEqual(resolveKick(params),first);}
 assert.notDeepEqual(resolveKick({...params,seed:285}),first);
 assert.deepEqual(autoPick(4,1,12345),autoPick(4,1,12345));assert.notDeepEqual(autoPick(4,1,0),autoPick(4,2,0));
 for(let i=0;i<100;i++){const p=autoPick(i,0,0);const a=aimPoint(p.ax,p.ay);assert.ok(Math.abs(a.x)<=PK.width*.35+.005);assert.ok(a.y>=PK.height*.15-.005&&a.y<=PK.height*.85+.005);}
});
test('ballAt is a stateless parabola from the mark to the revealed point, at .55/.70/.85s',()=>{
 for(let zone=0;zone<3;zone++){
  const k={p:{x:2,y:1.7},zone};assert.deepEqual(ballAt(k,0),{x:0,y:.11,z:11});
  const end=ballAt(k,PK.flight[zone]);assert.ok(Math.abs(end.x-2)<1e-10);assert.ok(Math.abs(end.y-1.7)<1e-10);assert.equal(end.z,0);
  const mid=ballAt(k,PK.flight[zone]/2);assert.ok(mid.y>(.11+1.7)/2);assert.deepEqual(ballAt(k,PK.flight[zone]/2),mid);
  assert.deepEqual(ballAt(k,100),end);assert.deepEqual(ballAt(k,-1),ballAt(k,0));
 }
});
test('R6 snapping claims gain <5 percentage points of actual needle green over honest presses',async()=>{
 const {createJudge}=await import('../../server/src/game/match4v4/judging.js'),{seeded,normal}=await import('../../js/shared/match4v4/rng.js');
 const r=seeded(733),honest=createJudge({lagMs:150}),cheat=createJudge({lagMs:150});let h=0,c=0;
 for(let i=0;i<10000;i++){const start=10000+i*15000,press=start+1350+normal(r,90),recv=press+150+normal(r,20);
  h+=needleZone(honest.press(press>>>0,recv),start)===0?1:0;c+=needleZone(cheat.press((start+1350+normal(r,30))>>>0,recv),start)===0?1:0;}
 console.log('PK_GREEN '+JSON.stringify({honest:h/10000,snap:c/10000,gain:(c-h)/10000}));assert.ok((c-h)/10000<.05);
});
