await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {createHash}=await import('node:crypto');
process.env.GIT_NO_LAZY_FETCH='1';
const {envSkip,gitHas}=await import('../helpers/env_gate.mjs');
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const P0='0120be106238e95d8db230ce960061a1defa15ec';
const S='9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e';
const C_Q2='9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e';
const C_NPCQBpin3='0120be106238e95d8db230ce960061a1defa15ec';
const lib=()=>import('../../tools/qa/nq/nqoe_lib.mjs');
const git=(...args)=>execFileSync('git',args,{cwd:ROOT,timeout:30000,maxBuffer:64*1024*1024,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
const assets=()=>fs.readFileSync(new URL('../../js/assets.js',import.meta.url),'utf8');
const canonical=['hs','hsw','cn','le'].flatMap(k=>['male','female'].map(g=>`assets/n2/nq_${k}_${g}.glb`));
// Literal hashes/bytes are independently verified from the rel1 receipt at A0.
const CERTIFIED_ROWS=[
  {
    "path": "assets/n2/nq_cn_female.glb",
    "sha256": "7615b510cfe419342c73da2cf4937b12fe2a6a4366260923cf3d3eb2ca1b8846",
    "bytes": 12355228
  },
  {
    "path": "assets/n2/nq_cn_male.glb",
    "sha256": "cccc45bd32e0005550ab89afb00a2b28bc3abc45a6137c90b33d0ad7cb700f80",
    "bytes": 11322372
  },
  {
    "path": "assets/n2/nq_hs_female.glb",
    "sha256": "15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935",
    "bytes": 11180944
  },
  {
    "path": "assets/n2/nq_hs_male.glb",
    "sha256": "644515256da8f7cac982a5d7869e4befff1e2c071aa95af27c8d2f904c136f45",
    "bytes": 10003624
  },
  {
    "path": "assets/n2/nq_hsw_female.glb",
    "sha256": "a8ec75a289baf10c23175c755dcfe3f79d874305f1fb825c40bdc9ff318e076a",
    "bytes": 10761012
  },
  {
    "path": "assets/n2/nq_hsw_male.glb",
    "sha256": "f7f8cf0f804b7cacbd0af44fbc1fd1ff3b97338b5c168341944e72f1fe2dddb8",
    "bytes": 10607628
  },
  {
    "path": "assets/n2/nq_le_female.glb",
    "sha256": "1262c9412c501f57b8370109f4baff3401aaf22f6a7d4a2bee38c0a0b1361d58",
    "bytes": 9756572
  },
  {
    "path": "assets/n2/nq_le_male.glb",
    "sha256": "a3c3ee7b9619cd84054a9f5d06ccaabff3fda402b9cd2b9b78ff0411ca5148de",
    "bytes": 10914308
  },
  {
    "path": "assets_lite/n2/nq_cn_female.glb",
    "sha256": "ebf0e2558670ef82daf20c71fcb0e7dd7f38c1f194da7f2f4190cd08b27a9642",
    "bytes": 5637544
  },
  {
    "path": "assets_lite/n2/nq_cn_male.glb",
    "sha256": "1ed6b2458e0282e8499f8347407d659eef80495b566366c309719d69b47826e6",
    "bytes": 4902016
  },
  {
    "path": "assets_lite/n2/nq_hs_female.glb",
    "sha256": "8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698",
    "bytes": 5091800
  },
  {
    "path": "assets_lite/n2/nq_hs_male.glb",
    "sha256": "d81a4e37104bbc6796bc16dc19f994b28b73ceebb85d27c1c8a3eaf8432a2eed",
    "bytes": 4542808
  },
  {
    "path": "assets_lite/n2/nq_hsw_female.glb",
    "sha256": "da97fd6c95c4d3aedec2be7740e134386e0a335a3fb1bd8529f56d7d8960fb0e",
    "bytes": 4884668
  },
  {
    "path": "assets_lite/n2/nq_hsw_male.glb",
    "sha256": "e5def52b631d828bcef32f2dcb360a04275d9cd7458042fd64095a96f41dfd40",
    "bytes": 4896192
  },
  {
    "path": "assets_lite/n2/nq_le_female.glb",
    "sha256": "db1bce5ee0c9b947b2897623886fc81af40c0ee2f17a850f61022b94aea1414e",
    "bytes": 4532904
  },
  {
    "path": "assets_lite/n2/nq_le_male.glb",
    "sha256": "ea1f324e85378d0e0d65f41cfbaf9b34ac9b79ec9b69e403b0ea0776f6ad8b7c",
    "bytes": 4991752
  }
];
const skipFor=(commits)=>envSkip('NQOE3-published-objects',{missing:commits.filter(c=>!gitHas(c,ROOT)),owner:'NQOCQ2/NQOE3',hint:'supply local published asset history; no network fallback'});

test('NQOE3 registration contains exactly eight canonical paths visible to collectGlbUrls',async()=>{
  const {collectGlbUrls}=await import('../../tools/asset_urls.mjs');
  const source=assets(),line=/^export const NQ_FILES = (\[[^\n]*\]);$/m.exec(source);
  assert.ok(line,'NQ_FILES must be a static literal list');
  const paths=[...line[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);assert.deepEqual(paths,canonical);
  const urls=collectGlbUrls(p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
  for(const p of canonical)assert.ok(urls.includes(p),p);
});
test('NQOE3 pin live declaration is S or a certified descendant',t=>{
  const live=/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m.exec(assets())?.[1];
  assert.ok(live);assert.notEqual(live,P0,'registration must move the live pin from P0');
  const skip=skipFor([S,live]);if(skip)return t.skip(skip);
  assert.doesNotThrow(()=>git('merge-base','--is-ancestor',S,live));
});
test('NQOE3 pin ancestry, sixteen literal hashes and certified diff at the live pin',t=>{
  const live=/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m.exec(assets())?.[1];
  const skip=skipFor([P0,S,C_Q2,C_NPCQBpin3,live]);if(skip)return t.skip(skip);
  for(const c of [P0,C_Q2,C_NPCQBpin3])assert.doesNotThrow(()=>git('merge-base','--is-ancestor',c,S));
  assert.doesNotThrow(()=>git('merge-base','--is-ancestor',S,live));
  assert.equal(CERTIFIED_ROWS.length,16);
  for(const row of CERTIFIED_ROWS){const b=git('show',[live,row.path].join(':'));assert.equal(b.length,row.bytes,row.path);assert.equal(createHash('sha256').update(b).digest('hex'),row.sha256,row.path);}
  const changes=git('diff','--name-status','--no-renames',P0,S).toString().trim().split('\n');
  assert.equal(changes.length,16);for(const change of changes){const [status,p]=change.split('\t');assert.equal(status,'A');assert.ok(CERTIFIED_ROWS.some(r=>r.path===p),p);}
});
function fixtureGlb({tris=29900,clips=8,lite=false}={}){
  const names=['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'];
  const joints=['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase','Spine02','Spine01','Spine','LeftShoulder','LeftArm','LeftForeArm','LeftHand','neck','Head','head_end','headfront','RightShoulder','RightArm','RightForeArm','RightHand'];
  const png=Buffer.alloc(24);png.write('PNG',1);png.writeUInt32BE(lite?1024:2048,16);png.writeUInt32BE(lite?1024:2048,20);
  const doc={asset:{version:'2.0'},meshes:[{primitives:[{indices:0}]}],accessors:[{count:tris*3}],nodes:joints.map(name=>({name})),skins:[{joints:joints.map((_,i)=>i)}],animations:names.slice(0,clips).map(name=>({name})),bufferViews:[{buffer:0,byteLength:24}],images:[{bufferView:0,mimeType:'image/png'}],buffers:[{byteLength:24}],...(lite?{extensionsUsed:['EXT_meshopt_compression']}:{})};
  const json=Buffer.from(JSON.stringify(doc).padEnd(Math.ceil(JSON.stringify(doc).length/4)*4,' '));
  const b=Buffer.alloc(12+8+json.length+8+png.length);b.writeUInt32LE(0x46546c67);b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(json.length,12);b.writeUInt32LE(0x4e4f534a,16);json.copy(b,20);b.writeUInt32LE(png.length,20+json.length);b.writeUInt32LE(0x004e4942,24+json.length);png.copy(b,28+json.length);return b;
}
test('NQOE3 glbFacts and structural gates accept full/lite and reject 31k triangles or seven clips',async()=>{
  const {glbFacts,glbVerdict}=await lib();
  assert.equal(glbVerdict(glbFacts(fixtureGlb()),'full').pass,true);
  assert.equal(glbVerdict(glbFacts(fixtureGlb({tris:14900,lite:true})),'lite').pass,true);
  assert.equal(glbVerdict(glbFacts(fixtureGlb({tris:31000})),'full').pass,false);
  assert.equal(glbVerdict(glbFacts(fixtureGlb({clips:7})),'full').pass,false);
  assert.throws(()=>glbFacts(new Uint8Array(12)),/GLB/);
  const bad=fixtureGlb();bad.writeUInt32LE(bad.length+4,8);assert.throws(()=>glbFacts(bad),/length/);
});
test('NQOE3 pinVerdict rejects receipt/hash/ancestry/diff mismatches and missing evidence',async()=>{
  const {pinVerdict}=await lib();
  const good={schema:'hp.nqocq2-bundle/1',expectedParent:P0,manifestSha256:'a'.repeat(64),receipt:{parent:P0,assetsSha:S,files:16,tarSha256:'b'.repeat(64),manifestSha256:'a'.repeat(64)},published:{parent:P0,assetsSha:S,files:16,tarSha256:'b'.repeat(64)},ancestors:[{sha:P0,ok:true},{sha:C_Q2,ok:true},{sha:C_NPCQBpin3,ok:true}],requiredAncestors:[P0,C_Q2,C_NPCQBpin3],S,files:CERTIFIED_ROWS.map(r=>({...r,actualSha256:r.sha256,actualBytes:r.bytes})),diff:CERTIFIED_ROWS.map(r=>({path:r.path,status:'A'}))};
  assert.equal(pinVerdict(good).pass,true);
  const replacement=structuredClone(good);replacement.files[0].previousSha256='d'.repeat(64);replacement.files[0].previousBytes=100;Object.assign(replacement.diff[0],{status:'M',parentSha256:'d'.repeat(64),parentBytes:100});assert.equal(pinVerdict(replacement).pass,true);replacement.diff[0].parentBytes++;assert.equal(pinVerdict(replacement).pass,false);
  for(const mutate of [x=>x.receipt.files=15,x=>x.manifestSha256='c'.repeat(64),x=>x.ancestors=[],x=>x.files[0].actualBytes++,x=>x.diff.push({path:'assets/other.glb',status:'A'}),x=>x.diff[0].status='D',x=>x.files.pop()]){const x=structuredClone(good);mutate(x);assert.equal(pinVerdict(x).pass,false);}
  assert.equal(pinVerdict({}).pass,false);
});
function perfRows(extra={}){
  return Array.from({length:5},(_,pair)=>['A','B','B','A'].map((side,order)=>({pair,order,side,view:'square',gpu:'ANGLE Apple Metal',tier:1,profile:'T1',viewport:'430x932@3',S,frames:60,valid:true,errors:0,gpuMemMiB:side==='A'?310:320,calls:side==='A'?200:210,tris:side==='A'?1100000:1105000,programs:side==='A'?10:11,frame_p95:side==='A'?30:31,distinctTemplates:8,...(side==='B'?extra:{})}))).flat();
}
test('NQOE3 perfVerdict applies inherited deltas, rejects +17 calls, bad timing, missing or invalid pairs',async()=>{
  const {perfVerdict}=await lib();
  const yes=perfVerdict(perfRows(),'T1');assert.equal(yes.pass,true);assert.equal(yes.inherited,true);
  assert.equal(perfVerdict(perfRows({calls:217}),'T1').pass,false);
  assert.equal(perfVerdict(perfRows({frame_p95:34}),'T1').pass,false);
  assert.equal(perfVerdict(perfRows().slice(1),'T1').pass,false);
  assert.equal(perfVerdict(perfRows({gpu:'SwiftShader'}),'T1').pass,false);
  assert.equal(perfVerdict(perfRows({programs:12}),'T1').pass,false);
  assert.equal(perfVerdict([],'T1').pass,false);
  const cold=perfRows().slice(0,4).map(r=>({...r,phase:'fresh',run:r.order,calls:100,tris:500000,gpuMemMiB:r.side==='B'?301:100}));
  assert.equal(perfVerdict([...perfRows(),...cold],'T1').pass,false,'cold B must not be hidden by warm A residency');
  const absolute=perfRows().map(r=>({...r,gpuMemMiB:100,calls:100,tris:500000}));assert.equal(perfVerdict(absolute,'T1').inherited,false);assert.equal(perfVerdict(absolute,'T1').pass,true);assert.equal(perfVerdict(absolute.map(r=>({...r,calls:r.side==='B'?181:100})),'T1').pass,false);
  for(const [profile,tier,ratio]of [['T2M',2,1.08],['T3',3,1.05]]){const rows=absolute.map(r=>({...r,profile,tier,frame_p95:r.side==='B'?30*ratio:30}));assert.equal(perfVerdict(rows,profile).pass,true);assert.equal(perfVerdict(rows.map(r=>r.side==='B'?{...r,frame_p95:r.frame_p95+.01}:r),profile).pass,false);}
});
test('NQOE3 plant slide rejects 45 mm and separates plant intervals',async()=>{
  const {slideVerdict}=await lib();
  const points=d=>[{planted:true,position:[0,0,0]},{planted:true,position:[d,0,0]}];
  assert.equal(slideVerdict(points(.03),'Walk').pass,true);assert.equal(slideVerdict(points(.045),'Walk').pass,false);
  assert.equal(slideVerdict(points(.04),'Run').pass,true);assert.equal(slideVerdict(points(.045),'Run').pass,false);
  assert.equal(slideVerdict([{planted:true,position:[0,0,0]},{planted:false,position:[1,0,0]},{planted:true,position:[1,0,0]},{planted:true,position:[1.01,0,0]}],'Walk').pass,true);
  assert.equal(slideVerdict([],'Walk').pass,false);
});
test('NQOE3 ground gap, hips drift, seam and pop preserve boundary and reject missing evidence',async()=>{
  const {groundGapVerdict,hipsDriftVerdict,loopSeamVerdict,popVerdict,quaternionAngle}=await lib();
  assert.equal(groundGapVerdict([-.02,.03]).pass,true);assert.equal(groundGapVerdict([-.021]).pass,false);assert.equal(groundGapVerdict([.031]).pass,false);
  assert.equal(hipsDriftVerdict([0,1,0],[.02,2,0]).pass,true);assert.equal(hipsDriftVerdict([0,0,0],[.021,0,0]).pass,false);
  const q=d=>[0,Math.sin(d*Math.PI/360),0,Math.cos(d*Math.PI/360)];
  assert.ok(Math.abs(quaternionAngle(q(0),q(30))-30)<1e-9);assert.equal(Number.isNaN(quaternionAngle([0,0,0,0],q(0))),true);
  assert.equal(loopSeamVerdict([{bone:'Hips',first:q(0),last:q(3)}]).pass,true);
  assert.equal(loopSeamVerdict([{bone:'Hips',first:q(0),last:q(5)}]).pass,false);
  assert.equal(popVerdict([{dt:1/60,from:q(0),to:q(26),crossfade:false}]).pass,false);
  assert.equal(popVerdict([{dt:1/60,from:q(0),to:q(26),crossfade:true}]).pass,true);
  for(const fn of [groundGapVerdict,loopSeamVerdict,popVerdict])assert.equal(fn([]).pass,false);
});
test('NQOE3 sit gap, stretch and gesture gates reject buried hips, 1.7 stretch and low hands',async()=>{
  const {sitGapVerdict,stretchVerdict,gestureVerdict}=await lib();
  assert.equal(sitGapVerdict([{hipsY:1,seatY:.98,footGap:0}]).pass,true);assert.equal(sitGapVerdict([]).pass,false);assert.equal(stretchVerdict([]).pass,false);assert.equal(sitGapVerdict([{hipsY:.97,seatY:.98,footGap:0}]).pass,false);
  assert.equal(stretchVerdict([{bind:1,skinned:1.5}]).pass,true);assert.equal(stretchVerdict([{bind:1,skinned:1.7}]).pass,false);
  assert.equal(gestureVerdict('Wave',[{head:[0,1.7,0],hand:[0,1.65,0]}]).pass,true);
  assert.equal(gestureVerdict('Wave',[{head:[0,1.7,0],hand:[0,1.5,0]}]).pass,false);
  assert.equal(gestureVerdict('Phone',[{head:[0,1.7,0],hand:[.19,1.7,0]},{head:[0,1.7,0],hand:[1,1,0]}]).pass,true);
  assert.equal(gestureVerdict('Phone',[{head:[0,1.7,0],hand:[1,1,0]}]).pass,false);
});
test('NQOE3 scope rejects left sleeve, wrong tag/bow/cap, male navy and colour drift',async()=>{
  const {scopeVerdict}=await lib();
  const sample={key:'hs',gender:'female',logos:['right_upper_sleeve'],tag:'THPT NGÔ QUYỀN',tagLocation:'left_chest',navyRegions:['collar','v_lapels','cuffs','patch'],bow:true,cap:false,tassel:false,deltaE00:[18],reviewed:true};
  assert.equal(scopeVerdict(sample).pass,true);
  for(const patch of [{logos:['left_upper_sleeve']},{tag:'THPT NGO QUYEN'},{navyRegions:['chest_band']},{deltaE00:[18.1]},{cap:true},{reviewed:false}])assert.equal(scopeVerdict({...sample,...patch}).pass,false);
  assert.equal(scopeVerdict({key:'hs',gender:'male',logos:['right_upper_sleeve'],tag:null,bow:false,cap:false,tassel:false,navyRegions:[],chestNavyPixels:1,pocketEdgesVisible:true,deltaE00:[0],reviewed:true}).pass,false);
  assert.equal(scopeVerdict({}).pass,false);
});
test('NQOE3 diag delta preserves inherited classes and rejects new JS or class errors',async()=>{
  const {diagDelta}=await lib();
  const a={classes:['old'],js:['old exception']};
  assert.equal(diagDelta(a,a).pass,true);assert.equal(diagDelta(a,{classes:['old','new'],js:['old exception']}).pass,false);
  assert.equal(diagDelta(a,{classes:['old'],js:['old exception','new exception']}).pass,false);
  assert.equal(diagDelta({},{}).pass,false);
});

test('NQOE3 CLI import is inert and targeted view runs are explicitly partial',async()=>{
  const {parseOptions}=await import('../../tools/qa/nq/nqoe_cert.mjs');
  const full=parseOptions(['--mode','perf','--tier','1','--root','.', '--out','unused']);assert.equal(full.view,null);assert.equal(full.profile,'T1');assert.equal(full.pairs,5);assert.equal(full.phoneSheetsOnly,false);
  const partial=parseOptions(['--mode','perf','--tier','1','--root','.', '--out','unused','--view','far_row']);assert.equal(partial.view,'far_row');assert.equal(parseOptions(['--mode','anim','--out','unused','--phone-sheets-only']).phoneSheetsOnly,true);
  assert.throws(()=>parseOptions(['--mode','perf','--out','unused','--phone-sheets-only']),/matching mode/);assert.throws(()=>parseOptions(['--mode','anim','--out','unused','--local-scope-only']),/matching mode/);assert.throws(()=>parseOptions(['--mode','perf','--out','unused','--view','missing']),/view/);assert.throws(()=>parseOptions(['--mode','perf','--out','unused','--pairs','4']),/pairs/);
});
