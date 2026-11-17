await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createClient}=await import('../../js/match4v4/client.js');
const {makeDocument,El}=await import('../net/dom_stub.mjs');
const THREE=await import('three');
const {FIELD,DUGOUTS,NOTICEBOARD}=await import('../../js/shared/match4v4/field.js');
const {seatWord}=await import('../../js/shared/match4v4/wire.js');
const {M4_IN:I,M4_OUT:O,M4_EV:E}=await import('../../js/shared/match4v4/consts.js');
const {interactions,pose}=await import('../../js/gamehooks.js');
const {content}=await import('../../js/match4v4/content.js');
function fixture(){
 const calls=[],listeners=new Set(),doc=makeDocument();doc.head=new El('head');doc.documentElement.lang='vi';doc.activeElement=doc.body;
 const canvas=globalThis.document.createElement('canvas').getContext('2d');const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);if(tag==='canvas')n.getContext=()=>canvas;return n;};
 let supported=true,now=10000;const match={supported:()=>supported,on:fn=>(listeners.add(fn),()=>listeners.delete(fn)),send(...v){calls.push(v);return true;},serverNow:()=>now,enter(){calls.push(['enter']);}};
 const net={match,social:{myNetId:()=>17,nameOf:id=>'Người '+id,action(...v){calls.push(['action',...v]);},report(...v){calls.push(['report',...v]);}},voice:{leave(){}},ra:()=>({isHidden:()=>false,poseOf:()=>({x:0,z:0})})};
 const ctx={net,tier:1,isTouch:()=>false,pState:{pos:new THREE.Vector3(FIELD.x,2,FIELD.z)},scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),player:{sit(){}}};
 return {ctx,doc,calls,match,listeners,time(value){now=value;},loseProof(){supported=false;}};
}
test('LOBBY confirms seating, all bits render, DEVICE once; E stands without optimistic sitting',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'});
 assert.equal(pose(f.ctx),null);const vals=[0,1,0,0,0,2,seatWord(17,1|2|4|8|32),seatWord(19,16|64),0,0,0,0,0,0];
 c.receive({kind:O.LOBBY,vals,serverMs:10000,matchRef:0});assert.equal(c.model.seat,0);assert.equal(c.view.modalKind,'lobby');assert.equal(pose(f.ctx).sit,true);assert.ok(Math.abs(pose(f.ctx).y+.86-2.70)<1e-6,'hips rest on the cushion top');
 const text=c.view.root.textContent;for(const expected of ['Người 17','Sẵn sàng','Đội trưởng','Chủ trận','Người mới','Được mời','Hàng xóm','Hàng chờ: 2'])assert.ok(text.includes(expected),expected);
 c.receive({kind:O.LOBBY,vals,serverMs:10001,matchRef:0});assert.equal(f.calls.filter(v=>v[0]===I.DEVICE).length,1);
 let prevented=0;c.key({type:'keydown',code:'KeyR',preventDefault(){prevented++;}});assert.equal(f.calls.at(-1)[0],I.READY);
 c.key({type:'keydown',code:'KeyE',preventDefault(){prevented++;}});assert.equal(f.calls.at(-1)[0],I.STAND);assert.equal(prevented,2);
 c.receive({kind:O.LOBBY,vals:[0,1,0,0,0,0,...Array(8).fill(0)],serverMs:10002,matchRef:0});assert.equal(pose(f.ctx),null);c.dispose();assert.equal(f.listeners.size,0);assert.equal(f.ctx.scene.children.length,0);
});
test('seat and guide interactions use field data, locked seats request code, gate calls authoritative enter',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'}),s=DUGOUTS[0].seats[0];
 const list=interactions({x:s.x,y:2,z:s.z},f.ctx);const chair=list.find(it=>it.kind==='m4-seat');assert.ok(chair.label.includes('Đội Đỏ'));chair.run();assert.equal(f.calls.at(-1)[0],I.SEAT);assert.equal(pose(f.ctx),null);
 c.receive({kind:O.LOBBY,vals:[0,1,1,0,0,0,...Array(8).fill(0)],serverMs:10000,matchRef:0});interactions(s,f.ctx).find(it=>it.kind==='m4-seat').run();assert.equal(c.view.modalKind,'code');
 interactions(NOTICEBOARD.approach,f.ctx).find(it=>it.kind==='m4-read').run();assert.equal(c.view.modalKind,'guide');assert.ok(c.view.root.textContent.includes('Mục tiêu'));
 interactions({x:626.483,z:739.711},f.ctx).find(it=>it.kind==='m4-enter').run();assert.equal(f.calls.at(-1)[0],'enter');c.dispose();
});
test('START freezes locomotion via pose, touch and keys send the same TAP; Tab, Esc, result and disconnect clean up',async()=>{
 const f=fixture();f.ctx.net.ra=()=>({isHidden:()=>false,poseOf:()=>({x:0,z:0}),debug:id=>({flags:id===23?16:0})});
 const c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'}),ref=43,start=[1,0,3,17,19,0,0,23,24,0,0,204,1];
 c.receive({kind:O.START,vals:start,serverMs:9000,matchRef:ref});assert.equal(pose(f.ctx).sit,false);assert.equal(c.model.active.mySeat,0);
 c.receive({kind:O.TICK,vals:[1,0,0,0,85000,1,1,-1,-1,0,0,10000,10000,0,0,-1,0,0,4],serverMs:10000,matchRef:ref});
 const e={type:'keydown',code:'Space',preventDefault(){}};c.key(e);assert.equal(f.calls.at(-1)[0],I.TAP);assert.equal(f.calls.at(-1)[3],e);
 c.action('tap',e);assert.equal(f.calls.at(-1)[0],I.TAP);c.key({type:'keydown',code:'Tab',preventDefault(){}});assert.equal(c.view.modalKind,'rules');c.key({type:'keyup',code:'Tab',preventDefault(){}});assert.equal(c.view.modalKind,null);
 c.key({type:'keydown',code:'Escape',preventDefault(){}});assert.equal(c.view.modalKind,'leave');
 assert.equal(c.view.root.querySelectorAll('.m4-npc-label').length,4);
 c.receive({kind:O.EVENT,vals:[E.MATE_LOST,1],serverMs:10001,matchRef:ref});assert.equal(c.view.root.querySelectorAll('.m4-npc-label').length,5,'the new proxy is labelled as a Neighbour');
 c.receive({kind:O.EVENT,vals:[E.MATE_LOST,1],serverMs:10001,matchRef:ref});assert.equal(c.view.root.querySelectorAll('.m4-npc-label').length,5);
 c.receive({kind:O.EVENT,vals:[E.MATE_BACK,1],serverMs:10001,matchRef:ref});assert.equal(c.view.root.querySelectorAll('.m4-npc-label').length,4);
 c.receive({kind:O.EVENT,vals:[E.MATE_LOST,1],serverMs:10001,matchRef:ref});c.receive({kind:O.RESULT,vals:[0,2,0,0,1,0,0,0,3,1,0],serverMs:10001,matchRef:ref});assert.equal(pose(f.ctx),null);assert.equal(c.view.modalKind,'result');assert.ok(c.view.root.textContent.includes('bất thường'));
 assert.equal([...c.view.root.querySelectorAll('button')].find(b=>b.textContent==='Báo cáo').disabled,true,'server-disconnected mate cannot be reported as online even while its old avatar is cached');
 assert.deepEqual([...c.view.root.querySelectorAll('button')].filter(b=>b.textContent==='Báo cáo').map(b=>b.disabled),[true,true,false],'an AWAY opponent is also unavailable while the remaining connected player can be reported');
 c.receive({kind:O.EVENT,vals:[E.REWARD,0,10000,1],serverMs:10002,matchRef:ref});assert.ok(c.view.root.textContent.includes('10.000'));
 f.loseProof();c.frame(.016);assert.equal(f.listeners.size,0);assert.equal(c.view.root.parentNode,null);
});
test('tutorial practice never sends MATCH_INPUT, genuine judgement is server only',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'});c.tutorial.start('B',true);const n=f.calls.length;c.action('tap',{timeStamp:performance.now()});c.action('brace',{timeStamp:performance.now()},true);assert.equal(f.calls.length,n);c.tutorial.skip();c.dispose();
});
test('touch calibration shows a 900 ms ring and sends at most ten distinct CALIB presses with their DOM timestamps',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'});c.receive({kind:O.CALIB_START,vals:[11000,900,10],serverMs:10000,matchRef:0});
 for(let i=0;i<10;i++){f.time(11000+i*900);const event={type:'pointerdown'};assert.equal(c.action('tap',event),true);c.action('tap',event);c.frame(.016);}
 assert.deepEqual(f.calls.filter(v=>v[0]===I.CALIB).map(v=>v[1]),[0,1,2,3,4,5,6,7,8,9]);assert.equal(f.calls.filter(v=>v[0]===I.TAP).length,0);
 assert.ok(c.view.root.textContent.includes('10'));f.time(12000);c.frame(.016);const ring=c.view.root.querySelector('.m4-ring');assert.ok(Number.isFinite(Number(ring.style.transform.slice(6,-1))));
 c.view.quick('tug');const n=f.calls.length;c.key({code:'Space',type:'keydown',target:{tagName:'BUTTON'},preventDefault(){assert.fail('modal keyboard must stay with its button');}});assert.equal(f.calls.length,n);c.dispose();
});
test('first lobby tutorial is inside the accessible dialog; countdown releases that dialog for mode practice',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'}),seats=[seatWord(17,1|8|32),0,0,0,0,0,0,0];
 c.receive({kind:O.LOBBY,vals:[0,1,0,0,0,0,...seats],serverMs:10000,matchRef:0});
 const intro=c.view.root.querySelector('.m4-tutorial');assert.ok(intro.classList.contains('m4-in-lobby'));assert.notEqual(intro.parentNode,c.view.root);
 c.receive({kind:O.LOBBY,vals:[2,1,0,15000,0,0,...seats],serverMs:10001,matchRef:0});assert.equal(c.view.modalKind,null);assert.equal(c.tutorial.current(),'B-T1');assert.equal(intro.parentNode,c.view.root);c.dispose();
});
test('validated teammate phrases use the registered table in team bubbles; opponents and arbitrary text never render',async()=>{
 const f=fixture();let phrase;const c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1',ports:{onPhrase:fn=>(phrase=fn,()=>{})}}),ref=99;
 c.receive({kind:O.START,vals:[1,0,3,17,19,0,0,23,24,0,0,204,1],serverMs:9000,matchRef:ref});
 phrase({from:19,text:content.quick.phrases[0].vi});assert.equal(c.view.root.querySelectorAll('.m4-team-bubble').length,1);assert.equal(c.view.root.querySelector('.m4-team-bubble').textContent,content.quick.phrases[0].vi);
 phrase({from:23,text:content.quick.phrases[1].vi});phrase({from:19,text:'arbitrary text'});assert.equal(c.view.root.querySelector('.m4-feed').children.length,1);
 f.time(16000);c.frame(.016);assert.equal(c.view.root.querySelector('.m4-team-bubble').hidden,true);
 c.receive({kind:O.RESULT,vals:[0,2,0,0,1,0,0,0,3,0,0],serverMs:16000,matchRef:ref});assert.equal(c.view.root.querySelectorAll('.m4-team-bubble').length,0);c.dispose();
});
test('a full lobby offers an unseated queue interaction; spectator score omits player rhythm and stamina',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1'}),seats=Array.from({length:8},(_,i)=>seatWord(30+i,1));
 c.receive({kind:O.LOBBY,vals:[0,1,4,0,0,3,...seats],serverMs:10000,matchRef:0});
 const join=interactions(DUGOUTS[0],f.ctx).find(i=>i.kind==='m4-queue');assert.ok(join,'a full lobby must remain reachable to queue');join.run();
 assert.equal(f.calls.at(-1)[0],I.QUEUE);assert.equal(c.view.modalKind,'lobby');assert.ok(c.view.root.textContent.includes('Hàng chờ: 3'));assert.ok(c.view.root.textContent.includes('Đang tìm đội bạn'));
 c.receive({kind:O.LOBBY,vals:[0,1,0,0,0,2,...seats],serverMs:10001,matchRef:0});assert.ok(c.view.root.textContent.includes('Hàng chờ: 2'),'queued spectators keep receiving lobby updates');
 const descriptor={r:1,b:0,remaining:42,phase:.5,stamina:60,caller:false,brace:false,popup:'tug.perfect'};
 c.view.showHud(descriptor,true);assert.equal(c.view.root.querySelector('.m4-rhythm').hidden,true);assert.equal(c.view.root.querySelector('progress').hidden,true);assert.equal(c.view.root.querySelector('.m4-controls').hidden,true);assert.ok(c.view.root.textContent.includes('Bạn đang xem trận'));
 c.view.showHud(descriptor,false);assert.equal(c.view.root.querySelector('.m4-rhythm').hidden,false);assert.equal(c.view.root.querySelector('progress').hidden,false);assert.equal(c.view.root.querySelector('.m4-controls').hidden,false);c.dispose();
});
