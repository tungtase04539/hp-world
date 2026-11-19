// Assemble and validate the final packaged-GPU receipts without changing any pose.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),assert=(await import('node:assert/strict')).default;
const {prepare}=await import('./audit.mjs'),{plan}=await prepare();
const shared='/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED',label=process.argv[2]??'closed',rows=[];
const distance=(w,p)=>{const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,t=Math.max(0,Math.min(1,((p.x-w.a.x)*dx+(p.z-w.a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-w.a.x-dx*t,p.z-w.a.z-dz*t);};
for(const tier of [3,1])for(const phase of ['day','night']){
 const dir=`HVTTURN2-${label}-${phase}-t${tier}`,receipt=JSON.parse(fs.readFileSync(`${shared}/${dir}/capture.json`));
 assert.equal(receipt.complete,true,dir);assert.deepEqual(receipt.errors,[],dir);
 const t=receipt.tiers[0];assert.equal(t.actualTier,tier);assert.match(t.renderer,/Metal/);assert.equal(t.probes.length,phase==='day'?39:26);
 let poses=0,fullSpeedImpacts=0;
 for(const p of t.probes){
  for(const f of p.frames){const s=plan.section(f.z);assert.ok(Number.isFinite(f.deckY)&&f.y>=f.deckY-.4&&f.z>=plan.barrier-.05,p.name+' lost deck');if(f.z< -970)assert.ok(s&&f.x>=s.left-.05&&f.x<=s.right+.05,p.name+' left envelope');poses++;}
  if(p.kind!=='foot'&&p.id!=='normal-turn')assert.ok(p.maxSpeed>=(p.kind==='car'?13.89:11.11)*.98,p.name+' did not reach top speed');
  if(p.kind!=='foot'&&['end','corner-east','corner-west','median-east','median-west','median-tip','outer-east','outer-west'].includes(p.id)){
   const max=p.kind==='car'?13.89:11.11,radius=p.kind==='car'?2.35:.8;
   const walls=plan.walls.filter(w=>p.id==='end'?w.kind==='end':p.id.startsWith('corner')?w.kind==='end'||w.kind==='outer'&&w.a.z<plan.barrier+8:p.id==='median-tip'?w.kind==='median-tip'&&w.a.z===plan.south:p.id.startsWith('median')?w.kind==='median':w.kind==='outer');
   let clearance=Infinity;for(const f of p.frames)if(Math.abs(f.speed)>=max*.98)for(const w of walls)if(Math.abs(f.y-w.a.y)<1.5)clearance=Math.min(clearance,distance(w,f)-w.half-radius);
   assert.ok(clearance<=max*.06,p.name+' must still have full speed within one 20 fps step of the guard');fullSpeedImpacts++;
  }
  if(p.kind!=='foot'&&p.id==='normal-turn'){assert.ok(p.end.x<-58,p.name+' must exit on west/return carriageway');assert.ok(Math.abs(Math.atan2(Math.sin(p.end.heading),Math.cos(p.end.heading)))<.15,p.name+' must face return');}
 }
 assert.equal(t.rescue.vehicle,'car');assert.equal(t.rescue.heading,0);assert.ok(t.rescue.after.y>9&&t.rescue.after.x<-55&&t.rescue.after.z>plan.turn&&t.rescue.after.z<plan.south);
 rows.push({tier,phase,dir,probes:t.probes.length,poses,fullSpeedImpacts,errors:receipt.errors.length,renderer:t.renderer});
}
const out='/Users/macstudio/hp-world-work/jobs-out/HVTTURN2/native-acceptance.json';fs.writeFileSync(out,JSON.stringify(rows,null,2));
const build=JSON.parse(fs.readFileSync(`E/dist-${label}/version.json`));
const cases=['curved-seam','fork-seam-east','end','corner-east','corner-west','outer-east','outer-west','median-east','median-west','median-tip','crossing','return-entry','normal-turn'];
let html=`<!doctype html><meta charset="utf-8"><title>HVTTURN2 — proof</title><style>body{max-width:1200px;margin:30px auto;font:16px system-ui;color:#183443;background:#eef3f5}a{color:#13588c}img{max-width:100%}section{padding:20px;background:white;margin:20px 0}table{border-collapse:collapse}td,th{padding:8px;border:1px solid #ccd5db}iframe{border:0;width:100%;height:480px}</style><h1>HVTTURN2 — safe bridge turnaround</h1><p>Packaged commit ${build.sha}; native Apple Metal via gpulock. Day 10:00; night 19:30. Tier 1 uses a touch/mobile viewport on the Mac, not physical phone hardware.</p><section><h2>Escape map</h2><p><a href="HVTTURN2-before.svg">First published baseline</a> · <a href="HVTTURN2-final-before.json">Comparable baseline trajectories</a> · <a href="HVTTURN2-closed-after-t3.json">Common physics, plain Node</a> · <a href="HVTTURN2-closed-after-t1.json">Common physics, preloaded Node</a></p><img width="550" src="HVTTURN2-final-before.svg"><img width="550" src="HVTTURN2-closed-after-t3.svg"><p>Whole median, including the curved fork and both span/ramp joins:</p><img width="550" src="HVTTURN2-whole-median-before.svg"><img width="550" src="HVTTURN2-whole-median-after.svg"></section>${rows.map(r=>`<section><h2>T${r.tier} — ${r.phase}</h2><p>${r.probes} probes · ${r.poses} observed production poses · 0 page errors · <a href="${r.dir}/capture.json">raw receipt</a></p><img width="570" src="${r.dir}/t${r.tier}-${r.phase}-overhead.png"><img width="570" src="${r.dir}/t${r.tier}-${r.phase}-street.png"><table><tr><th>12-frame strip</th><th>Motorbike</th><th>Car</th><th>Before</th></tr>${cases.map(c=>`<tr><td>${c}</td>${['motorbike','car'].map(k=>`<td><a href="${r.dir}/t${r.tier}-${r.phase}-${k}-${c}.html">12 frames</a></td>`).join('')}<td><a href="${c.includes('seam')?`HVTTURN2-base-seams-${r.phase}-t${r.tier}`:r.phase==='day'?'HVTTURN2-native-before':`HVTTURN2-before-night-t${r.tier}`}/t${r.tier}-${r.phase}-car-${c}.html">base car</a></td></tr>`).join('')}</table><p><a href="${r.dir}/t${r.tier}-rescue.png">Rescue with mounted car</a></p></section>`).join('')}`;
const moves=[];
for(const tier of [3,1])for(const phase of ['day','night']){
 const dir=`HVTTURN2-manoeuvres-${phase}-t${tier}`,r=JSON.parse(fs.readFileSync(`${shared}/${dir}/capture.json`));assert.equal(r.complete,true);assert.deepEqual(r.errors,[]);const t=r.tiers[0];assert.equal(t.actualTier,tier);assert.equal(t.probes.length,8);let poses=0;
 for(const p of t.probes){for(const f of p.frames){assert.ok(Number.isFinite(f.deckY)&&f.y>=f.deckY-.4&&f.z>=plan.barrier-.05,p.name);poses++;}
  if(p.reverse){const rev=p.kind==='car'?3:2.2;assert.ok(p.frames.some(f=>f.speed<=-rev*.98),p.name+' actual reverse speed');if(p.id==='reverse-end')assert.ok(p.end.z<plan.barrier+3&&p.end.z>plan.barrier,p.name+' reaches end barrier');else assert.ok(Math.abs(p.end.x-(plan.section(p.end.z).gapRight+(p.kind==='car'?2.35:.8)+.42))<.2,p.name+' reaches median rail');}
  if(p.turning){assert.ok(p.end.x< -58,p.name+' returns on west lane');assert.ok(Math.abs(Math.atan2(Math.sin(p.end.heading),Math.cos(p.end.heading)))<.15,p.name+' return heading');}
 }
 moves.push({tier,phase,dir,probes:t.probes.length,poses,errors:0});
 html+=`<section><h2>T${tier} ${phase} — reversing, wide and tight turns</h2><p>${poses} production poses, no fall or page error.</p>${t.probes.map(p=>`<p><a href="${dir}/${p.name}.html">${p.name} — 12 frames</a></p>`).join('')}</section>`;
}
fs.writeFileSync('/Users/macstudio/hp-world-work/jobs-out/HVTTURN2/native-manoeuvres.json',JSON.stringify(moves,null,2));
for(const label of ['before','after']){const r=JSON.parse(fs.readFileSync(`${shared}/HVTTURN2-views-${label}/capture.json`));assert.equal(r.complete,true);assert.deepEqual(r.errors,[]);for(const t of r.tiers)assert.match(t.renderer,/Metal/);}
html+='<section><h2>Advance sign and both skew span/ramp joins</h2>';
for(const tier of [3,1])for(const phase of ['day','night'])for(const id of ['advance','join-east','join-west']){html+=`<p>T${tier} ${phase} ${id}</p>`;for(const label of ['before','after']){const file=`HVTTURN2-views-${label}/t${tier}-${phase}-${id}.png`;assert.ok(fs.existsSync(`${shared}/${file}`));html+=`<img width="550" src="${file}" alt="${label}">`;}}html+='</section>';
console.log('HVTTURN2_MANOEUVRES_ACCEPT '+JSON.stringify(moves));
if(process.argv.includes('--hooks')){
 const version=JSON.parse(fs.readFileSync('E/dist-hook/version.json')),checks=[];
 html+=`<section><h2>Final client hook wiring — ${version.sha}</h2><p>Geometry and collision algorithms are unchanged from the full proof above. This fresh packaged pass checks frame dispatch, lamps, mounted rescue and real-input end impacts/U-turns.</p>`;
 for(const tier of [3,1])for(const phase of ['day','night']){
  const dir=`HVTTURN2-hook-${phase}-t${tier}`,r=JSON.parse(fs.readFileSync(`${shared}/${dir}/capture.json`));assert.equal(r.complete,true);assert.deepEqual(r.errors,[]);assert.equal(r.version.sha,version.sha);const t=r.tiers[0];assert.equal(t.actualTier,tier);assert.match(t.renderer,/Metal/);assert.equal(t.probes.length,4);let poses=0;
  for(const p of t.probes){for(const f of p.frames){assert.ok(Number.isFinite(f.deckY)&&f.y>=f.deckY-.4&&f.z>=plan.barrier-.05,p.name);poses++;}
   if(p.turning){assert.ok(p.end.x< -58,p.name);assert.ok(Math.abs(Math.atan2(Math.sin(p.end.heading),Math.cos(p.end.heading)))<.15,p.name);}
   else {const max=p.kind==='car'?13.89:11.11,radius=p.kind==='car'?2.35:.8;assert.ok(p.frames.some(f=>Math.abs(f.speed)>=max*.98&&plan.walls.some(w=>w.kind==='end'&&distance(w,f)-w.half-radius<=max*.06)),p.name+' full speed at end guard');}
  }
  assert.equal(t.lamps.length,1);assert.equal(t.lamps[0].lights.length,2);for(const l of t.lamps[0].lights){assert.equal(l.intensity,phase==='night'?28:0);assert.equal(l.visible,phase==='night');}
  assert.equal(t.rescue.vehicle,'car');assert.equal(t.rescue.heading,0);assert.ok(t.rescue.after.y>9&&t.rescue.after.x<-55&&t.rescue.after.z>plan.turn&&t.rescue.after.z<plan.south);assert.ok(t.rescue.message?.length>0);
  checks.push({tier,phase,sha:version.sha,probes:t.probes.length,poses,lamps:true,rescue:true,errors:0});html+=`<p>T${tier} ${phase}: ${poses} poses, lamps/rescue passed, 0 page errors. <a href="${dir}/capture.json">receipt</a></p>${t.probes.map(p=>`<a href="${dir}/${p.name}.html">${p.name}</a><br>`).join('')}`;
 }
 const tightDir='HVTTURN2-tight-latched-night-t1',tight=JSON.parse(fs.readFileSync(`${shared}/${tightDir}/capture.json`));assert.equal(tight.complete,true);assert.deepEqual(tight.errors,[]);assert.equal(tight.version.sha,version.sha);assert.equal(tight.tiers[0].probes.length,2);let tightPoses=0;
 for(const p of tight.tiers[0].probes){assert.equal(p.id,'tight-turn');assert.ok(p.end.x<-58&&Math.abs(Math.atan2(Math.sin(p.end.heading),Math.cos(p.end.heading)))<.15,p.name);for(const f of p.frames){assert.ok(Number.isFinite(f.deckY)&&f.y>=f.deckY-.4,p.name);tightPoses++;}html+=`<p><a href="${tightDir}/${p.name}.html">Latched driver: ${p.name}</a></p>`;}
 checks.push({tier:1,phase:'night-tight-driver',sha:version.sha,probes:2,poses:tightPoses,errors:0});html+='</section>';fs.writeFileSync('/Users/macstudio/hp-world-work/jobs-out/HVTTURN2/native-hook-acceptance.json',JSON.stringify(checks,null,2));console.log('HVTTURN2_HOOK_ACCEPT '+JSON.stringify(checks));
}
fs.writeFileSync(`${shared}/HVTTURN2_REVIEW.html`,html);console.log('HVTTURN2_NATIVE_ACCEPT '+JSON.stringify(rows));
