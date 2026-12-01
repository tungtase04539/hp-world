import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createTestDocument,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
import {emit} from '../../js/gamehooks.js';
import {createNpcTalkView} from '../../js/npc80/talk_ui.js';

const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const bodies=JSON.parse(read('content/v2/npcm/bodies.json')).bodies.filter(r=>r.named&&r.canonicalId);
const sha=b=>createHash('sha256').update(b).digest('hex');
async function moduleAt(p){
 assert.ok(existsSync(new URL(p,root)),p+' supplies the missing portrait behavior');
 return import(new URL(p,root));
}
const data=async()=>(await moduleAt('js/npcm/portraits_data.js')).NPCM_PORTRAITS;
function frozen(value){
 if(!value||typeof value!=='object')return;
 assert.ok(Object.isFrozen(value),'portrait metadata is deeply frozen');
 for(const child of Object.values(value))frozen(child);
}
function dimensions(bytes){
 assert.equal(bytes.toString('ascii',0,4),'RIFF');
 assert.equal(bytes.toString('ascii',8,12),'WEBP');
 assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
 for(let offset=12;offset+8<=bytes.length;){
  const tag=bytes.toString('ascii',offset,offset+4),n=bytes.readUInt32LE(offset+4),p=offset+8;
  assert.ok(p+n<=bytes.length,'complete WebP chunk');
  if(tag==='VP8 '){assert.equal(bytes.subarray(p+3,p+6).toString('hex'),'9d012a');return [bytes.readUInt16LE(p+6)&16383,bytes.readUInt16LE(p+8)&16383];}
  if(tag==='VP8L'){assert.equal(bytes[p],47);const bits=bytes.readUInt32LE(p+1);return [(bits&16383)+1,((bits>>>14)&16383)+1];}
  if(tag==='VP8X')return [bytes.readUIntLE(p+4,3)+1,bytes.readUIntLE(p+7,3)+1];
  offset=p+n+(n%2);
 }
 assert.fail('WebP has a size-bearing VP8/VP8L/VP8X chunk');
}
const record={id:'npc.n01_linh',name:{vi:'Linh'},role:{vi:'Hướng dẫn viên'},offHoursSign:{vi:'Đã nghỉ.',en:'Off duty.'}};
const line={id:'npcm10.line',vi:'Chào bạn.',en:'Hello.'};
const frame=game=>emit('frame',.016,1,game);
const portrait=doc=>doc.querySelector('[data-npcm-portrait]');
const layout=element=>element.children.filter(child=>child.nodeType===1).flatMap(child=>[[child.tagName,child.textContent],...layout(child)]);
// Labelled control captured from the unmodified talk view at pinned BASE a021137d.
const BASE_LAYOUT_CONTROL=[
 ['H2','Linh Biết mặt'],['SPAN','Biết mặt'],['P','Hướng dẫn viên'],['P','Bạn · giao_hang'],
 ['P','Chào bạn.'],['P','Hello.'],['DIV','Đã nghỉ.Off duty.'],['P','Đã nghỉ.'],['P','Off duty.'],
 ['DIV',''],['BUTTON','Tiếp / Next'],['BUTTON','Tặng quà / Gift'],['BUTTON','Đóng / Close']
];
async function use(options,fn){
 const old=globalThis.document,doc=createTestDocument();globalThis.document=doc;
 const trigger=doc.createElement('button');doc.body.append(trigger);trigger.focus();
 let focusCalls=0;
 const create=doc.createElement;
 doc.createElement=tag=>{const element=create(tag),focus=element.focus;element.focus=()=>{focusCalls++;focus.call(element);};return element;};
 const talk=createNpcTalkView({document:doc,...options});
 try{return await fn({doc,talk,trigger,get focusCalls(){return focusCalls;}});}
 finally{talk.dispose();if(old===undefined)delete globalThis.document;else globalThis.document=old;}
}

test('NPCM10 metadata covers exactly the 12 phase-1 canonical rows and 24 bounded, hashed WebPs',async()=>{
 const rows=await data();assert.equal(bodies.length,12);assert.deepEqual(Object.keys(rows),bodies.map(r=>r.canonicalId));frozen(rows);
 const expected=[];let total=0;
 const manifest=JSON.parse(read('tools/pages_manifest.json'));
 for(const body of bodies){
  const row=rows[body.canonicalId];assert.equal(row.id,body.id);assert.equal(row.row,body.row);
  assert.equal(row.source.option,body.concept.option);
  assert.equal(row.source.sheet,`concepts/${body.id}/opt${body.concept.option}.png`);
  assert.match(row.source.sheetSha256,/^[a-f0-9]{64}$/);assert.match(row.source.ledgerSha256,/^[a-f0-9]{64}$/);
  assert.equal(row.source.box.length,4);assert.ok(row.source.box.every(Number.isInteger));
  const [left,top,right,bottom]=row.source.box;assert.equal(right-left,bottom-top);assert.ok(right>left&&bottom>top);
  for(const size of [128,256]){
   const file=row.files[size],path=`assets/npcm/portraits/${body.id}_${size}.webp`;expected.push(`${body.id}_${size}.webp`);
   assert.equal(file.path,path);const bytes=read(path);assert.equal(file.bytes,bytes.length);assert.equal(file.sha256,sha(bytes));
   assert.deepEqual(dimensions(bytes),[size,size]);assert.ok(bytes.length<=(size===128?8192:24576));total+=bytes.length;
   assert.equal(bytes.toString('ascii',12,16),'VP8 ','opaque lossy encoding');
   assert.deepEqual(manifest.include.filter(r=>r.glob===path),[{glob:path,why:'NPCM10 dialogue portrait, crop of own concept; provenance js/npcm/portraits_data.js'}]);
  }
 }
 assert.deepEqual(readdirSync(new URL('assets/npcm/portraits/',root)).sort(),expected.sort());assert.ok(total<=409600);
});

test('NPCM10 pure lookup maps all four tiers and returns null for unknown identities and tiers',async()=>{
 const {npcmPortrait}=await moduleAt('js/npcm/portraits.js'),rows=await data();
 for(const body of bodies)for(const tier of [0,1,2,3]){
  const size=tier<=1?128:256,result=npcmPortrait(body.canonicalId,tier);
  assert.equal(result.size,size);assert.ok(result.src.endsWith(rows[body.canonicalId].files[size].path));
 }
 for(const id of ['unknown',null,undefined,'__proto__','constructor','toString'])assert.equal(npcmPortrait(id,1),null);
 for(const tier of [-1,4,NaN,undefined,null,'1',1.5])assert.equal(npcmPortrait(record.id,tier),null);
});

test('NPCM10 flag off: labelled BASE layout control, no portrait node and loader never called',async()=>{
 for(const search of ['', '?npcm=0','?npcm=true'])await use({search,loadPortraits(){assert.fail('flag off must never load portraits');}},async({talk,doc})=>{
  const args={record,line,level:'biet_mat',usesName:true,playerName:'Bạn',lastJob:'giao_hang',state:{offHours:true},giftAvailable:true,onGift(){}};
  talk.show(args);assert.deepEqual(layout(talk.root),BASE_LAYOUT_CONTROL,'labelled BASE_LAYOUT_CONTROL');
  const focus=doc.activeElement;for(let i=0;i<4;i++)frame({tier:3,v2:{getV2Enabled:()=>false}});await turn();
  assert.deepEqual(layout(talk.root),BASE_LAYOUT_CONTROL);assert.equal(portrait(doc),null);assert.equal(doc.activeElement,focus);
  talk.show(args);assert.deepEqual(layout(talk.root),BASE_LAYOUT_CONTROL);talk.close();
 });
});

test('NPCM10 flag on: one decorative image, lazy frame tier, Next stability, unknown/error cleanup and focus',async()=>{
 const calls=[];let loads=0;
 const lookup=(id,tier)=>{calls.push([id,tier]);return id==='unknown'?null:{src:`assets/npcm/portraits/${id===record.id?'guide':'captain'}_${tier<=1?128:256}.webp`,size:tier<=1?128:256};};
 await use({search:'?npcm=1',loadPortraits:async()=>{loads++;return {npcmPortrait:lookup};}},async env=>{
  const {doc,talk,trigger}=env;const args={record,line,onNext:()=>talk.show(args)};
  talk.show(args);let img=portrait(doc);assert.ok(img,'flag on inserts a portrait at show');
  assert.equal(img.tagName,'IMG');assert.equal(doc.querySelectorAll('[data-npcm-portrait]').length,1);
  assert.equal(talk.root.children[0],img);assert.equal(talk.root.children[1].tagName,'H2');assert.equal(talk.root.children[1].style.display,'inline-block','name sits beside the portrait');
  for(const [name,value]of Object.entries({alt:'','aria-hidden':'true',width:'64',height:'64'}))assert.equal(img.getAttribute(name),value);
  for(const [name,value]of Object.entries({width:'64px',height:'64px',borderRadius:'12px',objectFit:'cover',display:'inline-block',verticalAlign:'middle',marginRight:'10px'}))assert.equal(img.style[name],value);
  assert.equal(img.getAttribute('src'),null);assert.equal(img.src,undefined);await turn();assert.equal(loads,1);
  frame(undefined);assert.equal(img.src,undefined);assert.equal(calls.length,0);
  const buttons=[...talk.root.querySelectorAll('button')];buttons.at(-1).focus();const focusCalls=env.focusCalls;
  frame({tier:1,v2:{getV2Enabled:()=>false}});assert.match(img.src,/guide_128\.webp$/);assert.equal(doc.activeElement,buttons.at(-1));assert.equal(env.focusCalls,focusCalls);
  for(let i=0;i<6;i++)frame({tier:3});assert.equal(calls.length,1,'once per shown identity');assert.match(img.src,/_128\.webp$/);
  buttons[0].click();assert.equal(portrait(doc),img,'Next reuses the one image');assert.equal(doc.querySelectorAll('[data-npcm-portrait]').length,1);frame({tier:3});assert.equal(calls.length,1);assert.equal(loads,1);
  const oldError=img.onerror;
  talk.show({record:{...record,id:'npc.n37_ong_khai'},line});img=portrait(doc);assert.equal(img.src,undefined);frame({tier:3});assert.match(img.src,/captain_256\.webp$/);
  oldError();assert.equal(portrait(doc),img,'a stale image error cannot remove a new identity');
  img.onerror();assert.equal(portrait(doc),null);frame({tier:1});assert.equal(portrait(doc),null);talk.show({record:{...record,id:'npc.n37_ong_khai'},line});assert.equal(portrait(doc),null,'Next never retries a failed image');
  talk.show({record:{...record,id:'unknown'},line});assert.ok(portrait(doc));frame({tier:1});assert.equal(portrait(doc),null);
  talk.show(args);assert.ok(portrait(doc));talk.close();assert.equal(portrait(doc),null);assert.equal(talk.root,null);assert.equal(doc.activeElement,trigger);
  talk.show(args);frame({tier:1});assert.ok(portrait(doc));talk.dispose();frame({tier:3});assert.equal(portrait(doc),null);assert.equal(talk.root,null);
 });
});

test('NPCM10 late imports use the currently shown record only from a frame and cannot revive closed views',async()=>{
 const pending=deferred(),calls=[];
 await use({search:'?npcm=1',loadPortraits:()=>pending.promise},async({talk,doc})=>{
  talk.show({record,line});const old=portrait(doc);assert.ok(old);frame({tier:1});
  talk.show({record:{...record,id:'npc.n37_ong_khai'},line});const current=portrait(doc);
  pending.resolve({npcmPortrait:(id,tier)=>{calls.push([id,tier]);return {src:'assets/npcm/portraits/captain_256.webp',size:256};}});await turn();
  assert.equal(current.src,undefined,'module resolution does not write DOM');assert.equal(calls.length,0);
  frame({tier:3});assert.deepEqual(calls,[['npc.n37_ong_khai',3]]);assert.match(current.src,/captain_256\.webp$/);assert.equal(old.src,undefined);
  talk.close();frame({tier:1});assert.equal(portrait(doc),null);assert.equal(calls.length,1);
 });
 const late=deferred();await use({search:'?npcm=1',loadPortraits:()=>late.promise},async({talk,doc})=>{
  talk.show({record,line});talk.dispose();late.resolve({npcmPortrait:()=>assert.fail('disposed views cannot look up a portrait')});await turn();frame({tier:1});assert.equal(portrait(doc),null);
 });
});

test('NPCM10 an unavailable portrait module removes the optional image on the next frame',async()=>{
 await use({search:'?npcm=1',loadPortraits:()=>Promise.reject(Error('unavailable'))},async({talk,doc})=>{
  talk.show({record,line});assert.ok(portrait(doc));await turn();frame({tier:1});assert.equal(portrait(doc),null);assert.ok(talk.root.textContent.includes(line.vi));
 });
});

test('NPCM10 default dynamic loader selects the shipped guide image without a v2 client',async()=>{
 await moduleAt('js/npcm/portraits.js');
 await use({search:'?npcm=1'},async({talk,doc})=>{
  talk.show({record,line});assert.ok(portrait(doc));await turn();frame({tier:1});assert.match(portrait(doc).src,/guide_128\.webp$/);
 });
});

test('NPCM10 check validates shipped bytes and rejects a changed file without needing Blender or source sheets',()=>{
 const script=new URL('tools/npcm/portraits.mjs',root);assert.ok(existsSync(script),'build/check tool exists');
 const check=()=>spawnSync(process.execPath,[fileURLToPath(script),'check'],{cwd:fileURLToPath(root),encoding:'utf8',timeout:20000});
 let result=check();assert.equal(result.status,0,result.stdout+result.stderr);
 const path=new URL('assets/npcm/portraits/guide_128.webp',root),original=readFileSync(path);
 try{const altered=Buffer.from(original);altered[altered.length-1]^=1;writeFileSync(path,altered);result=check();assert.equal(result.status,1);assert.match(result.stdout+result.stderr,/drift|sha256|hash/i);}
 finally{writeFileSync(path,original);}
 assert.equal(check().status,0);
});

test('NPCM10 all Provides expressions are present',()=>{
 for(const [path,pattern]of [
  ['js/npcm/portraits.js',/export function npcmPortrait\b/],['js/npcm/portraits_data.js',/npc\.n37_ong_khai/],
  ['js/npc80/talk_ui.js',/data-npcm-portrait|npcmPortrait/],['js/npc80/talk_ui.js',/npcmEnabled/],
  ['tools/pages_manifest.json',/"glob": "assets\/npcm\/portraits\/guide_256\.webp"/],['tools/npcm/portraits.mjs',/\bcheck\b/]
 ]){assert.ok(existsSync(new URL(path,root)),path);assert.match(read(path).toString(),pattern,path);}
});
