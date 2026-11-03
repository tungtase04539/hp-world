import {test} from 'node:test';import assert from 'node:assert/strict';
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../js/hobby/kite_sim.js';
import {KITE_WMIN} from '../js/shared/kite.js';
function flight(height=18,line=30){const s=launchKite(createKiteState());s.mode='flying';s.time=10;s.L=line;s.theta=Math.asin((height-1.43)/(.92*line));s.W=4;s.windSample=true;return s;}
test('G4: falling wind triggers prediction at 1.15 Wmin before the stall threshold',()=>{
 const s=flight();for(let i=0;i<360;i++){
   const ms=4-i/180;stepKite(s,1/60,ms,0,0);
   if(s.windWarning){assert.ok(s.W>KITE_WMIN);assert.ok(s.W<KITE_WMIN*1.15);assert.ok(s.windTrend<0);return;}
 }assert.fail('no predictive warning');
});
test('G4: predictive notice leaves >=3 s to touchdown in slow and sudden lulls, including low launches',t=>{
 for(const [height,line] of [[3,5],[10,20],[18,30]])for(const ramp of [false,true]){
  const s=flight(height,line),hand={x:0,y:1.43,z:0},wind={ms:4,dx:1,dz:0};let first=null,landed=null;
  for(let i=0;i<1200;i++){
    wind.ms=ramp?Math.max(1.2,4-i/180):1.2;stepKite(s,1/60,wind.ms,0,0);kitePosition(s,wind,hand);resolveKite(s,1/60,0,-Infinity);
    // Model the slowest 8 Hz HUD tick, including its phase relative to the wind crossing.
    if(i%8===7&&s.windWarning&&first===null)first=(i+1)/60;
    if(s.mode==='landed'){landed=(i+1)/60;break;}
  }
  t.diagnostic(JSON.stringify({height,line,ramp,warningAt:first,landedAt:landed,lead:landed-first}));
  assert.notEqual(first,null);assert.notEqual(landed,null);assert.ok(landed-first>=3);
 }
});
test('G4: reeling rescues the glide; the grace never delays an obstacle tangle',()=>{
 const s=flight(),wind={ms:1.2,dx:1,dz:0},hand={x:0,y:1.43,z:0};
 for(let i=0;i<120;i++)stepKite(s,1/60,1.2,0,0);assert.equal(s.mode,'falling');
 for(let i=0;i<180;i++)stepKite(s,1/60,1.2,0,-1);assert.equal(s.mode,'flying');assert.equal(s.windWarning,false);
 kitePosition(s,wind,hand);resolveKite(s,1/60,0,100);assert.equal(s.mode,'tangled');
});
