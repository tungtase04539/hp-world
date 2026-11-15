await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {ROOT,read,production,build,hook,fullWorld,capsuleFree}=await import('../tools/qa/cvhkhu2/fixture.mjs');
const SELF=fileURLToPath(import.meta.url),CWD=fileURLToPath(new URL('../',import.meta.url));
async function modeProbe(){
 const flag=process.env.CVHKHU2_FLAG??'all',f=await hook(flag),names=Object.keys(f.state.built);
 const objects={};f.scene.traverse(m=>{const match=/^lmp_(viettiep|cvhkhu)_/.exec(m.name);if(match){(objects[match[1]]||(objects[match[1]]=[])).push({name:m.name,castShadow:m.castShadow,noMerge:m.userData.noMerge,far:m.userData.farHide,instances:m.isInstancedMesh?m.count:0,triangles:m.geometry.index.count/3*(m.isInstancedMesh?m.count:1)});}});
 console.log('CVHKHU2_MODE '+JSON.stringify({flag,names,planned:Object.keys(f.state.planned),objects,error:f.state.error,complete:f.state.complete,pending:f.state.pending,colliders:f.colliders.filter(c=>c.r===30),sites:f.index.lmProcSites().map(([n])=>n),plants:f.plants}));
}
async function pathsProbe(){
 const data={tier:+process.env.HP_TIER,paths:[],supports:[],legacy:[]};
 for(const name of ['viettiep','cvhkhu']){
  const c=await build(name);if(c.legacy){data.legacy.push(name);continue;}
  const paths=name==='viettiep'?[[[9,14],[9,1.4],c.pend.builders[0].f]]:
   [[[-25,38],[-25,26],c.pend.builders[0].f],[[5,38],[5,26],c.pend.builders[0].f],[[0,12],[0,-1],{ox:962,oz:773,th:Math.atan2(20,21)}],[[0,36],[0,23.2],{ox:947,oz:803,th:Math.atan2(20,21)}],[[0,18],[0,.25],c.pend.builders[1].f]];
  for(const [start,end,f] of paths){const L=Math.hypot(end[0]-start[0],end[1]-start[1]),steps=Math.ceil(L/.25),fails=[];
   for(let i=0;i<=steps;i++)for(const offset of [-.75,0,.75]){
    const x=start[0]+(end[0]-start[0])*i/steps+offset,z=start[1]+(end[1]-start[1])*i/steps;
    const wx=f.ox+x*Math.cos(f.th)+z*Math.sin(f.th),wz=f.oz-x*Math.sin(f.th)+z*Math.cos(f.th);
    if(!capsuleFree(c,wx,wz,.35))fails.push({x:wx,z:wz});
   }
   data.paths.push({name,start,end,samples:(steps+1)*3,fails});
  }
  for(const t of c.pend.terraces){const f=t.frame,row=t.rows[Math.floor(t.rows.length/2)],u=(t.u0+t.u1)/2,v=(row.d0+row.d1)/2;
   const x=f.ox+u*Math.cos(f.th)+v*Math.sin(f.th),z=f.oz-u*Math.sin(f.th)+v*Math.cos(f.th);
   data.supports.push({id:t.id,expected:row.y,actual:c.world.decks.topAt(x,z,0)});
  }
 }
 console.log('CVHKHU2_PATHS '+JSON.stringify(data));
}
async function installedProbe(){
 const {scene,world:w}=await fullWorld(),data={legacy:[],paths:[],counts:{},avenue:[]};
 for(const [name,segments]of [['viettiep',[[[9,14],[9,1.4]]]],['cvhkhu',[[[-25,38],[-25,26]],[[5,38],[5,26]],[[0,12],[0,-1],{ox:962,oz:773,th:Math.atan2(20,21)}],[[0,36],[0,23.2],{ox:947,oz:803,th:Math.atan2(20,21)}],[[0,18],[0,.25],{ox:893,oz:1059,th:Math.atan2(.925,-.38)}]]]]){
  const plan=w.lmProc?.planned?.[name];if(!plan){data.legacy.push(name);continue;}
  const frame=name==='cvhkhu'?plan.info.towerFrame:plan.frame;
  for(const [a,b,override]of segments){const f=override||frame,n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25),blocked=[];
   for(let i=0;i<=n;i++)for(const offset of [-.75,0,.75]){
    const x=a[0]+(b[0]-a[0])*i/n+offset,z=a[1]+(b[1]-a[1])*i/n,wx=f.ox+x*Math.cos(f.th)+z*Math.sin(f.th),wz=f.oz-x*Math.sin(f.th)+z*Math.cos(f.th),p={x:wx,z:wz};w.resolveCollisions(p,.35);
    if(Math.hypot(p.x-wx,p.z-wz)>.02)blocked.push([wx,wz,p.x,p.z]);
   }data.paths.push({name,a,b,samples:(n+1)*3,blocked});
  }
 }
 scene.traverse(m=>{const hit=/^lmp_(viettiep|cvhkhu)_/.exec(m.name);if(hit){const c=data.counts[hit[1]]||(data.counts[hit[1]]={tris:0,calls:0});c.tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);c.calls++;}});
 for(const [x,z]of [[945.35755,1052.50288],[943.05309,1062.37164],[955.30669,1064.14684],[956.70670,1071.94689],[918.345663425933,1043.4559764074531]])data.avenue.push(w.trees.recs.filter(r=>Math.hypot(r.x-x,r.z-z)<.001).map(r=>({x:r.x,z:r.z,wash:r.wash,pit:r.pit})));
 data.old=w.colliders.filter(c=>c.r===30&&Math.abs(c.x-947)<.1&&Math.abs(c.z-803)<.1);
 console.log('CVHKHU2_WORLD '+JSON.stringify(data));
}
if(process.argv.includes('--mode'))await modeProbe();
else if(process.argv.includes('--paths'))await pathsProbe();
else if(process.argv.includes('--world'))await installedProbe();
else{
 test('CVHKHU2: source retirement, one hook and protected palace/hospital identities',async()=>{
  const source=read('js/world.js');assert.equal((source.match(/await buildProcLandmarks\(scene,/g)||[]).length,1);
  assert.ok(!source.includes('function buildVietTiep('),'old cream block / central emblem producer retired at source');
  assert.ok(!source.includes("'cvh_thanhnien'"),'old bbox claim retired');
  assert.ok(!source.includes("signTexture('CUNG VĂN HÓA THANH NIÊN'"),'wrong youth label retired');
  assert.ok(!/const cx = 947, cz = 803;[\s\S]{0,2500}addCollider\(cx, cz, 30\)/.test(source),'old radius30 retired');
  const {LM}=await production('js/mapdata.js'),{LM_POLY,LM_CENTROID}=await production('js/landmark_polys.js');
  assert.deepEqual(LM.viettiep,[1054,1032]);assert.deepEqual(LM_CENTROID.viettiep,[1052.7,1023.3]);assert.equal(LM_POLY.viettiep.length,16);
  assert.ok(Math.hypot(LM_CENTROID.bvviettiep[0]-LM.viettiep[0],LM_CENTROID.bvviettiep[1]-LM.viettiep[1])>1500);
  for(const file of ['js/lm/viettiep.js','js/lm/cvhkhu.js']){
   const text=read(file);assert.ok(!/\b(?:setInterval|requestAnimationFrame|setTimeout|Math\.random|PointLight|SpotLight)\s*\(/.test(text));
  }
 });
 for(const tier of [0,1,2,3]){
  test(`CVHKHU2 T${tier}: radius .35 capsule every .25m, 1.5m corridors and real stair support`,()=>{
   const p=spawnSync(process.execPath,['--import','./tests/net/register.mjs',SELF,'--paths'],{cwd:CWD,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:8<<20});
   assert.equal(p.status,0,p.stdout+'\n'+p.stderr);
   const d=JSON.parse(p.stdout.split('\n').find(s=>s.startsWith('CVHKHU2_PATHS ')).slice(14));
   assert.deepEqual(d.legacy,[],'BASE lacks the photographed entrances/monument approaches');
   for(const q of d.paths)assert.deepEqual(q.fails,[],JSON.stringify(q));
   for(const q of d.supports)assert.ok(Math.abs(q.actual-q.expected)<1e-6,JSON.stringify(q));
   assert.ok(d.supports.length>=5);
  });
 }
 for(const flag of ['off','only:viettiep','only:cvhkhu','only:viettiep,cvhkhu','all',''])test('CVHKHU2 activation '+(flag||'default'),()=>{
  const p=spawnSync(process.execPath,['--import','./tests/net/register.mjs',SELF,'--mode'],{cwd:CWD,env:{...process.env,HP_TIER:'1',CVHKHU2_FLAG:flag},encoding:'utf8',timeout:90000,maxBuffer:16<<20});
  assert.equal(p.status,0,p.stdout+'\n'+p.stderr);
  const d=JSON.parse(p.stdout.split('\n').find(s=>s.startsWith('CVHKHU2_MODE ')).slice(13));
  const expected=flag==='off'?[]:flag.startsWith('only:')?flag.slice(5).split(','):['viettiep','cvhkhu'];
  assert.deepEqual(d.names.filter(n=>['viettiep','cvhkhu'].includes(n)).sort(),expected.slice().sort());
  if(flag.startsWith('only:')||flag==='off')assert.deepEqual(d.names.slice().sort(),expected.slice().sort());
  assert.equal(d.colliders.length,0);assert.equal(d.error,undefined);assert.equal(d.pending,0);
  for(const name of expected){assert.ok(d.objects[name].length<=6);assert.ok(d.objects[name].every(m=>!m.castShadow&&m.noMerge));
   const lod=d.objects[name].filter(m=>m.far),near=lod.filter(m=>!m.far.far),far=lod.filter(m=>m.far.far);
   assert.equal(far.length,1,'one independent far silhouette');assert.ok(near.length>=2);
   assert.ok(lod.every(m=>m.far.r===220),'fixed existing LOD radius');
   assert.ok(far.every(m=>near.some(n=>n.far.x===m.far.x&&n.far.z===m.far.z)),'near/far share one distance predicate');
   if(name==='viettiep')assert.equal(d.objects[name].reduce((n,m)=>n+m.instances,0),3,'true outside-prop GPU instances');
   if(name==='cvhkhu'){
    assert.ok(near.some(m=>m.far.x===957&&m.far.z===1080),'avenue LOD is centred on the avenue');
    assert.equal(d.objects[name].filter(m=>!m.far).length,2,'square and shelter stay visible independently of the distant tower');
   }
  }
  if(expected.includes('cvhkhu'))assert.ok(d.sites.includes('cvhkhu'));else assert.ok(!d.sites.includes('cvhkhu'));
 });
 for(const tier of [1,3])test(`CVHKHU2 T${tier}: installed city keeps avenue trees, single package and all entrance corridors`,()=>{
  const p=spawnSync(process.execPath,['--import','./tests/net/register.mjs',SELF,'--world'],{cwd:CWD,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:90000,maxBuffer:24<<20});
  assert.equal(p.status,0,'actual city probe: '+p.stdout+'\n'+p.stderr);
  const prefix='CVHKHU2_WORLD ',d=JSON.parse(p.stdout.split('\n').find(s=>s.startsWith(prefix)).slice(prefix.length));
  assert.deepEqual(d.legacy,[],'BASE lacks the two new installed photo packages');assert.equal(d.paths.length,6);
  for(const q of d.paths)assert.deepEqual(q.blocked,[],'actual world route '+JSON.stringify(q));
  for(const q of d.avenue)assert.equal(q.length,1,'retain each original avenue tree exactly once');
  assert.equal(d.old.length,0);assert.equal(d.counts.viettiep.calls,5);assert.equal(d.counts.cvhkhu.calls,6);
 });
}
