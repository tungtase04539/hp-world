// Assemble and validate the final packaged-GPU receipts without changing any pose.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),assert=(await import('node:assert/strict')).default;
const {prepare}=await import('./audit.mjs'),{plan}=await prepare();
const shared='/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED',label=process.argv[2]??'sealed',rows=[];
for(const tier of [3,1])for(const phase of ['day','night']){
 const dir=`HVTTURN2-${label}-${phase}-t${tier}`,receipt=JSON.parse(fs.readFileSync(`${shared}/${dir}/capture.json`));
 assert.equal(receipt.complete,true,dir);assert.deepEqual(receipt.errors,[],dir);
 const t=receipt.tiers[0];assert.equal(t.actualTier,tier);assert.match(t.renderer,/Metal/);assert.equal(t.probes.length,phase==='day'?39:26);
 let poses=0;
 for(const p of t.probes){
  for(const f of p.frames){const s=plan.section(f.z);assert.ok(Number.isFinite(f.deckY)&&f.y>=f.deckY-.4&&f.z>=plan.barrier-.05,p.name+' lost deck');if(f.z< -970)assert.ok(s&&f.x>=s.left-.05&&f.x<=s.right+.05,p.name+' left envelope');poses++;}
  if(p.kind!=='foot'&&p.id!=='normal-turn')assert.ok(p.maxSpeed>=(p.kind==='car'?13.89:11.11)*.98,p.name+' did not reach top speed');
  if(p.kind!=='foot'&&p.id==='normal-turn'){assert.ok(p.end.x<-58,p.name+' must exit on west/return carriageway');assert.ok(Math.abs(Math.atan2(Math.sin(p.end.heading),Math.cos(p.end.heading)))<.15,p.name+' must face return');}
 }
 assert.equal(t.rescue.vehicle,'car');assert.equal(t.rescue.heading,0);assert.ok(t.rescue.after.y>9&&t.rescue.after.x<-55&&t.rescue.after.z>plan.turn&&t.rescue.after.z<plan.south);
 rows.push({tier,phase,dir,probes:t.probes.length,poses,errors:receipt.errors.length,renderer:t.renderer});
}
const out='/Users/macstudio/hp-world-work/jobs-out/HVTTURN2/native-acceptance.json';fs.writeFileSync(out,JSON.stringify(rows,null,2));
const cases=['curved-seam','fork-seam-east','end','corner-east','corner-west','outer-east','outer-west','median-east','median-west','median-tip','crossing','return-entry','normal-turn'];
const html=`<!doctype html><meta charset="utf-8"><title>HVTTURN2 — proof</title><style>body{max-width:1200px;margin:30px auto;font:16px system-ui;color:#183443;background:#eef3f5}a{color:#13588c}img{max-width:100%}section{padding:20px;background:white;margin:20px 0}table{border-collapse:collapse}td,th{padding:8px;border:1px solid #ccd5db}iframe{border:0;width:100%;height:480px}</style><h1>HVTTURN2 — safe bridge turnaround</h1><p>Packaged final client (commit recorded in the report); native Apple Metal via gpulock. Day 10:00; night 19:30. Tier 1 uses a touch/mobile viewport on the Mac, not physical phone hardware.</p><section><h2>Escape map</h2><p><a href="HVTTURN2-before.svg">First published baseline</a> · <a href="HVTTURN2-final-before.json">Comparable baseline trajectories</a> · <a href="HVTTURN2-closed-after-t3.json">Final dense T3 trajectories</a> · <a href="HVTTURN2-closed-after-t1.json">Final dense T1 trajectories</a></p><img width="550" src="HVTTURN2-final-before.svg"><img width="550" src="HVTTURN2-closed-after-t3.svg"></section>${rows.map(r=>`<section><h2>T${r.tier} — ${r.phase}</h2><p>${r.probes} probes · ${r.poses} observed production poses · 0 page errors · <a href="${r.dir}/capture.json">raw receipt</a></p><img width="570" src="${r.dir}/t${r.tier}-${r.phase}-overhead.png"><img width="570" src="${r.dir}/t${r.tier}-${r.phase}-street.png"><table><tr><th>12-frame strip</th><th>Motorbike</th><th>Car</th><th>Before</th></tr>${cases.map(c=>`<tr><td>${c}</td>${['motorbike','car'].map(k=>`<td><a href="${r.dir}/t${r.tier}-${r.phase}-${k}-${c}.html">12 frames</a></td>`).join('')}<td><a href="${c.includes('seam')?`HVTTURN2-base-seams-${r.phase}-t${r.tier}`:r.phase==='day'?'HVTTURN2-native-before':`HVTTURN2-before-night-t${r.tier}`}/t${r.tier}-${r.phase}-car-${c}.html">base car</a></td></tr>`).join('')}</table><p><a href="${r.dir}/t${r.tier}-rescue.png">Rescue with mounted car</a></p></section>`).join('')}`;
fs.writeFileSync(`${shared}/HVTTURN2_REVIEW.html`,html);console.log('HVTTURN2_NATIVE_ACCEPT '+JSON.stringify(rows));
