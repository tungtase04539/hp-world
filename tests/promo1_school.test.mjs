await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {schoolShots,shotPositions,identityRow,costumeFor}=await import('../tools/promo/school/scene.mjs');
const {normalizeId,needsReview}=await import('../server/src/api/nq_id_rules.js');
const {attentionOf}=await import('../js/shared/nq_attention.js');
const {createCamera,sampleCamera}=await import('../tools/promo/camera.mjs');
const file='tools/promo/film_tri_an_30s.json';
const doc=JSON.parse(process.env.PROMOA_BASE_REF?execFileSync('git',['show',process.env.PROMOA_BASE_REF+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(file,'utf8'));

test('school reveal lands on frame 300; seven complete beats end at exclusive frame 1200',()=>{
  const shots=schoolShots(doc);
  assert.deepEqual(shots.map(s=>s.frames),[[0,300],[300,450],[450,600],[600,750],[750,900],[900,1050],[1050,1200]]);
  assert.equal(shots[0].duration,5);
  for(const s of shots){assert.ok(s.deps.includes('server'));assert.equal(s.labels,true);assert.equal(s.tier,3);}
  assert.equal(shots.at(-1).id,'f06b_san_hoang_hon');
});

test('all 64 invented identities pass the production policy, with mixed genders and wardrobe',()=>{
  const roster=doc.film.rosters.yard;
  assert.equal(roster.length,64);
  for(const row of roster){assert.ok(normalizeId(identityRow(row),{ageBand:'18+',nowMs:Date.UTC(2026,10,20)}));assert.equal(needsReview(identityRow(row)),false);}
  assert.ok(roster.filter(r=>r.gender==='f').length>=25);
  assert.ok(roster.filter(r=>r.gender==='m').length>=25);
  const looks=new Set(roster.map((r,i)=>JSON.stringify(costumeFor(r,i))));assert.ok(looks.size>=7);
});

test('attention is the replicated on-foot CARGO state, never the away bit; moving actors have motion',()=>{
  const salute=shotPositions('f02_chao_co');
  assert.ok(salute.every(p=>attentionOf(p.state&7,p.state>>3)));
  assert.ok(salute.every(p=>(p.state&128)===0));
  const a=shotPositions('f01_cong_mo',64,0),b=shotPositions('f01_cong_mo',64,2);
  assert.equal(a.filter((p,i)=>Math.hypot(p.x-b[i].x,p.z-b[i].z)>1).length,19); // Four walkers plus fifteen welcoming actors stepping clear.
  assert.ok(a.every(p=>p.y>2&&p.y<2.1));
});

test('gate rail clears the measured open piers and lintel, without cutting to the reveal',()=>{
  const shot=doc.shots[0],camera=createCamera(shot.camera,{duration:shot.duration,aspect:.75,seed:20261120,ground:()=>2});
  const poses=sampleCamera(camera,{duration:shot.duration,fps:60});
  const gate=poses.filter(p=>Math.abs(p.pos[0]+198.25)<.7);
  assert.ok(gate.length>0);
  for(const p of gate){assert.ok(Math.abs(p.pos[2]-274.6)<1);assert.ok(p.pos[1]-2<3.2);assert.ok(p.pos[1]-2>1);}
  assert.ok(poses[0].pos[0]<-184,'avoid the known street trunk at the previous start');
  assert.ok(poses.at(-1).pos[0]<-215,'yard revealed by the five-second beat');
});

test('the school edit preserves every sibling city shot and its frame interval',()=>{
  const base=JSON.parse(execFileSync('git',['show','29fbe2d4e78c3a54879fb65cdb84863e8d20cabe:'+file],{encoding:'utf8',timeout:10000}));
  assert.deepEqual(doc.shots.filter(s=>s.frames[0]>=1200),base.shots.filter(s=>s.frames[0]>=1200));
});

test('the five-second reveal frames at least fifteen life-size foreground silhouettes',()=>{
  const shot=doc.shots[0],camera=createCamera(shot.camera,{duration:shot.duration,aspect:.75,seed:20261120,ground:()=>2});
  const pose=sampleCamera(camera,{duration:shot.duration,fps:60}).at(-1),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>a.map(v=>v/Math.hypot(...a));
  const f=unit(sub(pose.look,pose.pos)),r=unit([-f[2],0,f[0]]),u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
  const tan=Math.tan(pose.fov*Math.PI/360),project=p=>{const v=sub(p,pose.pos),z=dot(v,f);return {x:dot(v,r)/(z*tan*.75),y:dot(v,u)/(z*tan),z};};
  const tall=shotPositions(shot.id,64,5).filter(p=>{const a=project([p.x,p.y,p.z]),b=project([p.x,p.y+1.65,p.z]);return a.z>0&&Math.abs(b.x)<.96&&Math.abs(b.y)<.88&&Math.abs(b.y-a.y)/2>=.12;});
  assert.ok(tall.length>=15,'foreground silhouettes at reveal: '+tall.length);
});

test('the school drum strikes on the 120-BPM grid from the opening beat',()=>{
  const shot=doc.shots.find(s=>s.id==='f03_trong');
  assert.deepEqual(shot.events.filter(e=>e.do==='nqDrum').map(e=>Math.round(e.t*60)),[0,30,60,90,120]);
});
