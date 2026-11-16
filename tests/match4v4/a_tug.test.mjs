await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createTug,judgeTap,TUG,beatTime}=await import('../../js/shared/match4v4/tug.js');
const {seeded,normal}=await import('../../js/shared/match4v4/rng.js');
const {M4_IN:I,M4_EV:E,M4_PHASE:P}=await import('../../js/shared/match4v4/consts.js');
const humans=()=>Array.from({length:8},(_,i)=>({id:'p'+i}));
test('judge windows are inclusive at 80/180 ms and input is first-received per beat at Dồn without absolute gap',()=>{
  for(const [dt,value]of [[79,1],[80,1],[81,.6],[179,.6],[180,.6],[181,0]])for(const sign of [-1,1])assert.equal(judgeTap(dt*sign),value);
  for(const offsets of [[30,-30],[-170,170]]){
    const g=createTug({seats:humans(),rules:{periods:[700,700,700]}});
    assert.equal(g.input(0,I.TAP,0,0,1000+offsets[0]).accepted,true);
    assert.equal(g.input(0,I.TAP,0,0,1000).accepted,false);
    g.tick(1580);assert.equal(g.input(0,I.TAP,1,0,1700+offsets[1]).accepted,true);
    const js=g.drainEvents().filter(e=>e.vals[0]===E.JUDGE);assert.equal(js.length,2);assert.ok(js.every(e=>e.vals[2]===(offsets[0]===30?2:1)));
  }
});
test('unity impulse, lag grace, brace recovery/max with explicit release, tired recovery and per-team schedules',()=>{
  const g=createTug({seats:humans(),rules:{line:100}});
  for(let i=0;i<4;i++)g.input(i,I.TAP,0,0,1000);
  g.tick(1200);assert.equal(g.inspect().marker,0,'beat not settled before transit grace');g.tick(1580);
  assert.ok(Math.abs(g.inspect().marker+.48)<1e-8);assert.ok(g.drainEvents().some(e=>e.vals[0]===E.UNITY));
  const b=createTug({seats:humans(),rules:{line:100}});b.input(0,I.BRACE,1,0,0);
  for(let k=0;k<5;k++)b.tick(1000+k*900+TUG.closeMs);
  assert.equal(b.inspect().players[0].streak,5);assert.equal(b.drainEvents().filter(e=>e.vals[0]===E.BRACE_MAX).length,1);
  b.input(0,I.BRACE,0,0,5500);b.tick(6080);assert.equal(b.inspect().players[0].streak,0);
  const p=createTug({seats:humans(),rules:{line:100}});
  assert.equal(p.input(0,I.PACE,2,0,100).accepted,true);assert.equal(p.input(4,I.PACE,0,0,100).accepted,true);
  const info=p.inspect();assert.ok(info.teams[0].next.at>=2100);assert.equal(info.teams[0].segments[1].period,700);assert.equal(info.teams[1].segments[1].period,1200);
  assert.equal(p.input(0,I.PACE,0,0,500).accepted,false);assert.equal(p.input(1,I.PACE,0,0,500).accepted,false);
  assert.ok(p.drainEvents().some(e=>e.vals[0]===E.PACE_NOTICE));
  for(let t=1000;t<40000;t+=100)p.tick(t);
  assert.equal(p.inspect().players[0].tired,true);assert.equal(p.inspect().players[0].stamina,0);
  p.input(0,I.BRACE,1,0,40000);for(let t=40000;t<42500;t+=100)p.tick(t);
  assert.ok(p.inspect().players[0].stamina>0);
});
test('timeout ties are seeded, best-of-three rests 10 s and caller rotates among humans',()=>{
  const outcomes=[];for(const seed of [1,1,2]){
    const g=createTug({seed,seats:humans(),rules:{roundMs:2000}});
    g.tick(2580);assert.equal(g.phase(),P.PAUSED);const winner=g.inspect().score.indexOf(1);outcomes.push(winner);
    g.tick(12579);assert.equal(g.inspect().round,1);g.tick(12580);assert.equal(g.inspect().round,2);
    assert.equal(g.inspect().teams[0].caller,1);assert.equal(g.inspect().teams[1].caller,5);
  }assert.equal(outcomes[0],outcomes[1]);
});
test('the fourth held beat removes no impulse, identically for red and blue',()=>{
  const markers=[];
  for(const defender of [0,1]){
    const g=createTug({seats:humans(),rules:{line:100}}),attacker=1-defender;
    for(let i=defender*4;i<defender*4+4;i++)g.input(i,I.BRACE,1,0,0);
    for(let k=0;k<4;k++){
      for(let i=attacker*4;i<attacker*4+4;i++)g.input(i,I.TAP,k,0,1000+k*900);
      g.tick(1000+k*900+TUG.closeMs);
    }
    markers.push(Math.abs(g.inspect().marker));
  }
  for(const marker of markers)assert.ok(Math.abs(marker-1.2)<1e-8);
});
test('announced pace and segment become current at the beat boundary before that beat is closed',()=>{
  const g=createTug({seats:humans(),rules:{line:100}});
  g.input(0,I.PACE,2,0,100);const boundary=g.inspect().teams[0].next.at;
  g.tick(boundary-1);assert.equal(g.snapshot()[5],1);assert.equal(g.snapshot()[7],2);
  g.tick(boundary);const s=g.snapshot();assert.equal(s[5],2);assert.equal(s[7],-1);
  assert.equal(s[11]>>>0,boundary);assert.equal(g.inspect().teams[0].pace,2);
});
test('a disconnected caller passes to a connected human; NPC calls only while no teammate is human',()=>{
  const seats=Array(8).fill(null);seats[0]={id:'a'};seats[1]={id:'b'};
  const g=createTug({seats});g.drainEvents();g.toNpc(0);
  assert.equal(g.inspect().teams[0].caller,1);
  assert.ok(g.drainEvents().some(e=>e.vals[0]===E.CALLER&&e.vals[1]===1));
  g.toNpc(1);g.toHuman(0);assert.equal(g.inspect().teams[0].caller,0);
});
function simulate(seed,types,strategy=false){
  const random=seeded(seed),seats=types.map((v,i)=>v?{id:'h'+i}:null),g=createTug({seed,seats}),sent=Array(8).fill(-1),rounds=[];
  let prevRound=1,roundAt=0;
  for(let now=0;now<260000&&!g.result();now+=100){
    const s=g.inspect();
    if(s.round!==prevRound){sent.fill(-1);prevRound=s.round;roundAt=s.roundAt;}
    if(s.phase===P.LIVE){
      if(strategy){
        const caller=s.teams[0].caller,avg=s.players.slice(0,4).reduce((a,p)=>a+p.stamina,0)/4;
        g.input(caller,I.PACE,avg>40?2:0,0,now);
        for(let i=0;i<4;i++)if(types[i])g.input(i,I.BRACE,avg<20&&s.players[i].streak<3?1:0,0,now);
      }
      for(let i=0;i<8;i++)if(types[i]){
        const tm=s.teams[Math.floor(i/4)],k=tm.nextBeat,t=beatTime(tm,k);
        if(k!==sent[i]&&t<=now+200&&t<=s.endAt){sent[i]=k;g.input(i,I.TAP,k,0,t+normal(random,45));}
      }
    }
    g.tick(now);
    for(const e of g.drainEvents())if(e.vals[0]===E.ROUND_WIN)rounds.push({ms:now-roundAt,timeout:now-roundAt>=TUG.roundMs});
  }
  return {winner:g.result()?.winner,rounds};
}
const stats=rows=>{const times=rows.flatMap(r=>r.rounds.map(x=>x.ms)).sort((a,b)=>a-b);return {matches:rows.length,red:rows.filter(r=>r.winner===0).length/rows.length,medianS:times[times.length>>1]/1000,timeouts:rows.flatMap(r=>r.rounds).filter(r=>r.timeout).length/times.length};};
test('seeded balance R7: mixed/good/strategy and 2000 symmetric matches; NPC mirror informational',()=>{
  const mixed=stats(Array.from({length:300},(_,i)=>simulate(i+1,[1,1,0,0,0,0,0,0])));
  const good=stats(Array.from({length:300},(_,i)=>simulate(i+500,[1,1,1,1,0,0,0,0])));
  const mirror=stats(Array.from({length:2000},(_,i)=>simulate(i+1000,Array(8).fill(1))));
  const npc=stats(Array.from({length:100},(_,i)=>simulate(i+3000,Array(8).fill(0))));
  const strategy=stats(Array.from({length:300},(_,i)=>simulate(i+4000,Array(8).fill(1),true)));
  console.log('M4_BALANCE '+JSON.stringify({mixed,good,mirror,npc,strategy,step:TUG.step,drains:TUG.drains}));
  assert.ok(good.red>=.85);assert.ok(mirror.red>=.45&&mirror.red<=.55);
  assert.ok(mixed.medianS>=20&&mixed.medianS<=50);assert.ok(mixed.timeouts<=.35);
  assert.ok(strategy.red>=.6);
});
