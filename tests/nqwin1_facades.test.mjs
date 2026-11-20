await import('./net/register.mjs');
const{default:test}=await import('node:test');
const{default:assert}=await import('node:assert/strict');
const{spawnSync}=await import('node:child_process');
const{fileURLToPath}=await import('node:url');
const{readFileSync}=await import('node:fs');
const{buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const{expectedOpenings,SURVEY}=await import('../tools/qa/nqwin/survey.mjs');
if(!process.env.NQWIN1_FACADE_CHILD){
 for(const tier of [1,3])test('NQWIN1 survey ledger T'+tier,()=>{const env={...process.env,HP_TIER:String(tier),NQWIN1_FACADE_CHILD:'1'};delete env.NODE_TEST_CONTEXT;const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);});
}else{
 // owner 20/11: D6 corridor section and central stair; preserve the frozen survey for every other block.
 const b=await buildTarget(),actual=b.info.campus.openings||[],expected=expectedOpenings().filter(o=>!(o.host==='D6'&&o.facade==='rear'&&o.bay===4)).map(o=>o.host==='D6'&&o.facade==='yard'&&o.row===0?{...o,type:'rect-glass'}:o.host==='D4'&&o.facade==='edge2'&&o.row===0&&[2,4,7].includes(o.bay)?{...o,type:'rect-door'}:o).concat(
   [0,1].flatMap(row=>[1,2,6,7].flatMap(bay=>['rect-door','rect-glass'].map(type=>({host:'D6',facade:row?'upper-corridor':'ground-corridor',row,bay,type})))),
   ['stair-rear','stair-landing'].map(facade=>({host:'D6',facade,row:0,bay:4,type:'rect-glass'})),
   [0,1].map(row=>({host:'J2',facade:'hall',row,bay:1,type:'arch-door'})),
   [{host:'D2',facade:'west-entry',row:0,bay:0,type:'rect-door'}]); // NQEND1 A+B: approved reachable office anchors + seven missing portals.
 test('every implemented facade has the survey type and bay count, without accidental extra screens',()=>{
  const key=o=>[o.host,o.facade,o.row,o.bay,o.type].join('/');assert.equal(expected.length,334);assert.deepEqual(actual.map(key).sort(),expected.map(key).sort());
  for(const o of actual){assert.ok(SURVEY.some(r=>r[0]===o.host));assert.ok(o.depth>=(o.facade==='stair-landing'?.16:.2));for(const suffix of ['frame','glass','backing','surround'])assert.ok(b.info.campus.features.find(f=>f.id===o.id+'_'+suffix)?.ranges.length);}
  for(const host of ['D5','D9','S2','S8','S9'])assert.equal(actual.filter(o=>o.host===host).length,0,'absent/ramp/stairwell is not silently remodelled');
 });
 test('40 original portals match their catalogue, with D6 moved to the owner-approved inner partition',()=>{
  const anchors=JSON.parse(readFileSync(new URL('../tools/qa/nqwin/entry_anchors.json',import.meta.url))),pending=['gym','P27','P26','P25','P24','A2-1','A2-2'];assert.equal(anchors.length,47);let n=0;
  const live=JSON.parse(readFileSync(new URL('../content/nq/entries.json',import.meta.url))).rooms;
  for(const a of anchors.filter(a=>['P6','P7','P8','P9'].includes(a.id))){const d=live.find(e=>e.id===a.id).door;assert.ok(Math.abs(Math.hypot(d.x-Number(a.x),d.z-Number(a.z))-2.2)<.002);a.x=d.x;a.z=d.z;}
  for(const a of anchors){if(pending.includes(a.id))continue;
   const matches=actual.filter(o=>o.door&&o.host===a.block&&o.row===Number(a.floor)-1).filter(o=>{const u=(o.u0+o.u1)/2;return Math.hypot(o.frame.a[0]+o.frame.u[0]*u-Number(a.x),o.frame.a[1]+o.frame.u[1]*u-Number(a.z))<.002;});
   assert.equal(matches.length,1,a.id+' unchanged anchor');const o=matches[0];assert.ok(Math.abs(o.floor+2.08-Number(a.y))<.002,a.id+' original floor');
   const door=o.leaves.filter(l=>l.turn===(o.facade==='veranda'?180:90));assert.equal(door.length,1); // INTEG2: veranda arch-doors are hooked fully open (180 degrees, flat in the reveal beside the doorway) so the camera near plane no longer cuts the leaf (NQCAM2 veranda walks); doors without side lights keep 90.
   assert.ok(o.clearWidth>=1.3,'NQWIN2 visual leaf keeps the existing collision throat');n++;
  }assert.equal(n,40);console.log('NQWIN1_ENTRY_ANCHORS matched=40 pending='+pending.join(','));
 });
}
