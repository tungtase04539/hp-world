import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {repViewModel,voteCardModel} from '../../js/phone/rep.js';
const board={available:true,rows:[{rank:1,subject:'a',name:'An',club:'Hội Cảng',value:1.04,detail:{shiftCount:24}},{rank:2,subject:'b',name:'Bình',club:null,value:1.19,detail:{shiftCount:20}}],me:{rank:214,value:1.04,detail:{shiftCount:24}}};
test('G17a client model formats decimal comma, pinned row and job value',()=>{
 const view=repViewModel(board,{lang:'vi',tab:'job_skill',scope:'all'});
 assert.equal(view.pinned,'Bạn · hạng 214 · 1,04 · 24 ca');assert.equal(view.rows[1].valueText,'1,19 · 20 ca');assert.equal(view.footnote,'Chất lượng trung bình 20 ca gần nhất; ca bất thường bị loại.');
});
test('G17a client model formats each board and vote reasons',()=>{
 assert.equal(repViewModel({available:true,rows:[{rank:1,name:'Quán',value:318,detail:{customers:318}}]},{tab:'busy_shop',scope:'current'}).rows[0].valueText,'318 khách');
 assert.equal(repViewModel({available:true,rows:[{rank:1,name:'Nhà',value:42,detail:{votes:42}}]},{tab:'nice_home'}).rows[0].valueText,'42 phiếu');
 assert.equal(repViewModel({available:true,rows:[{rank:1,name:'Sổ',value:81,detail:{confirmedPct:81}}]},{tab:'collector',scope:'all'}).rows[0].valueText,'81 %');
 const card=voteCardModel({remaining:2,limit:3,visited:[{target:'x',name:'Nhà A',canVote:false,reason:'not_visited'},{target:'y',name:'Nhà B',canVote:true}]});
 assert.equal(card.label,'Còn 2 / 3 phiếu tuần này');assert.equal(card.visited[0].reasonText,'Vào thăm nhà này để bầu');assert.equal(card.visited[1].button,'Bầu');
});
test('G17a unavailable and online-only models have the required cards',()=>{
 assert.equal(repViewModel({available:false},{tab:'collector'}).title,'Sắp mở');
 const offline=repViewModel({}, {online:false});assert.equal(offline.state,'offline');assert.equal(offline.title,'Chơi cùng bạn bè ở bản online');
});
test('G17a client source has no emoji, SVG text or financial labels',()=>{
 const source=fs.readFileSync(new URL('../../js/phone/rep.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/[\u{1F000}-\u{1FAFF}]/u);assert.doesNotMatch(source,/<svg|<text/i);assert.doesNotMatch(source,/money|wallet|price|balance|vnd/i);
});

test('G17a every reason chip is localized and the limit comes from the response',()=>{
 const expected={self_vote:'Không tự bầu nhà mình',trust_required:'Cần mức tin cậy 1',already_voted:'Đã bầu nhà này tuần này',not_visited:'Vào thăm nhà này để bầu',limit_reached:'Đã đủ 3 phiếu tuần này',same_device:'Tài khoản cùng thiết bị không được bầu',device_unknown:'Tài khoản cùng thiết bị không được bầu'};
 const visited=Object.keys(expected).map(reason=>({target:reason,name:'Nhà',canVote:false,reason}));
 for(const row of voteCardModel({remaining:2,limit:3,visited}).visited)assert.equal(row.reasonText,expected[row.reason]);
 assert.equal(voteCardModel({remaining:4,limit:5,visited:[{target:'x',reason:'limit_reached'}]}).label,'Còn 4 / 5 phiếu tuần này');
 assert.equal(voteCardModel({remaining:4,limit:5,visited:[{target:'x',reason:'limit_reached'}]}).visited[0].reasonText,'Đã đủ 5 phiếu tuần này');
 assert.equal(repViewModel({me:{unranked:true,need:20,have:19}},{tab:'job_skill'}).pinned,'Bạn chưa vào bảng · cần 20 ca nghề này');
 assert.equal(repViewModel(board,{tab:'job_skill',lang:'en'}).rows[0].valueText,'1.04 · 24 shifts');
 assert.equal(repViewModel({}, {lang:'en',online:false}).body,'This board is online only. Your progress in this version stays on this device.');
 assert.equal(voteCardModel({}, {lang:'en'}).title,'Homes you visited');
});
test('G17a models are frozen, contain no prohibited keys, and never mutate input',()=>{
 const before=structuredClone(board),view=repViewModel(board,{});assert.deepEqual(board,before);
 const scan=value=>{if(value&&typeof value==='object'){assert.ok(Object.isFrozen(value));for(const [key,child]of Object.entries(value)){assert.doesNotMatch(key,/money|wallet|price|balance|vnd/i);scan(child);}}else if(typeof value==='number')assert.ok(Number.isFinite(value));};
 scan(view);scan(voteCardModel({remaining:2,limit:3,visited:[{target:'a',name:'An',canVote:true}]}));
 for(const tab of ['job_skill','busy_shop','nice_home','collector'])scan(repViewModel({rows:[{value:NaN,rank:Infinity,name:'A'}]}, {tab}));
 assert.equal(repViewModel({rows:[{subject:'a',canVote:true}]},{tab:'nice_home',scope:'previous'}).rows[0].canVote,false);
 assert.equal(voteCardModel({visited:[{target:'a',canVote:true}]},{scope:'previous'}).visited[0].canVote,false);
});

const tick=()=>new Promise(resolve=>setImmediate(resolve));
class FakeNode {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attributes={};this._text='';}
 set textContent(value){this._text=String(value);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join(' ');}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){for(const c of this.children)c.parent=null;this.children=[];this._text='';this.append(...nodes);}
 setAttribute(key,value){this.attributes[key]=value;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
 querySelectorAll(tag){return this.children.flatMap(c=>[...(c.tagName===tag.toUpperCase()?[c]:[]),...c.querySelectorAll(tag)]);}
}
function fakeDom(){const head=new FakeNode('head');return {head,createElement:tag=>new FakeNode(tag),querySelector:selector=>selector==='link[data-rep-css]'?head.children.find(c=>c.tagName==='LINK'&&Object.hasOwn(c.dataset,'repCss')):null};}

test('G17a mount returns a synchronous disposer; solo does no request and opens club ranking',async()=>{
 const {mount}=await import('../../js/phone/rep.js'),old=globalThis.document;globalThis.document=fakeDom();
 try {
  const host=new FakeNode('div'),opened=[];let requests=0;
  const off=mount(host,{lang:'vi',solo:true,game:{v2:{getV2Enabled:()=>true}},openApp:(...args)=>opened.push(args)}, {transport:{boards(){requests++;}}});
  assert.equal(typeof off,'function');assert.match(host.textContent,/Chơi cùng bạn bè ở bản online/);assert.match(host.textContent,/Tiến độ của bạn ở bản này vẫn được giữ trên máy/);
  host.querySelectorAll('button').at(-1).onclick();assert.deepEqual(opened,[['club',{tab:'ranking'}]]);assert.equal(requests,0);off();assert.equal(host.children.length,0);
  const disabled=new FakeNode('div');mount(disabled,{},{});assert.equal(disabled.children.length,0);
 }finally{globalThis.document=old;}
});
test('G17a mount shows the first job, visited zero-vote home, previous scope and clean disposal',async()=>{
 const {mount}=await import('../../js/phone/rep.js'),old=globalThis.document;globalThis.document=fakeDom();
 try {
  const host=new FakeNode('div'),queries=[];
  const transport={boards:async()=>({jobs:[{id:'giao_hang',name:{vi:'Giao hàng',en:'Delivery'}}]}),board:async query=>{queries.push(query);return query.board==='job_skill'?board:{rows:[],available:true};},votes:async()=>({remaining:3,limit:3,visited:[{target:'home',name:'Nhà chưa phiếu',canVote:true}]})};
  const off=mount(host,{lang:'vi',solo:false,game:{v2:{getV2Enabled:()=>true}}},{transport});await tick();
  assert.deepEqual(queries[0],{board:'job_skill',scope:'all',job:'giao_hang'});assert.ok(host.querySelectorAll('select').length);assert.match(host.textContent,/Mọi lúc/);
  host.querySelectorAll('button').find(b=>b.textContent==='Mọi lúc').onclick();await tick();
  host.querySelectorAll('button').find(b=>b.textContent==='Nhà đẹp').onclick();await tick();assert.match(host.textContent,/Nhà bạn đã ghé/);assert.match(host.textContent,/Nhà chưa phiếu/);assert.ok(host.querySelectorAll('button').some(b=>b.textContent==='Bầu'));
  host.querySelectorAll('button').find(b=>b.textContent==='Tuần trước').onclick();await tick();assert.equal(queries.at(-1).scope,'previous');assert.ok(!host.querySelectorAll('button').some(b=>b.textContent==='Bầu'));
  off();assert.equal(host.children.length,0);
 }finally{globalThis.document=old;}
});
test('G17a stale board request cannot render after tab change or unmount',async()=>{
 const {mount}=await import('../../js/phone/rep.js'),old=globalThis.document;globalThis.document=fakeDom();
 try {
  const host=new FakeNode('div');let release;
  const transport={boards:async()=>({jobs:[{id:'giao_hang',name:{vi:'Giao hàng'}}]}),board:query=>query.board==='job_skill'?new Promise(resolve=>release=resolve):Promise.resolve({available:false})};
  const off=mount(host,{game:{v2:{getV2Enabled:()=>true}}},{transport});await tick();
  host.querySelectorAll('button').find(b=>b.textContent==='Sưu tầm').onclick();await tick();assert.match(host.textContent,/Sắp mở/);
  release(board);await tick();assert.doesNotMatch(host.textContent,/24 ca/);off();assert.equal(host.children.length,0);
 }finally{globalThis.document=old;}
});
test('G17a authenticated transport uses injected session headers and blocks stale accounts',async()=>{
 const {createRepTransport}=await import('../../js/phone/rep.js');const calls=[];let current=true;
 const api=createRepTransport({baseUrl:'http://local.invalid/',authHeaders:async()=>({authorization:'Bearer fake-session'}),current:()=>current,fetch:async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>({available:false})};}});
 assert.deepEqual(await api.board({board:'collector',scope:'all'}),{available:false});assert.equal(calls[0].url,'http://local.invalid/v1/rep/board?board=collector&scope=all');assert.equal(calls[0].opts.headers.authorization,'Bearer fake-session');
 await api.vote({target:'a',reqId:'r'});assert.equal(calls[1].opts.method,'POST');assert.deepEqual(JSON.parse(calls[1].opts.body),{target:'a',reqId:'r'});
 current=false;await assert.rejects(api.votes(),/account_changed/);assert.equal(calls.length,2);
 const noAuth=createRepTransport({baseUrl:'',authHeaders:async()=>({}),fetch:async()=>{throw Error('must_not_fetch');}});await assert.rejects(noAuth.boards(),/unauthorized/);
});
