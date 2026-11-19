await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {pathToFileURL}=await import('node:url');
const {normalizeId,needsReview}=await import('../server/src/api/nq_id_rules.js');
const {schoolRoster,captureAvatarSource}=await import('../tools/promo/school/crowd.mjs');
const base=process.env.PROMOD_BASE_REF;
const read=file=>base?execFileSync('git',['show',base+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(file,'utf8');
const source=read('tools/promo/school/scene.mjs').replaceAll("'../camera.mjs'",JSON.stringify(pathToFileURL(process.cwd()+'/tools/promo/camera.mjs').href)).replaceAll("'./opening.mjs'",JSON.stringify(pathToFileURL(process.cwd()+'/tools/promo/school/opening.mjs').href));
const {shotPositions,identityRow,costumeFor}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const doc=JSON.parse(read('tools/promo/film_tri_an_30s.json'));
const roster=base?doc.film.rosters.yard:schoolRoster(doc.film.rosters.yard);

test('V2 doubles real policy-approved identities with mixed cohorts and clothing',()=>{
  assert.ok(roster.length>=120&&roster.length<=140,'owner 16:02: 120-140 actors');
  assert.deepEqual(roster.slice(0,64),doc.film.rosters.yard,'approved foreground cast retained');
  for(const row of roster){const id=identityRow(row);assert.ok(normalizeId(id,{ageBand:'18+',nowMs:Date.UTC(2026,10,20)}));assert.equal(needsReview(id),false);}
  for(const gender of ['m','f'])assert.ok(roster.filter(r=>r.gender===gender).length>=55);
  assert.ok(new Set(roster.map((r,i)=>costumeFor(r,i).look)).size>=6);
});

test('expanded salute stays in the yard and adds depth across both sides',()=>{
  const p=shotPositions('f02_chao_co',128,0);
  assert.equal(p.length,128);
  assert.ok(p.every(p=>p.x>-259&&p.x<-220&&p.z>263&&p.z<298),'no extra rows inside the west building');
  assert.ok(p.every(p=>p.state===64&&p.spd===0));
  for(const lo of [267,275,285,293])assert.ok(p.filter(p=>p.z>=lo&&p.z<lo+5).length>=12);
});

test('ten walkers cross at a steady pace and continue through the yard/C1 cut',()=>{
  const a=shotPositions('f06b_san_hoang_hon',128,0),b=shotPositions('f06b_san_hoang_hon',128,2);
  assert.equal(a.filter((p,i)=>Math.hypot(p.x-b[i].x,p.z-b[i].z)>1).length,10);
  const before=shotPositions('f06b_san_hoang_hon',128,149/60),after=shotPositions('f06b_san_hoang_hon',128,150/60);
  assert.ok(before.every((p,i)=>Math.hypot(p.x-after[i].x,p.z-after[i].z)<=.75/60+1e-8));
});

test('capture keeps more than 120 proper rigs through the crane, without altering release limits',()=>{
  const raw=read('js/net/remote_avatars.js'),patched=base?raw:captureAvatarSource(raw);
  assert.ok(/t >= 2 \? 140 : 40/.test(patched),'capture cap includes the entire crowd');
  assert.ok(/tier >= 3 \? 400/.test(patched),'full rigs persist at the crane endpoint');
  assert.match(raw,/t >= 2 \? 96 : 40/);
  assert.match(read('tools/promo/school/local_server.mjs'),/cap: 140/);
});

test('approved camera paths, clocks and all school frame intervals stay exact',()=>{
  const original=JSON.parse(execFileSync('git',['show','62abb0fe66eaec19bb3ef9f0f0dde450ec7e9f24:tools/promo/film_tri_an_30s.json'],{encoding:'utf8',timeout:10000}));
  assert.deepEqual(doc,original);
});

test('a greeting fade keeps its real rig instead of switching to a stand-in',()=>{
  const raw=read('js/net/remote_avatars.js'),patched=base?raw:captureAvatarSource(raw);
  const expression=/const meshyAppearance\s*=\s*([^;]+);/.exec(patched)[1];
  const useRig=new Function('staging','savedStage','g','a','POSE_OF','return '+expression);
  const actor={nqLook:'hs',app:{outfit:0,prop:false},pose:1,emoteId:0,poseEnd:2};
  assert.equal(useRig(false,null,{walk:true},actor,{3:3}),true,'wave recovery must retain the dressed rig');
});
