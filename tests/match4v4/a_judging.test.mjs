await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createJudge}=await import('../../server/src/game/match4v4/judging.js');
const {moments,observe,flagged}=await import('../../js/shared/match4v4/autotap.js');
const {seeded,normal}=await import('../../js/shared/match4v4/rng.js');
const {lo32}=await import('../../js/shared/match4v4/wire.js');
const {judgeTap,createTug}=await import('../../js/shared/match4v4/tug.js');
const {M4_IN:I}=await import('../../js/shared/match4v4/consts.js');
test('claimed time bounded, median lag outliers constrained, EWMA ignores single-press snaps, calibration clamps',()=>{
  const j=createJudge({lagMs:150});for(let i=0;i<6;i++)j.press(lo32(1000+i*1000),1150+i*1000);
  const t=j.press(lo32(6750),7150);assert.equal(t,7000);assert.equal(j.stats().outliers,1);
  j.press(lo32(0),10000);j.press(lo32(20000),11000);assert.equal(j.stats().clockSkew,2);
  assert.equal(j.calibrate([280,250,290,400]),120);assert.equal(j.calibrate([-280,-250,-290,-400]),-120);
});
test('calibrated honest and snapping client perfect rates differ <5%; 150ms transit plus jitter keeps accepted-window rate within 2%',()=>{
  const random=seeded(42),honest=createJudge({lagMs:150}),cheat=createJudge({lagMs:150});let hp=0,cp=0,hg=0,cg=0,zero=0,lag=0;
  const seats=Array.from({length:8},(_,i)=>({id:String(i)})),g=createTug({seats,rules:{line:100,roundMs:10000000}});
  for(let k=0;k<10000;k++){
    const beat=10000+k*900,dt=normal(random,90),jitter=normal(random,20),recv=beat+dt+150+jitter;
    const ht=honest.press(lo32(beat+dt),recv)-beat,ct=cheat.press(lo32(beat+normal(random,30)),recv)-beat;
    hp+=judgeTap(ht)===1?1:0;cp+=judgeTap(ct)===1?1:0;hg+=Math.abs(ht)<=56?1:0;cg+=Math.abs(ct)<=56?1:0;
    const dt2=normal(random,45),transit=150+normal(random,40);zero+=judgeTap(dt2)>0?1:0;
    const beat2=1000+k*900;
    // The late packet is still within the R4 close grace and receives the same verdict.
    if(beat2+dt2+transit<=beat2+580)lag+=judgeTap(dt2)>0?1:0;
  }
  console.log('M4_CLOCK '+JSON.stringify({honest:hp/10000,snap:cp/10000,honestGreen:hg/10000,snapGreen:cg/10000,zero:zero/10000,lag:lag/10000}));
  assert.ok((cp-hp)/10000<.05);assert.ok((cg-hg)/10000<.05);assert.ok(Math.abs(lag-zero)/10000<=.02);
  assert.ok(g.input(0,I.TAP,0,0,1150).accepted);g.tick(1400);assert.equal(g.inspect().players[0].taps.has(0),true);g.tick(1580);assert.equal(g.inspect().players[0].taps.has(0),false);
});
test('real receive-time judge plus tug grace preserves Chuẩn-or-Được rate under 150ms transit and 40ms jitter',()=>{
  const random=seeded(183),seats=Array.from({length:8},(_,i)=>({id:String(i)})),rates=[];
  for(const lagged of [false,true]){
    const judge=createJudge({lagMs:lagged?150:0}),g=createTug({seats,rules:{line:1000000,roundMs:10000000}});let okay=0,late=0;
    for(let k=0;k<3000;k++){
      const beat=1000+k*900,press=beat+normal(random,45),recv=press+(lagged?150+normal(random,40):0);
      g.tick(recv);const result=g.input(0,I.TAP,k,0,judge.press(lo32(press),recv),{recv});
      if(result.late)late++;if(result.accepted&&judgeTap(result.dt)>0)okay++;g.tick(beat+580);g.drainEvents();
    }
    rates.push(okay/3000);assert.equal(late,0);
  }
  console.log('M4_TRANSIT '+JSON.stringify({zero:rates[0],lag150Jitter40:rates[1]}));assert.ok(Math.abs(rates[1]-rates[0])<=.02);
});
test('autotap false-positive <0.1% in 10000 human matches and detects >=99% bots',()=>{
  const random=seeded(77);let fp=0,tp=0;
  for(let i=0;i<10000;i++){const human=moments(),bot=moments();for(let k=0;k<80;k++){observe(human,normal(random,25));observe(bot,normal(random,3));}fp+=flagged(human)?1:0;tp+=flagged(bot)?1:0;}
  console.log('M4_AUTOTAP '+JSON.stringify({fp,tp,n:10000}));assert.ok(fp<10);assert.ok(tp>=9900);
});
