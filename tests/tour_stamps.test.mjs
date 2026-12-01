import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createStampBook,SOLO_KEY} from '../js/tour/progress.js';
import {stampSvg} from '../js/tour/art.js';
const ids=new Set(['opera','lake']);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};};
test('solo persists validated unique stamps and duplicate receipt unblocks replay',async()=>{
 const store=storage(),events=[];store.setItem(SOLO_KEY,'["hacked","opera","opera"]');
 const make=()=>createStampBook({ids,storage:store,owner:()=> 'solo',emit:e=>events.push(e)});
 const b=make();assert.deepEqual(await b.read(),['opera']);await Promise.all([b.add('lake'),b.add('lake')]);
 assert.deepEqual(await make().read(),['opera','lake']);assert.deepEqual(events,[{id:'lake',total:2},{id:'lake',total:2}]);
 await assert.rejects(b.add('bad'),/unknown_stamp/);
});
test('online ACK only, isolates account changes and never writes solo',async()=>{
 let owner='A',fail=true;const data={A:[],B:[]},events=[],store=storage();
 const b=createStampBook({ids,storage:store,owner:()=>owner,emit:e=>events.push(e),remote:async(id,account)=>{if(id&&fail)return {ok:false,error:'offline'};if(id)data[account]=[...new Set([...data[account],id])];return {ok:true,data:{stamps:data[account]}};}});
 await assert.rejects(b.add('opera'),/offline/);assert.equal(events.length,0);fail=false;await b.add('opera');owner='B';assert.deepEqual(await b.read(),[]);assert.equal(store.getItem(SOLO_KEY),undefined);
});
test('in-flight response from previous identity cannot emit success',async()=>{
 let owner='A',release;const b=createStampBook({ids,storage:storage(),owner:()=>owner,remote:()=>new Promise(r=>release=r),emit:()=>assert.fail('stale ACK')});
 const read=b.read();await Promise.resolve();owner='B';release({ok:true,data:{stamps:['opera']}});await assert.rejects(read,/account_changed/);
});
test('all seven catalog drawings are distinct original SVG and bilingual facts have sources',()=>{
 const read=name=>JSON.parse(fs.readFileSync(new URL('../content/tour/'+name+'.json',import.meta.url),'utf8'));
 const stamps=read('stamps').stamps,facts=read('facts').facts;assert.equal(stamps.length,7);assert.equal(stamps.filter(s=>s.manual).length,1);assert.equal(stamps.filter(s=>s.returnToOpera).length,0);assert.equal(new Set(stamps.map(stampSvg)).size,7);
 for(const s of stamps){assert.ok(s.name.vi&&s.name.en&&s.caption.vi&&s.caption.en);assert.match(stampSvg(s),/^<svg/);assert.ok(facts.find(f=>f.landmarkId===s.landmarkId));}
 for(const f of facts){assert.ok(f.text.vi&&f.text.en);assert.match(f.source.url,/^https:/);}
});
