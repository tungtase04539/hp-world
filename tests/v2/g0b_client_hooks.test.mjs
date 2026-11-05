import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { PROTO_VERSION, S2C, EVENT, ACTION, CAPS, STAT } from '../../js/shared/protocol.js';
import { Writer, encodeEvent } from '../../js/shared/codec.js';
import { PHONE_APPS, PHONE_REDIRECTS, PHONE_GROUPS } from '../../js/phone/routes.js';
import { PHONE_BASE } from './fixtures/g0b_base.mjs';
import { V2_APPS } from '../../js/phone/v2_apps.js';
import { init, getV2Enabled } from '../../js/v2/registry.js';
import { resolveIconName } from '../../js/ui3/icon.js';
import { rememberPhoto } from '../../js/ui/tour-photos.js';

const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const eventKeys=['ACTION_RESULT','CHAT_REJECTED','REPORT_RESULT','SUPPORT_LINE','PLAYER_AWAY','WEATHER_WARN','SANCTION','PLAYTIME','CHAT_MODE','EMOTE','LOOK','TEA','FRIEND','BENCH','TRUST','CHANNEL','RIDE'];
const eventValues=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,20];

test('G0b protocol preserves enumerable legacy codes, exact legacy EVENT bytes and phone snapshots',()=>{
  assert.deepEqual(Object.keys(EVENT),eventKeys);assert.deepEqual(Object.values(EVENT),eventValues);
  assert.equal(PROTO_VERSION,1);assert.equal(S2C.EVENT,0x84);assert.equal(S2C.STATS,0x85);
  assert.equal(STAT.HUNGER,0);assert.equal(STAT.STAMINA,2);
  const hidden=Object.getOwnPropertyNames(EVENT).filter(k=>k.startsWith('V2_'));
  assert.equal(hidden.length,17);assert.deepEqual(hidden.map(k=>EVENT[k]),Array.from({length:17},(_,i)=>64+i));
  assert.equal(new Set(Object.getOwnPropertyNames(EVENT).map(k=>EVENT[k])).size,Object.getOwnPropertyNames(EVENT).length);
  for(const key of hidden){assert.equal(Object.getOwnPropertyDescriptor(EVENT,key).enumerable,false);assert.ok(EVENT[key]>=0&&EVENT[key]<=65535);}
  for(const type of [...eventValues,17,18,19])for(const args of [[],[0],[-2147483648,2147483647],Array(8).fill(17)]){
    const expected=Buffer.alloc(4+4*args.length);expected[0]=0x84;expected.writeUInt16LE(type,1);expected[3]=args.length;args.forEach((v,i)=>expected.writeInt32LE(v,4+4*i));
    assert.deepEqual(Buffer.from(encodeEvent(new Writer(128),type,args)),expected);
  }
  assert.deepEqual({PHONE_APPS,PHONE_REDIRECTS,PHONE_GROUPS},PHONE_BASE);
});

test('G0b boot uses one guarded dynamic registry block; phone/photo consume its resolved flag',()=>{
  const main=read('js/main.js'),apps=read('js/phone/apps.js'),photo=read('js/ui/photo4.js');
  for(const source of [main,apps,photo])assert.doesNotMatch(source,/^\s*import\s+(?!\()[^;]*?(?:\/v2\/|v2_apps)/m);
  const hook=main.match(/if \(params\.get\('v2'\) === '1'\) import\('\.\/v2\/registry\.js'\)[\s\S]*?\.catch\([^\n]*\);/);
  assert.ok(hook,'opt-in dynamic registry boot must exist');assert.equal(hook[0].split('\n').length,3);
  assert.ok(main.includes('registerQuanPhone(registerPhoneApp);\n'+hook[0]));assert.match(hook[0],/m\.init\(gameCtx\)/);
  assert.match(apps,/if\(!game\.v2\?\.getV2Enabled\?\.\(\)\)return/);
  assert.ok(apps.indexOf("import('./v2_apps.js')")>apps.indexOf('if(!game.v2?.getV2Enabled?.())return'));
  assert.match(photo,/if\(shot&&ctx\.v2\?\.getV2Enabled\?\.\(\)\)window\.dispatchEvent\(new CustomEvent\('hp-photo-shot'/);
  assert.doesNotMatch(apps+photo,/location\.search|process\.env/);
});

function phoneHarness(load) {
  const registrations=new Map(),calls=[];
  const noop=()=>{};
  const deps={ACTION,CAPS,icon:resolveIconName,registerPhoneApp:app=>registrations.set(app.id,app),
    installPostcard:noop,restoreDisplay:noop,registerPhoneWardrobe:noop,createCameraLauncher:()=>noop,mountGuide:noop,mountSettings:noop,unmountSettings:noop,
    configurePhoneCalls:noop,registerFriends:noop,callNearbyMoto:noop,setDestination:noop};
  let source=read('js/phone/apps.js').replace(/^import .*;\r?\n/gm,'').replace(/export function /g,'function ');
  source=source.replaceAll('import.meta.url',JSON.stringify(new URL('js/phone/apps.js',root).href)).replace(/\bimport\(/g,'load(');
  const install=new Function(...Object.keys(deps),'load',source+'\nreturn installPhoneApps;')(...Object.values(deps),async spec=>{
    calls.push(String(spec));return load?load(spec):String(spec)==='./v2_apps.js'?{V2_APPS}:Promise.reject(Error('not shipped'));
  });
  return {install,registrations,calls};
}
class Element {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.style={};this.dataset={};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(){}
  click(){}
  querySelector(){return null;}
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test('G0b phone opt-in adds exact lazy apps, keeps solo policy, and negotiates CAPS on every enabled connection',async()=>{
  const h=phoneHarness(),on=[],sent=[];
  h.install();const baseline=[...h.registrations.keys()];
  assert.deepEqual(baseline,['photo','guide','maps','contacts','community','calls','quests','settings','wallet','club']);
  const game={v2:{getV2Enabled},net:{social:{on:(name,fn)=>on.push([name,fn]),enabled:()=>false,action:(...args)=>{sent.push(args);return Promise.resolve(0);}}}};
  init({v2:{search:''}});await h.install(game);
  assert.deepEqual([...h.registrations.keys()],baseline);assert.deepEqual(h.calls,[]);assert.deepEqual(on,[]);assert.deepEqual(sent,[]);
  init({v2:{search:'?v2=1'}});await h.install(game);await h.install(game);
  assert.deepEqual(h.calls,['./v2_apps.js']);assert.equal(on.length,1);assert.equal(on[0][0],'enabled');
  assert.deepEqual([...h.registrations.keys()],baseline.concat(V2_APPS.map(r=>r.id)));
  const sprite=read('assets/ui3/icons.svg');
  for(const row of V2_APPS){const app=h.registrations.get(row.id);assert.equal(app.solo,row.soloOk);assert.equal(app.icon,resolveIconName(row.icon));assert.ok(sprite.includes('id="u3-'+app.icon+'"'));}
  on[0][1]({caps:31});on[0][1]({caps:23});assert.deepEqual(sent,[[ACTION.CAPS,0,63],[ACTION.CAPS,0,55]]);
  init({v2:{search:'?v2=0'}});on[0][1]({caps:31});assert.equal(sent.length,2);
  const late=phoneHarness(),lateSent=[];init({v2:{search:'?v2=1'}});
  await late.install({v2:{getV2Enabled},net:{social:{on(){},enabled:()=>true,action:(...args)=>lateSent.push(args)}}});
  assert.deepEqual(lateSent,[[ACTION.CAPS,0,63]]);init({v2:{search:''}});
});

test('G0b lazy phone modules mount only on demand; missing and stale loads preserve the active screen',async t=>{
  const previous=globalThis.document;globalThis.document={createElement:tag=>new Element(tag)};t.after(()=>{globalThis.document=previous;init({v2:{search:''}});});
  init({v2:{search:'?v2=1'}});
  const pending=[],h=phoneHarness(spec=>spec==='./v2_apps.js'?{V2_APPS}:new Promise((resolve,reject)=>pending.push({resolve,reject})));
  const game={v2:{getV2Enabled}};await h.install(game);assert.equal(pending.length,0);
  const app=h.registrations.get('jobs4');assert.ok(app,'v2 app registered');
  const host=new Element();app.mount(host,{lang:'vi'},{});assert.equal(pending.length,1);
  pending.shift().reject(Error('missing'));await turn();assert.equal(host.children[0].textContent,'Sắp mở');
  app.unmount();app.mount(host,{lang:'en'},{});pending.shift().reject(Error('missing'));await turn();assert.equal(host.children[0].textContent,'Coming soon');
  app.unmount();app.mount(host,{lang:'vi'},{});app.unmount();host.replaceChildren('next app');pending.shift().reject(Error('missing'));await turn();assert.deepEqual(host.children,['next app']);
  let mounted=0,disposed=0;app.mount(host,{lang:'vi'},{});pending.shift().resolve({mount(){mounted++;return()=>disposed++;}});await turn();assert.equal(mounted,1);app.unmount();assert.equal(disposed,1);
});

test('G0b photo capture snapshots immutable metadata before toBlob, uses its accepted identity and ignores aborts/off',async t=>{
  const prior={window:globalThis.window,document:globalThis.document,CustomEvent:globalThis.CustomEvent};
  const events=[];globalThis.window={dispatchEvent:e=>events.push(e)};
  globalThis.CustomEvent=class{constructor(type,{detail}){this.type=type;this.detail=detail;}};
  t.after(()=>{for(const [k,v]of Object.entries(prior)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}init({v2:{search:''}});});
  const source=read('js/ui/photo4.js'),begin=source.indexOf("  const offRender=on('rendered'");
  const handler=source.slice(begin,source.indexOf('\n  function hide()',begin));
  assert.ok(handler.includes("'hp-photo-shot'"));
  function capture(enabled){
    init({v2:{search:enabled?'?v2=1':''}});
    let rendered,blobCallback,downloads=0;
    const g=new Proxy({},{get:()=>()=>{}}),canvas={width:0,height:0,getContext:()=>g,toBlob:cb=>blobCallback=cb};
    const camera={position:{x:11,y:12,z:13},quaternion:{x:0,y:0,z:0,w:1},fov:55};
    const ctx={v2:{getV2Enabled},renderer:{domElement:{width:640,height:360}},pState:{pos:{x:1,y:2,z:3}},resident:{signal(){}}};
    const document={createElement:tag=>tag==='canvas'?canvas:{click(){downloads++;}}};
    const sandbox={on:(_name,fn)=>{rendered=fn;return()=>{};},active:true,pending:true,generation:1,landmarkId:'opera',tourTag:true,audioEvent(){},ctx,camera,document,
      filters:{none:'none'},filter:'none',root:{querySelector:()=>null},getComputedStyle:()=>({getPropertyValue:()=>''}),captureLabels:{},selectedTitle:'',frame:'',groupCapture:null,
      rememberPhoto,window:globalThis.window,CustomEvent:globalThis.CustomEvent,URL:{createObjectURL:()=> 'blob:g0b',revokeObjectURL(){}},gallery:[],status:{},tr:vi=>vi};
    vm.runInNewContext(handler,sandbox);rendered();
    return {sandbox,camera,ctx,finish:blob=>blobCallback(blob),downloads:()=>downloads};
  }
  const blob=new Blob(['png'],{type:'image/png'}),c=capture(true),before=Date.now();
  c.camera.position.x=999;c.camera.quaternion.w=0;c.ctx.pState.pos.x=999;await c.finish(blob);
  const shot=events.find(e=>e.type==='hp-photo-shot').detail,accepted=events.find(e=>e.type==='hp3d:photo-taken').detail;
  assert.equal(shot.photoId,accepted.photoId);assert.equal(shot.blob,blob);assert.equal(shot.version,1);
  assert.deepEqual(Object.keys(shot).sort(),['version','photoId','blob','capturedAtMs','width','height','position','camera','landmarkId','tags'].sort());
  assert.deepEqual({...shot.position},{x:1,y:2,z:3});assert.deepEqual({...shot.camera},{x:11,y:12,z:13,qx:0,qy:0,qz:0,qw:1,fov:55});assert.deepEqual([...shot.tags],['tour']);
  assert.equal(shot.landmarkId,'opera');assert.equal(shot.width,640);assert.equal(shot.height,360);assert.ok(Number.isSafeInteger(shot.capturedAtMs)&&shot.capturedAtMs<=before);
  for(const value of [shot,shot.position,shot.camera,shot.tags])assert.ok(Object.isFrozen(value));assert.equal(c.downloads(),1);
  events.length=0;const off=capture(false);await off.finish(blob);assert.deepEqual(events.map(e=>e.type),['hp3d:photo-taken']);assert.equal(off.downloads(),1);
  for(const abort of ['hidden','generation','null','empty']){events.length=0;const c=capture(true);if(abort==='hidden')c.sandbox.active=false;if(abort==='generation')c.sandbox.generation++;await c.finish(abort==='null'?null:abort==='empty'?new Blob([],{type:'image/png'}):blob).catch(()=>{});assert.deepEqual(events,[]);assert.equal(c.downloads(),0);}
});
