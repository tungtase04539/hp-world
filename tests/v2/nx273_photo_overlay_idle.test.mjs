import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {createSoOverlay,livePhotoShot,previewMission} from '../../js/v2/so_overlay.js';
import {resolveSoPlace} from '../../js/shared/v2/so16/places.js';
import {countedDocument} from './fixtures/nx273/counted_dom.mjs';

// Explicit shipped inputs; no test modules or alternate scoring implementation.
const read=path=>JSON.parse(fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
const input=name=>read('content/v2/so16/'+name+'.json');
const shipped=buildSoCatalog({index:read('content/v2/so_index.json'),rows16:input('rows'),overlay:input('overlay'),missions:input('missions_src'),kites:input('kites_extra'),art:{...input('art'),layout:input('layout'),frames:input('frames'),rewards:input('rewards')}});
assert.equal(shipped.rows.length,362);

function shutterClick(root,button){
 const event=new Event('click',{cancelable:true});Object.defineProperty(event,'target',{value:button});root.dispatchEvent(event);return event;
}
const descendants=node=>[...node.childNodes.flatMap(n=>[n,...(n.childNodes?descendants(n):[])])];
const states=checks=>Object.fromEntries(checks.children.filter(n=>n.dataset.check).map(n=>[n.dataset.check,n.dataset.state]));
const sameNodes=(actual,expected)=>{assert.equal(actual.length,expected.length);assert.ok(actual.every((node,i)=>node===expected[i]),'every child keeps its exact node reference');};

function withOverlay(t,run){
 const saved={document:globalThis.document,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 const fixture=countedDocument(),{doc}=fixture,catalog=structuredClone(shipped),timers=new Map(),commands=[];
 let timestamp=1790000000000,nextTimer=0,samples=0,timeReads=0,albumOpens=0,current=true;
 globalThis.document=doc;
 globalThis.setTimeout=(fn,ms)=>{const id=++nextTimer;timers.set(id,{fn,ms});return id;};
 globalThis.clearTimeout=id=>timers.delete(id);
 const service={missionId:'so.photos.m_opera',status:'ready',online:false,current:()=>current,
  selectMission(id){commands.push(['select',id]);this.missionId=id;},clearMission(){commands.push(['clear']);this.missionId=null;}};
 const camera={position:{x:0,y:0,z:0},quaternion:{x:0,y:0,z:0,w:1},fov:60};
 const game={soOptions:{document:doc,openAlbum(){albumOpens++;}},photoMode:{camera},pState:{pos:{x:0,y:0,z:0}},
  renderer:{getRenderTarget(){samples++;return {width:800,height:600};}},dayNight:{hours:10},weather:{current:{precipitation:0}}};
 const addRoot=()=>{const root=doc.createElement('section');root.className='d4-photo';const shutter=doc.createElement('button');shutter.className='a4-shutter';root.append(shutter);doc.body.append(root);return {root,shutter};};
 const first=addRoot();
 const aim=(id=service.missionId)=>{const target=catalog.places[id],distance=target.subjectRadiusM/Math.tan(60*Math.PI/180*.45/2);Object.assign(camera.position,{x:target.x,y:target.y,z:target.z+distance});Object.assign(camera.quaternion,{x:0,y:0,z:0,w:1});Object.assign(game.pState.pos,camera.position);};
 aim();
 const overlay=createSoOverlay({game,service,content:{catalog},now:()=>{timeReads++;return timestamp;}});
 const h={...fixture,...first,catalog,service,game,camera,overlay,timers,commands,aim,addRoot,
  advance(ms=1000){timestamp+=ms;},get samples(){return samples;},get timeReads(){return timeReads;},get albumOpens(){return albumOpens;},setCurrent(value){current=value;},
  update(){overlay.update();},checks(){return doc.querySelector('.so16-checks');},row(key){return h.checks().querySelector('[data-check="'+key+'"]');},
  expected(){return previewMission(catalog.byId[service.missionId],livePhotoShot(game,timestamp),{target:resolveSoPlace(catalog,service.missionId),hour:game.dayNight.hours,precipitation:game.weather.current.precipitation,rules:catalog.pages.layout.rules});},
  fire(){const [id,task]=timers.entries().next().value;timers.delete(id);task.fn();},
 };
 try{h.update();return run(h);}
 finally{overlay.dispose();Object.assign(globalThis,saved);assert.equal(timers.size,0,'cleanup leaves no scheduled timer');}
}

test('NX273 actual selected mission retains its first checklist node on the second update',t=>withOverlay(t,h=>{
 const first=h.checks().children[0];assert.equal(first.dataset.check,'inFrame');h.advance();h.update();
 assert.ok(h.checks().children[0]===first,'the same visible verdict retains the first row');
}));

test('NX273 60 live idle updates retain every row/footer/text node with zero checklist writes',t=>withOverlay(t,h=>{
 const checks=h.checks(),children=[...checks.childNodes],all=descendants(checks),before=states(checks),samples=h.samples,timeReads=h.timeReads;
 h.reset();
 for(let i=0;i<60;i++){h.advance(1000);h.update();}
 sameNodes(checks.childNodes,children);sameNodes(descendants(checks),all);assert.deepEqual(states(checks),before);
 assert.equal(h.samples-samples,60,'livePhotoShot samples the renderer on every update');assert.equal(h.timeReads-timeReads,60,'each shot uses current time');
 const counts={create:h.operations.filter(op=>op.kind==='create').length,replace:h.within(checks).filter(op=>op.kind==='replace').length,text:h.within(checks).filter(op=>op.kind==='text').length,writes:h.within(checks).length};
 assert.deepEqual(counts,{create:0,replace:0,text:0,writes:0});t.diagnostic(JSON.stringify({idleUpdates:60,counts}));
}));

test('NX273 one camera check changes only that row immediately, even at the same timestamp',t=>withOverlay(t,h=>{
 const checks=h.checks(),rows=[...checks.children],level=h.row('level'),before=states(checks);assert.equal(before.level,'pass');
 h.reset();h.camera.quaternion.z=.03;h.camera.quaternion.w=Math.sqrt(1-.03**2);h.update();
 sameNodes(checks.children,rows);assert.equal(level.dataset.state,'fail');
 assert.deepEqual(states(checks),{...before,level:'fail'});
 sameNodes(h.within(checks).filter(op=>op.kind==='text').map(op=>op.node),[level]);
 assert.equal(h.operations.filter(op=>op.kind==='create'&&op.node.nodeType===1).length,0);
 assert.equal(h.root.querySelector('.so16-guide').dataset.level,'false');
 Object.assign(h.camera.quaternion,{z:0,w:1});h.update();assert.equal(level.dataset.state,'pass');
}));

test('NX273 current camera position, player, renderer size and resolved target are sampled without a coarse cache',t=>withOverlay(t,h=>{
 const row=h.row('inFrame');assert.equal(row.dataset.state,'pass');const original={...h.camera.position};
 h.camera.position.x+=10000;h.update();assert.equal(row.dataset.state,'fail');
 Object.assign(h.camera.position,original);h.update();assert.equal(row.dataset.state,'pass');
 const target=h.catalog.places[h.service.missionId];h.catalog.places[h.service.missionId]={...target,x:target.x+10000};h.update();assert.equal(row.dataset.state,'fail');
 h.catalog.places[h.service.missionId]=target;h.update();assert.equal(row.dataset.state,'pass');
 const renderer=h.game.renderer;h.game.renderer={getRenderTarget:()=>({width:0,height:600})};h.update();assert.equal(row.dataset.state,'fail');
 h.game.renderer=renderer;h.update();assert.equal(row.dataset.state,'pass');
 h.game.pState.pos=null;h.update();assert.equal(row.dataset.state,'pending');assert.match(row.textContent,/Server checks/);
 h.game.pState.pos={...original};h.update();assert.equal(row.dataset.state,'pass');
 h.catalog.places[h.service.missionId]={...target,waiting:true};h.update();assert.equal(row.dataset.state,'fail');
}));

test('NX273 mission and free-photo transitions rebuild only the necessary checklist structure',t=>withOverlay(t,h=>{
 const checks=h.checks(),old=[...checks.children],picker=h.root.querySelector('select');assert.equal(checks.children.length,6);
 picker.value='so.photos.m_river_port';picker.onchange();h.aim();h.update();
 assert.equal(h.commands.length,1);assert.equal(checks.children.length,7);assert.equal(h.row('weather').dataset.state,'fail');assert.match(h.row('weather').textContent,/Rain/);
 assert.match(h.root.querySelector('.so16-mission-title').textContent,/landing/);assert.equal(picker.value,h.service.missionId);
 const rainRows=[...checks.children];h.reset();h.update();sameNodes(checks.children,rainRows);assert.equal(h.within(checks).length,0);
 picker.value='';picker.onchange();h.update();assert.equal(checks.children.length,0);assert.equal(h.root.querySelector('.so16-guide').hidden,true);
 h.reset();h.update();assert.equal(h.within(checks).length,0);assert.equal(h.operations.filter(op=>op.kind==='create').length,0);
 picker.value='so.photos.m_opera';picker.onchange();h.aim();h.update();assert.equal(checks.children.length,6);assert.ok(checks.children.every(n=>!old.includes(n)));
 assert.equal(h.root.querySelector('.so16-guide').style.getPropertyValue('--so-min'),'30%');assert.equal(h.root.querySelector('.so16-guide').style.getPropertyValue('--so-max'),'60%');
}));

test('NX273 language refreshes brief labels, options and retained rows without a mission command',t=>withOverlay(t,h=>{
 const checks=h.checks(),rows=[...checks.children],picker=h.root.querySelector('select'),options=[...picker.options],id=picker.value,selected=options.find(n=>n.value===id);
 h.doc.documentElement.lang='vi';h.update();
 assert.equal(picker.value,id);assert.equal(h.commands.length,0);sameNodes(picker.options,options);sameNodes(checks.children,rows);
 assert.equal(h.root.querySelector('.so16-overlay').getAttribute('aria-label'),'Đề chụp');assert.equal(h.root.querySelector('summary').textContent,'Đề chụp');
 assert.equal(picker.getAttribute('aria-label'),'Chọn đề chụp');assert.equal(options[0].textContent,'Ảnh tự do');assert.equal(selected.textContent,h.catalog.byId[id].title.vi);
 assert.equal(h.root.querySelector('.so16-mission-title').textContent,h.catalog.byId[id].title.vi);assert.match(h.row('hour').textContent,/giờ phố/);assert.match(rows.at(-1).textContent,/kiểm tra khi lưu/);
 h.doc.documentElement.lang='en';h.update();assert.equal(selected.textContent,h.catalog.byId[id].title.en);assert.equal(picker.value,id);assert.equal(h.commands.length,0);
 h.reset();h.update();assert.equal(h.within(checks).length,0);assert.equal(h.operations.filter(op=>op.kind==='create').length,0);
}));

test('NX273 online pending, missing shot, hour and weather transitions update retained rows',t=>withOverlay(t,h=>{
 h.service.missionId='so.photos.m_river_port';h.aim();h.update();const rows=[...h.checks().children],hour=h.row('hour'),weather=h.row('weather');
 assert.equal(hour.dataset.state,'pass');assert.equal(weather.dataset.state,'fail');h.game.weather.current.precipitation=.8;h.update();assert.equal(weather.dataset.state,'pass');
 h.game.dayNight.hours=23;h.update();assert.equal(hour.dataset.state,'fail');
 h.service.online=true;h.update();assert.equal(hour.dataset.state,'pending');assert.equal(weather.dataset.state,'pending');assert.match(weather.textContent,/Server checks/);
 h.game.dayNight.hours=10;h.game.weather.current.precipitation=0;h.update();assert.equal(hour.dataset.state,'pending');assert.equal(weather.dataset.state,'pending');
 h.service.online=false;h.update();assert.equal(hour.dataset.state,'pass');assert.equal(weather.dataset.state,'fail');
 const player=h.game.pState.pos;h.game.pState.pos=null;h.update();assert.ok(Object.values(states(h.checks())).every(s=>s==='pending'));
 h.game.pState.pos=player;h.update();sameNodes(h.checks().children,rows);
 for(const [key,value]of Object.entries(h.expected().checks))assert.equal(h.row(key).dataset.state,value?'pass':'fail');
}));

test('NX273 size band, hour window and weather copy follow the current mission and rules',t=>withOverlay(t,h=>{
 const rows=[...h.checks().children],mission=h.catalog.byId[h.service.missionId];mission.size='small';mission.hours='night';mission.weather='mua';h.update();
 sameNodes(h.checks().children.filter(n=>n.dataset.check!=='weather'),rows);
 assert.match(h.row('size').textContent,/15–35 %/);assert.match(h.row('hour').textContent,/18:00–24:00 \/ 00:00–06:00/);assert.match(h.row('weather').textContent,/Rain/);
 assert.equal(h.root.querySelector('.so16-guide').style.getPropertyValue('--so-min'),'15%');
 const weatherRows=[...h.checks().children];h.catalog.pages.layout.rules.sizeBands.small=[.2,.4];h.catalog.pages.layout.rules.hours.night=[[19,24],[0,5]];h.update();
 sameNodes(h.checks().children,weatherRows);assert.match(h.row('size').textContent,/20–40 %/);assert.match(h.row('hour').textContent,/19:00–24:00 \/ 00:00–05:00/);
 const weather=h.row('weather');mission.weather='kho';h.update();assert.ok(h.row('weather')===weather);assert.match(weather.textContent,/Dry/);
 mission.weather='any';mission.hours='any';h.update();assert.equal(h.row('weather'),null);assert.match(h.row('hour').textContent,/Any city hour/);sameNodes(h.checks().children,rows);
}));

test('NX273 UI visibility keeps checklist identity and updates the current verdict on reveal',t=>withOverlay(t,h=>{
 const checks=h.checks(),rows=[...checks.children],brief=h.root.querySelector('.so16-brief'),guide=h.root.querySelector('.so16-guide'),hide=h.root.querySelector('.so16-hide-toggle');
 hide.click();assert.equal(brief.hidden,true);assert.equal(guide.hidden,true);assert.equal(hide.getAttribute('aria-pressed'),'true');
 h.camera.quaternion.z=.03;h.camera.quaternion.w=Math.sqrt(1-.03**2);h.update();assert.equal(h.row('level').dataset.state,'fail');
 hide.click();assert.equal(brief.hidden,false);assert.equal(guide.hidden,false);sameNodes(checks.children,rows);
 for(const source of ['body','option','dataset']){
  if(source==='body')h.doc.body.classList.add('hide-ui');if(source==='option')h.game.soOptions.isUIHidden=()=>true;if(source==='dataset')h.root.dataset.hideUi='true';
  h.update();assert.equal(brief.hidden,true);assert.equal(h.root.querySelector('.so16-timer').hidden,true);
  h.doc.body.classList.remove('hide-ui');h.game.soOptions.isUIHidden=()=>false;h.root.dataset.hideUi='false';h.update();assert.equal(brief.hidden,false);
 }
 h.root.hidden=true;h.update();assert.equal(h.root.querySelector('.so16-overlay').hidden,true);h.root.hidden=false;h.update();sameNodes(checks.children,rows);
}));

test('NX273 status, full result copy/actions and timer update independently of checklist nodes',t=>withOverlay(t,h=>{
 const checks=h.checks(),rows=[...checks.children],status=h.root.querySelector('.so16-save-status'),result=h.root.querySelector('.so16-verdict'),timer=h.root.querySelector('.so16-timer');
 assert.equal(status.getAttribute('role'),'status');assert.equal(result.getAttribute('role'),'status');
 let clicks=0;h.shutter.click=()=>{clicks++;assert.equal(shutterClick(h.root,h.shutter).defaultPrevented,false);};
 timer.click();assert.match(timer.textContent,/3 s/);assert.equal(shutterClick(h.root,h.shutter).defaultPrevented,true);assert.equal(h.timers.size,1);assert.match(timer.textContent,/Counting/);
 for(const state of ['encoding','saving','scoring']){h.service.status=state;h.update();assert.equal(result.hidden,false);assert.match(result.textContent,state==='scoring'?/Checking/:/Saving photo/);sameNodes(checks.children,rows);}
 h.fire();assert.equal(clicks,1);assert.doesNotMatch(timer.textContent,/Counting/);
 for(const [state,copy]of [['full',/100/],['unavailable',/unavailable/],['saved_ungraded',/Saved to Album on this device/]]){h.service.status=state;h.update();assert.match(status.textContent,copy);}
 h.service.online=true;h.update();assert.match(status.textContent,/server/);
 h.overlay.result({ok:true,data:{verdict:{pass:true,reasons:[]}}});assert.match(result.textContent,/Brief passed!/);assert.match(result.textContent,/Recorded in Journal/);
 const actions=result.querySelectorAll('button');assert.match(actions[0].textContent,/View Album/);actions[0].click();assert.equal(h.albumOpens,1);assert.match(actions[1].textContent,/Continue/);
 h.reset();h.advance();h.update();sameNodes(result.querySelectorAll('button'),actions);sameNodes(checks.children,rows);assert.equal(h.within(checks).length,0);
 actions[1].click();assert.equal(result.hidden,true);assert.equal(result.children.length,0);
 h.overlay.result({ok:true,data:{verdict:{pass:false,reasons:[{vi:'Một',en:'First reason'},{vi:'Hai',en:'Second reason'},{vi:'Ba',en:'Third reason'}]}}});
 assert.match(result.textContent,/Brief not met/);assert.match(result.textContent,/First reason/);assert.match(result.textContent,/Second reason/);assert.doesNotMatch(result.textContent,/Third reason/);assert.match(result.querySelectorAll('button')[1].textContent,/Retry/);
 h.overlay.result({ok:false});assert.match(result.textContent,/Photo saved · brief unavailable/);assert.equal(result.querySelectorAll('button').length,0);
 h.setCurrent(false);const old=result.textContent;h.overlay.result({ok:true,data:{verdict:{pass:true,reasons:[]}}});assert.equal(result.textContent,old);
}));

test('NX273 replacement/disconnected roots discard projections and never receive stale work',t=>withOverlay(t,h=>{
 const stale=h.root,oldBox=stale.querySelector('.so16-overlay'),oldChecks=h.checks();stale.remove();h.update();
 h.reset();h.service.status='scoring';h.doc.documentElement.lang='vi';h.update();h.overlay.result({ok:false});
 assert.equal(h.operations.filter(op=>op.node===oldBox||oldBox.contains(op.node)||op.node===oldChecks).length,0,'a disconnected root receives no writes');
 const replacement=h.addRoot();h.update();const checks=h.checks();assert.notEqual(checks,oldChecks);assert.equal(checks.children.length,6);assert.equal(replacement.root.querySelector('summary').textContent,'Đề chụp');
 assert.match(replacement.root.querySelector('.so16-verdict').textContent,/Đang chấm/);
 let captures=0;replacement.shutter.click=()=>{captures++;assert.equal(shutterClick(replacement.root,replacement.shutter).defaultPrevented,false);};
 replacement.root.querySelector('.so16-timer').click();assert.equal(shutterClick(replacement.root,replacement.shutter).defaultPrevented,true);assert.equal(h.timers.size,1);
 replacement.root.querySelector('.so16-overlay').remove();h.update();assert.notEqual(h.checks(),checks);assert.equal(h.checks().children.length,6);
 assert.equal(h.timers.size,1,'rebuilding the brief preserves the unchanged photo root/camera timer owner');h.fire();assert.equal(captures,1);
 h.reset();h.advance();h.update();assert.equal(h.within(h.checks()).length,0);assert.equal(h.operations.filter(op=>op.kind==='create').length,0);
 h.overlay.dispose();h.reset();h.update();h.overlay.result({ok:false});h.overlay.dispose();assert.equal(h.operations.length,0);assert.equal(replacement.root.querySelector('.so16-overlay'),null);
}));
