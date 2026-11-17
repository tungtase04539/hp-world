await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {bText,mountDaily,mountDuo}=await import('../../js/ui3/shuttle-modes.js');
const {uiPlain}=await import('../../js/shared/ui_text.js');
const {swipeAim}=await import('../../js/shared/shuttle_net.js');
const {friendInviteTarget}=await import('../../js/shared/shuttle_duo.js');
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('B copy: mirrored content, exact quick presets, approved name class and swipe cells',()=>{
 const copy=JSON.parse(read('content/shuttle/copy_b.json'));function visit(v){if(Array.isArray(v)){v.forEach(visit);return;}if(v&&typeof v==='object'){if('vi'in v){assert.equal(typeof v.en,'string');assert.ok(v.vi.length&&v.en.length);assert.doesNotMatch(v.vi,/\p{Extended_Pictographic}/u);}else Object.values(v).forEach(visit);}}visit(copy);assert.equal(copy.quick.length,6);assert.equal(copy.dailyRules.length,12);
 for(const [dx,dy,cell]of [[-30,0,0],[0,-30,1],[30,0,2],[-60,0,3],[0,-60,4],[60,0,5]])assert.equal(swipeAim(dx,dy),cell);
 const a=JSON.parse(read('content/shuttle/copy.json'));for(const id of [9,10]){assert.ok(a['l'+id+'Name'].vi.length<=22);assert.ok(a['l'+id+'Name'].en.length<=28);}
 assert.equal(uiPlain(bText('quick.2',null,'vi')),'Bổ đi!');assert.equal(friendInviteTarget(17),0x80000011);assert.throws(()=>friendInviteTarget(0),/bad_wire/);
});
function enhance(doc){const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.classList.toggle=(name,on)=>{on??=!n.classList.contains(name);on?n.classList.add(name):n.classList.remove(name);};return n;};}
test('daily and duo cards use server state and opaque friend numbers without a text input',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);let started=null,command,wire=[];const daily=mountDaily(host,{api:{command:async b=>{command=b;return {ok:true,day:'2026-11-16',template:0,attemptsLeft:2,best:18,board:[{self:true,best:18},{displayName:'An',best:16}],topPct:null};}},start:id=>started=id,route(){}});await new Promise(r=>setImmediate(r));assert.equal(command.action,'daily_state');assert.match(host.textContent,/Thử thách 16\/11/);assert.match(host.textContent,/Còn 2 lượt/);assert.match(host.textContent,/Tốt nhất: 18 chạm/);assert.doesNotMatch(host.textContent,/top/);[...host.querySelectorAll('button')].find(b=>b.textContent==='Thử ngay').click();assert.equal(started,'daily');daily.destroy();
 const duo={mode:'rally',rtt:48,send:async(...args)=>{wire.push(args);return {ok:true};}},ctx={net:{social:{http:{friends:async()=>({friends:[{fno:17,displayName:'An',online:true},{fno:18,displayName:'Bi',online:false}]})}}}};
 const view=mountDuo(host,{ctx,duo,route(){}});await new Promise(r=>setImmediate(r));assert.match(host.textContent,/Mạng tốt · 48 ms/);assert.equal(host.querySelectorAll('.shuttle-mode-friend').length,1);[...host.querySelectorAll('button')].find(b=>b.textContent==='Mời').click();await new Promise(r=>setImmediate(r));assert.deepEqual(wire[0],['INVITE',0x80000011,0]);assert.equal(host.querySelectorAll('input,textarea').length,0);view.destroy();
}));
test('every B UI/content module has an empty release text finding list and exact content registry row',async()=>{
 const {compileRules,checkContent,releaseText,parseSignBaseline}=await import('../../tools/build_pages.mjs');const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
 for(const file of ['js/shuttle/ext_b.js','js/ui3/shuttle-modes.js','js/ui3/shuttle-net2d.js','js/act3d/shuttle_net.js','js/act3d/shuttle_duo.js','content/shuttle/copy_b.json']){const s=read(file);assert.deepEqual(checkContent(file,releaseText(file,s).check,rules,s).errors,[],file);}
 const manifest=JSON.parse(read('tools/pages_manifest.json'));assert.deepEqual(manifest.include.filter(r=>r.glob==='content/shuttle/copy_b.json'),[{glob:'content/shuttle/copy_b.json',why:'DACAU2B: bilingual net, daily and duo copy registered by shuttle-modes.'}]);
});
