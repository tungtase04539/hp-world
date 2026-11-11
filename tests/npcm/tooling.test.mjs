import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {deflateSync} from 'node:zlib';
import {buildConceptPrompt, checkPrompt} from '../../tools/npcm/prompt.mjs';
import {encodePNG, decodePNG, crc32} from '../../tools/npcm/png.mjs';
import {cropSheet} from '../../tools/npcm/crop.mjs';
import {planBody, planBatch} from '../../tools/npcm/plan.mjs';
import {runPlan, runCli} from '../../tools/npcm/run.mjs';
import {buildProvenance,validateProvenance,provenanceParams} from '../../tools/npcm/provenance.mjs';
import {makeClient, estimateCredits} from '../../tools/ai/meshy.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const looks = JSON.parse(fs.readFileSync(new URL('../../content/v2/npc_looks.json', import.meta.url)));
const kit = JSON.parse(fs.readFileSync(new URL('../../content/v2/look_kit.json', import.meta.url)));
const row = n => structuredClone(looks.npcs.find(r => r.n === n));
const hash = b => createHash('sha256').update(b).digest('hex');
const windowA = [1,2,3,4,5,6,7,8,9,10,11,12,14,21,22,23,37,40,41,42,43,44,46,51,52];
// Fixed from the attached laptop batch, not recomputed from the implementation.
const parity = [
  [1,24,1.60,['#1B7A80','#6E4E36','#B8261A','#CDB892','#EDE7DA']],
  [8,22,1.72,['#4A6382','#59633F','#C9962B','#EDE7DA']],
  [12,34,1.62,['#1F1E20','#43302A','#6E4E36','#E3D3B4']],
  [22,55,1.67,['#1F1E20','#59633F','#A3A29E','#B59F7A']],
  [44,58,1.69,['#2E3033','#43302A','#6E4E36','#B59F7A']],
  [51,54,1.72,['#1E2A40','#43302A','#D4E81E','#E3D3B4','#FF7A00']],
  [9,47,1.56,['#2E3033','#43302A','#8E3B2B','#E3D3B4']],
  [5,52,1.55,['#1F1E20','#9DB8CF','#B8261A','#EDE7DA']],
  [14,44,1.60,['#2B3A5C','#E9B949','#EDE7DA']],
  [37,70,1.70,['#1E2A40','#1F1E20','#EDE7DA']],
  [46,42,1.59,['#5E9C8C','#6E4E36','#EDE7DA']],
  [2,36,1.57,['#1F1E20','#43302A','#59633F','#C77A86','#E3D3B4']],
];

test('every Provides source contract exists with callable exports', () => {
  for (const [file, re] of [
    ['prompt', /export function buildConceptPrompt\b/], ['prompt', /export function checkPrompt\b/],
    ['crop', /export function cropSheet\b/], ['plan', /export function planBody\b/],
    ['plan', /export function planBatch\b/], ['run', /OWNER_APPROVED NPCM-/],
    ['run', /export async function runPlan\b/], ['provenance', /npcm-provenance\/1/],
  ]) assert.match(fs.readFileSync(path.join(root, 'tools/npcm', file+'.mjs'), 'utf8'), re);
  for (const fn of [buildConceptPrompt,checkPrompt,cropSheet,planBody,planBatch,runPlan,validateProvenance]) assert.equal(typeof fn,'function');
});

test('builder omits original headwear, props and face accessories', () => {
  const r = row(44); r.faceAcc = {id:'E01'};
  const p = buildConceptPrompt(r,kit);
  assert.deepEqual(p.omitted, {head:r.head.id,prop:r.prop,prop2:r.prop2,faceAcc:'E01'});
  assert.doesNotMatch(p.description,/\b(cap|helmet|holding|phone)\b/i);
  assert.deepEqual(checkPrompt(p),{ok:true,errors:[]});
  assert.ok(p.tokens.length);
});

test('builder rejects newly supplied unsafe signature text and near-brand RGB', () => {
  const prohibitedBrand = String.fromCharCode(110,105,107,101);
  for (const word of ['holding a phone',prohibitedBrand,'a cap','a helmet','mũ','a basket','uniform','artist']) {
    const r=row(1); r.signature += ' + '+word;
    assert.throws(()=>buildConceptPrompt(r,kit),/signature|BANNED|headwear|prop|word/i,word);
  }
  const k=structuredClone(kit); k.cloth['c-teal'][0]='#00B150';
  assert.throws(()=>buildConceptPrompt(row(1),k),/brandColour/i);
});

test('Window A passes and the remaining D4 rows either pass or report explicit errors', t => {
  assert.equal(windowA.length,25);
  for(const n of windowA) assert.deepEqual(checkPrompt(buildConceptPrompt(row(n),kit)),{ok:true,errors:[]},'row '+n);
  for(const r of looks.npcs.filter(r=>!windowA.includes(r.n))) {
    let built;
    try {built=buildConceptPrompt(r,kit);}catch(e){assert.ok(e.message.length);t.diagnostic('row '+r.n+': '+e.message);continue;}
    const c=checkPrompt(built);
    assert.equal(typeof c.ok,'boolean'); assert.ok(Array.isArray(c.errors));
    if(!c.ok){assert.ok(c.errors.length);t.diagnostic('row '+r.n+': '+c.errors.join(', '));}
  }
});

test('batch 1 has the laptop exact ages, heights and hex sets; tied long hair and band cues', () => {
  for(const [n,age,height,hex] of parity) {
    const p=buildConceptPrompt(row(n),kit);
    assert.ok(p.prompt.includes(age+'-year-old'));
    assert.ok(p.prompt.includes(height.toFixed(2)+' m tall'));
    assert.deepEqual([...new Set(p.prompt.match(/#[\dA-F]{6}/g))].sort(),hex);
  }
  assert.match(buildConceptPrompt(row(1),kit).description,/tied|bun|ponytail/i);
  for(const [n,cue] of [[12,/smile lines/],[44,/forehead lines/],[37,/wrinkles.*elderly/]]) assert.match(buildConceptPrompt(row(n),kit).description,cue);
});

test('checker checks the whole prompt and a structurally bound description', () => {
  const p=buildConceptPrompt(row(1),kit);
  for(const text of ['hat','helmet','headscarf','non la','mũ','holding','carries','in hand','phone','umbrella','basket','tray','tool','badge','logo','brand','celebrity','artist','game']) {
    const bad={...p,description:p.description+' '+text,prompt:p.prompt.replace(p.description,p.description+' '+text)};
    assert.equal(checkPrompt(bad).ok,false,text);
  }
  for(const extra of [String.fromCharCode(110,105,107,101),'sk-'+ 'A'.repeat(30),'#00B14F']) assert.equal(checkPrompt({...p,prompt:p.prompt+' '+extra}).ok,false);
  assert.equal(checkPrompt({...p,prompt:p.prompt.replace('bare head','covered head')}).ok,false);
  assert.equal(checkPrompt({...p,description:'safe replacement'}).ok,false);
});

function imageSheet({count=3,edge=false,wideHead=false,blob=false,short=false}={}) {
  const width=900,height=400,channels=4,data=Buffer.alloc(width*height*channels);
  for(let i=0;i<data.length;i+=4)data.set([242,235,218,255],i);
  const rect=(x0,y0,x1,y1,c)=>{for(let y=Math.max(0,y0);y<Math.min(height,y1);y++)for(let x=Math.max(0,x0);x<Math.min(width,x1);x++)data.set([...c,255],(y*width+x)*4);};
  for(let i=0;i<count;i++) {
    const x=edge&&i===0?58:150+i*300,c=[[50,70,90],[100,55,70],[55,100,70]][i];
    const y=short?150:40;
    rect(x-14,y,x+14,82,c); rect(x-13,80,x+13,225,c);
    rect(x-58,120,x-46,226,c);rect(x+46,120,x+58,226,c);
    rect(x-26,225,x-4,short?270:360,c);rect(x+4,225,x+26,short?270:360,c);
    if(wideHead)rect(x-30,40,x+30,57,c);
    if(blob){rect(x-84,198,x-40,225,c);rect(x+40,198,x+84,225,c);}
  }
  return encodePNG({width,height,channels,data});
}

function chunk(type,data){const name=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([size,name,data,crc]);}

test('PNG handles RGB/RGBA, all filters, and rejects corrupt/unsupported structures', () => {
  for(const channels of [3,4]) {
    const data=Buffer.from(Array.from({length:7*6*channels},(_,i)=>(i*17)%256));
    const png=encodePNG({width:7,height:6,channels,data});
    assert.deepEqual(decodePNG(png),{width:7,height:6,channels,data});
    const broken=Buffer.from(png);broken[20]^=1;assert.throws(()=>decodePNG(broken),/CRC/i);
    for(const [offset,value] of [[24,16],[25,3],[28,1]]){
      const bad=Buffer.from(png);bad[offset]=value;bad.writeUInt32BE(crc32(bad.subarray(12,29)),29);
      assert.throws(()=>decodePNG(bad),/8.bit|RGB|interlac|unsupported/i);
    }
    assert.throws(()=>decodePNG(png.subarray(0,-2)),/truncat|IEND|PNG/i);
  }
  // Independent filter encoder: input pixels survive Sub, Up, Average and Paeth.
  const width=4,height=5,bpp=3,raw=Buffer.from(Array.from({length:width*height*bpp},(_,i)=>(i*37)%251));
  const filtered=[];
  const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
  for(let y=0;y<height;y++){filtered.push(y);for(let x=0;x<width*bpp;x++){const i=y*width*bpp+x,a=x>=bpp?raw[i-bpp]:0,b=y?raw[i-width*bpp]:0,c=y&&x>=bpp?raw[i-width*bpp-bpp]:0;filtered.push((raw[i]-[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][y]+256)%256);}}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(Buffer.from(filtered))),chunk('IEND',Buffer.alloc(0))]);
  assert.deepEqual(decodePNG(png).data,raw);
});

test('cropper yields three ordered square, padded panels with flattened background', () => {
  const panels=cropSheet(imageSheet());
  assert.deepEqual(panels.map(p=>p.view),['front','threequarter','back']);
  for(let i=0;i<3;i++){
    const p=panels[i],im=decodePNG(p.png);
    assert.equal(im.width,im.height);assert.ok(im.width>p.bbox.height);
    assert.ok(p.bbox.x>i*300);assert.equal(p.bbox.height,320);
    assert.deepEqual([...im.data.subarray(0,3)],[242,235,218]);
    assert.ok(!p.flags.includes('headTopWide'));assert.ok(!p.flags.includes('handBlob'));
  }
  assert.throws(()=>cropSheet(imageSheet({count:2})),/3|three|panel/i);
  assert.throws(()=>cropSheet(imageSheet({edge:true})),/edge/i);
  assert.throws(()=>cropSheet(imageSheet({short:true})),/height|60/i);
});

test('labelled crop controls flag broad head tops, hand blobs and missing gaps', () => {
  assert.ok(cropSheet(imageSheet({wideHead:true})).every(p=>p.flags.includes('headTopWide')));
  assert.ok(cropSheet(imageSheet({blob:true})).every(p=>p.flags.includes('handBlob')));
  const im=decodePNG(imageSheet());
  for(const x of [150,450,750])for(let y=80;y<360;y++)for(let xx=x-58;xx<x+58;xx++)im.data.set([40,60,70,255],(y*im.width+xx)*4);
  assert.ok(cropSheet(encodePNG(im)).every(p=>p.flags.includes('noArmGap')&&p.flags.includes('noLegGap')));
});

function panelFiles(dir){return cropSheet(imageSheet()).map(({view,png:bytes})=>{const file=path.join(dir,view+'.png');fs.writeFileSync(file,bytes);return {view,file,sha256:hash(bytes)};});}
function temp(t){const dir=fs.mkdtempSync(path.join(process.env.OUT||os.tmpdir(),'npcm-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}

test('body and batch plans use exact settings, shared pricing, and strict caps/identity', t => {
  const dir=temp(t),panels=panelFiles(dir),p=planBody(row(1),panels,{remesh:'meshy'});
  assert.equal(p.estimate,45);assert.equal(planBody(row(1),panels,{remesh:'local'}).estimate,40);
  assert.equal(p.steps.reduce((sum,s)=>sum+estimateCredits(s.endpoint,s.params),0),45);
  assert.deepEqual(p.steps.map(s=>s.step),['generate','remesh','rigging']);
  assert.deepEqual(p.steps[0].params,{ai_model:'meshy-7.1',geometry_resolution:'2k',texture_resolution:'4k',should_texture:true,enable_pbr:true,should_remesh:false,pose_mode:'a-pose',image_enhancement:false,image_urls:panels.map(p=>p.file),texture_image_urls:panels.map(p=>p.file)});
  assert.deepEqual(p.steps[1].params,{topology:'triangle',target_polycount:30000,target_formats:['glb']});
  assert.deepEqual(p.steps[2].params,{height_meters:row(1).heightM});
  assert.doesNotMatch(JSON.stringify(p),/data:image|base64|Bearer/);
  assert.throws(()=>planBatch([p,p],{batch:'one',cap:100}),/duplicate/i);
  assert.throws(()=>planBatch([p],{batch:'one',cap:44}),/cap/i);
  assert.throws(()=>planBatch([{...p,estimate:61}],{batch:'one',cap:100}),/60|estimate|cap/i);
  assert.throws(()=>planBatch([{...p,id:'not-d4'}],{batch:'one',cap:100}),/D4|identity/i);
  assert.throws(()=>planBody({...row(1),heightM:9},panels,{remesh:'meshy'}),/D4|height/i);
  assert.throws(()=>planBody(row(1),panels.slice(1),{remesh:'meshy'}),/panel|three|3/i);
  assert.throws(()=>planBody(row(1),panels,{remesh:'other'}),/remesh/i);
  const b=planBatch([p],{batch:'one',cap:45});assert.equal(b.estimate,45);assert.equal(b.bodies.length,1);
});

async function fixture(t,{failure='timeout',shared=[]}={}) {
  const dir=temp(t),batch='testbatch',ledger=path.join(dir,'batch'),sharedFile=path.join(dir,'shared','spend.jsonl'),key=path.join(dir,'dummy.key');
  fs.mkdirSync(path.dirname(sharedFile));fs.writeFileSync(sharedFile,shared.map(r=>JSON.stringify(r)).join('\n'));
  fs.writeFileSync(key,'npcm-test-dummy');
  const panels=panelFiles(dir),plan=planBatch([planBody(row(1),panels,{remesh:'meshy'})],{batch,cap:45});
  const planFile=path.join(dir,'plan.json');fs.writeFileSync(planFile,JSON.stringify(plan));
  const gate=path.join(dir,'gate.log');fs.writeFileSync(gate,'OWNER_APPROVED NPCM-'+batch+'\n');
  const server=net.createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const lockPort=server.address().port;await new Promise(r=>server.close(r));
  const calls=[];let created=0,clients=0;
  const fetchFn=async(url,opts={})=>{
    calls.push({url,method:opts.method??'GET',...(opts.body?{params:JSON.parse(opts.body)}:{})});
    if(url.endsWith('/balance'))return Response.json({balance:1000});
    if(opts.method==='POST'){
      created++;
      if(failure==='timeout')throw Error('synthetic timeout');
      if(failure==='503')return Response.json({}, {status:503});
      return Response.json({result:'task-'+created});
    }
    if(url.startsWith('https://assets.invalid/'))return new Response(Buffer.from('synthetic asset'),{headers:{'content-length':'15'}});
    const id=url.split('/').at(-1);
    return Response.json({id,status:'SUCCEEDED',consumed_credits:created===1?35:5,model_urls:{glb:'https://assets.invalid/'+id+'.glb'},texture_urls:[{base_color:'https://assets.invalid/'+id+'.png'}]});
  };
  const factory=options=>{clients++;return makeClient({...options,keyFile:key,fetchFn,lockPort,sleepFn:async()=>{}});};
  const args=['run','--plan',planFile,'--batch',batch,'--gate-log',gate,'--root',ledger,'--shared-ledger',sharedFile];
  return {dir,batch,ledger,sharedFile,gate,plan,args,calls,factory,client:()=>factory({root:ledger}),clients:()=>clients};
}

test('approval failures return 3 before any client creation, dummy key read or fetch', async t => {
  const f=await fixture(t);
  for(const text of ['', 'OWNER_APPROVED NPCM-wrong\n', 'prefix OWNER_APPROVED NPCM-testbatch\n', 'OWNER_APPROVED NPCM-testbatch_extra\n']) {
    fs.writeFileSync(f.gate,text);
    assert.equal((await runCli(f.args,{clientFactory:f.factory})).exitCode,3);
  }
  assert.equal(f.clients(),0);assert.equal(f.calls.length,0);
  assert.equal((await runPlan(f.plan,{client:()=>{throw Error('must not construct');},gateLog:'',batch:f.batch})).exitCode,3);
  fs.rmSync(f.gate);assert.equal((await runCli(f.args,{clientFactory:f.factory})).exitCode,3);
});

for(const failure of ['timeout','503'])test('POST '+failure+' is uncertain: one POST, whole run stops, resume never POSTs', async t => {
  const f=await fixture(t,{failure});
  const r=await runCli(f.args,{clientFactory:f.factory});assert.equal(r.exitCode,4);assert.equal(r.steps.at(-1).status,'uncertain');
  assert.equal(f.calls.filter(c=>c.method==='POST').length,1);
  const afterFirst=f.calls.length;
  const second=await runCli(f.args,{clientFactory:f.factory});assert.equal(second.exitCode,4);assert.match(second.error,/list.*adopt/i);
  assert.equal(f.calls.length,afterFirst);
});

test('565 used in read-only shared ledger allows a fresh batch ledger; outputs download before next POST', async t => {
  const f=await fixture(t,{failure:null,shared:[{reservation:'older',event:'terminal',estimate:565,consumed_credits:565,status:'SUCCEEDED'}]});
  const original=fs.readFileSync(f.sharedFile),r=await runCli(f.args,{clientFactory:f.factory});
  assert.equal(r.exitCode,0);assert.equal(r.steps.length,3);assert.deepEqual(fs.readFileSync(f.sharedFile),original);
  const posts=f.calls.filter(c=>c.method==='POST');assert.equal(posts.length,3);
  assert.deepEqual(posts.map(c=>c.params.input_task_id),[undefined,'task-1','task-2']);
  assert.ok(posts[0].params.image_urls.every(s=>s.startsWith('data:image/png;base64,')));
  for(let i=1;i<3;i++){const idx=f.calls.indexOf(posts[i]);assert.ok(f.calls.slice(0,idx).some(c=>c.url==='https://assets.invalid/task-'+i+'.glb'));assert.ok(f.calls.slice(0,idx).some(c=>c.url==='https://assets.invalid/task-'+i+'.png'));}
  assert.ok(r.steps.every(s=>s.files.length===2));
  assert.deepEqual(r.steps.map(s=>s.tag),['generate','remesh','rigging'].map(s=>'npcm_testbatch_guide_'+s));
  const before=f.calls.filter(c=>c.method==='POST').length;
  assert.equal((await runCli(f.args,{clientFactory:f.factory})).exitCode,0);
  assert.equal(f.calls.filter(c=>c.method==='POST').length,before);
});

test('uncertain shared row exits 5 with zero requests and never constructs a client', async t => {
  const f=await fixture(t,{shared:[{reservation:'outside',event:'uncertain',estimate:35}]});
  const before=fs.readFileSync(f.sharedFile);
  assert.equal((await runCli(f.args,{clientFactory:f.factory})).exitCode,5);
  assert.equal(f.calls.length,0);assert.equal(f.clients(),0);assert.deepEqual(fs.readFileSync(f.sharedFile),before);
});

test('CLI enforces all explicit paths, independent roots, plan integrity and panel hashes before fetch', async t => {
  const f=await fixture(t);
  for(const flag of ['--plan','--batch','--gate-log','--root','--shared-ledger']){
    const args=f.args.slice(),i=args.indexOf(flag);args.splice(i,2);assert.notEqual((await runCli(args,{clientFactory:f.factory})).exitCode,0);
  }
  const args=f.args.slice();args[args.indexOf('--root')+1]=path.dirname(f.sharedFile);
  assert.notEqual((await runCli(args,{clientFactory:f.factory})).exitCode,0);
  fs.writeFileSync(f.plan.bodies[0].panels[0].file,'changed bytes');
  assert.notEqual((await runCli(f.args,{clientFactory:f.factory})).exitCode,0);assert.equal(f.calls.length,0);
});

function provenance() {
  const prompt=buildConceptPrompt(row(1),kit).prompt;
  return {schema:'npcm-provenance/1',body:'guide',concepts:[{file:'concepts/sheet.png',sha256:hash('image'),promptSha256:hash(prompt),prompt,model:'gpt-image-2.5-sunburst',size:'1536x1024',quality:'high',createdAt:'2026-11-12T00:00:00Z',ledgerRef:'batch/concepts.jsonl#1'}],panels:['front','threequarter','back'].map((view,i)=>({view,sha256:hash(view),bbox:{x:i*100,y:10,width:90,height:300},flags:[]})),meshy:[{step:'generate',tag:'npcm_testbatch_guide_generate',taskId:'task-1',endpoint:'/openapi/v1/multi-image-to-3d',params:{ai_model:'meshy-7.1'},estimate:35,consumed:35}]};
}

test('provenance is complete, hashed and refuses secrets, tokenized URLs and laptop key paths', () => {
  const p=provenance();assert.deepEqual(validateProvenance(p),{ok:true,errors:[]});
  for(const field of ['file','sha256','promptSha256','prompt','model','size','quality','createdAt','ledgerRef']){const q=structuredClone(p);delete q.concepts[0][field];assert.equal(validateProvenance(q).ok,false,field);}
  for(const field of ['step','tag','taskId','endpoint','params','estimate','consumed']){const q=structuredClone(p);delete q.meshy[0][field];assert.equal(validateProvenance(q).ok,false,field);}
  const windowsKey=path.win32.resolve('C:','/Users/example/.meshy/key');
  for(const value of ['sk-'+'A'.repeat(30),'https://assets.invalid/a.glb?token=synthetic',windowsKey,'/Users/example/'+'.ssh/private.key']){
    const q=structuredClone(p);q.note=value;assert.equal(validateProvenance(q).ok,false,value.slice(0,10));
  }
  const q=structuredClone(p);q.concepts[0].prompt+=' changed';assert.equal(validateProvenance(q).ok,false);
});

test('provenance construction binds prompt hashes and replaces image bytes with attestations', () => {
  const p=provenance();delete p.concepts[0].promptSha256;
  const data='data:image/png;base64,'+Buffer.from('synthetic image').toString('base64');
  p.meshy[0].params.image_urls=[data];
  const built=buildProvenance(p);
  assert.equal(built.concepts[0].promptSha256,hash(built.concepts[0].prompt));
  assert.deepEqual(built.meshy[0].params.image_urls,[{sha256:hash(data),bytes:Buffer.byteLength(data)}]);
  assert.equal(validateProvenance(built).ok,true);assert.doesNotMatch(JSON.stringify(built),/data:image|base64/);
  assert.equal(p.meshy[0].params.image_urls[0],data,'input stays unchanged');
  assert.throws(()=>provenanceParams({prompt:'sk-'+'A'.repeat(30)}));
});

test('prompt CLI deterministically writes the requested rows without external services', t => {
  const dir=temp(t),out=path.join(dir,'prompts.json');
  const r=spawnSync(process.execPath,['tools/npcm/prompt.mjs','--rows',parity.map(p=>p[0]).join(','),'--out',out],{cwd:root,encoding:'utf8',timeout:20000});
  assert.equal(r.status,0,r.stderr);const p=JSON.parse(fs.readFileSync(out));
  assert.deepEqual(p.map(p=>p.n),parity.map(p=>p[0]));assert.ok(p.every(p=>p.check.ok));
});

test('fresh module imports and an unapproved run perform no auth reads or network requests', () => {
  const source=`
    import fs from 'node:fs';
    import {syncBuiltinESMExports} from 'node:module';
    import {pathToFileURL} from 'node:url';
    const auth=/[\\\\/]\\.(?:meshy|openai|deepseek|ssh|codex[^\\\\/]*|claude[^\\\\/]*)[\\\\/]/i;
    for(const name of ['readFileSync','openSync']){
      const original=fs[name];
      fs[name]=function(file,...args){if(auth.test(String(file)))throw Error('unexpected auth read');return original.call(this,file,...args);};
    }
    syncBuiltinESMExports();
    globalThis.fetch=()=>{throw Error('unexpected network request');};
    for(const name of ['prompt','png','crop','plan','run','provenance'])await import(pathToFileURL(${JSON.stringify(path.join(root,'tools/npcm/'))}+name+'.mjs'));
    const {runPlan}=await import(pathToFileURL(${JSON.stringify(path.join(root,'tools/npcm/run.mjs'))}));
    const result=await runPlan({}, {client:()=>{throw Error('early client construction');},gateLog:'',batch:'fixture'});
    if(result.exitCode!==3)throw Error('approval must fail closed');
  `;
  const result=spawnSync(process.execPath,['--input-type=module','-e',source],{cwd:root,encoding:'utf8',timeout:20000});
  assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,'');
});

test('a caller cannot mutate the shared JSON cache to approve an unsafe signature', async () => {
  const imported=(await import('../../content/v2/npc_looks.json',{with:{type:'json'}})).default;
  const shared=imported.npcs[0],signature=shared.signature;
  try {
    shared.signature+=' holding a phone';
    assert.throws(()=>buildConceptPrompt(shared,kit),/signature|prop/i);
  }finally{shared.signature=signature;}
});

test('a caller cannot mutate the shared JSON cache to forge a D4 height', async () => {
  const imported=(await import('../../content/v2/npc_looks.json',{with:{type:'json'}})).default;
  const shared=imported.npcs[0],height=shared.heightM;
  const panels=['front','threequarter','back'].map(view=>({view,file:view+'.png',sha256:hash(view)}));
  try {
    shared.heightM=9;
    assert.throws(()=>planBody(shared,panels,{remesh:'meshy'}),/D4|height/i);
  }finally{shared.heightM=height;}
});
