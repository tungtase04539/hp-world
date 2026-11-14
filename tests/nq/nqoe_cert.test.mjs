await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const {readFileSync}=await import('node:fs');
const fs=await import('node:fs');
const {default:path}=await import('node:path');
const {default:os}=await import('node:os');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {encodeGLB,JOINTS}=await import('../../tools/npcm/validate.mjs');
// Keep the BASE control an assertion failure, not a loader/import failure.
let lib={};
try {lib=await import('../../tools/qa/nq/nqoe_lib.mjs');}
catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND'||!error.message.includes('/nqoe_lib.mjs'))throw error;}
const digest=v=>createHash('sha256').update(v).digest('hex');
const q=degrees=>[0,Math.sin(degrees*Math.PI/360),0,Math.cos(degrees*Math.PI/360)];
const maleHs=()=>({key:'nq_hs',gender:'male',logoPixels:{rightSleeve:80,leftSleeve:0,chest:0,back:0},tag:'',navyRegions:['trousers'],extras:[],chestNavyPixels:0,pocketEdgesVisible:true,colours:[{actual:[90,0,0],approved:[90,0,0]}]});

test('NQOE registration gate rejects an absent or uncollected NQ registry',()=>{
  assert.equal(typeof lib.registrationVerdict,'function','NQOE registration checker must exist before accepting a pin');
  const paths=['hs','hsw','cn','le'].flatMap(k=>['male','female'].map(g=>`assets/n2/nq_${k}_${g}.glb`));
  assert.equal(lib.registrationVerdict(paths,paths).pass,true);
  assert.equal(lib.registrationVerdict(paths.slice(1),paths).pass,false);
  assert.equal(lib.registrationVerdict(paths,paths.slice(1)).pass,false);
  assert.equal(lib.registrationVerdict([...paths,paths[0]],paths).pass,false);
});

function pinFixture(){
  const p0='1'.repeat(40),s='2'.repeat(40),cQ2='3'.repeat(40),parent='4'.repeat(40);
  const files=lib.NQ_ALL_PATHS.map(path=>({path,sha256:digest(path),bytes:100}));
  const manifestText=JSON.stringify({schema:'hp.nqocq2-bundle/1',expectedParent:parent,files});
  const published={assetsSha:cQ2,parent,files:16,manifestSha256:digest(manifestText),tarSha256:'a'.repeat(64)};
  return{p0,s,cQ2,b:p0,q2Parent:parent,manifestText,published,publication:{...published},
    objects:Object.fromEntries([p0,s,cQ2,parent].map(k=>[k,true])),ancestors:{[p0+':'+s]:true,[cQ2+':'+s]:true},
    filesAtS:structuredClone(files),filesAtParent:[],diff:files.map(r=>({status:'A',...r}))};
}
test('NQOE pin requires a receipt-bound 16-file descendant with no unrelated changes',()=>{
  const proof=pinFixture();assert.equal(lib.pinVerdict(proof).pass,true);
  const controls=[
    p=>{p.s=null;},p=>{p.published=null;},p=>{p.published.published=false;},p=>{p.manifestText+=' ';},
    p=>{p.publication.tarSha256='b'.repeat(64);},p=>{p.q2Parent=p.p0;},p=>{p.objects[p.cQ2]=false;},
    p=>{p.ancestors[p.p0+':'+p.s]=false;},p=>{p.filesAtS[0].sha256='f'.repeat(64);},
    p=>{p.filesAtS.pop();},p=>{p.diff[0].status='D';},p=>{p.diff[0].status='R100';},
    p=>{p.diff[0].bytes++;},p=>{p.diff.push({status:'A',path:'assets/unrelated.glb',bytes:1,sha256:'f'.repeat(64)});},
    p=>{p.diff[0].status='M';},
  ];
  for(const mutate of controls){const p=structuredClone(proof);mutate(p);assert.equal(lib.pinVerdict(p).pass,false,mutate.toString());}
  assert.equal(lib.pinVerdict().pass,false);
});
test('NQOE pin authenticates replacements and limits certified JSON sidecars',()=>{
  const p=pinFixture(),m=JSON.parse(p.manifestText),row=m.files[0];
  row.previousSha256='b'.repeat(64);row.previousBytes=90;
  p.filesAtParent=[{path:row.path,sha256:row.previousSha256,bytes:row.previousBytes}];
  p.diff[0]={...row,status:'M'};p.manifestText=JSON.stringify(m);p.published.manifestSha256=digest(p.manifestText);
  assert.equal(lib.pinVerdict(p).pass,true);
  p.filesAtParent[0].bytes=91;assert.equal(lib.pinVerdict(p).pass,false);
  p.filesAtParent[0].bytes=90;
  const extras=Array.from({length:3},(_,i)=>({status:'A',path:`assets/n2/nq_sidecar_${i}.json`,bytes:10,sha256:'b'.repeat(64),commit:p.cQ2}));
  p.certifiedExtras=extras;p.diff.push(...extras);
  assert.equal(lib.pinVerdict(p).pass,false);
  p.diff.pop();assert.equal(lib.pinVerdict(p).pass,true);
});

function fixtureGlb({tris=1,clips=lib.NQ_CLIPS,joints=JOINTS,mapSize=1024}={}){
  const chunks=[],views=[],accessors=[];let length=0;
  const add=(bytes,type,componentType,count)=>{
    const padding=(-length)&3;if(padding){chunks.push(Buffer.alloc(padding));length+=padding;}
    const view=views.length;views.push({buffer:0,byteOffset:length,byteLength:bytes.length});chunks.push(bytes);length+=bytes.length;
    if(!type)return view;
    accessors.push({bufferView:view,componentType,count,type});return accessors.length-1;
  };
  const pos=add(Buffer.from(new Float32Array([0,0,0,1,0,0,0,1,0]).buffer),'VEC3',5126,3);
  const ix=add(Buffer.from(Uint16Array.from({length:tris*3},(_,i)=>i%3).buffer),'SCALAR',5123,tris*3);
  const skin=add(Buffer.from(new Uint8Array(12)),'VEC4',5121,3);
  const weights=add(Buffer.from(new Float32Array([1,0,0,0,1,0,0,0,1,0,0,0]).buffer),'VEC4',5126,3);
  const input=add(Buffer.from(new Float32Array([0,1]).buffer),'SCALAR',5126,2);
  const output=add(Buffer.from(new Float32Array([0,0,0,1,0,0,0,1]).buffer),'VEC4',5126,2);
  const png=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(png);png.writeUInt32BE(mapSize,16);png.writeUInt32BE(mapSize,20);
  const image=add(png);
  return encodeGLB({asset:{version:'2.0'},bufferViews:views,accessors,nodes:joints.map(name=>({name})),skins:[{joints:joints.map((_,i)=>i)}],
    meshes:[{primitives:[{attributes:{POSITION:pos,JOINTS_0:skin,WEIGHTS_0:weights},indices:ix}]}],
    images:[{bufferView:image,mimeType:'image/png'}],animations:clips.map(name=>({name,samplers:[{input,output}],channels:[{sampler:0,target:{node:0,path:'rotation'}}]}))},Buffer.concat(chunks));
}
test('NQOE GLB final-byte inspection accepts full and rejects 31k tris / seven clips / wrong rig',()=>{
  assert.equal(lib.glbFacts(fixtureGlb()).pass,true);
  const tris=lib.glbFacts(fixtureGlb({tris:31000}));assert.equal(tris.pass,false);assert.equal(tris.tris,31000);
  assert.equal(lib.glbFacts(fixtureGlb({clips:lib.NQ_CLIPS.slice(1)})).pass,false);
  assert.equal(lib.glbFacts(fixtureGlb({joints:JOINTS.slice(1)})).pass,false);
  assert.equal(lib.glbFacts(fixtureGlb({mapSize:4096})).pass,false);
  assert.equal(lib.glbFacts(fixtureGlb(),{lite:true}).pass,false,'lite must actually use meshopt');
  assert.equal(lib.glbFacts(Buffer.from('not GLB')).pass,false);
});

function perfFixture(profile='T1'){
  const profiles={T1:{tier:1,viewport:{width:430,height:932},dsf:3,cpuThrottle:4,touch:true,ios:true},T2M:{tier:2,viewport:{width:390,height:844},dsf:1,cpuThrottle:1,touch:true,ios:false},T3:{tier:3,viewport:{width:1280,height:720},dsf:1,cpuThrottle:1,touch:false,ios:false}};
  const common={...profiles[profile],profile,gpu:'ANGLE Metal Apple M5 Ultra',s:'a'.repeat(40),errors:[],httpNqErrors:0,fullNqRequests:0,
    gpuMemMiB:100,calls:80,tris:100000,programs:10,textures:20,frameP95:16,frames:60,settleMs:1800,loadsFlatMs:3000,modelLoadsBefore:8,modelLoadsAfter:8,elapsedSeconds:401};
  const boots=['A-first','B-first'].flatMap(bootOrder=>['A','B'].map(side=>({...common,phase:'boot',bootOrder,side})));
  const rows=['square','yard','far'].flatMap(view=>Array.from({length:5},(_,pair)=>['A','B','B','A'].map((side,order)=>({...common,phase:'abba',view,pair,side,order,extraTemplates:side==='B'?8:0})))).flat();
  return [...boots,...rows];
}
test('NQOE perf budgets, inherited deltas and ABBA identity fail closed',()=>{
  for(const profile of ['T1','T2M','T3'])assert.equal(lib.perfVerdict(perfFixture(profile),profile).pass,true);
  const a=perfFixture();for(const r of a)r.calls=r.side==='A'?200:216;
  assert.equal(lib.perfVerdict(a,'T1').pass,true);
  for(const r of a)if(r.side==='B')r.calls=217;
  assert.equal(lib.perfVerdict(a,'T1').pass,false,'+17 calls over inherited budget');
  const controls=[r=>r.pop(),r=>{r[4].order=1;},r=>{r[4].gpu='SwiftShader';},r=>{r[4].elapsedSeconds=NaN;},
    r=>{r.push({...r[0]});},r=>{r[0].side='C';},r=>{delete r[0].loadsFlatMs;},r=>{r[0].textures=.5;},
    r=>{r[4].fullNqRequests=1;},r=>{r[4].frames=59;},r=>{r[4].loadsFlatMs=2999;},r=>{r[4].modelLoadsAfter=9;},
    r=>{r[4].settleMs=1799;},r=>{r[4].errors=['pageerror'];},r=>{r[4].viewport={width:390,height:844};},
    r=>{for(const row of r)row.elapsedSeconds=399;},r=>{for(const row of r)if(row.side==='B')row.gpuMemMiB=301;},
    r=>{for(const row of r)if(row.side==='B')row.programs=12;},r=>{for(const row of r)if(row.side==='B')row.frameP95=18;},
  ];
  for(const mutate of controls){const rows=perfFixture();mutate(rows);assert.equal(lib.perfVerdict(rows,'T1').pass,false,mutate.toString());}
  assert.equal(lib.perfVerdict([],'T1').pass,false);
});
test('NQOE inherited GPU memory allowance scales with eight distinct templates',()=>{
  const rows=perfFixture();for(const r of rows)r.gpuMemMiB=r.side==='A'?400:544;
  assert.equal(lib.perfVerdict(rows,'T1').pass,true);
  for(const r of rows)if(r.side==='B')r.gpuMemMiB=545;
  assert.equal(lib.perfVerdict(rows,'T1').pass,false);
  for(const r of rows)if(r.side==='B'){r.gpuMemMiB=544;r.extraTemplates=7;}
  assert.equal(lib.perfVerdict(rows,'T1').pass,false);
});

test('NQOE plant slide rejects 45 mm and measures the entire planted span',()=>{
  assert.equal(lib.slideVerdict([[[0,0,0],[.03,0,0]]],'Walk').pass,true);
  assert.equal(lib.slideVerdict([[[0,0,0],[.04,0,0]]],'Run').pass,true);
  assert.equal(lib.slideVerdict([[[0,0,0],[.045,0,0]]],'Run').pass,false);
  assert.equal(lib.slideVerdict([[[0,0,0],[.045,0,0],[0,0,0]]],'Walk').pass,false);
  assert.equal(lib.slideVerdict([],'Walk').pass,false);
});
test('NQOE foot gaps retain signed penetration and floating limits',()=>{
  assert.equal(lib.groundGapVerdict([-.02,0,.03]).pass,true);
  assert.equal(lib.groundGapVerdict([-.021]).pass,false);
  assert.equal(lib.groundGapVerdict([.031]).pass,false);
  assert.equal(lib.groundGapVerdict([NaN]).pass,false);
  assert.equal(lib.groundGapVerdict([]).pass,false);
});
test('NQOE loop seam rejects five degrees and handles quaternion double cover',()=>{
  assert.equal(lib.loopSeamVerdict({Hips:q(0)},{Hips:q(3)}).pass,true);
  assert.equal(lib.loopSeamVerdict({Hips:q(0)},{Hips:q(5)}).pass,false);
  assert.equal(lib.loopSeamVerdict({Hips:q(0)},{Hips:q(0).map(v=>-v)}).pass,true);
  assert.equal(lib.loopSeamVerdict({},{}).pass,false);
  assert.equal(lib.loopSeamVerdict({Hips:q(0)},{Spine:q(0)}).pass,false);
  assert.throws(()=>lib.quaternionDegrees([0,0,0,0],q(0)),/unit/);
});
test('NQOE pop excludes actual crossfades and requires non-crossfade evidence',()=>{
  const frame=(t,degrees,crossfade=false)=>({t,rotations:{Hips:q(degrees)},crossfade});
  assert.equal(lib.popVerdict([frame(0,0),frame(1/60,25)]).pass,true);
  assert.equal(lib.popVerdict([frame(0,0),frame(1/60,26)]).pass,false);
  assert.equal(lib.popVerdict([frame(0,0),frame(1/60,80,true),frame(2/60,0),frame(3/60,2)]).pass,true);
  assert.equal(lib.popVerdict([frame(0,0,true),frame(1/60,80,true)]).pass,false);
  assert.equal(lib.popVerdict([frame(0,0),frame(.5,1)]).pass,false);
});
test('NQOE hips drift and sit contact preserve world metres and seat height',()=>{
  assert.equal(lib.hipsDriftVerdict([0,0,0],[.02,2,0]).pass,true);
  assert.equal(lib.hipsDriftVerdict([0,0,0],[.021,0,0]).pass,false);
  assert.equal(lib.hipsDriftVerdict(null,[]).pass,false);
  const seat={hipsY:.52,seatY:.5,feetY:[0,.02],floorY:0};
  assert.equal(lib.sitGapVerdict(seat).pass,true);
  assert.equal(lib.sitGapVerdict({...seat,hipsY:.499}).pass,false);
  assert.equal(lib.sitGapVerdict({...seat,hipsY:.54}).pass,false);
  assert.equal(lib.sitGapVerdict({...seat,feetY:[.04,0]}).pass,false);
  assert.equal(lib.sitGapVerdict().pass,false);
});
test('NQOE drape rejects 1.7 stretch and missing/degenerate cloth witnesses',()=>{
  const bind=[[[0,0,0],[1,0,0]]];
  assert.equal(lib.stretchVerdict(bind,[[[0,0,0],[1.5,0,0]]]).pass,true);
  assert.equal(lib.stretchVerdict(bind,[[[0,0,0],[1.7,0,0]]]).pass,false);
  assert.equal(lib.stretchVerdict([],[]).pass,false);
  assert.equal(lib.stretchVerdict([[[0,0,0],[0,0,0]]],bind).pass,false);
});
test('NQOE scope rejects a left-sleeve logo, male chest band and wrong lettering/extras',()=>{
  assert.equal(lib.scopeVerdict(maleHs()).pass,true);
  const controls=[r=>{r.logoPixels.leftSleeve=1;},r=>{r.logoPixels.rightSleeve=0;},r=>{r.chestNavyPixels=1;},
    r=>{r.tag='THPT NGÔ QUYỀN';},r=>{r.extras=['bow'];},r=>{r.pocketEdgesVisible=false;},r=>{r.colours[0].actual=[20,0,0];}];
  for(const mutate of controls){const row=maleHs();mutate(row);assert.equal(lib.scopeVerdict(row).pass,false,mutate.toString());}
  const f={...maleHs(),gender:'female',tag:'THPT NGÔ QUYỀN',patchVisible:true,diacriticsVerified:true,navyRegions:['collar','lapels','cuffs','patch','trousers'],extras:['bow']};
  assert.equal(lib.scopeVerdict(f).pass,true);
  assert.equal(lib.scopeVerdict({...f,tag:'THPT NGO QUYEN'}).pass,false);
  assert.equal(lib.scopeVerdict({...f,navyRegions:['back']}).pass,false);
  assert.equal(lib.scopeVerdict({...f,navyRegions:[]}).pass,false);
  const winter={...maleHs(),key:'nq_hsw',navyRegions:['collar','hem','cuffs'],stripesFrontContinuous:true,stripesBackContinuous:true};
  assert.equal(lib.scopeVerdict(winter).pass,true);
  assert.equal(lib.scopeVerdict({...winter,stripesBackContinuous:false}).pass,false);
  assert.equal(lib.scopeVerdict({...winter,navyRegions:['collar']}).pass,false);
  const cn={...maleHs(),key:'nq_cn',logoPixels:{rightSleeve:0,leftSleeve:0,chest:0,back:0},extras:['cap','tassel']};
  assert.equal(lib.scopeVerdict(cn).pass,true);
  assert.equal(lib.scopeVerdict({...cn,extras:['cap']}).pass,false);
  assert.equal(lib.scopeVerdict().pass,false);
});
test('NQOE colour uses CIEDE2000 rather than RGB or CIE76 distance',()=>{
  assert.ok(Math.abs(lib.deltaE00([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)<.0001);
  assert.equal(lib.deltaE00([50,0,0],[50,0,0]),0);
  assert.throws(()=>lib.deltaE00([NaN,0,0],[50,0,0]),/Lab/);
});
test('NQOE diag delta rejects new classes, JS errors and duplicate growth',()=>{
  const a=[{kind:'class',class:'base',message:'old'}];
  assert.equal(lib.diagDelta(a,a).pass,true);
  assert.equal(lib.diagDelta(a,[]).pass,true);
  assert.equal(lib.diagDelta(a,[...a,{kind:'JS',message:'new error'}]).pass,false);
  assert.equal(lib.diagDelta(a,[...a,...a]).pass,false);
  assert.equal(lib.diagDelta(null,[]).pass,false);
});

test('NQOE pure facts do not change the pinned N2 registry or product inputs',()=>{
  const assets=readFileSync(new URL('../../js/assets.js',import.meta.url),'utf8');
  const n2=[...assets.match(/export const N2_FILES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  assert.equal(n2.length,16);
  assert.equal(n2.some(p=>p.includes('/nq_')),false);
});

test('NQOE command refuses every native stage without a certified receipt and S',()=>{
  const root=fileURLToPath(new URL('../../',import.meta.url));
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'nqoe-missing-receipt-'));
  try{
    for(const mode of ['perf','anim','wear','drape']){
      const stage=path.join(out,mode);
      const run=spawnSync(process.execPath,['tools/qa/nq/nqoe_cert.mjs','--mode',mode,'--root',root,'--tier','1','--out',stage,'--pin',path.join(out,'absent.json')],
        {cwd:root,encoding:'utf8',timeout:30000});
      assert.equal(run.status,2,run.stdout+run.stderr);
      const cert=JSON.parse(fs.readFileSync(path.join(stage,'cert.json'),'utf8'));
      assert.equal(cert.status,'BLOCKED');assert.equal(cert.pass,false);assert.equal(cert.capturesCreated,false);
      assert.ok(cert.failures.includes('pin.json unavailable/invalid'));
      assert.equal(cert.checks.measurements,undefined);
    }
    for(const value of [null,[]]){
      const pin=path.join(out,'invalid.json'),stage=path.join(out,value===null?'null':'array');fs.writeFileSync(pin,JSON.stringify(value));
      const run=spawnSync(process.execPath,['tools/qa/nq/nqoe_cert.mjs','--mode','perf','--root',root,'--tier','1','--out',stage,'--pin',pin],{cwd:root,encoding:'utf8',timeout:30000});
      assert.equal(run.status,2);assert.equal(JSON.parse(fs.readFileSync(path.join(stage,'cert.json'))).status,'BLOCKED');
    }
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('NQOE command recomputes local pin proof and refuses forged object/ancestry claims',()=>{
  const root=fileURLToPath(new URL('../../',import.meta.url));
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nqoe-local-pin-')),repo=path.join(dir,'repo');fs.mkdirSync(repo);
  const git=(...args)=>{
    const r=spawnSync('git',['-C',repo,...args],{encoding:'utf8',timeout:30000});
    assert.equal(r.status,0,r.stderr);return r.stdout.trim();
  };
  try{
    git('init','-q','-b','nqoe-fixture');git('config','user.name','NQOE fixture');git('config','user.email','fixture@example.invalid');
    fs.writeFileSync(path.join(repo,'README.md'),'NQOE isolated pin proof fixture\n');git('add','README.md');git('commit','-qm','fixture parent');
    const p0=git('rev-parse','HEAD'),files=[];
    for(const name of lib.NQ_ALL_PATHS){
      const target=path.join(repo,name),bytes=fixtureGlb();fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);
      files.push({path:name,sha256:digest(bytes),bytes:bytes.length});
    }
    git('add','assets','assets_lite');git('commit','-qm','fixture Q2 sixteen additions');const s=git('rev-parse','HEAD');
    const manifestText=JSON.stringify({schema:'hp.nqocq2-bundle/1',expectedParent:p0,files});
    const published={assetsSha:s,parent:p0,files:16,manifestSha256:digest(manifestText),tarSha256:'a'.repeat(64)};
    const proof={p0,s,cQ2:s,b:p0,manifestText,published,publication:{...published},objects:{},ancestors:{},filesAtS:[],diff:[]};
    fs.mkdirSync(path.join(repo,'js'));
    fs.writeFileSync(path.join(repo,'js/assets.js'),`export const ASSETS_SHA = '${s}';\nexport const NQ_FILES = [${lib.NQ_PATHS.map(p=>`'${p}'`).join(', ')}];\n`);
    fs.writeFileSync(path.join(repo,'js/world.js'),'');fs.writeFileSync(path.join(repo,'js/vehicles.js'),'');
    const pin=path.join(dir,'pin.json');fs.writeFileSync(pin,JSON.stringify(proof));
    const run=(label)=>{
      const out=path.join(dir,label),r=spawnSync(process.execPath,['tools/qa/nq/nqoe_cert.mjs','--mode','perf','--tier','1','--root',repo,'--out',out,'--pin',pin],{cwd:root,encoding:'utf8',timeout:30000});
      assert.equal(r.status,2,r.stdout+r.stderr);return JSON.parse(fs.readFileSync(path.join(out,'cert.json')));
    };
    const verified=run('valid-pin-unmeasured');
    assert.equal(verified.checks.pin.pass,true,'proof flags were false, but real local objects are valid');
    assert.equal(verified.status,'FAIL');assert.equal(verified.pass,false);assert.equal(verified.capturesCreated,false);
    assert.ok(verified.failures.includes('Native capture/input collector not implemented; evidence lint cannot certify a stage'));
    proof.s='e'.repeat(40);proof.objects[proof.s]=true;proof.ancestors[p0+':'+proof.s]=true;fs.writeFileSync(pin,JSON.stringify(proof));
    const forged=run('forged-object');assert.equal(forged.status,'BLOCKED');assert.equal(forged.checks.pin.pass,false);
    proof.s=s;fs.appendFileSync(path.join(repo,lib.NQ_ALL_PATHS[0]),'bad');
    const altered=fs.readFileSync(path.join(repo,lib.NQ_ALL_PATHS[0]));
    proof.pin={files:[{path:lib.NQ_ALL_PATHS[0],sha256:digest(altered),bytes:altered.length}]};fs.writeFileSync(pin,JSON.stringify(proof));
    const changed=run('changed-served-blob');assert.equal(changed.pass,false);assert.ok(changed.failures.some(f=>f.startsWith('served tree differs from S ')));
    fs.unlinkSync(path.join(repo,lib.NQ_ALL_PATHS[0]));
    const missing=run('missing-served-blob');assert.equal(missing.status,'FAIL');assert.ok(missing.failures.some(f=>f.startsWith('served blob unavailable ')));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
