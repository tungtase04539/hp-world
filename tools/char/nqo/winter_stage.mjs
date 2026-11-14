// Offline NQOCW input receipt. No downloads or asset-ref writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sha256, jsonBytes } from './bundle.mjs';
import { readGlb } from '../../lib/glb_io.mjs';
import { JOINTS } from '../../npcm/feasibility/glb.mjs';
export const FIX_BASE='32a5cd83553c72527eca43756c004f650cff7242';
const root=fileURLToPath(new URL('../../../',import.meta.url));
export async function winterStage(options){
  const {out,input,prompts,logo,permission,gltfpack}=options;
  if([out,input,prompts,logo,permission,gltfpack].some(v=>!v))throw Error('NQOCW stage paths required');
  const manifestBytes=await fs.readFile(path.join(input,'MANIFEST.json')),manifest=JSON.parse(manifestBytes),p=JSON.parse(await fs.readFile(prompts));
  const entries=manifest.entries,files=[];
  if(manifest.schema!=='hp.nqoc-in/1'||entries?.length!==2||entries.map(e=>e.id).sort().join()!=='P7,P8')throw Error('NQOCW requires P7/P8 only');
  for(const e of entries){
    if(e.key!=='nq_hsw'||e.source!=='v0'||e.tag!==`NQO_${e.id}_nq_hsw_${e.gender==='male'?'m':'f'}`||e.gender!==(e.id==='P7'?'male':'female')||e.rigHeightM!==(e.id==='P7'?1.70:1.58))throw Error('NQOCW entry contract');
    if(JSON.stringify(e.actionIds)!==JSON.stringify(p.meshy_anim[e.gender]))throw Error('NQOCW action IDs');
    if(Object.keys(e.files).sort().join()!=='anim.glb,back.png,front.png,rig.glb')throw Error('NQOCW source inventory');
    for(const [name,hash]of Object.entries(e.files)){
      const bytes=await fs.readFile(path.join(input,e.tag,name));if(sha256(bytes)!==hash)throw Error('NQOCW source SHA '+e.tag+'/'+name);
      files.push({path:e.tag+'/'+name,sha256:hash,bytes:bytes.length});
    }
  }
  const renames=JSON.parse(await fs.readFile(new URL('./clip_names.json',import.meta.url)));
  if(JSON.stringify(renames)!==JSON.stringify(p.meshy_anim.rename))throw Error('NQOCW rename map');
  const logoBytes=await fs.readFile(logo),expected=(await fs.readFile(logo+'.sha256','utf8')).trim().split(/\s+/)[0];
  if(sha256(logoBytes)!==expected)throw Error('NQOCW logo SHA');
  const authority=await fs.readFile(permission,'utf8');if(!authority.includes('jacket_sleeve_right'))throw Error('NQOCW jacket permission required');
  const packFiles=[];
  for(const [name,prefix]of [['library.js','fdeee2ee7b382893'],['library.wasm','ddd1658ec64b9591']]){
    const hash=sha256(await fs.readFile(path.join(path.dirname(gltfpack),name)));if(!hash.startsWith(prefix))throw Error('NQOCW encoder SHA '+name);packFiles.push({path:name,sha256:hash});
  }
  const git=args=>execFileSync('git',args,{cwd:root,timeout:60000,maxBuffer:128*1048576});
  const sourcePin=(await fs.readFile(path.join(root,'js/assets.js'),'utf8')).match(/ASSETS_SHA = '([a-f0-9]{40})'/)?.[1];if(!sourcePin)throw Error('NQOCW pin');
  git(['cat-file','-e',sourcePin+'^{commit}']);const parent=git(['rev-parse','--verify','origin/assets-storage']).toString().trim(),pinJoints={};
  for(const gender of ['male','female']){
    const g=readGlb(git(['show',sourcePin+':assets/n2/phuong_do_'+gender+'.glb'])).json;pinJoints[gender]=g.skins[0].joints.map(i=>g.nodes[i].name);
    if([...pinJoints[gender]].sort().join()!==[...JOINTS].sort().join())throw Error('NQOCW pinned joints');
  }
  const inputs={manifestSha256:sha256(manifestBytes),promptsSha256:sha256(await fs.readFile(prompts)),logoSha256:expected,permissionSha256:sha256(Buffer.from(authority)),sourcePin,pinJoints,files};
  const stage={schema:'hp.nqocw-stage/1',validationBase:FIX_BASE,parent,entries,paths:{input,prompts,logo,permission,gltfpack},inputs,gltfpack:{version:'1.3.0',files:packFiles,args:['-c','-noq','-kv','-kn','-km','-ke']}};
  await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'stage.json'),jsonBytes(stage));
  console.log('NQO_MESHY_WINTER_ALL entries=2 files=8 sha256=OK actionIds=OK rename=OK logo=OK gltfpack=OK');return stage;
}
