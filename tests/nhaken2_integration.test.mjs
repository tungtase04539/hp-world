await import('./net/register.mjs');
import { gitHas } from './helpers/env_gate.mjs';
const { default:test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { spawnSync,execFileSync } = await import('node:child_process');
const { createHash } = await import('node:crypto');
const { fileURLToPath } = await import('node:url');
const F=await import('../tools/qa/nhaken2/fixture.mjs');
const {assertNhakenWorld}=await import('../tools/qa/centralstrip/source_guards.mjs');
const base=name=>{
  assert.ok(gitHas(F.BASE+':'+name),'pinned dispatch Git blob is required: '+name);
  return execFileSync('git',['show',F.BASE+':'+name],{encoding:'utf8',timeout:15000,maxBuffer:32*2**20}).replace(/\r\n/g,'\n');
};
const sha=s=>createHash('sha256').update(s).digest('hex');

function noLegacy(source) {
  assert.ok(!/const\s*\[kx,\s*kz\]\s*=\s*LM\.nhaken/.test(source),'complete legacy pavilion block must be absent');
  assert.ok(!/addCollider\(kx,\s*kz,\s*5\.4\)/.test(source),'legacy 5.4 m blocker must be absent');
}
function onePavilion(meshes,colliders) {
  assert.equal(meshes.filter(n=>n==='lmp_nhaken_nhaken_floor').length,1,'exactly one floor/pavilion');
  assert.ok(!colliders.some(c=>c.r===5.4&&Math.hypot(c.x-475,c.z+153)<.1),'no legacy collider');
}

test('migration has one registration/target at unchanged LM.nhaken; structural world hooks and protected bytes',async()=>{
  F.requireMigration();
  const old=base('js/world.js'),a=old.indexOf('  // Nhà Kèn —'),b=old.indexOf('  // Cung Văn hóa Thanh Niên',a);
  assert.ok(a>0&&b>a);
  const current=F.read('js/world.js');noLegacy(current);
  assertNhakenWorld(current);
  assert.equal(F.read('js/mapdata.js'),base('js/mapdata.js'),'LM.nhaken identity/face and all map data unchanged');
  const {LM}=await F.production('js/mapdata.js');assert.deepEqual(LM.nhaken,[475,-153]);
  const {TARGETS,makeCtx}=await F.production('js/lm/index.js'),registry=await F.production('js/lm/registry.js');
  assert.deepEqual(TARGETS.nhaken,{key:'nhaken',title:'Nhà Kèn',legacy:{}});
  assert.equal(registry.LM_MODULES.nhaken,'nhaken.js');
  assert.deepEqual(registry.LM_BUDGETS.nhaken,{3:6000,1:2200,calls:6});
  assert.deepEqual(registry.LM_TOTAL_BUDGETS,{3:340000,1:142000},'NHAKEN2G owner option A');
  const {beforeCvhFlagRegistry}=await import('./cvhflag1_oracles.mjs');
  assert.equal(beforeCvhFlagRegistry(F.read('js/lm/registry.js')).replace(/^  (?:nhaken|hoanbien|viettiep|cvhkhu|gear_kiosk):.*\n/gm,'')
    .replace('  thcsnq: { 3: 2048, 1: 768, calls: 6 },','  thcsnq: { 3: 114, 1: 114, calls: 5 },').replace(
    'export const LM_TOTAL_BUDGETS = Object.freeze({ 3: 340000, 1: 142000 });',
    'export const LM_TOTAL_BUDGETS = Object.freeze({ 3: 300000, 1: 130000 });'),base('js/lm/registry.js'));
  assert.equal(F.read('js/lm/index.js').replace(/^import \{ GEAR_KIOSK, gearFootprint \} from '\.\.\/shared\/life2_gear\.js';\n/m,'').replace(/^import \{ CVHKHU_SITE \} from '\.\/cvhkhu_site\.js';\n/m,'').replace(/^const (?:palaceTitle|youthTitle) = Object\.freeze\([^\n]+\n/gm,'').replace(/^import \{ HOANBIEN_SITE \} from '\.\/hoanbien_site\.js';\n/m,'').replace(/^  (?:nhaken|hoanbien|viettiep|cvhkhu|gear_kiosk):.*\n/gm,'').replace(/      \/\/ CVHKHU2's opaque batches[\s\S]*?      \/\/ Apply once[^\n]*\n/, '').replace(/      if\(e\.name==='viettiep'\|\|e\.name==='cvhkhu'\)\{[\s\S]*?\n      \}\n/, '').replace("      if(e.name==='nhaken')e.mod.bindNhakenSharedMaterials?.(meshes,world,scene);\n",''),base('js/lm/index.js'));
  const {k}=makeCtx('nhaken',TARGETS.nhaken,{world:{},groundHeightNoDeck:()=>2},null);
  assert.equal(k.lm,LM.nhaken,'context uses original anchor object');
  assert.throws(()=>noLegacy(current.slice(0,a)+old.slice(a,b)+current.slice(a)),/legacy pavilion/,'restoring old block fails even with new module registered');
});

for(const tier of [1,3])for(const flag of ['', 'all','only:nhaken','off','only:quanhoa'])
test(`actual fallback hook publishes pavilion/plants/terraces exactly once: T${tier} ${flag||'default'}`,()=>{
  F.requireMigration();
  const env={...process.env,HP_TIER:String(tier)};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,[fileURLToPath(new URL('../tools/qa/nhaken2/probe.mjs',import.meta.url)),flag],{env,encoding:'utf8',timeout:30000,maxBuffer:2**22});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  const line=r.stdout.split('\n').find(l=>l.startsWith('NHAKEN2_PROBE '));assert.ok(line);
  const row=JSON.parse(line.slice('NHAKEN2_PROBE '.length));
  assert.equal(row.fallback,flag!=='off');assert.equal(row.count,['off','only:quanhoa'].includes(flag)?0:1);
});

test('worker dependency closure and packet/cache codec retain floor map, solids and support plans',async()=>{
  F.requireMigration();
  const {workerImportSpecifiers,validGeometryPacket,hydrateGeometry,publishLandmark,cacheKey}=await F.production('js/lm/idle_build.js');
  const dependencies=workerImportSpecifiers(F.read('js/lm/nhaken.js')).map(v=>v.spec);
  assert.ok(dependencies.includes('./nhaken_materials.js'),'atlas source participates in worker/cache source hash');
  assert.ok(workerImportSpecifiers(F.read('js/lm/nhaken_materials.js')).some(v=>v.spec==='./nhaken_floor.js'),'transitive floor source participates in worker/cache source hash');
  const c=await F.buildFixture(),bb=F.buffers(c),floor=bb.find(b=>b.mk==='nhaken_floor');
  const plan={solids:c.pend.solids,colliders:c.pend.colliders,plants:c.pend.plants,terraces:c.pend.terraces,frame:c.k.F,info:c.info};
  const width=c.k.hi?2048:1024;
  const materials=bb.map((b,id)=>({id,key:b.mk,json:new c.THREE.MeshLambertMaterial({vertexColors:true}).toJSON(),textures:b===floor?{
    map:{dataTexture:true,width,height:width/2,pixels:new Uint8Array(width*width*2).fill(127),props:{colorSpace:c.THREE.SRGBColorSpace,format:c.THREE.RGBAFormat,type:c.THREE.UnsignedByteType},repeat:[1,1],offset:[0,0],center:[0,0]}
  }:{}}));
  const packet={name:'nhaken',plan,tris:bb.reduce((n,b)=>n+b.i.length/3,0),materials,buffers:bb.map((b,id)=>{
    const geometry=new c.THREE.BufferGeometry();geometry.setAttribute('position',new c.THREE.Float32BufferAttribute(b.p,3));geometry.computeBoundingSphere();
    return {...b,frame:c.k.F,nearR:220,sphere:[...geometry.boundingSphere.center.toArray(),geometry.boundingSphere.radius],
      p:new Float32Array(b.p),n:new Float32Array(b.n),c:new Float32Array(b.c),u:new Float32Array(b.u),i:new Uint16Array(b.i),material:id};
  })};
  assert.equal(validGeometryPacket(packet),true,'actual production codec accepts pavilion payload');
  const cached=structuredClone(packet);assert.equal(validGeometryPacket(cached),true);
  const generator=hydrateGeometry(cached,c.THREE,new Map(),c.world);let step;
  do{step=generator.next();}while(!step.done);
  publishLandmark(c.scene,step.value,c.world);
  assert.equal(c.scene.children.length,3);
  const installedFloor=c.scene.getObjectByName('lmp_nhaken_nhaken_floor');
  assert.equal(installedFloor.material.map.image.width,width);
  assert.deepEqual(installedFloor.geometry.attributes.uv.array,new Float32Array(floor.u));
  assert.deepEqual(cached.plan.terraces,plan.terraces);
  assert.equal(validGeometryPacket({...packet,plan:{...plan,solids:[{ring:[],h:NaN}]}}),false);
  const source=F.read('js/lm/nhaken.js')+F.read('js/lm/nhaken_floor.js');
  assert.notEqual(await cacheKey(source,1,JSON.stringify(plan.frame)),await cacheKey(source+'/*floor mutation*/',1,JSON.stringify(plan.frame)));
  assert.notEqual(await cacheKey(source,1,JSON.stringify(plan.frame)),await cacheKey(source,3,JSON.stringify(plan.frame)));
  assert.equal(floor.u.length,c.k.hi?2216:1960);assert.deepEqual(JSON.parse(JSON.stringify(plan)).terraces,plan.terraces);
  assert.equal(packet.buffers.length,3);
});

test('local atlas retains tile vertex paint and owns its lenses without admitting remote globes',async()=>{
  const c=await F.buildFixture(),B=c.pend.builders[0],atlas=B.custom.get('nhaken_floor').m;
  assert.equal(atlas.vertexColors,true,'roof tint is multiplied by the neutral tile panel');
  assert.ok(atlas.emissiveMap,'separate floor-only night mask');
  assert.ok(c.world.facadeMats.includes(atlas),'production day/night updates the mask');
  for(const builder of c.pend.builders)builder.flush(c.scene,'lmp_nhaken');
  const lamp=c.scene.getObjectByName('lmp_nhaken_nhaken_glow'),shared=new c.THREE.MeshLambertMaterial({emissive:0xffdd77});
  const atlasMesh=c.scene.getObjectByName('lmp_nhaken_nhaken_floor'),before=atlasMesh.material;
  c.pavilion.default.bindNhakenSharedMaterials(c.scene.children,{sharedMats:{lampGlow:shared}});
  assert.equal(c.scene.getObjectByName('lmp_nhaken_nhaken_glow'),undefined,'no separate lens draw');
  assert.ok(atlasMesh.geometry.attributes.color,'atlas retains vertex paint');
  assert.equal(atlasMesh.material,before,'all pavilion surfaces retain one atlas material');
  const target=new c.THREE.Mesh(new c.THREE.BoxGeometry(.2,.2,.2),shared);
  target.position.set(480,5,-152);c.scene.add(target);c.scene.updateMatrixWorld(true);
  const oldCount=target.geometry.index.count,meshes=c.scene.children.slice();
  c.pavilion.default.bindNhakenSharedMaterials(meshes,{sharedMats:{lampGlow:shared}},c.scene);
  assert.equal(meshes.length,3,'a second bind is idempotent');
  assert.equal(target.geometry.index.count,oldCount,'unrelated existing lamp triangles unchanged');
  assert.deepEqual(target.position.toArray(),[480,5,-152],'existing lamp transform preserved');
});

test('mutation sentinels reject cream shafts, eight-point floor, legacy collider and duplicate pavilion',async()=>{
  F.requireMigration();const c=await F.buildFixture();
  const checkShaft=color=>assert.ok(F.deltaE(color,[233,223,201])>=15,'ochre/cream separation');
  assert.throws(()=>checkShaft([233,223,201]),/ochre\/cream/);
  const {drawNhakenFloor,FLOOR_PALETTE}=await F.production('js/lm/nhaken_floor.js');
  const ctx=F.canvasRecorder(128);drawNhakenFloor(ctx,128,1411);
  const tips=ctx.paths.filter(p=>p.color===FLOOR_PALETTE.red&&p.points.length===68);
  const checkTips=paths=>assert.equal(paths.length,16,'sixteen mosaic tips');
  checkTips(tips);assert.throws(()=>checkTips(tips.filter((_,i)=>i%2===0)),/sixteen mosaic tips/);
  onePavilion(['lmp_nhaken_nhaken_floor'],[]);
  assert.throws(()=>onePavilion(['lmp_nhaken_nhaken_floor'],[{x:475,z:-153,r:5.4}]),/legacy collider/);
  assert.throws(()=>onePavilion(['lmp_nhaken_nhaken_floor','lmp_nhaken_nhaken_floor'],[]),/exactly one/);
  assert.equal(c.pend.plants.length,4);
});
