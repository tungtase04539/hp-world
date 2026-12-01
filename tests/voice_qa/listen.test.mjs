import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {buildListenPage,verifyPage,verifyHtml,verifyPublicData,CSP,inlineJson,escapeHtml} from '../../tools/voice_qa/listen.mjs';
import {validateReview} from '../../tools/voice_qa/review.mjs';
import {sha256,jsonBytes} from '../../tools/voice_qa/common.mjs';
import {readWav} from '../../tools/voice_qa/wav.mjs';
import {line,takes,temp,materialize,H} from './helpers.mjs';
async function fixture(){const dir=await temp(),root=path.join(dir,'generation'),out=path.join(root,'listen','fixture');await fs.mkdir(root);const l=line('escaped');l.vi='Câu <b>giữ nguyên</b> & "dấu" \u2028 nhé.';l.ttsText=l.vi;l.en='A <line> & "quote".';l.speakerName='Người <dẫn> & bạn';const t=await materialize(root,takes([l]));const take=t.lines[0].takes[0],sample={format:'hp.v2.voice_sample/1',manifestSha:H,seed:H,prng:{name:'none',version:1},method:'fixture',version:1,stableOrder:[l.lineId],quotas:{},counts:{openings:1},status:'COMPLETE',errors:[],rows:[{lineId:l.lineId,section:'openings',ordinal:1,take:1,hashes:{ogg:take.sha256.ogg,mp3:take.sha256.mp3},playable:true,qaStatus:'PASS',reasonLabels:[]}]};const decode=async f=>readWav(await fs.readFile(f));return {dir,root,out,t,sample,decode};}
class Element {constructor(tag='BODY'){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.value='';this.textContent='';this.controls=false;this.paused=true;this.className='';this.scrolled=0;const set=new Set();this.classList={toggle:(k,on)=>{if(on)set.add(k);else set.delete(k);},contains:k=>set.has(k)};}scrollIntoView(){this.scrolled++;}appendChild(x){this.children.push(x);return x;}addEventListener(k,f){this.listeners[k]=f;}click(){this.listeners.click?.({target:this});}pause(){this.paused=true;}async play(){this.paused=false;}}
function fakeDom(data){const ids=new Map(['rows','status','exportText','play','pause','stop','skip','bulk','download','copy'].map(id=>[id,new Element(id==='exportText'?'TEXTAREA':'DIV')]));ids.set('voice-data',Object.assign(new Element('SCRIPT'),{textContent:data}));const doc={createElement:tag=>new Element(tag),getElementById:id=>ids.get(id),listeners:{},addEventListener(k,f){this.listeners[k]=f;}};const win={Blob:class{},URL:{createObjectURL:()=>'',revokeObjectURL(){}},navigator:{}};Object.defineProperty(win,'localStorage',{get(){throw Error('private context');}});return {doc,win,ids};}
test('private page uses exact VI/EN bytes, escaped inline JSON, both local audio sources, hashed sample and minutes',async()=>{const f=await fixture();try{const b=await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode,title:'Nghe <nội bộ>'});const html=await fs.readFile(path.join(f.out,'index.html'),'utf8'),sample=JSON.parse(await fs.readFile(path.join(f.out,'sample.json'),'utf8'));assert.ok(html.includes('Nghe &lt;nội bộ&gt;'));assert.ok(html.includes('\\u003c'));assert.ok(html.includes('\\u2028'));assert.equal(sample.rows[0].VI,f.t.lines[0].vi);assert.equal(sample.rows[0].EN,f.t.lines[0].en);assert.equal(sample.rows[0].audio.files.ogg.endsWith('.ogg'),true);assert.equal(sample.rows[0].audio.files.mp3.endsWith('.mp3'),true);assert.equal(b.sampleSha,sha256(await fs.readFile(path.join(f.out,'sample.json'))));assert.equal('sampleSha' in sample,false);assert.ok(b.minutes.total>1/60);assert.equal((await verifyPage({page:f.out,takes:f.t,decode:f.decode})).ok,true);assert.equal(/autoplay/.test(html),false);await assert.rejects(buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode}),/exists/);}finally{await fs.rm(f.dir,{recursive:true,force:true});}});
test('actual inline script runs with fake DOM/media, UNREVIEWED/export and ended bulk work without storage/clipboard',async()=>{const f=await fixture();try{await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode});const html=await fs.readFile(path.join(f.out,'index.html'),'utf8'),data=/<script id="voice-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1],script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1],{doc,win,ids}=fakeDom(data);new vm.Script(script).runInNewContext({document:doc,window:win,setTimeout,clearTimeout,console});ids.get('download').click();const first=JSON.parse(ids.get('exportText').value);assert.deepEqual(first.rows,[]);assert.equal(validateReview(first,{sampleSha:first.sampleSha,sample:JSON.parse(await fs.readFile(path.join(f.out,'sample.json')))}).ok,true);const all=[];function visit(e){all.push(e);for(const c of e.children)visit(c);}visit(ids.get('rows'));const audio=all.find(e=>e.tagName==='AUDIO');assert.ok(audio);assert.equal(all.find(e=>e.tagName==='P'&&e.textContent===f.t.lines[0].vi).textContent,f.t.lines[0].vi);ids.get('bulk').click();ids.get('download').click();assert.equal(JSON.parse(ids.get('exportText').value).rows.length,0);audio.listeners.ended();ids.get('bulk').click();ids.get('download').click();assert.equal(JSON.parse(ids.get('exportText').value).rows[0].verdict,'đạt');ids.get('copy').click();await Promise.resolve();}finally{await fs.rm(f.dir,{recursive:true,force:true});}});
test('ALL forbidden privacy fields/paths/notes/APIs/CSP omissions rejected scanning HTML/inline/sample',async()=>{const f=await fixture();try{await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode});const html=await fs.readFile(path.join(f.out,'index.html'),'utf8'),sample=JSON.parse(await fs.readFile(path.join(f.out,'sample.json'),'utf8'));
  for(const field of ['taskId','credits','voice_id','model_id','settings','payload','provider','ledger','apiKey','hostPath','raw','adapter','requestId']){const bad=structuredClone(sample);bad.rows[0][field]='forbidden';assert.ok(verifyPublicData(bad).length,field);const inserted=html.replace('"rows":[{','"rows":[{"'+field+'":"forbidden",');assert.ok(verifyHtml(inserted,sample).length,'inline '+field);assert.ok(verifyHtml(html+'<p data-'+field+'="secret">private</p>',sample).length||field==='taskId','HTML field '+field);}
  for(const code of ['fetch("x")','new XMLHttpRequest()','new WebSocket("x")','new EventSource("x")','navigator.sendBeacon("x")','navigator.serviceWorker','import("x")','<link>','<iframe>','<form>','<text>nội dung</text>','@import "x"','<style>x{background:url(x)}</style>'])assert.ok(verifyHtml(html+code,sample).length,code);
  for(const value of [['h','ttp',':','//','example.test'].join(''),['C',':','/x'].join(''),['\\','\\','server','\\file'].join(''),'/Users/name/file','/home/name/file',String.fromCodePoint(0x1f600)]){const bad=structuredClone(sample);bad.rows[0].notes=value;assert.ok(verifyPublicData(bad).length,value);assert.ok(verifyHtml(html+'<p>'+value+'</p>',sample).length,value);}
  for(const omission of [CSP,'<meta name="referrer" content="no-referrer">','<meta name="robots" content="noindex,nofollow">'])assert.ok(verifyHtml(html.replace(omission,''),sample).length);
  assert.ok(verifyHtml(html+'<audio src="../escape.ogg"></audio>',sample).length);const bad=structuredClone(sample);bad.rows[0].audio.files.ogg='../escape.ogg';assert.ok(verifyPublicData(bad).length);
 }finally{await fs.rm(f.dir,{recursive:true,force:true});}});
test('privacy note does not silently redact display text; script privacy failure aborts before bundle write',async()=>{const f=await fixture();try{await assert.rejects(buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode,notes:{escaped:'/home/private/file'}}),/Privacy/);assert.equal(await fs.stat(f.out).then(()=>true,()=>false),false);}finally{await fs.rm(f.dir,{recursive:true,force:true});}});
test('copy hash failure refused and owner side-by-side retains old audio identity',async()=>{const f=await fixture();try{const before=structuredClone(f.t);await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode,compareOld:before});const s=JSON.parse(await fs.readFile(path.join(f.out,'sample.json')));assert.deepEqual(s.rows[0].oldAudio.hashes,s.rows[0].audio.hashes);assert.equal((await verifyPage({page:f.out,takes:f.t,compareOld:before})).ok,true);const info=s.rows[0].audio;await fs.appendFile(path.join(f.out,'audio',info.files.ogg),'broken');assert.equal((await verifyPage({page:f.out,takes:f.t})).ok,false);}finally{await fs.rm(f.dir,{recursive:true,force:true});}});
test('opening decode failure retains the row and hashes, marks bundle PARTIAL and fails verification',async()=>{
  const f=await fixture();try{
    const b=await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:async()=>{throw Error('decode failed');}});
    assert.equal(b.status,'PARTIAL');assert.equal(b.sample.rows.length,1);
    assert.equal(b.sample.rows[0].playable,false);assert.deepEqual(b.sample.rows[0].hashes,f.sample.rows[0].hashes);
    assert.equal((await verifyPage({page:f.out,takes:f.t})).ok,false);
  }finally{await fs.rm(f.dir,{recursive:true,force:true});}
});
test('privacy scanning includes nested inline metadata, provider notes, unquoted src and head placement',async()=>{
  const f=await fixture();try{
    await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode});
    const html=await fs.readFile(path.join(f.out,'index.html'),'utf8'),sample=JSON.parse(await fs.readFile(path.join(f.out,'sample.json')));
    for(const field of ['taskId','credits','payload','voice_id'])assert.ok(verifyHtml(html.replace('"sectionNames":{','"sectionNames":{"'+field+'":"hidden",'),sample).length);
    for(const value of ['ai33.pro','elevenlabs','/private/data','/srv/data','/absolute-file']){
      const bad=structuredClone(sample);bad.rows[0].notes=value;assert.ok(verifyPublicData(bad).length,value);
    }
    assert.ok(verifyHtml(html+'<audio src=../outside.ogg>',sample).length);
    assert.ok(verifyHtml(html+'<p style="background:url(x)">x</p>',sample).length);
    assert.ok(verifyHtml(html.replace(CSP,'')+CSP,sample).length);
    const b=await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:path.join(f.root,'listen','pair'),decode:f.decode,compareOld:f.t});
    assert.ok(Math.abs(b.minutes.total-2*(1+.35)/60)<1e-12);
  }finally{await fs.rm(f.dir,{recursive:true,force:true});}
});
test('page verification binds playable audio hashes to the sampled take and rejects extra executable scripts',async()=>{
  const f=await fixture();try{
    await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode});
    const html=await fs.readFile(path.join(f.out,'index.html'),'utf8'),sample=JSON.parse(await fs.readFile(path.join(f.out,'sample.json')));
    assert.ok(verifyHtml(html+'<script type="text/javascript">alert(1)</script>',sample).length);
    sample.rows[0].audio.hashes.ogg='b'.repeat(64);
    await fs.writeFile(path.join(f.out,'sample.json'),jsonBytes(sample));
    const v=await verifyPage({page:f.out,takes:f.t});assert.equal(v.ok,false);
    assert.ok(v.errors.some(e=>e.includes('audio identity')));
  }finally{await fs.rm(f.dir,{recursive:true,force:true});}
});

test('page head has a viewport meta and a phone media rule; rows show playing/heard/verdict state without colour only',async()=>{
  const f=await fixture();try{
    await buildListenPage({takes:f.t,sample:f.sample,root:f.root,out:f.out,decode:f.decode});
    const html=await fs.readFile(path.join(f.out,'index.html'),'utf8'),sample=JSON.parse(await fs.readFile(path.join(f.out,'sample.json'),'utf8'));
    const head=/<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)[1];
    assert.ok(head.includes('<meta name="viewport" content="width=device-width,initial-scale=1">'));
    assert.ok(/@media \(max-width:600px\)\{[^}]*min-height:44px/.test(head));
    assert.ok(head.includes('overflow-wrap:anywhere'));
    assert.deepEqual(verifyHtml(html,sample),[]);
    const data=/<script id="voice-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1];
    const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];
    const {doc,win,ids}=fakeDom(data);
    // Real browsers throw Illegal invocation when these are called with another receiver.
    win.setTimeout=function(fn,ms){if(this!==win)throw new TypeError('Illegal invocation');return setTimeout(fn,ms);};
    win.clearTimeout=function(t){if(this!==win)throw new TypeError('Illegal invocation');clearTimeout(t);};
    const guard=fn=>function(...a){if(this&&'clearTimeout' in this&&!('document' in this))throw new TypeError('Illegal invocation');return fn(...a);};
    new vm.Script(script).runInNewContext({document:doc,window:win,setTimeout:guard(setTimeout),clearTimeout:guard(clearTimeout),console});
    const articles=[];
    (function visit(e){if(e.tagName==='ARTICLE')articles.push(e);e.children.forEach(visit);})(ids.get('rows'));
    assert.equal(articles.length,1);
    const art=articles[0];
    const mark=()=>art.children.filter(c=>c.className==='mark').map(c=>c.textContent).join('');
    const byClass=Object.fromEntries(art.children.map(c=>[c.className,c.textContent]));
    assert.equal(byClass.vi,f.t.lines[0].vi);
    assert.equal(byClass.en,f.t.lines[0].en);
    assert.ok(!/·\s*$/.test(byClass.meta));
    assert.equal(mark(),'');
    ids.get('play').click();
    await new Promise(r=>setTimeout(r,5));
    assert.equal(art.classList.contains('playing'),true);
    assert.equal(mark(),'Đang phát');
    assert.equal(art.scrolled,1);
    const audio=art.children.filter(c=>c.tagName==='AUDIO').at(-1);
    audio.listeners.ended();
    assert.equal(art.classList.contains('heard'),true);
    assert.ok(mark().includes('Đã nghe hết'));
    ids.get('bulk').click();
    assert.equal(art.classList.contains('v-dat'),true);
    assert.ok(mark().includes('Kết luận: đạt'));
    ids.get('stop').click();
    assert.equal(art.classList.contains('playing'),false);
  }finally{await fs.rm(f.dir,{recursive:true,force:true});}
});
