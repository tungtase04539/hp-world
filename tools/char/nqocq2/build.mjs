#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import http from 'node:http';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readGlb, writeGlb, imageBytes } from '../../lib/glb_io.mjs';
import { inspectGLB } from '../../npcm/validate.mjs';
import { getSharp, rgbToLab, deltaE2000 } from '../../npc4_lite_rebuild.mjs';
import { PATHS, sha256, jsonBytes, assertParent, facts16, packQualityBundle, verifyQualityBundle } from './bundle.mjs';
import { REGIONS, SAMPLE_RECTS, sampleConcept, freezeSurface, tierMask, correctRegion, padCharts, repairOutliers, decontaminateHairEdges, copyClothSurface, encodeTier, resizeSurface, cleanOwnerLogo, regionMedian } from './texture.mjs';
import { motionGate, measureQuality, measureCloth, measureHair, measurePlateBackground, measureBadge } from './metrics.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const git=(args,options={})=>execFileSync('git',args,{cwd:root,timeout:60000,maxBuffer:256*1048576,...options});
const readJSON=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const writeJSON=(file,data)=>fs.writeFile(file,jsonBytes(data));
const parse=args=>{const out={};for(let i=0;i<args.length;i++){if(!/^--[a-z-]+$/.test(args[i])||!args[i+1])throw Error('NQOCQ2 expected --key value');out[args[i].slice(2)]=args[++i];}return out;};
const EXPECTED=[['P1','nq_hs','male'],['P2','nq_hs','female'],['P3','nq_cn','male'],['P4','nq_cn','female'],['P5','nq_le','male'],['P6','nq_le','female'],['P7','nq_hsw','male'],['P8','nq_hsw','female']];
export const WRITE_SET=Object.freeze(['tools/char/nqocq2/build.mjs','tools/char/nqocq2/texture.mjs','tools/char/nqocq2/metrics.mjs','tools/char/nqocq2/bundle.mjs','tools/char/nqocq2/preview.mjs','tools/char/nqocq2/preview.html','tests/nqo/nqocq2_quality.test.mjs','docs/NQOCQ2_REPORT.md','docs/NQOCQ2FFU_REPORT.md']);

// Historical parents remain useful for diagnostics after the shared asset ref
// advances. They cannot authorize an accepted bundle or dry publication.
export function publicationGate(expectedParent,actualParent) {
  return {pass:expectedParent===actualParent,expectedParent,actualParent};
}
function publicationPreflight(c) {
  const result=publicationGate(c.OLD,git(['rev-parse','refs/heads/assets-storage']).toString().trim());
  if(!result.pass&&c.diagnosticOnly!==true)assertParent(result.actualParent,c.OLD);
  return {...result,diagnosticOnly:c.diagnosticOnly===true};
}

export function validateEntries(six,winter,prompts) {
  if(!Array.isArray(six)||six.length!==6||!Array.isArray(winter)||winter.length!==2)throw Error('NQOCQ2 stage6/stageWinter count');
  const all=[...six,...winter];for(const field of ['id','tag'])if(new Set(all.map(e=>e[field])).size!==8)throw Error('NQOCQ2 unique '+field);
  const pairs=new Set();for(const[id,key,gender]of EXPECTED){
    const e=all.find(e=>e.id===id),pair=key+'/'+gender;if(!e||e.key!==key||e.gender!==gender||e.tag!==`NQO_${id}_${key}_${gender[0]}`||pairs.has(pair))throw Error('NQOCQ2 input id/tag/key/gender '+id);pairs.add(pair);
    if(!Number.isFinite(e.rigHeightM)||e.rigHeightM<1.4||e.rigHeightM>2)throw Error('NQOCQ2 rig height '+id);
    if(id==='P2'&&e.source!=='_r1')throw Error('NQOCQ2 P2 must be _r1');
    if(JSON.stringify(e.actionIds)!==JSON.stringify(prompts.meshy_anim?.[gender]))throw Error('NQOCQ2 action IDs '+id);
    if(!e.files||Object.keys(e.files).sort().join()!==['anim.glb','back.png','front.png','rig.glb'].join()||Object.values(e.files).some(v=>!/^[a-f0-9]{64}$/.test(v)))throw Error('NQOCQ2 source file inventory/SHA '+id);
  }
  if(six.some(e=>!/^P[1-6]$/.test(e.id))||winter.some(e=>!/^P[78]$/.test(e.id)))throw Error('NQOCQ2 two-root source membership');return EXPECTED.map(([id])=>all.find(e=>e.id===id));
}

function sourceCorrespondence(rig,anim) {
  const a=inspectGLB(writeGlb(rig)),b=inspectGLB(writeGlb(anim));
  if(a.json.meshes.length!==b.json.meshes.length)throw Error('NQOCQ2 donor mesh correspondence');let primitives=0;
  for(let m=0;m<a.json.meshes.length;m++){
    const ap=a.json.meshes[m].primitives,bp=b.json.meshes[m].primitives;if(ap.length!==bp.length)throw Error('NQOCQ2 donor primitive correspondence');
    for(let p=0;p<ap.length;p++){
      if(ap[p].material!==bp[p].material)throw Error('NQOCQ2 donor material correspondence');
      for(const key of ['TEXCOORD_0','POSITION']){const av=a.accessor(ap[p].attributes[key]),bv=b.accessor(bp[p].attributes[key]);if(av.length!==bv.length||av.some((v,i)=>Math.abs(v-bv[i])>1e-6))throw Error('NQOCQ2 donor '+key+' correspondence');}
      const ai=a.accessor(ap[p].indices),bi=b.accessor(bp[p].indices);if(ai.length!==bi.length||ai.some((v,i)=>v!==bi[i]))throw Error('NQOCQ2 donor index correspondence');primitives++;
    }
  }
  return{primitives,positions:true,uv:true,index:true,material:true};
}

export async function stageWinter(options) {
  const c=options.config??options,out=path.resolve(options.out??c.out),six=await readJSON(path.join(c.source6,'MANIFEST.json')),winter=await readJSON(path.join(c.winter,'MANIFEST.json')),prompts=await readJSON(c.prompts);
  if(six.schema!=='hp.nqoc-in/1'||winter.schema!=='hp.nqoc-in/1')throw Error('NQOCQ2 input schema');const entries=validateEntries(six.entries,winter.entries,prompts),files=[],correspondence=[];
  for(const e of entries){
    const input=/^P[78]$/.test(e.id)?c.winter:c.source6;
    for(const[name,expected]of Object.entries(e.files)){const bytes=await fs.readFile(path.join(input,e.tag,name));if(sha256(bytes)!==expected)throw Error('NQOCQ2 source SHA '+e.tag+'/'+name);files.push({root:input===c.winter?'winter':'source6',path:e.tag+'/'+name,sha256:expected,bytes:bytes.length});}
    correspondence.push({tag:e.tag,...sourceCorrespondence(readGlb(await fs.readFile(path.join(input,e.tag,'rig.glb'))),readGlb(await fs.readFile(path.join(input,e.tag,'anim.glb'))))});
  }
  const renames=await readJSON(new URL('../nqo/clip_names.json',import.meta.url));if(JSON.stringify(renames)!==JSON.stringify(prompts.meshy_anim.rename))throw Error('NQOCQ2 rename map');
  const result={schema:'hp.nqocq2-stage/1',base:c.BASE,sourcePin:c.P,expectedParent:c.OLD,entries,files,correspondence,sourceManifests:[{root:'source6',sha256:sha256(await fs.readFile(path.join(c.source6,'MANIFEST.json')))},{root:'winter',sha256:sha256(await fs.readFile(path.join(c.winter,'MANIFEST.json')))}]};
  await fs.mkdir(out,{recursive:true});await writeJSON(path.join(out,'stage.json'),result);console.log('NQO_MESHY_WINTER_ALL files=8 sha256=OK tags=P7,P8 actions=OK');return result;
}

export async function preflight(config,out) {
  const c=typeof config==='string'?await readJSON(config):config;await fs.mkdir(out,{recursive:true});
  const BASE=git(['rev-parse',c.BASE+'^{commit}']).toString().trim(),head=git(['rev-parse','HEAD']).toString().trim();
  if(BASE!==c.BASE)throw Error('NQOCQ2 invalid dispatch BASE');
  git(['merge-base','--is-ancestor',BASE,head]);
  const pin=(await fs.readFile(path.join(root,'js/assets.js'),'utf8')).match(/ASSETS_SHA = '([a-f0-9]{40})'/)?.[1];if(pin!==c.P)throw Error('NQOCQ2 P mismatch');
  git(['cat-file','-e',c.P+'^{commit}']);await writeJSON(path.join(out,'publication_gate.json'),publicationPreflight(c));git(['merge-base','--is-ancestor',c.P,c.OLD]);
  const publication=await readJSON(c.receipt);assertParent(publication.expectedParent,c.OLD);
  const existing=git(['ls-tree','-r','--name-only',c.OLD,'--',...PATHS]).toString().trim();if(existing)throw Error('NQOCQ2 parent collision: '+existing);
  const checks=[['tools/char/nqo/build.mjs','export function clipRole\\('],['tools/char/nqo/pipeline.mjs','export async function stage\\(options\\)'],['tools/char/nqo/export.py','Arm/Hand sum >0\\.25'],['tools/char/nqo/texture.mjs','export function repairRegionTexels\\('],['tools/char/nqo/face_geometry.mjs','export async function protectFaceGeometry\\('],['tools/char/nqo/decal_geometry.mjs','export async function poseDecalAnatomy\\('],['tools/char/nqo/decal_geometry.mjs','export function projectNameTag\\('],['tools/char/nqo/audit.mjs','export function auditMotionGate\\('],['tools/char/nqo/audit.mjs','export function assertRuntimePolicy\\('],['tools/char/nqo/runtime_motion.mjs','export async function runtimeMotionMetrics\\('],['tools/char/nqo/reference.mjs','export async function buildReference\\('],['tools/char/nqo/bundle.mjs','export function ustar\\('],['tools/char/nqo/bundle.mjs','export function untar\\('],['tools/qa/gpulock.mjs','export async function acquireGpu\\(']];
  const requires=checks.map(([file,expression])=>{const bytes=git(['show',BASE+':'+file]);return{file,expression,sha256:sha256(bytes),pass:new RegExp(expression,'m').test(bytes.toString())};});await writeJSON(path.join(out,'requires.json'),requires);if(requires.some(r=>!r.pass))throw Error('NQOCQ2 missing REQUIRES');
  const changed=git(['diff','--name-only',c.BASE]).toString().trim().split('\n').filter(Boolean),untracked=git(['ls-files','--others','--exclude-standard']).toString().trim().split('\n').filter(Boolean),outside=[...changed,...untracked].filter(n=>!WRITE_SET.includes(n));
  await writeJSON(path.join(out,'scope.json'),{schema:'hp.nqocq2-scope/1',base:c.BASE,writeSet:WRITE_SET,legacyReadOnly:'tools/char/nqo/',dispatchDisjoint:true,changed,untracked,outside});if(outside.length)throw Error('NQOCQ2 scope outside WRITE_SET');
  const expectedLogo=(await fs.readFile(c.logo+'.sha256','utf8')).trim().split(/\s+/)[0];if(sha256(await fs.readFile(c.logo))!==expectedLogo)throw Error('NQOCQ2 owner logo SHA');
  const gltfpack=[];for(const[name,prefix]of[['library.js','fdeee2ee7b382893'],['library.wasm','ddd1658ec64b9591']]){const bytes=await fs.readFile(path.join(path.dirname(c.gltfpack),name)),hash=sha256(bytes);if(!hash.startsWith(prefix))throw Error('NQOCQ2 gltfpack SHA');gltfpack.push({path:name,bytes:bytes.length,sha256:hash});}
  process.env.GLTFPACK_MODULE=c.gltfpack;
  const{stage}=await import('../nqo/pipeline.mjs');const legacy=await stage({input:c.source6,prompts:c.prompts,logo:c.logo,permission:c.permission,crops:c.crops,gltfpack:c.gltfpack,out:path.join(out,'legacy')});
  const receipt=await stageWinter({config:c,out}),inputs={sourceManifests:receipt.sourceManifests,files:receipt.files,logo:{sha256:expectedLogo,sidecarSha256:sha256(await fs.readFile(c.logo+'.sha256')),permissionSha256:sha256(await fs.readFile(c.permission)),scope:['shirt_sleeve_right','jacket_sleeve_right']},promptsSha256:sha256(await fs.readFile(c.prompts)),publicationSha256:sha256(await fs.readFile(c.receipt)),pinJoints:legacy.inputs.pinJoints,crops:[]};
  for(const e of receipt.entries){const bytes=await fs.readFile(path.join(c.crops,e.tag,'1_front.png'));inputs.crops.push({tag:e.tag,path:e.tag+'/1_front.png',sha256:sha256(bytes)});}
  const tools=[];for(const dir of ['tools/char/nqo','tools/char/nqocq2'])for(const name of (await fs.readdir(path.join(root,dir))).sort())if(/\.(mjs|py|json|html)$/.test(name)){const bytes=await fs.readFile(path.join(root,dir,name));tools.push({path:dir+'/'+name,sha256:sha256(bytes),bytes:bytes.length});}
  for(const subset of ['latin','latin-ext','vietnamese']){const name=`assets/fonts/be-vietnam-pro-${subset}-700-normal.woff2`,bytes=await fs.readFile(path.join(root,name));tools.push({path:name,sha256:sha256(bytes),bytes:bytes.length});}
  const{runtimePolicy}=await import('../nqo/runtime_motion.mjs'),{assertRuntimePolicy}=await import('../nqo/audit.mjs');assertRuntimePolicy(runtimePolicy);
  const result={...receipt,inputs,inputsSha256:sha256(jsonBytes(inputs)),gltfpack:{version:'1.3.0',args:['-c','-noq','-kv','-kn','-km','-ke'],files:gltfpack},tools,generatorSha256:sha256(jsonBytes(tools)),runtimePolicy,legacyReceiptParentIgnored:legacy.parent};await writeJSON(path.join(out,'receipt.json'),result);
  const fu=publication.decisions.find(s=>s.startsWith('DECISION NQOCFU ')),chain=publication.decisions.find(s=>s.startsWith('DECISION NQOCW-chain '));if(!fu?.includes('92/96')||!fu.includes('alignSoles')||!chain?.includes('NQOCQ2')||!chain.includes('ABANDON'))throw Error('NQOCQ2 authority logs missing');
  console.log(fu);console.log(chain);return result;
}

const arrayTypes={occupied:Uint8Array,chart:Uint32Array,region:Uint16Array,skin:Uint8Array,hair:Uint8Array,triangle:Int32Array,authored:Uint8Array};
async function storeFrozen(directory,surface) {
  await fs.mkdir(directory,{recursive:true});const header={...surface};for(const[key]of Object.entries(arrayTypes)){const value=surface[key],bytes=Buffer.from(value.buffer,value.byteOffset,value.byteLength);await fs.writeFile(path.join(directory,key+'.bin'),bytes,{mode:0o444});header[key]={file:key+'.bin',sha256:sha256(bytes),bytes:bytes.length};}await writeJSON(path.join(directory,'surface.json'),header);return header;
}
export async function loadFrozen(directory) {
  const header=await readJSON(path.join(directory,'surface.json')),surface={...header};for(const[key,Type]of Object.entries(arrayTypes)){const bytes=await fs.readFile(path.join(directory,header[key].file));if(sha256(bytes)!==header[key].sha256)throw Error('NQOCQ2 frozen mask tampered '+key);const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);surface[key]=new Type(buffer);}return surface;
}
function roleImages(g) {const m=g.materials[g.meshes[0].primitives[0].material];return{base:g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source,normal:g.textures[m.normalTexture.index].source,MR:g.textures[m.pbrMetallicRoughness.metallicRoughnessTexture.index].source};}
export function drawNameTag(ctx,proof) {
  if(!['latin','latin-ext','vietnamese'].every(s=>proof?.loaded?.includes(s))||proof?.checks?.O!==true||proof?.checks?.E!==true)throw Error('NQOCQ2 Be Vietnam Pro including Vietnamese font/diacritic proof required before drawing');
  const fontPx=132,baselinePx=[152,344,536],lines=['THPT','NGÔ','QUY\u1ec0N'].map(text=>text.normalize('NFC')),size=[640,560];
  ctx.fillStyle='#1F2A55';ctx.fillRect(0,0,...size);ctx.font='700 132px "Be Vietnam Pro"';ctx.fillStyle='#F4F5F2';ctx.textAlign='center';
  // The bold face already supplies its strokes. Overstroking closes Q and
  // merges the stacked Vietnamese accents; preserve the original counters.
  for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],size[0]/2,baselinePx[i]);
  return{font:'Be Vietnam Pro 700',size,lines,fontPx,baselinePx,linePitchPx:192,strokePx:0};
}
export async function renderTag(out) {
  const fonts=new Map();for(const subset of ['latin','latin-ext','vietnamese'])fonts.set(subset,await fs.readFile(path.join(root,`assets/fonts/be-vietnam-pro-${subset}-700-normal.woff2`)));
  const server=http.createServer((req,res)=>{const data=fonts.get(req.url.slice(1));res.writeHead(200,{'content-type':data?'font/woff2':'text/html'}).end(data??'<!doctype html><html lang="vi"><body></body></html>');});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});let browser;
  try{
    const{PW_URL}=await import('../../qa/pw.mjs'),{chromium}=await import(PW_URL);browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-gpu']});const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
    const result=await page.evaluate(async drawSource=>{
      const ranges={latin:'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122','latin-ext':'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',vietnamese:'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'};
      const loaded=[];for(const subset of ['latin','latin-ext','vietnamese']){const f=new FontFace('Be Vietnam Pro',`url(/${subset})`,{weight:'700',unicodeRange:ranges[subset]});await f.load();if(f.status!=='loaded')throw Error('NQOCQ2 font not loaded '+subset);document.fonts.add(f);loaded.push(subset);}await document.fonts.load('700 132px "Be Vietnam Pro"','THPT NGÔ QUY\u1ec0N'.normalize('NFC'));await document.fonts.ready;
      const checks={O:document.fonts.check('700 132px "Be Vietnam Pro"','Ô'),E:document.fonts.check('700 132px "Be Vietnam Pro"','\u1ec0')},canvas=document.createElement('canvas');canvas.width=640;canvas.height=560;
      const draw=new Function('return ('+drawSource+')')(),layout=draw(canvas.getContext('2d'),{loaded,checks});
      function glyph(text){const c=document.createElement('canvas');c.width=180;c.height=180;const x=c.getContext('2d');x.font='700 100px "Be Vietnam Pro"';x.fillStyle='#fff';x.fillText(text.normalize('NFC'),35,140);return x.getImageData(0,0,180,180).data;}
      const diacritics={};for(const[a,b]of[['Ô','O'],['Ề','E']]){const x=glyph(a),y=glyph(b);let ink=0,different=0;for(let i=0;i<180*75;i++){if(x[i*4+3])ink++;if(Math.abs(x[i*4+3]-y[i*4+3])>32)different++;}diacritics[a]={ink,different};}
      return{png:canvas.toDataURL('image/png').split(',')[1],checks,loaded,diacritics,...layout};
    },drawNameTag.toString());
    if(Object.values(result.checks).some(v=>!v)||Object.values(result.diacritics).some(v=>v.ink<20||v.different<20))throw Error('NQOCQ2 name tag diacritics');const png=Buffer.from(result.png,'base64');delete result.png;result.sha256=sha256(png);result.fonts=[...fonts].map(([subset,b])=>({subset,sha256:sha256(b)}));await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'name_tag.png'),png);await writeJSON(path.join(out,'name_tag.json'),result);return{png,metrics:result};
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
}

async function correctRuntime(input,reference,entry,tier) {
  const{runtimeMotionMetrics}=await import('../nqo/runtime_motion.mjs'),{planMotionCorrection,liftHipsY,closeLoop}=await import('../nqo/transforms.mjs'),{motionMetrics}=await import('../nqo/motion.mjs');
  let glb=input;const before=(await runtimeMotionMetrics(input)).motion,transforms=[];
  for(const[name,m]of Object.entries(before)){
    const gate=motionGate(m,reference.motion[name],{id:entry.id,gender:entry.gender,tier,clip:name}),plan=planMotionCorrection(m,reference.motion[name],name);if(gate.feetPass)plan.liftM=0;
    if(plan.liftM){glb=liftHipsY(glb,name,plan.liftM);transforms.push({clip:name,kind:'constant Hips-Y offset',worldM:plan.liftM,maximumFloatM:m.maxLowestFootM+plan.liftM,authority:'NQOCFU O-M; worse than N1 only'});}
    if(!gate.feetPass&&plan.liftRefusal)transforms.push({clip:name,kind:'lift refused',reason:plan.liftRefusal});
    if(!gate.seamPass){const attempts=[];let accepted=false;
      for(const frames of [2,3,4,6,8]){const trial=closeLoop(glb,name,{frames}),runtime=(await runtimeMotionMetrics(trial,{only:[name]})).motion[name],raw=(await motionMetrics(writeGlb(trial),trial,{only:[name]})).motion[name],g=motionGate(runtime,reference.motion[name],{id:entry.id,gender:entry.gender,tier,clip:name}),pass=g.seamPass&&runtime.maxLowestFootM<=Math.max(.02,m.maxLowestFootM)+1e-6&&g.footExcessM<=Math.max(.01,gate.footExcessM)+1e-6&&raw.hipsHorizontalDriftM<=.02&&(!['Walk','Run'].includes(name)||raw.footSlideMm<30);attempts.push({frames,pass,slideMm:raw.footSlideMm,gate:g});
        if(pass){glb=trial;transforms.push({clip:name,kind:'rotation tail smoothstep slerp to frame 0',frames,attempts,authority:'NQOCFU O-M; worse per-bone seam only',durationUnchanged:true});accepted=true;break;}}
      if(!accepted)throw Error('NQOCQ2 bounded motion correction failed '+entry.id+'/'+tier+'/'+name+' '+JSON.stringify(attempts));
    }
  }
  return{glb,before,transforms};
}

export async function rawMotion30(glb,drape) {
  const{motionMetrics}=await import('../nqo/motion.mjs'),{prepareSkin,posedVertices}=await import('../../npc4_skin_check.mjs'),result=await motionMetrics(writeGlb(glb),glb,{drape});
  const body={json:structuredClone(glb.json),bin:glb.bin};body.json.meshes[0].primitives=body.json.meshes[0].primitives.slice(0,1);const model=inspectGLB(writeGlb(body)),g=body.json,p=g.meshes[0].primitives[0],ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),data=await prepareSkin(body),feet=[];
  for(let i=0;i<jw.length/4;i++){let w=0;for(let k=0;k<4;k++)if(/Foot|Toe/.test(names[ji[i*4+k]]))w+=jw[i*4+k];if(w>.5)feet.push(i);}if(!feet.length)throw Error('NQOCQ2 no raw foot surface');
  for(const clip of data.animations){const row=result.motion[clip.name];if(!row)throw Error('NQOCQ2 raw clip mismatch');let min=Infinity,finite=true;const count=Math.ceil(row.duration*30)+1;
    for(let i=0;i<count;i++){const posed=posedVertices(data,clip,Math.min(i/30,row.duration));for(const value of posed)if(!Number.isFinite(value)){finite=false;break;}for(const v of feet)min=Math.min(min,posed[v*3+1]);}
    row.minFeetSurfaceM=min;row.surfaceSamples=count;row.surfaceHz=30;row.finite&&=finite;
  }return result;
}

export async function winterStretch(glb) {
  const{prepareSkin,posedVertices}=await import('../../npc4_skin_check.mjs'),body={json:structuredClone(glb.json),bin:glb.bin};body.json.meshes[0].primitives=body.json.meshes[0].primitives.slice(0,1);const m=inspectGLB(writeGlb(body)),g=body.json,p=g.meshes[0].primitives[0],pos=m.accessor(p.attributes.POSITION),ji=m.accessor(p.attributes.JOINTS_0),jw=m.accessor(p.attributes.WEIGHTS_0),ix=m.accessor(p.indices),names=g.skins[0].joints.map(i=>g.nodes[i].name),data=await prepareSkin(body);let h=0;for(let i=1;i<pos.length;i+=3)h=Math.max(h,pos[i]);
  const masks={hem:new Uint8Array(pos.length/3),sleeves:new Uint8Array(pos.length/3)};
  for(let i=0;i<pos.length/3;i++){let torso=0,arm=0,hand=0,leg=0;for(let k=0;k<4;k++){const name=names[ji[i*4+k]],w=jw[i*4+k];if(/Hips|Spine/.test(name))torso+=w;if(/Arm/.test(name))arm+=w;if(/Hand/.test(name))hand+=w;if(/Leg/.test(name))leg+=w;}const y=pos[i*3+1]/h;masks.hem[i]=Number(y>=.56&&y<=.63&&torso>.25&&arm<.25&&leg<.5);masks.sleeves[i]=Number(y>=.45&&y<=.90&&arm>.5&&hand<.25);}
  const rows=[];for(const[region,mask]of Object.entries(masks)){const edges=new Map();for(let t=0;t<ix.length;t+=3)for(let k=0;k<3;k++){const a=ix[t+k],b=ix[t+(k+1)%3];if(!mask[a]||!mask[b])continue;const length=Math.hypot(...[0,1,2].map(j=>pos[a*3+j]-pos[b*3+j]));if(length>1e-6)edges.set([a,b].sort((x,y)=>x-y).join(','),{a,b,length});}
    for(const clip of data.animations.filter(c=>['Walk','Run','SitDown','Sit'].includes(c.name))){let duration=0;for(const s of g.animations.find(a=>a.name===clip.name).samplers)duration=Math.max(duration,...m.accessor(s.input));for(const fraction of [0,.25,.5,.75,1]){const posed=posedVertices(data,clip,duration*fraction),ratios=[];for(const{a,b,length}of edges.values())ratios.push(Math.hypot(...[0,1,2].map(j=>posed[a*3+j]-posed[b*3+j]))/length);ratios.sort((a,b)=>a-b);rows.push({region,clip:clip.name,fraction,edges:ratios.length,p99:ratios[Math.ceil(ratios.length*.99)-1]??Infinity,max:ratios.at(-1)??Infinity});}}
  }const p99=Math.max(...rows.map(r=>r.p99));return{pass:Number.isFinite(p99)&&p99<=2,targetPass:p99<=1.5,p99,samples:rows,thresholds:{target:1.5,hardMaximum:2},mapping:'frozen bind anatomy hem .56–.63 height, torso>.25, Arm<.25, Leg<.5; sleeves .45–.90, Arm>.5, Hand<.25; edges>1e-6 m'};
}

export async function faceWitness(full,lite) {
  const{anatomyRegions}=await import('../../npc4_lite_geom.mjs'),regions=await anatomyRegions(full),a=inspectGLB(writeGlb(full)),p=a.json.meshes[0].primitives[0],pos=a.accessor(p.attributes.POSITION),uv=a.accessor(p.attributes.TEXCOORD_0),ix=a.accessor(p.indices);let lo=Infinity,hi=-Infinity;
  for(const t of regions.face)for(let k=0;k<3;k++){const y=pos[ix[t*3+k]*3+1];lo=Math.min(lo,y);hi=Math.max(hi,y);}
  const signature=(pos,uv,ids)=>ids.map(i=>[...pos.slice(i*3,i*3+3),...uv.slice(i*2,i*2+2)].map(v=>Math.round(v*1e6)).join(',')).sort().join(';'),wanted=new Set();
  for(const t of regions.face){const ids=Array.from(ix.slice(t*3,t*3+3));if(ids.some(i=>pos[i*3+1]>lo+.4*(hi-lo)&&pos[i*3+1]<lo+.7*(hi-lo)&&pos[i*3+2]>0))wanted.add(signature(pos,uv,ids));}
  const b=inspectGLB(writeGlb(lite)),q=b.json.meshes[0].primitives[0],bp=b.accessor(q.attributes.POSITION),bu=b.accessor(q.attributes.TEXCOORD_0),bi=b.accessor(q.indices),got=new Set();for(let t=0;t<bi.length;t+=3)got.add(signature(bp,bu,Array.from(bi.slice(t,t+3))));
  const lost=[...wanted].filter(s=>!got.has(s));return{pass:wanted.size>0&&lost.length===0,sourceTriangles:wanted.size,lostTriangles:lost.length,sourceWitnessSha256:sha256(Buffer.from([...wanted].sort().join('\n'))),lostSha256:sha256(Buffer.from(lost.sort().join('\n')))};
}

export function skinInvariant(source,candidate) {
  const read=glb=>{const m=inspectGLB(writeGlb(glb)),p=m.json.meshes[0].primitives[0];return{pos:m.accessor(p.attributes.POSITION),uv:m.accessor(p.attributes.TEXCOORD_0),ji:m.accessor(p.attributes.JOINTS_0),jw:m.accessor(p.attributes.WEIGHTS_0),names:m.json.skins[0].joints.map(i=>m.json.nodes[i].name)};},a=read(source),b=read(candidate),map=new Map(),key=(x,i)=>[...x.pos.slice(i*3,i*3+3),...x.uv.slice(i*2,i*2+2)].map(v=>Math.round(v*1e5)).join(',');
  const weights=(x,i)=>Object.fromEntries(x.names.map(n=>[n,0]).map(([n])=>[n,[0,1,2,3].reduce((s,k)=>s+(x.names[x.ji[i*4+k]]===n?x.jw[i*4+k]:0),0)]));
  for(let i=0;i<a.pos.length/3;i++){const k=key(a,i);if(!map.has(k))map.set(k,[]);map.get(k).push(weights(a,i));}
  let protectedVertices=0,unmatched=0,maximumDelta=0;
  for(let i=0;i<b.pos.length/3;i++){const w=weights(b,i),limb=Object.entries(w).reduce((s,[n,v])=>s+(/Arm|Hand/.test(n)?v:0),0);if(limb<=.25)continue;protectedVertices++;const choices=map.get(key(b,i));if(!choices){unmatched++;continue;}const d=Math.min(...choices.map(v=>Math.max(...Object.keys(w).map(n=>Math.abs(w[n]-v[n])))));maximumDelta=Math.max(maximumDelta,d);}
  return{pass:protectedVertices>0&&unmatched===0&&maximumDelta<=1e-4,protectedVertices,unmatched,maximumDelta,tolerance:1e-4,rule:'Arm/Hand sum >0.25; original full source position/UV and named influences; no skin/sleeve drape'};
}

export function conformSleeveQuad(glb,a,frame,{t,widthM=.105,heightM=.075,footprint}) {
  const m=inspectGLB(writeGlb(glb)),p=glb.json.meshes[0].primitives.at(-1),positions=Array.from(m.accessor(p.attributes.POSITION)),points=[];
  for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.right[i]>.5&&footprint[i]){const delta=[a.x[i]-frame.start[0],a.y[i]-frame.start[1],a.z[i]-frame.start[2]],dot=v=>delta.reduce((s,x,k)=>s+x*v[k],0);points.push({u:dot(frame.front)/widthM+.5,v:(dot(frame.down)-frame.length*t)/heightM+.5,side:dot(frame.lateral)});}
  if(!points.length)throw Error('NQOCQ2 conforming decal has no source cloth support');const side=[];
  for(const[u,v]of [[0,0],[1,0],[1,1],[0,1]]){let best=null,d=Infinity;for(const point of points){const distance=((point.u-u)*widthM)**2+((point.v-v)*heightM)**2;if(distance<d){best=point;d=distance;}}side.push(best.side+.0008);}
  const sample=point=>point.v<=point.u?side[0]+(side[1]-side[0])*point.u+(side[2]-side[1])*point.v:side[0]+(side[2]-side[3])*point.u+(side[3]-side[0])*point.v;
  let min=Infinity;for(const point of points)min=Math.min(min,sample(point)-point.side);const lift=Math.max(0,.0008-min);for(let k=0;k<4;k++)side[k]+=lift;
  for(let i=0;i<4;i++){const old=positions.slice(i*3,i*3+3),delta=old.map((v,k)=>v-frame.start[k]),oldSide=delta.reduce((s,v,k)=>s+v*frame.lateral[k],0);for(let k=0;k<3;k++)positions[i*3+k]+=frame.lateral[k]*(side[i]-oldSide);}
  const acc=glb.json.accessors[p.attributes.POSITION],view=glb.json.bufferViews[acc.bufferView],stride=view.byteStride??12;for(let i=0;i<4;i++)for(let k=0;k<3;k++)glb.bin.writeFloatLE(positions[i*3+k],(view.byteOffset??0)+(acc.byteOffset??0)+i*stride+k*4);acc.min=[0,1,2].map(k=>Math.min(...positions.filter((_,i)=>i%3===k)));acc.max=[0,1,2].map(k=>Math.max(...positions.filter((_,i)=>i%3===k)));
  let minimumGapM=Infinity,maximumGapM=-Infinity;for(const point of points){const gap=sample(point)-point.side;minimumGapM=Math.min(minimumGapM,gap);maximumGapM=Math.max(maximumGapM,gap);}return{pass:minimumGapM>=-1e-6&&maximumGapM<=.002,minimumGapM,maximumGapM,samples:points.length,cornerSidesM:side,clearanceLiftM:lift,method:'source surface fitted corners; smallest constant normal lift avoiding cloth penetration; reject a residual visible gap above 2mm'};
}

// Composite on the actual skinned sleeve rather than fitting four corners to
// a curved surface. There is no offset surface, extra draw, or backing box.
// The independent support image is projected from owner alpha, never inferred
// from candidate RGB. It is also used by the disabled/support render probes.
export function compositeSleeveLogo(rgba,a,art,{t=.40,widthM=.105,heightM=.075}={}) {
  if(rgba.length!==a.width*a.height*4||art.rgba.length!==art.width*art.height*4)throw Error('NQOCQ2 composite dimensions');
  const frame=a.arms.right,centre=frame.start.map((v,k)=>v+frame.down[k]*frame.length*t),out=Buffer.from(rgba),support=Buffer.alloc(rgba.length),changes=[];
  let pixels=0;
  for(let i=0;i<a.island.length;i++){
    support[i*4+3]=255;
    if(!a.island[i]||a.right[i]<=.5||a.skin[i]>.1)continue;
    const delta=[a.x[i]-centre[0],a.y[i]-centre[1],a.z[i]-centre[2]],dot=v=>delta.reduce((s,x,k)=>s+x*v[k],0),u=dot(frame.front)/widthM+.5,v=dot(frame.down)/heightM+.5;
    const normal=[a.nx[i],a.ny[i],a.nz[i]];
    if(u<0||u>1||v<0||v>1||dot(frame.lateral)<0||normal.reduce((s,x,k)=>s+x*frame.lateral[k],0)<=.5)continue;
    const x=Math.min(art.width-1,Math.floor(u*art.width)),y=Math.min(art.height-1,Math.floor(v*art.height)),j=(y*art.width+x)*4,alpha=art.rgba[j+3]/255;
    if(!alpha)continue;
    for(let k=0;k<3;k++){out[i*4+k]=Math.round(rgba[i*4+k]*(1-alpha)+art.rgba[j+k]*alpha);support[i*4+k]=Math.round(alpha*255);}
    changes.push(i);pixels++;
  }
  if(!pixels)throw Error('NQOCQ2 empty sleeve composite');
  return{rgba:out,support,changes,metrics:{kind:'logo',mode:'lit-albedo-composite',lit:true,physicalM:[widthM,heightM],t,pixels,extraPrimitives:0,extraImages:0,conformity:{pass:true,minimumGapM:0,maximumGapM:0,method:'existing sleeve albedo; the emblem and cloth share exactly the same skinned triangles'},supportSha256:sha256(support)}};
}

export function clampWinterRoot(input) {
  const glb={json:structuredClone(input.json),bin:Buffer.from(input.bin)},g=glb.json,m=inspectGLB(writeGlb(input)),changes=[];
  for(const animation of g.animations.filter(a=>a.name==='SitDown')){
    const channels=animation.channels.filter(c=>c.target.path==='translation'&&g.nodes[c.target.node]?.name==='Hips');
    if(channels.length!==1)throw Error('NQOCQ2 winter root channel');
    const sampler=animation.samplers[channels[0].sampler];if(!['LINEAR','STEP'].includes(sampler.interpolation??'LINEAR'))throw Error('NQOCQ2 winter root interpolation');
    const values=Array.from(m.accessor(sampler.output)),before=sha256(jsonBytes(values));
    for(let i=0;i<values.length;i+=3){values[i]=values[0];values[i+2]=values[2];}
    const offset=Math.ceil(glb.bin.length/4)*4,bytes=Buffer.alloc(values.length*4);values.forEach((v,i)=>bytes.writeFloatLE(v,i*4));
    const view=g.bufferViews.length,accessor=g.accessors.length;glb.bin=Buffer.concat([glb.bin,Buffer.alloc(offset-glb.bin.length),bytes]);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length});g.accessors.push({...g.accessors[sampler.output],bufferView:view,byteOffset:0,min:[0,1,2].map(k=>Math.min(...values.filter((_,i)=>i%3===k))),max:[0,1,2].map(k=>Math.max(...values.filter((_,i)=>i%3===k)))});sampler.output=accessor;
    changes.push({clip:animation.name,axes:['X','Z'],anchor:[values[0],values[2]],beforeSha256:before,afterSha256:sha256(jsonBytes(values)),yUnchanged:true,durationUnchanged:true,authority:'NQOCQ2F item 1; source horizontal root travel clamped at first sample'});
  }
  g.buffers[0].byteLength=glb.bin.length;return{glb,report:changes};
}

export async function repairWeldDegenerates(input) {
  const{topology,encodeAccessor}=await import('../../npc4_lite_geom.mjs'),g=structuredClone(input.json),glb={json:g,bin:Buffer.from(input.bin)},model=inspectGLB(writeGlb(glb)),p=g.meshes[0].primitives[0],pos=Array.from(model.accessor(p.attributes.POSITION)),indices=Array.from(model.accessor(p.indices)),ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),before=topology(pos,indices),kept=[],removed=[],snapGroups=new Set();
  for(let t=0;t<indices.length;t+=3){const ids=indices.slice(t,t+3),[a,b,c]=ids,ab=[0,1,2].map(k=>pos[b*3+k]-pos[a*3+k]),ac=[0,1,2].map(k=>pos[c*3+k]-pos[a*3+k]),area2=Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]),welded=ids.map(i=>before.weld[i]),degenerate=new Set(welded).size<3||area2<=before.tolerance**2;
    if(!degenerate){kept.push(...ids);continue;}
    for(const i of ids){let limb=0,head=0;for(let k=0;k<4;k++){if(/Arm|Hand/.test(names[ji[i*4+k]]))limb+=jw[i*4+k];if(/head|neck/i.test(names[ji[i*4+k]]))head+=jw[i*4+k];}if(limb>.25||head>.25)throw Error('NQOCQ2 weld-degenerate repair would touch protected face/limb');}
    const longest=Math.max(Math.hypot(...ab),Math.hypot(...ac),Math.hypot(...[0,1,2].map(k=>pos[b*3+k]-pos[c*3+k])));if(area2/Math.max(longest,1e-12)>before.tolerance)throw Error('NQOCQ2 nonlocal degenerate triangle cannot be repaired');removed.push(t/3);for(const i of ids)snapGroups.add(before.weld[i]);
  }
  if(!removed.length)return{glb:input,report:{removed:[],changedVertices:0,maximumDisplacementM:0,pass:true}};
  let changedVertices=0,maximumDisplacementM=0;for(let i=0;i<pos.length/3;i++)if(snapGroups.has(before.weld[i])){const r=before.weld[i],d=Math.hypot(...[0,1,2].map(k=>pos[i*3+k]-pos[r*3+k]));if(d>before.tolerance+1e-12)throw Error('NQOCQ2 weld chain exceeds source tolerance');if(d){changedVertices++;maximumDisplacementM=Math.max(maximumDisplacementM,d);for(let k=0;k<3;k++)pos[i*3+k]=pos[r*3+k];}}
  const after=topology(pos,kept);if(after.degenerateTriangles||after.openEdges>before.openEdges||after.nonManifoldEdges>before.nonManifoldEdges)throw Error('NQOCQ2 weld repair creates a topology fault');
  for(const[key,values,type,componentType]of [['POSITION',pos,'VEC3',5126],['indices',kept,'SCALAR',5125]]){const encoded=encodeAccessor(values,type,componentType),offset=Math.ceil(glb.bin.length/4)*4,view=g.bufferViews.length;glb.bin=Buffer.concat([glb.bin,Buffer.alloc(offset-glb.bin.length),encoded.bytes]);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:encoded.bytes.length});const id=g.accessors.length;g.accessors.push({...encoded.accessor,bufferView:view});if(key==='indices')p.indices=id;else{p.attributes[key]=id;g.accessors[id].min=[0,1,2].map(k=>Math.min(...values.filter((_,i)=>i%3===k)));g.accessors[id].max=[0,1,2].map(k=>Math.max(...values.filter((_,i)=>i%3===k)));}}
  g.buffers[0].byteLength=glb.bin.length;const facts=t=>Object.fromEntries(['triangles','openEdges','nonManifoldEdges','degenerateTriangles','tolerance'].map(k=>[k,t[k]]));return{glb,report:{pass:true,removed,changedVertices,maximumDisplacementM,before:facts(before),after:facts(after),rule:'existing sub-tolerance non-face/non-limb sliver only; snap the original welded point, remove its collapsed face, preserve all UV/weights, no new open/nonmanifold edges'}};
}

export async function repairWinterHem(input) {
  const glb={json:structuredClone(input.json),bin:Buffer.from(input.bin)},m=inspectGLB(writeGlb(glb)),g=glb.json,p=g.meshes[0].primitives[0],pos=m.accessor(p.attributes.POSITION),ix=m.accessor(p.indices),ji=m.accessor(p.attributes.JOINTS_0),jw=m.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),groups=new Map(),of=new Int32Array(pos.length/3);let h=0;
  for(let i=0;i<pos.length/3;i++){h=Math.max(h,pos[i*3+1]);const key=Array.from(pos.slice(i*3,i*3+3),v=>Math.round(v*1e5)).join(',');if(!groups.has(key))groups.set(key,{id:groups.size,vertices:[],neighbours:new Set()});const group=groups.get(key);group.vertices.push(i);of[i]=group.id;}
  const list=[...groups.values()];for(let t=0;t<ix.length;t+=3)for(let k=0;k<3;k++){const a=of[ix[t+k]],b=of[ix[t+(k+1)%3]];if(a!==b){list[a].neighbours.add(b);list[b].neighbours.add(a);}}
  const hips=names.indexOf('Hips'),all=list.map(group=>{const i=group.vertices[0],w=new Float64Array(24);for(let k=0;k<4;k++)w[ji[i*4+k]]+=jw[i*4+k];return w;}),selected=new Set();let protectedGroups=0;
  for(const group of list){let protectedLimb=false;for(const i of group.vertices){let limb=0;for(let k=0;k<4;k++)if(/Arm|Hand/.test(names[ji[i*4+k]]))limb+=jw[i*4+k];if(limb>.25)protectedLimb=true;}if(protectedLimb){protectedGroups++;continue;}const i=group.vertices[0],y=pos[i*3+1]/h,torso=all[group.id].reduce((s,w,k)=>s+(/Hips|Spine/.test(names[k])?w:0),0);if(y>=.53&&y<=.66&&torso>.25)selected.add(group.id);}
  for(let pass=0;pass<3;pass++){const updates=new Map();for(const id of selected){const neighbours=[id,...list[id].neighbours].filter(i=>selected.has(i)),w=new Float64Array(24);for(const n of neighbours)for(let k=0;k<24;k++)w[k]+=all[n][k]/neighbours.length;let leg=0;for(let k=0;k<24;k++)if(/(?:Up)?Leg/.test(names[k])){leg+=w[k];w[k]=0;}w[hips]+=leg;updates.set(id,w);}for(const[id,w]of updates)all[id]=w;}
  const joints=Array.from(ji),weights=Array.from(jw);let changedVertices=0;
  for(const id of selected){const sorted=Array.from(all[id],(w,i)=>[i,w]).filter(([,w])=>w>1e-8).sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,4),total=sorted.reduce((s,[,w])=>s+w,0);for(const i of list[id].vertices){for(let k=0;k<4;k++){joints[i*4+k]=sorted[k]?.[0]??0;weights[i*4+k]=(sorted[k]?.[1]??0)/total;}changedVertices++;}}
  const{encodeAccessor}=await import('../../npc4_lite_geom.mjs');for(const[key,values,type,componentType]of[['JOINTS_0',joints,'VEC4',5123],['WEIGHTS_0',weights,'VEC4',5126]]){const encoded=encodeAccessor(values,type,componentType),offset=Math.ceil(glb.bin.length/4)*4,view=g.bufferViews.length;glb.bin=Buffer.concat([glb.bin,Buffer.alloc(offset-glb.bin.length),encoded.bytes]);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:encoded.bytes.length});p.attributes[key]=g.accessors.length;g.accessors.push({...encoded.accessor,bufferView:view});}g.buffers[0].byteLength=glb.bin.length;
  return{glb,report:{changedVertices,selectedWeldedGroups:selected.size,protectedWeldedGroups:protectedGroups,smoothingPasses:3,rule:'winter hem/waist .53–.66 height only; redistribute leg influence to Hips and smooth welded hem neighbourhoods; every Arm/Hand>0.25 welded group unchanged; no sleeve/skin drape',skinInvariant:skinInvariant(input,glb)}};
}

export function protectedSurfaceWitness(source,candidate) {
  const read=glb=>{const m=inspectGLB(writeGlb(glb)),g=m.json,p=g.meshes[0].primitives[0];return{pos:m.accessor(p.attributes.POSITION),uv:m.accessor(p.attributes.TEXCOORD_0),ix:m.accessor(p.indices),ji:m.accessor(p.attributes.JOINTS_0),jw:m.accessor(p.attributes.WEIGHTS_0),names:g.skins[0].joints.map(i=>g.nodes[i].name)};};
  const a=read(source),b=read(candidate),signature=(data,ids)=>ids.map(i=>[...data.pos.slice(i*3,i*3+3),...data.uv.slice(i*2,i*2+2)].map(v=>Math.round(v*1e6)).join(',')).sort().join(';');
  const selected=new Set(),wanted=new Set();
  for(let i=0;i<a.pos.length/3;i++){let hand=0,neck=0;for(let k=0;k<4;k++){const name=a.names[a.ji[i*4+k]],weight=a.jw[i*4+k];if(/Hand/.test(name))hand+=weight;if(/^neck$/i.test(name))neck+=weight;}if(hand>.75||neck>.65)selected.add(i);}
  for(let t=0;t<a.ix.length;t+=3){const ids=Array.from(a.ix.slice(t,t+3));if(ids.some(i=>selected.has(i)))wanted.add(signature(a,ids));}
  const got=new Set();for(let t=0;t<b.ix.length;t+=3)got.add(signature(b,Array.from(b.ix.slice(t,t+3))));
  const lost=[...wanted].filter(s=>!got.has(s));return{pass:wanted.size>0&&lost.length===0,sourceTriangles:wanted.size,lostTriangles:lost.length,sourceWitnessSha256:sha256(Buffer.from([...wanted].sort().join('\n'))),rule:'all original triangles touching Hand>0.75 or neck>0.65 (cores); Arm/Hand>0.25 weights remain separately invariant; original position/UV corners, no reweighting'};
}

async function retainSkinGeometry(full,lite,faceReport) {
  const{simplifyVariant,protectJunctions,anatomyRegions}=await import('../../npc4_lite_geom.mjs'),m=inspectGLB(writeGlb(full)),g=full.json,p=g.meshes[0].primitives[0],pos=m.accessor(p.attributes.POSITION),ix=m.accessor(p.indices),ji=m.accessor(p.attributes.JOINTS_0),jw=m.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),regions=await anatomyRegions(full),selected=new Set(),protect=new Set();
  for(let i=0;i<pos.length/3;i++){let hand=0,neck=0;for(let k=0;k<4;k++){const name=names[ji[i*4+k]],weight=jw[i*4+k];if(/Hand/.test(name))hand+=weight;if(/^neck$/i.test(name))neck+=weight;}if(hand>.75||neck>.65)selected.add(i);}
  const[lo,hi]=faceReport.sourceFaceHeightBandM;
  for(let t=0;t<ix.length/3;t++){const ids=Array.from(ix.slice(t*3,t*3+3));if(ids.some(i=>selected.has(i))||regions.face.has(t)&&ids.some(i=>pos[i*3+1]>lo+.4*(hi-lo)&&pos[i*3+1]<lo+.7*(hi-lo)&&pos[i*3+2]>0))protect.add(t);}
  const attempts=[],initialRatios=[.30,.44,.38,.32,.26,.20,.14,.08];let lower=.02,upper=.8,ratio=initialRatios[0];
  // Topology repairs consume iterations too. Twelve trials previously ended
  // just after finding valid low/high bounds, before trying their midpoint.
  for(let attempt=0;attempt<32;attempt++){
    let result;try{result=await simplifyVariant(full,lite,{protect,error:.02,ratio,permissive:true});}catch(error){if(error.message!=='Protected regions exceed target')throw error;attempts.push({ratio,protectedTriangles:protect.size,failures:[error.message]});break;}
    const triangles=result.topology.triangles,failures=[];
    if(result.topology.degenerateTriangles)failures.push('degenerate triangles');if(result.topology.openEdges>result.fullTopology.openEdges)failures.push('new open edges');if(result.topology.nonManifoldEdges>result.fullTopology.nonManifoldEdges)failures.push('new nonmanifold edges');
    // Equal edge totals can hide a new boundary replacing an old one. Repair
    // source-identity junctions even when the aggregate counts do not increase.
    const junctionFacesAdded=protectJunctions(result,ix,protect);
    attempts.push({ratio,triangles,failures,junctionFacesAdded,topology:{sourceOpen:result.fullTopology.openEdges,sourceNonmanifold:result.fullTopology.nonManifoldEdges,open:result.topology.openEdges,nonmanifold:result.topology.nonManifoldEdges}});if(junctionFacesAdded)continue;if(failures.length){ratio=initialRatios[(attempt+1)%initialRatios.length];continue;}
    if(triangles>14900){upper=ratio;ratio=(lower+upper)/2;continue;}if(triangles<12000){lower=ratio;ratio=(lower+upper)/2;continue;}
    const witness=protectedSurfaceWitness(full,result.output),face=await faceWitness(full,result.output),weights=skinInvariant(full,result.output);if(!witness.pass||!face.pass||!weights.pass)throw Error('NQOCQ2 skin protection witness failed');
    return{glb:result.output,report:{pass:true,method:'source finger/neck core and midface triangles locked before simplification; UV boundaries locked; original source weights copied',protectedTriangles:protect.size,triangles,attempts,witness,face,weights}};
  }
  throw Error('NQOCQ2 protected skin exceeds lite budget '+JSON.stringify(attempts));
}

export async function protectSkinGeometry(full,lite,faceReport) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./build.mjs',import.meta.url),{workerData:{operation:'skin',full:writeGlb(full),lite:writeGlb(lite),faceReport},resourceLimits:{stackSizeMb:16},execArgv:[]});
    const timer=setTimeout(()=>{worker.terminate();reject(Error('NQOCQ2 skin geometry worker deadline 300s'));},300000);
    worker.once('message',async message=>{clearTimeout(timer);try{
      if(message.error){
        if(!message.error.startsWith('Error: NQOCQ2 protected skin exceeds lite budget '))throw Error(message.error);
        // Retain the validated, face-protected input for diagnostic captures.
        // A failed core witness remains a hard anatomy failure in the audit.
        resolve({glb:lite,report:{pass:false,method:'diagnostic face-protected lite retained; no unsafe topology or over-budget geometry accepted',reason:message.error.split('\n')[0],witness:protectedSurfaceWitness(full,lite),face:await faceWitness(full,lite),weights:skinInvariant(full,lite),triangles:inspectGLB(writeGlb(lite)).accessor(lite.json.meshes[0].primitives[0].indices).length/3}});
      }else resolve({glb:readGlb(Buffer.from(message.bytes)),report:message.report});
    }catch(error){reject(error);}});worker.once('error',error=>{clearTimeout(timer);reject(error);});worker.once('exit',code=>{clearTimeout(timer);if(code)reject(Error('NQOCQ2 skin geometry worker exit '+code));});
  });
}

async function assertSourceInputs(c,receipt) {
  for(const f of receipt.inputs.files){const file=path.join(f.root==='winter'?c.winter:c.source6,f.path),bytes=await fs.readFile(file);if(bytes.length!==f.bytes||sha256(bytes)!==f.sha256)throw Error('NQOCQ2 raw input changed '+f.path);}
  for(const f of receipt.inputs.crops)if(sha256(await fs.readFile(path.join(c.crops,f.path)))!==f.sha256)throw Error('NQOCQ2 approved crop changed '+f.tag);
  if(sha256(await fs.readFile(c.logo))!==receipt.inputs.logo.sha256||sha256(await fs.readFile(c.permission))!==receipt.inputs.logo.permissionSha256)throw Error('NQOCQ2 owner logo/permission changed');
  for(const f of receipt.gltfpack.files)if(sha256(await fs.readFile(path.join(path.dirname(c.gltfpack),f.path)))!==f.sha256)throw Error('NQOCQ2 gltfpack changed');
}

async function buildOne(c,out,run) {
  const receipt=await readJSON(path.join(out,'receipt.json')),base=await readJSON(path.join(out,'baseline.json')),references=await readJSON(path.join(out,'motion_reference.json')),sharp=getSharp();publicationPreflight(c);await assertSourceInputs(c,receipt);
  for(const e of base.exports){const bytes=await fs.readFile(path.join(out,'exports',e.tag,e.tier+'.glb'));if(bytes.length!==e.bytes||sha256(bytes)!==e.sha256)throw Error('NQOCQ2 immutable export tampered');}
  const detector=await fs.readFile(path.join(out,'frozen','detectors.json'));if(sha256(detector)!==base.detectorSha256)throw Error('NQOCQ2 frozen detectors tampered');if(sha256(await fs.readFile(path.join(out,'motion_reference.json')))!==base.referenceSha256)throw Error('NQOCQ2 frozen N1 reference tampered');
  await fs.mkdir(run,{recursive:true});const tag=await renderTag(path.join(run,'art')),tagArt=await sharp(tag.png).ensureAlpha().raw().toBuffer({resolveWithObject:true}),rows=[],files=new Map(),drapeFailures=[];
  const{texelAnatomy,chestBand,p2NavyAllowed,armCoord,projectDecal}=await import('../nqo/anatomy.mjs'),{dilateMask,applyDecal}=await import('../nqo/texture.mjs'),{poseDecalAnatomy,projectNameTag,addSleeveQuad}=await import('../nqo/decal_geometry.mjs'),{freezeLocomotion,spliceImages,renameClips}=await import('../nqo/core.mjs'),{packWithStack,protectFaceWithStack}=await import('../nqo/pack_worker.mjs'),{runtimeMotionMetrics}=await import('../nqo/runtime_motion.mjs');
  for(const entry of receipt.entries){
    const sourceRoot=/^P[78]$/.test(entry.id)?c.winter:c.source6,source=readGlb(await fs.readFile(path.join(sourceRoot,entry.tag,'rig.glb'))),sourceRoles=roleImages(source.json),raw=await sharp(imageBytes(source,sourceRoles.base)).ensureAlpha().raw().toBuffer({resolveWithObject:true}),surface=await loadFrozen(path.join(out,'frozen',entry.tag)),concepts=await readJSON(path.join(out,'frozen',entry.tag,'concept.json'));
    if(sha256(raw.data)!==surface.sourceSha256)throw Error('NQOCQ2 frozen donor pixels tampered');const original=Buffer.from(raw.data);let rgba=Buffer.from(raw.data);const patches={};
    if(['P1','P2'].includes(entry.id)){
      const sourceA=texelAnatomy(source,raw.info.width,raw.info.height),band=entry.id==='P1'?chestBand(sourceA,{shoulderSupplement:true}):new Uint8Array(sourceA.island.length);
      if(entry.id==='P2')for(let i=0;i<band.length;i++)if(sourceA.island[i]&&sourceA.skin[i]<.1&&sourceA.right[i]<.3&&sourceA.left[i]<.3&&sourceA.y[i]>.60*sourceA.heightM&&sourceA.y[i]<.88*sourceA.heightM&&!p2NavyAllowed(sourceA,i))band[i]=1;
      const seeds=new Uint8Array(band.length),donors=new Uint8Array(band.length);for(let i=0;i<band.length;i++)if(band[i]&&!surface.skin[i]&&!surface.hair[i]){const[r,g,b]=rgba.subarray(i*4,i*4+3);if(b>r+(entry.id==='P1'?18:22)&&b>(entry.id==='P1'?30:55)&&r<100&&g<110)seeds[i]=1;if(Math.min(r,g,b)>=130&&Math.max(r,g,b)-Math.min(r,g,b)<=45)donors[i]=1;}
      const grown=dilateMask(seeds,raw.info.width,raw.info.height,6),mask=Uint8Array.from(grown,(v,i)=>Number(v&&band[i]&&!surface.skin[i]&&!surface.hair[i]&&!surface.authored[i])),result=copyClothSurface(rgba,sourceA,mask,donors);rgba=result.rgba;const{rgba:ignored,changes,...report}=result;patches.ownerPatch={...report,changesSha256:sha256(jsonBytes(changes)),seedPixels:seeds.reduce((s,v)=>s+v,0)};await writeJSON(path.join(run,entry.id+'_owner_patch_pixels.json'),changes);
    }
    const repair=repairOutliers(rgba,raw.info.width,raw.info.height,surface),hairRepair=repairOutliers(repair.rgba,raw.info.width,raw.info.height,surface,{hairOnly:true}),edges=decontaminateHairEdges(hairRepair.rgba,raw.info.width,raw.info.height,surface);rgba=edges.rgba;patches.clothRepair={pixels:repair.pixels,changesSha256:sha256(jsonBytes(repair.changes)),method:repair.method};patches.hairRepair={pixels:hairRepair.pixels,changesSha256:sha256(jsonBytes(hairRepair.changes)),method:hairRepair.method};patches.hairAlphaEdges={pixels:edges.pixels,radius:edges.radius,changesSha256:sha256(jsonBytes(edges.changes)),method:edges.method};await writeJSON(path.join(run,entry.id+'_pixel_log.json'),{cloth:repair.changes,hair:hairRepair.changes,alphaEdges:edges.changes});
    const colourTransforms=[];for(const r of surface.regions){const mask=Uint8Array.from(surface.region,v=>Number(v===r.label)),concept=concepts.find(c=>c.name===r.name);if(!concept)throw Error('NQOCQ2 missing frozen concept '+r.name);const result=correctRegion(rgba,mask,concept.rgb);rgba=result.rgba;const{rgba:ignored,...transform}=result;colourTransforms.push({region:r.name,...transform});}
    let changedSkin=0;for(let i=0;i<surface.skin.length;i++)if(surface.skin[i])for(let k=0;k<4;k++)if(rgba[i*4+k]!==original[i*4+k]){changedSkin++;break;}patches.skin={changedRaw:changedSkin,sourceMaskSha256:surface.sha256.skin};
    const padded=padCharts(rgba,raw.info.width,raw.info.height,surface);rgba=padded.rgba;patches.gutters={pixels:padded.pixels,radius:padded.radius,method:padded.method,sourceChartSha256:surface.sha256.chart,sourceRegionSha256:surface.sha256.region};
    let full=readGlb(await fs.readFile(path.join(out,'exports',entry.tag,'full.glb'))),lite=readGlb(await fs.readFile(path.join(out,'exports',entry.tag,'lite.glb')));const topologyRepair=await repairWeldDegenerates(full);full=topologyRepair.glb;const protectedFace=await protectFaceWithStack(full,lite),protectedSkin=await protectSkinGeometry(full,protectedFace.glb,protectedFace.report);lite=protectedSkin.glb;
    const animation=readGlb(await fs.readFile(path.join(sourceRoot,entry.tag,'anim.glb')));renameClips(animation.json);const timingModel=inspectGLB(writeGlb(animation)),sourceDurations=Object.fromEntries(animation.json.animations.map(a=>[a.name,Math.max(...a.samplers.flatMap(s=>Array.from(timingModel.accessor(s.input))))]));
    for(const tier of ['full','lite']){
      const size=tier==='full'?2048:1024,name=(tier==='full'?'assets/':'assets_lite/')+'n2/'+entry.key+'_'+entry.gender+'.glb',reference=references.files.find(r=>r.gender===entry.gender&&r.tier===tier),winterWeights=/^P[78]$/.test(entry.id)?await repairWinterHem(tier==='full'?full:lite):null,rootClamp=winterWeights?clampWinterRoot(winterWeights.glb):null,correction=await correctRuntime(freezeLocomotion(rootClamp?.glb??(tier==='full'?full:lite)),reference,entry,tier);let model=correction.glb;const roles=roleImages(model.json),a=texelAnatomy(model,size,size),labels=tierMask(surface,size,size),skinMask=tierMask(surface,size,size,'skin');
      const encoded=await encodeTier(rgba,raw.info.width,raw.info.height,size,{alpha:model.json.materials[model.json.meshes[0].primitives[0].material].alphaMode==='BLEND',frozen:surface});let rawTier=encoded.raw,decals=[],tagPose=null;
      if(entry.id==='P2')await sharp(rawTier,{raw:{width:size,height:size,channels:4}}).png().toFile(path.join(run,'art',entry.id+'_'+tier+'_no_tag.png'));
      if(entry.id==='P2'){
        let center=[0,0,0],n=0;for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.x[i]>.02&&a.x[i]<.16&&a.y[i]>.66*a.heightM&&a.y[i]<.76*a.heightM&&a.z[i]>.025&&a.chest[i]>.4&&labels[i]===2){for(let k=0;k<3;k++)center[k]+=a[['x','y','z'][k]][i];n++;}
        if(!n)throw Error('NQOCQ2 empty P2 source navy chest patch');center=center.map(v=>v/n);const posed=await poseDecalAnatomy(model,a,{centre:center,clip:'Idle',time:0}),projected=projectNameTag(posed.anatomy,{rgba:tagArt.data,width:tagArt.info.width,height:tagArt.info.height},{centre:posed.centre,widthM:.120,heightM:.090});rawTier=applyDecal(rawTier,size,size,projected.overlay,projected.footprint,0,a.island);tagPose=projected.metrics;decals.push({...projected.metrics,font:tag.metrics});
      }
      if(/^P[1278]$/.test(entry.id)){
        const logo=await cleanOwnerLogo(await fs.readFile(c.logo),tier==='full'?512:256),art=await sharp(logo.png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
        await fs.writeFile(path.join(run,'art',entry.id+'_'+tier+'_logo.png'),logo.png);
        let t=.40,minBand=Infinity;
        if(entry.id==='P2')for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.arm[i]>.5&&a.x[i]<0&&labels[i]===2){const v=armCoord([a.x[i],a.y[i],a.z[i]],a.arms.right);if(v.t>.45&&v.t<1.10)minBand=Math.min(minBand,v.t);}
        if(Number.isFinite(minBand))t=Math.max(.25,Math.min(.40,minBand-(.005+.0375)/a.arms.right.length));
        await sharp(rawTier,{raw:{width:size,height:size,channels:4}}).png().toFile(path.join(run,'art',entry.id+'_'+tier+'_no_logo.png'));
        const composite=compositeSleeveLogo(rawTier,a,{rgba:art.data,width:art.info.width,height:art.info.height},{t});rawTier=composite.rgba;
        await sharp(composite.support,{raw:{width:size,height:size,channels:4}}).png().toFile(path.join(run,'art',entry.id+'_'+tier+'_logo_support.png'));
        const gap=Number.isFinite(minBand)?(minBand-t)*a.arms.right.length-.0375:null;
        decals.push({...logo.metrics,...composite.metrics,texture:[logo.width,logo.height],scope:/^P[78]$/.test(entry.id)?'jacket_sleeve_right':'shirt_sleeve_right',minimumBandGapM:gap,disabledPixelsSha256:sha256(await sharp(await fs.readFile(path.join(run,'art',entry.id+'_'+tier+'_no_logo.png'))).ensureAlpha().raw().toBuffer())});
      }
      // Encode from corrected raw pixels only. PNG is the deterministic fallback
      // for codec-created ridges/colour leakage; normal and MR remain lossless.
      const swaps=new Map(),alpha=model.json.materials[model.json.meshes[0].primitives[0].material].alphaMode==='BLEND';let baseBytes=await sharp(rawTier,{raw:{width:size,height:size,channels:4}})[alpha||/^P[1278]$/.test(entry.id)?'png':'jpeg'](alpha||/^P[1278]$/.test(entry.id)?{}:{quality:90,chromaSubsampling:'4:4:4'}).toBuffer(),baseMime=alpha||/^P[1278]$/.test(entry.id)?'image/png':'image/jpeg';
      let decoded=await sharp(baseBytes).ensureAlpha().raw().toBuffer(),codecFaults=0;for(let i=0;i<labels.length;i++)if(a.island[i]&&labels[i]){const before=rgbToLab(...rawTier.subarray(i*4,i*4+3)),after=rgbToLab(...decoded.subarray(i*4,i*4+3));if(deltaE2000(before,after)>3)codecFaults++;}
      if(codecFaults){baseBytes=await sharp(rawTier,{raw:{width:size,height:size,channels:4}}).png().toBuffer();baseMime='image/png';decoded=await sharp(baseBytes).ensureAlpha().raw().toBuffer();}
      swaps.set(roles.base,{bytes:baseBytes,mimeType:baseMime});
      for(const role of ['normal','MR']){const bytes=imageBytes(source,sourceRoles[role]),r=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),f={width:r.info.width,height:r.info.height,occupied:tierMask(surface,r.info.width,r.info.height,'occupied'),chart:tierMask(surface,r.info.width,r.info.height,'chart'),region:tierMask(surface,r.info.width,r.info.height)},secondarySize=tier==='full'?1536:size,filtered=resizeSurface(r.data,r.info.width,r.info.height,secondarySize,f),png=await sharp(filtered.rgba,{raw:{width:secondarySize,height:secondarySize,channels:4}}).png().toBuffer();swaps.set(roles[role],{bytes:png,mimeType:'image/png'});}
      model=await spliceImages(model,swaps);
      model.json.asset.extras={...(model.json.asset.extras??{}),nqo:'NQOCQ2',tag:entry.tag,sourceTaskIds:{rig:entry.rigTaskId,animation:entry.animTaskId},...(/^P[1278]$/.test(entry.id)?{provenance:'owner-permitted school logo 14/11/2026'}:{})};
      const packed=await packWithStack(model),bytes=writeGlb(packed),dest=path.join(run,name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);files.set(name,bytes);
      const facts=facts16(bytes,name,{pinJoints:receipt.inputs.pinJoints}),drapeKind=['P3','P4'].includes(entry.id)?'gown':entry.id==='P6'?'aodai':'none',rawMotion=await rawMotion30(packed,drapeKind),runtime=(await runtimeMotionMetrics(packed)).motion,winter=/^P[78]$/.test(entry.id)?await winterStretch(packed):null,colour=surface.regions.map(r=>{const mask=Uint8Array.from(labels,(v,i)=>Number(v===r.label&&a.island[i]&&!skinMask[i])),ref=concepts.find(c=>c.name===r.name),rgb=regionMedian(decoded,mask);return{region:r.name,count:mask.reduce((s,v)=>s+v,0),rgb,referenceRgb:ref.rgb,referenceLab:ref.lab,concept:ref,maskSha256:sha256(mask)};});
      if(drapeKind!=='none'&&!rawMotion.drape.pass){const line='DRAPE_FAIL '+entry.tag+' '+tier+' '+JSON.stringify(rawMotion.drape);drapeFailures.push(line);console.log(line);}
      const relative=Object.fromEntries(Object.entries(runtime).map(([clip,m])=>[clip,motionGate(m,reference.motion[clip],{id:entry.id,gender:entry.gender,tier,clip})]));
      const row={...facts,id:entry.id,tag:entry.tag,gender:entry.gender,tier,rigHeightM:entry.rigHeightM,actionIds:entry.actionIds,colour,decals,patches:{...patches,codec:{faults:codecFaults,encoding:baseMime,fallback:codecFaults?'PNG from corrected raw':'none'}},colourTransforms,topologyRepair:topologyRepair.report,faceProtection:tier==='lite'?protectedFace.report:null,skinGeometryProtection:tier==='lite'?protectedSkin.report:null,skinSurfaceWitness:protectedSurfaceWitness(full,packed),faceWitness:await faceWitness(full,packed),skinInvariant:skinInvariant(full,packed),winterWeights:winterWeights?.report??null,rootClamp:rootClamp?.report??null,tierFiltering:encoded.surface,motion:runtime,rawMotion:rawMotion.motion,referenceMotion:reference.motion,sourceDurations,relativeMotion:relative,motionTransforms:correction.transforms,drape:rawMotion.drape,winterStretch:winter,n1Reference:{sourcePin:references.sourcePin,sha256:reference.sha256,actionDonor:reference.actionDonor,control:reference.control,shipped:reference.shipped,policy:references.policy},tagPose};rows.push(row);
      console.log('NQOCQ2_BUILD '+entry.id+' '+tier+' tris='+facts.tris+' bytes='+bytes.length+' colours='+colour.length+' relativeFailures='+Object.values(relative).filter(r=>!r.pass).length);
    }
  }
  const tools=[];for(const directory of ['tools/char/nqo','tools/char/nqocq2'])for(const name of(await fs.readdir(path.join(root,directory))).sort())if(/\.(mjs|py|json|html)$/.test(name))tools.push({path:directory+'/'+name,sha256:sha256(await fs.readFile(path.join(root,directory,name)))});
  const metadata={base:c.BASE,sourcePin:c.P,expectedParent:c.OLD,inputs:receipt.inputs,inputsSha256:receipt.inputsSha256,generatorSha256:sha256(jsonBytes(tools)),toolHashes:tools,gltfpack:receipt.gltfpack,runtimePolicySha256:references.policy.sha256,regenerate:'node tools/char/nqocq2/build.mjs baseline --config INPUTS --out OUT; node tools/char/nqocq2/build.mjs build --config INPUTS --out OUT',authority:{motion:'DECISION NQOCFU alignSoles 92/96+4: P3/P5 male Walk full+lite runtime minY >= -20mm; all others signed-Y',chain:'DECISION NQOCW-chain 13:21 ABANDON legacy prerequisites; all16 from raw sources',colour:'approved source crops DeltaE76 <=6; no additional clamp'},frozenDetectorSha256:base.detectorSha256};
  const bundle=packQualityBundle(files,metadata,Object.fromEntries(rows.map(r=>[r.path,r])));await fs.writeFile(path.join(run,'candidate.tar'),bundle.tar);await writeJSON(path.join(run,'NQOCQ2_MANIFEST.json'),bundle.manifest);await writeJSON(path.join(run,'metrics.json'),{schema:'hp.nqocq2-build/1',files:rows,drapeFailures,tarSha256:sha256(bundle.tar)});return{files:rows.map(r=>({path:r.path,sha256:r.sha256,bytes:r.bytes})),tarSha256:sha256(bundle.tar)};
}

export async function build(c,out) {
  process.env.GLTFPACK_MODULE=c.gltfpack;const runs=[];for(const name of ['run1','run2']){const directory=path.join(out,name);if(await fs.stat(directory).catch(()=>null))throw Error('NQOCQ2 requires fresh correction runs');runs.push(await buildOne(c,out,directory));}
  const pass=jsonBytes(runs[0]).equals(jsonBytes(runs[1]));await writeJSON(path.join(out,'determinism.json'),{pass,runs,from:'same immutable eight one-time exports; independent corrections, meshopt and tar serialization'});if(!pass)throw Error('NQOCQ2 two fresh runs differ');return runs;
}

const stripRaster=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['mask','skeleton','rgba'].includes(k)));
async function decodeImage(file) {return getSharp()(await fs.readFile(file)).ensureAlpha().raw().toBuffer({resolveWithObject:true});}
function decodeLabels(rgba) {const n=rgba.length/4,region=new Uint16Array(n),roi=new Uint8Array(n),hair=new Uint8Array(n),skin=new Uint8Array(n),authored=new Uint8Array(n);for(let i=0;i<n;i++){region[i]=Math.round(rgba[i*4]/20);roi[i]=Math.round(rgba[i*4+1]/16);const b=rgba[i*4+2];hair[i]=Number(b>200);skin[i]=Number(b>=32&&b<96);authored[i]=Number(b>=96&&b<=160);}return{region,roi,hair,skin,authored};}

export async function renderAudit(out,index,review) {
  const directory=path.join(out,'preview'),results=[],failures=[],need=(ok,where,message)=>{if(!ok)failures.push(where+': '+message);},cache=new Map();
  const checkpoint=path.join(out,'audit-shards'),cacheKey=sha256(jsonBytes({index,review,tools:await Promise.all(['build.mjs','metrics.mjs'].map(async name=>sha256(await fs.readFile(new URL(name,import.meta.url)))))}));
  await fs.mkdir(checkpoint,{recursive:true});
  const load=async row=>{if(!row)throw Error('NQOCQ2 missing required render');if(!cache.has(row.file)){const bytes=await fs.readFile(path.join(directory,row.file));if(sha256(bytes)!==row.pngSha256)throw Error('NQOCQ2 final PNG hash mismatch '+row.file);cache.set(row.file,await getSharp()(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}));}return cache.get(row.file);};
  for(const id of EXPECTED.map(e=>e[0]))for(const tier of [1,3]){
    const checkpointFile=path.join(checkpoint,`render_${id}_T${tier}.json`),saved=await readJSON(checkpointFile).catch(()=>null),failureStart=failures.length;
    if(saved?.cacheKey===cacheKey){results.push(saved.row);failures.push(...saved.failures);console.log('NQOCQ2_AUDIT_RENDER '+id+' T'+tier+' verified-checkpoint');continue;}
    const where=id+'/T'+tier,checks={cloth:[],hair:[],badge:[]},visual=review?.rows?.find(r=>r.id===id&&r.tier===tier),find=(type,phase,crop,mode,plateName)=>index.details.find(r=>r.id===id&&r.tier===tier&&r.type===type&&r.phase===phase&&(crop===undefined||r.crop===crop)&&(mode===undefined||r.mode===mode)&&(plateName===undefined||r.plateName===plateName));
    for(const[crop,bit]of [['torso',1],['sleeves',2],['back',4],['legs',8]]){
      const maskRecord=find('cloth','after',crop,'mask');try{const image=await load(maskRecord),labels=decodeLabels(image.data),mask=Uint8Array.from(labels.region,(v,i)=>Number(v>0&&(labels.roi[i]&bit)!==0));
        for(const mode of ['albedo','shaded']){const frame=find('cloth','after',crop,mode),pixels=await load(frame),measured=measureCloth({rgba:pixels.data,width:pixels.info.width,height:pixels.info.height,mask,labels:labels.region,authored:labels.authored});checks.cloth.push({crop,mode,file:frame.file,maskFile:maskRecord.file,...stripRaster(measured)});need(measured.pass,where,'cloth '+crop+'/'+mode);
          if(/^P[78]$/.test(id)){const dark=Uint8Array.from(mask,(v,i)=>Number(v&&(labels.region[i]===2||labels.region[i]===3))),count=dark.reduce((s,v)=>s+v,0);if(count){const speckle=measureCloth({rgba:pixels.data,width:pixels.info.width,height:pixels.info.height,mask:dark,labels:labels.region,authored:labels.authored,dark:true,minimum:1});checks.cloth.push({crop,mode:mode+'/winter-dark',file:frame.file,...stripRaster(speckle)});need(speckle.pass,where,'winter navy/trouser '+crop+'/'+mode);}}
        }
      }catch(error){need(false,where,'cloth '+crop+': '+error.message);checks.cloth.push({crop,pass:false,error:error.message});}
    }
    for(const plateName of ['light','dark'])try{
      const beforeMask=await load(find('hair','before','hair','mask',plateName)),afterMask=await load(find('hair','after','hair','mask',plateName)),reference=decodeLabels(beforeMask.data),labels=decodeLabels(afterMask.data),hidden=await load(find('hair','after','hair','hair-hidden',plateName)),shown=await load(find('hair','after','hair','shaded',plateName)),exclude=Uint8Array.from(labels.region,(v,i)=>Number(v>0||labels.skin[i]||reference.skin[i]));
      const measured=measureHair({rgba:shown.data,width:shown.info.width,height:shown.info.height,hidden:hidden.data,hair:reference.hair,referenceHair:reference.hair,actualHair:labels.hair,exclude}),expected=plateName==='light'?[232,238,245]:[32,36,42],plateChecks=[shown,hidden].map(p=>measurePlateBackground({rgba:p.data,width:p.info.width,height:p.info.height},expected)),backgroundPass=plateChecks.every(p=>p.pass);checks.hair.push({plateName,...stripRaster(measured),pass:measured.pass&&backgroundPass,plateChecks});need(backgroundPass,where,'native '+plateName+' hair plate background');need(measured.pass,where,'hair '+plateName);
    }catch(error){need(false,where,'hair '+plateName+': '+error.message);checks.hair.push({plateName,pass:false,error:error.message});}
    if(/^P[1278]$/.test(id))try{
      const original=find('detail','after','sleeve','shaded'),shown=await load(original),disabled=await load(find('badge','after','sleeve','disabled')),master=await load(find('badge','after','sleeve','support')),support=Uint8Array.from({length:master.info.width*master.info.height},(_,i)=>Number(master.data[i*4]>=128)),measured=measureBadge({rgba:shown.data,width:shown.info.width,height:shown.info.height,disabled:disabled.data,support,legible:visual?.logoLegible,glyphStrokePx:visual?.logoMainStrokePx,masterMatched:visual?.logoMasterMatched});checks.badge.push(stripRaster(measured));need(measured.pass,where,'logo native 1m/independent support');
    }catch(error){need(false,where,'logo: '+error.message);checks.badge.push({pass:false,error:error.message});}
    if(id==='P2'){need(visual?.nameLegible===true&&visual?.nameMainStrokePx>=3&&visual?.nameMasterMatched===true,where,'P2 native tag glyphs and diacritics/strokes >=3px');}
    if(/^P[1278]$/.test(id))need(visual?.logoSchoolLineHeightPx>=6,where,'native NGO QUYEN line >=6px');
    need(!!visual,where,'16-row native visual checklist missing');need(visual?.holes===0&&visual?.spikes===0&&visual?.lowHandFaults===0,where,'face/neck/hands and Walk/Run low-hand faults');
    const poses=index.shots.filter(r=>r.id===id&&r.tier===tier),expected=80;need(poses.length===expected,where,'40 before + 40 after pose views');
    const calls=[];for(const after of poses.filter(p=>p.phase==='after')){const before=poses.find(b=>b.phase==='before'&&b.clip===after.clip&&b.fraction===after.fraction&&b.camera.angle===after.camera.angle);calls.push({clip:after.clip,fraction:after.fraction,angle:after.camera.angle,before:before?.calls,after:after.calls,beforePrograms:before?.programs,afterPrograms:after.programs});}
    const callsPass=calls.every(r=>Number.isFinite(r.before)&&Number.isFinite(r.after)&&r.after<=r.before&&r.afterPrograms<=r.beforePrograms);need(callsPass,where,'composite adds no draws/programs');
    const row={id,tier,checks,calls,visual:visual??null,gates:{cloth:checks.cloth.length>=8&&checks.cloth.every(r=>r.pass),hair:checks.hair.length===2&&checks.hair.every(r=>r.pass),badge:/^P[1278]$/.test(id)?checks.badge.length===1&&checks.badge[0].pass&&visual?.logoSchoolLineHeightPx>=6&&(id!=='P2'||visual?.nameLegible===true&&visual?.nameMainStrokePx>=3):true,anatomy:!!visual&&visual.holes===0&&visual.spikes===0&&visual.lowHandFaults===0&&callsPass}};
    results.push(row);cache.clear();await writeJSON(checkpointFile,{cacheKey,row,failures:failures.slice(failureStart)});console.log('NQOCQ2_AUDIT_RENDER '+id+' T'+tier+' failures='+ (failures.length-failureStart));
  }
  return{pass:failures.length===0,files:results,failures};
}

function stripeMetrics(decoded,surface,size,concepts) {
  const labels=tierMask(surface,size,size),jacket=Uint8Array.from(labels,v=>Number(v===1||v===2)),source=Uint8Array.from(labels,v=>Number(v===2)),after=new Uint8Array(labels.length),white=concepts.find(c=>c.name==='jacket_white').lab,navy=concepts.find(c=>c.name==='jacket_navy').lab;
  let count=0,a=0,b=0;for(let i=0;i<labels.length;i++)if(jacket[i]){const lab=rgbToLab(...decoded.subarray(i*4,i*4+3));after[i]=Number(Math.hypot(...lab.map((v,k)=>v-navy[k]))<Math.hypot(...lab.map((v,k)=>v-white[k])));count++;a+=source[i];b+=after[i];}
  if(!count)throw Error('NQOCQ2 empty jacket stripe mask');const boundary=mask=>{const out=new Uint8Array(mask.length);for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const i=y*size+x;if(jacket[i]&&[i-1,i+1,i-size,i+size].some(j=>jacket[j]&&mask[i]!==mask[j]))out[i]=1;}return out;},s=boundary(source),t=boundary(after);let maxDistance=0,unmatched=0;
  for(const[left,right]of [[s,t],[t,s]])for(let i=0;i<left.length;i++)if(left[i]){let distance=3;const x=i%size,y=Math.floor(i/size);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(x+dx>=0&&x+dx<size&&y+dy>=0&&y+dy<size&&right[i+dy*size+dx])distance=Math.min(distance,Math.max(Math.abs(dx),Math.abs(dy)));maxDistance=Math.max(maxDistance,distance);if(distance>2)unmatched++;}
  return{pass:Math.abs(a/count-b/count)<=.03&&maxDistance<=2,sourceNavyFraction:a/count,finalNavyFraction:b/count,absoluteFractionDelta:Math.abs(a/count-b/count),maxEdgeDistancePx:maxDistance,edgesOutside2Px:unmatched,count,sourceMaskSha256:sha256(source),finalMaskSha256:sha256(after)};
}

export async function audit(c,out) {
  const tar=await fs.readFile(path.join(out,'run1','candidate.tar')),bundle=verifyQualityBundle(tar,{base:c.BASE,sourcePin:c.P,expectedParent:c.OLD}),baseline=await readJSON(path.join(out,'baseline.json')),receipt=await readJSON(path.join(out,'receipt.json')),references=await readJSON(path.join(out,'motion_reference.json')),index=await readJSON(path.join(out,'preview','index.json')),review=await readJSON(path.join(out,'visual_review.json')).catch(()=>null),determinism=await readJSON(path.join(out,'determinism.json')),failures=[],rows=[];
  const publication=publicationPreflight(c);if(!publication.pass)failures.push('publication parent advanced: expected '+publication.expectedParent+' observed '+publication.actualParent);if(publication.diagnosticOnly)failures.push('diagnostic-only run cannot issue an accepted bundle');
  const{assertRuntimePolicy}=await import('../nqo/audit.mjs'),{runtimeMotionMetrics}=await import('../nqo/runtime_motion.mjs');assertRuntimePolicy(references.policy);await assertSourceInputs(c,receipt);if(sha256(await fs.readFile(path.join(out,'motion_reference.json')))!==baseline.referenceSha256)throw Error('NQOCQ2 N1 reference tampered');
  if(!Array.isArray(bundle.manifest.toolHashes)||!bundle.manifest.toolHashes.length||sha256(jsonBytes(bundle.manifest.toolHashes))!==bundle.manifest.generatorSha256)throw Error('NQOCQ2 generator inventory/hash mismatch');
  for(const tool of bundle.manifest.toolHashes){if(!/^tools\/char\/(?:nqo|nqocq2)\/[a-zA-Z0-9_.-]+$/.test(tool.path)||sha256(await fs.readFile(path.join(root,tool.path)))!==tool.sha256)throw Error('NQOCQ2 generator tool changed '+tool.path);}
  if(index.tarSha256!==sha256(tar)||index.manifestSha256!==sha256(jsonBytes(bundle.manifest))||index.frozenDetectorSha256!==baseline.detectorSha256)throw Error('NQOCQ2 render/manifest/frozen provenance mismatch');
  for(const row of [...index.shots,...index.details])if(sha256(await fs.readFile(path.join(out,'preview',row.file)))!==row.pngSha256)throw Error('NQOCQ2 final render tampered '+row.file);
  for(const row of index.details)if(row.zoom&&sha256(await fs.readFile(path.join(out,'preview',row.zoom)))!==row.zoomSha256)throw Error('NQOCQ2 native nearest crop tampered '+row.zoom);
  for(const row of index.art??[])if(sha256(await fs.readFile(path.join(out,'run1','art',row.file)))!==row.sha256)throw Error('NQOCQ2 source artwork tampered '+row.file);
  for(const diff of index.diffs??[])if(sha256(await fs.readFile(path.join(out,'preview',diff.file)))!==diff.pngSha256)throw Error('NQOCQ2 paired diff tampered '+diff.file);
  for(const sheet of index.sheets)if(sha256(await fs.readFile(path.join(out,'preview',sheet.file)))!==sheet.sha256)throw Error('NQOCQ2 paired sheet tampered');
  if(!determinism.pass||determinism.runs[0].tarSha256!==sha256(tar))failures.push('two fresh correction/meshopt/pack runs missing or changed');if(index.errors.length||!/Metal/.test(index.renderer??'')||index.browserCount!==1)failures.push('GPU preview provenance/errors');
  const rendered=await renderAudit(out,index,review);failures.push(...rendered.failures);
  for(const file of bundle.files){
    const shipped=bundle.manifest.files.find(r=>r.path===file.path),entry=receipt.entries.find(e=>e.tag===shipped.tag),tier=file.path.startsWith('assets_lite/')?'lite':'full',size=tier==='full'?2048:1024,glb=readGlb(file.bytes),facts=facts16(file.bytes,file.path,{pinJoints:receipt.inputs.pinJoints}),sourceFull=readGlb(await fs.readFile(path.join(out,'exports',entry.tag,'full.glb'))),surface=await loadFrozen(path.join(out,'frozen',entry.tag)),concepts=await readJSON(path.join(out,'frozen',entry.tag,'concept.json')),frozen=baseline.frozen.find(r=>r.tag===entry.tag);
    const exportBytes=await fs.readFile(path.join(out,'exports',entry.tag,'full.glb'));if(sha256(exportBytes)!==baseline.exports.find(r=>r.tag===entry.tag&&r.tier==='full')?.sha256)throw Error('NQOCQ2 source export changed');
    const sourceRoot=/^P[78]$/.test(entry.id)?c.winter:c.source6,sourceAnimation=readGlb(await fs.readFile(path.join(sourceRoot,entry.tag,'anim.glb'))),{renameClips}=await import('../nqo/core.mjs');renameClips(sourceAnimation.json);const timing=inspectGLB(writeGlb(sourceAnimation)),sourceDurations=Object.fromEntries(sourceAnimation.json.animations.map(a=>[a.name,Math.max(...a.samplers.flatMap(s=>Array.from(timing.accessor(s.input))))]));
    if(sha256(jsonBytes(concepts))!==frozen.conceptSha256)throw Error('NQOCQ2 frozen concept tampered');const raw=await rawMotion30(glb,shipped.drape.kind),motion=(await runtimeMotionMetrics(glb)).motion,reference=references.files.find(r=>r.gender===entry.gender&&r.tier===tier),roles=roleImages(glb.json),decoded=await getSharp()(imageBytes(glb,roles.base)).ensureAlpha().raw().toBuffer(),labels=tierMask(surface,size,size),skin=tierMask(surface,size,size,'skin'),{texelAnatomy,chestBand,p2NavyAllowed}=await import('../nqo/anatomy.mjs'),body={json:structuredClone(glb.json),bin:glb.bin},colour=[];body.json.meshes[0].primitives=body.json.meshes[0].primitives.slice(0,1);const a=texelAnatomy(body,size,size);
    for(const r of surface.regions){const mask=Uint8Array.from(labels,(v,i)=>Number(v===r.label&&a.island[i]&&!skin[i])),concept=concepts.find(c=>c.name===r.name);colour.push({region:r.name,count:mask.reduce((s,v)=>s+v,0),rgb:regionMedian(decoded,mask),referenceLab:concept.lab,conceptSha256:concept.sha256,maskSha256:sha256(mask)});}
    const face=await faceWitness(sourceFull,glb),skinSurface=protectedSurfaceWitness(sourceFull,glb),weights=skinInvariant(sourceFull,glb),winter=/^P[78]$/.test(entry.id)?await winterStretch(glb):null,stripes=winter?stripeMetrics(decoded,surface,size,concepts):null,visual=rendered.files.find(r=>r.id===entry.id&&r.tier===(tier==='full'?3:1)),decals=shipped.decals??[];
    let navy=0;if(['P1','P2'].includes(entry.id)){const band=entry.id==='P1'?chestBand(a,{shoulderSupplement:true}):new Uint8Array(a.island.length);if(entry.id==='P2')for(let i=0;i<band.length;i++)if(a.island[i]&&a.skin[i]<.1&&a.right[i]<.3&&a.left[i]<.3&&a.y[i]>.60*a.heightM&&a.y[i]<.88*a.heightM&&!p2NavyAllowed(a,i))band[i]=1;for(let i=0;i<band.length;i++)if(band[i]){const[r,g,b]=decoded.subarray(i*4,i*4+3);if(b>r+22&&b>55&&r<100&&g<110)navy++;}}
    const logo=decals.find(d=>d.kind==='logo');let compositeProof=null;
    if(logo?.mode==='lit-albedo-composite'){
      const art=await cleanOwnerLogo(await fs.readFile(c.logo),tier==='full'?512:256),owner=await getSharp()(art.png).ensureAlpha().raw().toBuffer({resolveWithObject:true}),disabled=await decodeImage(path.join(out,'run1','art',entry.id+'_'+tier+'_no_logo.png')),support=await decodeImage(path.join(out,'run1','art',entry.id+'_'+tier+'_logo_support.png'));
      if(disabled.info.width!==size||support.info.width!==size||disabled.info.height!==size||support.info.height!==size)throw Error('NQOCQ2 independent composite dimensions');
      const recomputed=compositeSleeveLogo(disabled.data,a,{rgba:owner.data,width:owner.info.width,height:owner.info.height},{t:logo.t});
      const exact=Buffer.from(decoded).equals(recomputed.rgba),supportExact=Buffer.from(support.data).equals(recomputed.support),disabledBound=sha256(disabled.data)===logo.disabledPixelsSha256;
      let minimumBandGapM=null;
      if(entry.id==='P2'){const{armCoord}=await import('../nqo/anatomy.mjs');let minBand=Infinity;for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.arm[i]>.5&&a.x[i]<0&&labels[i]===2){const v=armCoord([a.x[i],a.y[i],a.z[i]],a.arms.right);if(v.t>.45&&v.t<1.10)minBand=Math.min(minBand,v.t);}if(Number.isFinite(minBand))minimumBandGapM=(minBand-logo.t)*a.arms.right.length-.0375;}
      compositeProof={pass:exact&&supportExact&&disabledBound&&glb.json.meshes[0].primitives.length===1&&glb.json.images[roles.base].mimeType==='image/png',exactFinalAlbedo:exact,independentOwnerAlpha:supportExact,disabledPixelsBound:disabledBound,minimumBandGapM,maximumGapM:0,extraPrimitives:0,method:'reread final GLB pixels and source owner JPEG; reconstruct surface composite and alpha support; exact comparison'};
    }
    const logoContract=/^P[1278]$/.test(entry.id)?!!logo&&logo.lit===true&&compositeProof?.pass===true&&logo.t>=.25&&logo.t<=.55&&logo.aspectErrorPct<=.5&&logo.meanDeltaE00<=3&&logo.physicalM[0]===.105&&logo.physicalM[1]===.075&&(entry.id!=='P2'||Number.isFinite(compositeProof.minimumBandGapM)&&compositeProof.minimumBandGapM>=.005-1e-6):decals.length===0;
    const structure=facts.tris>=(tier==='full'?25000:12000)&&facts.tris<=(tier==='full'?29900:14900)&&Math.abs(facts.heightM/entry.rigHeightM-1)<=.02&&(tier==='full'||facts.bytes<=8*1048576),drape=winter?(entry.id==='P7'?winter.targetPass:winter.pass):shipped.drape.kind==='none'||raw.drape.vertices>0&&Number.isFinite(raw.drape.p99),anatomy=visual?.gates.anatomy&&face.pass&&skinSurface.pass&&weights.pass&&navy===0&&shipped.patches.skin.changedRaw===0;
    const row={...facts,id:entry.id,gender:entry.gender,tier,colour,motion,rawMotion:raw.motion,referenceMotion:reference.motion,sourceDurations,gates:{cloth:visual?.gates.cloth===true&&(!stripes||stripes.pass),hair:visual?.gates.hair===true,badge:visual?.gates.badge===true&&logoContract,anatomy:anatomy===true,structure,drape},faceWitness:face,skinSurfaceWitness:skinSurface,skinInvariant:weights,navyForbiddenPixels:navy,winterStretch:winter,stripes,drape:raw.drape,render:visual,compositeProof};rows.push(row);await writeJSON(path.join(out,'audit-shards',`asset_${entry.id}_${tier}.json`),row);
    if(tier==='full'&&facts.bytes>25*1048576)console.log('OVERSIZE_NEEDED '+file.path);if(raw.drape.kind!=='none'&&!raw.drape.pass)console.log('DRAPE_FAIL '+entry.tag+' '+tier+' '+JSON.stringify(raw.drape));console.log('NQOCQ2_AUDIT '+file.path+' '+JSON.stringify(row.gates));
  }
  const quality=measureQuality({files:rows});failures.push(...quality.failures);const result={schema:'hp.nqocq2-audit/1',pass:failures.length===0,tarSha256:sha256(tar),manifestSha256:sha256(jsonBytes(bundle.manifest)),policy:assertRuntimePolicy(references.policy),quality,files:rows,render:rendered,failures,visualReview:'CLAUDE_PENDING',textureBudget:{full:rows.filter(r=>r.tier==='full').reduce((s,r)=>s+r.texGpuBytes,0),lite:rows.filter(r=>r.tier==='lite').reduce((s,r)=>s+r.texGpuBytes,0),T1MiB:300,T2MMiB:450,meaning:'texture RGBA8 plus full mip chain only; no world performance claim'}};await writeJSON(path.join(out,'audit.json'),result);
  if(!result.pass)throw Error('NQOCQ2 audit failed '+failures.length+' checks; no publication bundle/receipt created');
  await fs.writeFile(path.join(out,'nqocq2_assets.tar'),tar);await fs.writeFile(path.join(out,'nqocq2_assets.tar.sha256'),sha256(tar)+'  nqocq2_assets.tar\n');await writeJSON(path.join(out,'NQOCQ2_MANIFEST.json'),bundle.manifest);return result;
}

export async function dry(c,out) {
  if(c.diagnosticOnly===true)throw Error('NQOCQ2 diagnostic-only run cannot dry publish');
  const archive=await fs.readFile(path.join(out,'run1','candidate.tar')),bundle=verifyQualityBundle(archive,{base:c.BASE,sourcePin:c.P,expectedParent:c.OLD}),index=path.join(out,'dry.index'),indexReceipt=path.join(out,'dry-index.json'),worktree=path.join(out,'dry-base'),branch=git(['symbolic-ref','HEAD']).toString().trim(),protectedRefs=['refs/heads/assets-storage',branch],refSnapshot=()=>git(['for-each-ref','--format=%(refname) %(objectname)',...protectedRefs]).toString(),refsBefore=refSnapshot(),env={...process.env,GIT_INDEX_FILE:index},links=[];let added=false,result;
  if(await fs.lstat(worktree).catch(()=>null))throw Error('NQOCQ2 dry worktree already exists');assertParent(git(['rev-parse','refs/heads/assets-storage']).toString().trim(),c.OLD);
  const indexExists=!!await fs.lstat(index).catch(()=>null),previous=await readJSON(indexReceipt).catch(()=>null);
  if(indexExists&&(!previous||previous.schema!=='hp.nqocq2-private-index/1'||previous.parent!==c.OLD||previous.indexSha256!==sha256(await fs.readFile(index))))throw Error('NQOCQ2 private index ownership/parent/hash mismatch');
  try{
    if(!indexExists)git(['read-tree',c.OLD],{env,timeout:240000});for(const f of bundle.files){if(git(['ls-tree','--name-only',c.OLD,'--',f.path]).toString().trim())throw Error('NQOCQ2 dry parent collision');const blob=git(['hash-object','-w','--stdin'],{input:f.bytes}).toString().trim();git(['update-index','--add','--cacheinfo','100644',blob,f.path],{env});}
    const tree=git(['write-tree'],{env}).toString().trim(),identity={GIT_AUTHOR_NAME:'NQOCQ2 dry',GIT_AUTHOR_EMAIL:'noreply@openai.com',GIT_AUTHOR_DATE:'2026-11-14T00:00:00Z',GIT_COMMITTER_NAME:'NQOCQ2 dry',GIT_COMMITTER_EMAIL:'noreply@openai.com',GIT_COMMITTER_DATE:'2026-11-14T00:00:00Z'},commit=git(['commit-tree',tree,'-p',c.OLD],{env:{...process.env,...identity},input:Buffer.from('NQOCQ2 dry validation; dangling object, no ref update\n')}).toString().trim(),diff=git(['diff-tree','--no-commit-id','--name-status','-r',c.OLD,commit]).toString().trim().split('\n');
    if(diff.length!==16||diff.some(line=>!line.startsWith('A\t'))||diff.map(s=>s.slice(2)).sort().join('\n')!==PATHS.join('\n'))throw Error('NQOCQ2 dry requires exactly sixteen A paths');
    const oldTree=git(['ls-tree','-r',c.OLD]).toString().trim().split('\n'),newTree=git(['ls-tree','-r',commit]).toString().trim().split('\n').filter(line=>!PATHS.includes(line.split('\t')[1]));if(oldTree.join('\n')!==newTree.join('\n'))throw Error('NQOCQ2 unrelated blobs changed');
    await writeJSON(indexReceipt,{schema:'hp.nqocq2-private-index/1',parent:c.OLD,tree,indexSha256:sha256(await fs.readFile(index)),uses:(previous?.uses??0)+1});
    git(['worktree','add','--detach',worktree,c.BASE],{timeout:240000});added=true;
    for(const relative of ['node_modules','server/node_modules','tools/qa/node_modules']){const source=path.join(root,relative),target=path.join(worktree,relative);if(!await fs.stat(source).catch(()=>null)||await fs.lstat(target).catch(()=>null))continue;await fs.mkdir(path.dirname(target),{recursive:true});await fs.symlink(source,target,'dir');links.push(target);}
    const file=path.join(worktree,'js/assets.js'),original=await fs.readFile(file,'utf8'),names=PATHS.filter(n=>n.startsWith('assets/')),patched=original.replace(/export const ASSETS_SHA = '[a-f0-9]{40}'/,`export const ASSETS_SHA = '${commit}'`)+`\nexport const NQ_FILES = ${JSON.stringify(names)};\n`;if(patched===original)throw Error('NQOCQ2 dry pin patch');await fs.writeFile(file,patched);
    let exit=0;try{await execute(process.execPath,['tools/check_assets.mjs'],{cwd:worktree,timeout:600,log:path.join(out,'dry_check.log')});}catch(error){exit=1;}finally{await fs.writeFile(file,original);}
    const log=await fs.readFile(path.join(out,'dry_check.log'),'utf8'),checks=names.map(name=>({path:name,ok:log.split('\n').some(line=>line.startsWith('OK')&&line.includes(name)&&line.endsWith('lite OK'))})),refsUnchanged=refSnapshot()===refsBefore;
    result={schema:'hp.nqocq2-dry/1',base:c.BASE,parent:c.OLD,tree,danglingCommit:commit,diff,unrelatedBlobsIdentical:true,tarSha256:sha256(archive),exit,checks,refsUnchanged,published:false,privateIndexReused:indexExists,privateIndexUses:(previous?.uses??0)+1};await writeJSON(path.join(out,'dry.json'),result);if(exit||checks.some(r=>!r.ok)||!refsUnchanged)throw Error('NQOCQ2 dry check_assets failed');console.log('NQOCQ2_DRY files=16 additions=16 full+lite=8 refs=unchanged indexReused='+indexExists);return result;
  }finally{
    for(const link of links){if(!(await fs.lstat(link)).isSymbolicLink())throw Error('NQOCQ2 owned dry symlink replaced');await fs.unlink(link);if(await fs.lstat(link).catch(()=>null))throw Error('NQOCQ2 dry symlink remains');}
    if(added)git(['worktree','remove','--force',worktree],{timeout:240000});await writeJSON(path.join(out,'dry_cleanup.json'),{worktreeAbsent:!await fs.lstat(worktree).catch(()=>null),privateIndexRetained:true,privateIndexReceipt:'dry-index.json',linksRemoved:links,protectedRefs,refsUnchanged:refSnapshot()===refsBefore});
  }
}
async function execute(command,args,{cwd=root,timeout=300,log}={}) {
  const dl=path.join(process.env.OUT??'', 'deadline.mjs');if(!path.isAbsolute(dl))throw Error('NQOCQ2 OUT/deadline.mjs required');
  const handle=log?await fs.open(log,'w'):null;
  try{return await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[dl,String(timeout),command,...args],{cwd,stdio:['ignore',handle?.fd??'inherit',handle?.fd??'inherit'],env:{...process.env,OMP_NUM_THREADS:'2',OPENBLAS_NUM_THREADS:'2',VECLIB_MAXIMUM_THREADS:'2'}});child.once('error',reject);child.once('exit',code=>code===0?resolve(code):reject(Error('NQOCQ2 command failed exit='+code+' log='+log)));});}finally{await handle?.close();}
}

export async function baseline(c,out) {
  if(await fs.stat(path.join(out,'baseline.json')).catch(()=>null))throw Error('NQOCQ2 baseline is immutable; use a fresh OUT');const receipt=await preflight(c,out),sharp=getSharp(),frozen=[];
  for(const e of receipt.entries){const input=/^P[78]$/.test(e.id)?c.winter:c.source6,rig=readGlb(await fs.readFile(path.join(input,e.tag,'rig.glb'))),role=roleImages(rig.json),bytes=imageBytes(rig,role.base),{data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),surface=freezeSurface(rig,data,info.width,info.height,e.id),header=await storeFrozen(path.join(out,'frozen',e.tag),surface),concept=await sampleConcept(await fs.readFile(path.join(c.crops,e.tag,'1_front.png')),e.id);
    await writeJSON(path.join(out,'frozen',e.tag,'concept.json'),concept);frozen.push({tag:e.tag,id:e.id,sourceAlbedoSha256:sha256(bytes),surfaceSha256:sha256(jsonBytes(header)),conceptSha256:sha256(jsonBytes(concept)),regions:surface.regions});console.log('NQOCQ2_FREEZE '+e.id+' '+info.width+'x'+info.height+' regions='+concept.length+' charts='+surface.charts);
  }
  const detector={schema:'hp.nqocq2-frozen-detectors/1',viewport:[1280,720],dpr:1,fov:60,time:10,distanceM:{cloth:2,hair:2,badge:1,tag:1,face:1,hands:1},angles:[0,45,-90,180],clips:[['Idle',0],['Walk',.25],['Walk',.75],['Run',.25],['Run',.75],['Wave',.5],['Phone',.5],['SitDown',.5],['Sit',.5],['Stand',.5]],hairPlates:['#E8EEF5','#20242A'],cloth:{deltaE00:8,ring:[5,9],minPixels:1000,maxGeodesicPx:4},hair:{maxDeltaE00:3,maxDeltaL:12,ring:[1,6],minPixels:100,minIou:.99,maxFraction:.001},badge:{backgroundPixels:100,maxDeltaE00:3,ring:[1,8],minStrokePx:2},regions:REGIONS,samples:SAMPLE_RECTS,source:frozen};
  await writeJSON(path.join(out,'frozen','detectors.json'),detector);await fs.chmod(path.join(out,'frozen','detectors.json'),0o444);
  const version=execFileSync(process.env.BLENDER_PATH??'blender',['--version'],{timeout:30000,encoding:'utf8'}).split('\n')[0];if(version!=='Blender 5.2.3 LTS')throw Error('NQOCQ2 Blender 5.2.3 required');
  const exports=[];for(const e of receipt.entries){const input=/^P[78]$/.test(e.id)?c.winter:c.source6,drape=['P3','P4'].includes(e.id)?'gown':e.id==='P6'?'aodai':'none',directory=path.join(out,'exports',e.tag);await fs.mkdir(directory,{recursive:true});
    await execute(process.env.BLENDER_PATH??'blender',['--background','--factory-startup','--threads','2','--python',path.join(root,'tools/char/nqo/export.py'),'--','--anim',path.join(input,e.tag,'anim.glb'),'--rig',path.join(input,e.tag,'rig.glb'),'--tag',e.tag,'--sex',e.gender,'--drape',drape,'--reserve-tris',/^P[1278]$/.test(e.id)?'2':'0','--out',directory],{timeout:300,log:path.join(out,'export_'+e.id+'.log')});
    for(const tier of ['full','lite']){const file=path.join(directory,tier+'.glb'),bytes=await fs.readFile(file),name=(tier==='full'?'assets/':'assets_lite/')+'n2/'+e.key+'_'+e.gender+'.glb';exports.push({tag:e.tag,tier,path:name,sha256:sha256(bytes),bytes:bytes.length});await fs.chmod(file,0o444);await fs.mkdir(path.dirname(path.join(out,'before',name)),{recursive:true});await fs.writeFile(path.join(out,'before',name),bytes);}
    console.log('NQOCQ2_EXPORT '+e.id+' tiers=2 threads=2 once=1');
  }
  const{buildReference}=await import('../nqo/reference.mjs');await buildReference(path.join(out,'legacy'));await fs.copyFile(path.join(out,'legacy','motion_reference.json'),path.join(out,'motion_reference.json'));
  const finalDetectorBytes=await fs.readFile(path.join(out,'frozen','detectors.json')),finalDetector=JSON.parse(finalDetectorBytes);
  const result={schema:'hp.nqocq2-baseline/1',base:c.BASE,sourcePin:c.P,expectedParent:c.OLD,exports,frozen:finalDetector.source,detectorSha256:sha256(finalDetectorBytes),referenceSha256:sha256(await fs.readFile(path.join(out,'motion_reference.json'))),blender:version};await writeJSON(path.join(out,'baseline.json'),result);return result;
}

export async function main(args) {
  const[command,...rest]=args,options=parse(rest);if(!options.config||!options.out)throw Error('NQOCQ2 --config and --out required');const c=await readJSON(path.resolve(options.config)),out=path.resolve(options.out);process.env.OUT=out;process.env.GLTFPACK_MODULE=c.gltfpack;
  if(command==='baseline')return baseline(c,out);
  if(command==='build')return build(c,out);
  if(command==='audit')return audit(c,out);
  if(command==='dry')return dry(c,out);
  throw Error('NQOCQ2 expected baseline|build|audit|dry');
}
if(isMainThread&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{await main(process.argv.slice(2));}catch(error){console.error(error.stack??String(error));process.exitCode=1;}}

if(!isMainThread&&workerData?.operation==='skin'){try{const r=await retainSkinGeometry(readGlb(Buffer.from(workerData.full)),readGlb(Buffer.from(workerData.lite)),workerData.faceReport);parentPort.postMessage({bytes:writeGlb(r.glb),report:r.report});}catch(error){parentPort.postMessage({error:error.stack??String(error)});}}
