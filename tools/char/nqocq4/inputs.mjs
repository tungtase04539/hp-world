import fs from 'node:fs/promises';
import path from 'node:path';
import {PATHS,facts16,sha256,jsonBytes,ROOT,BASE,R1,P2,PREVIOUS,git,json,save,need,fingerprint} from './common.mjs';
import {runtimePolicy} from '../nqo/runtime_motion.mjs';
import {assertRuntimePolicy} from '../nqo/audit.mjs';

export async function verifyInputs(out,{attach=process.env.MAC_ATTACH_DIR,previous=PREVIOUS}={}){
  need(attach,'MAC_ATTACH_DIR required');
  need(git(['branch','--show-current']).toString().trim()==='mac/NQOCQ4','own branch');
  git(['merge-base','--is-ancestor',BASE,'HEAD']);
  const pub=path.join(attach,'jobs-out/NQOCQ2/publish-rel1');
  const mb=await fs.readFile(path.join(pub,'NQOCQ2_MANIFEST.json')),manifest=JSON.parse(mb),published=await json(path.join(pub,'PUBLISHED.json'));
  need(published.assetsSha===R1&&published.files===16&&sha256(mb)===published.manifestSha256&&published.manifestSha256==='9c6a41f5bd3cb793e7dd948089a7f896f688332a026621de6e6d6d5cd22fc676','R1 receipt');
  const dry=await json(path.join(attach,'jobs-out/NQTAGPLAINB/mac/evidence/final-dry/dry.json'));
  need(dry.parent===R1&&dry.dryCommit===P2&&dry.files.length===2,'P2 approved plain-bar preimages');
  const pinned={
    'assets/n2/nq_hs_female.glb':['2d09ccce9a7c79d66ee3249b5f0ab5c65fb0f1c5','93a262d01b18c246519427abae199d4e9f3df42c80bb32ce0c6668ad3cf6744b'],
    'assets_lite/n2/nq_hs_female.glb':['40da87251e0aacee1e7fe409031f19c9b6ab58ad','542451836894583009a154f109a92c0d6f66de8c5536f18fd6985e98d9bf22a0'],
  };
  const report=git(['show',BASE+':docs/NQOCQ3_REPORT.md']).toString(),files=[];
  need(JSON.stringify(manifest.files.map(r=>r.path))===JSON.stringify(PATHS),'canonical preimage inventory');
  for(const name of PATHS){
    const old=manifest.files.find(r=>r.path===name),bar=dry.files.find(r=>r.path===name),commit=bar?P2:R1;
    const gitPreimage=git(['rev-parse',commit+':'+name]).toString().trim();git(['cat-file','-e',gitPreimage]);
    const expected=bar??old,bytes=git(['cat-file','blob',gitPreimage]);
    need(sha256(bytes)===expected.sha256&&bytes.length===expected.bytes,'preimage SHA/bytes '+name);
    if(bar)need(gitPreimage===pinned[name][0]&&expected.sha256===pinned[name][1],'P2 pinned blob '+name);
    else{const line=report.split('\n').find(s=>s.includes('| `'+name+'` |'));need(line?.includes('`'+gitPreimage+'`'),'R1 blob table '+name);}
    const target=path.join(out,'preimages',name);await fs.mkdir(path.dirname(target),{recursive:true});
    const existing=await fs.readFile(target).catch(()=>null);need(!existing||existing.equals(bytes),'existing preimage changed');if(!existing)await fs.writeFile(target,bytes);
    files.push({...facts16(bytes,name),id:old.id,tag:old.tag,tier:old.tier,gender:old.gender,commit,gitPreimage,verified:true});
  }
  // Only after ALL sixteen Git preimages have passed do we inspect other inputs.
  const frozen=[],exports=[],crops=[],tools=[],missingInputs=[],originalConfig=await json(path.join(previous,'inputs.json')),originalBaseline=await json(path.join(previous,'baseline.json'));
  for(const row of files.filter(r=>r.tier==='full')){
    const dir=path.join(previous,'frozen',row.tag),header=await json(path.join(dir,'surface.json'));
    frozen.push(await fingerprint(path.join(dir,'surface.json')),await fingerprint(path.join(dir,'concept.json')));
    for(const key of ['occupied','chart','region','skin','hair','triangle','authored']){const r=await fingerprint(path.join(dir,header[key].file));need(r.sha256===header[key].sha256&&r.bytes===header[key].bytes,'frozen '+key);frozen.push(r);}
    for(const tier of ['full','lite']){const e=await fingerprint(path.join(previous,'exports',row.tag,tier+'.glb'));need(e.sha256===originalBaseline.exports.find(r=>r.tag===row.tag&&r.tier===tier).sha256,'frozen export');exports.push(e);}
    const cropFile=path.join(originalConfig.crops,row.tag,'1_front.png'),expectedCrop=manifest.inputs.crops.find(r=>r.tag===row.tag);
    const crop=await fingerprint(cropFile).catch(e=>{if(e.code!=='ENOENT')throw e;missingInputs.push(cropFile);return{file:cropFile,sha256:expectedCrop.sha256,available:false};});
    need(crop.sha256===expectedCrop.sha256,'source crop');crops.push(crop);
  }
  const gltfpack=path.join(attach,'box-attach/A2G-in/gltfpack/library.js');
  for(const r of manifest.gltfpack.files){const f=await fingerprint(path.join(path.dirname(gltfpack),r.path));need(f.sha256===r.sha256,'local gltfpack hash');tools.push(f);}
  process.env.GLTFPACK_MODULE=gltfpack;assertRuntimePolicy(runtimePolicy);
  const result={schema:'hp.nqocq4-inputs/1',BASE,R1,P2,expectedPreimages:[R1,P2],files,previous,attach,gltfpack,frozen,exports,crops,tools,missingInputs,runtimePolicy,
    manifestSha256:sha256(mb),logoScope:'Q3 removed by NQOCQ4; R1 sleeve texels and approved P2 bar protected at every mip',meshyCredits:0,
    cameras:{viewport:[1280,720],dpr:1,fov:60,day:10,distanceM:{cloth:2,hair:2,anatomy:1},plates:['#E8EEF5','#20242A']}};
  await save(path.join(out,'inputs.json'),result);console.log('NQOCQ4_INPUTS verified=16 R1=14 P2_plain_bar=2');return result;
}
