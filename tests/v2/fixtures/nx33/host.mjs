import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../../../../lib/three.module.js';
import {createTestDocument, turn, deferred} from '../../../../tools/qa/i1d_test_support.mjs';
import {init} from '../../../../js/dot3q.js';
import {createPhotoJobHost} from '../../../../js/jobs4/service/photo_host.js';
import {emit} from '../../../../js/gamehooks.js';
export {holdImport,failImport,imports} from './loader.mjs';

export {turn, deferred};
export async function promptly(promise){
  let timer;
  try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('wait did not settle promptly')),500);})]);}
  finally{clearTimeout(timer);}
}
const repo = new URL('../../../../', import.meta.url);
export async function fixture(run, options = {}) {
  const names = ['document','window','localStorage','sessionStorage','fetch','Image','getComputedStyle'];
  const saved = new Map(names.map(k => [k, Object.getOwnPropertyDescriptor(globalThis,k)]));
  const doc = createTestDocument(), values = new Map(), messages = [], hosts = [], requests = [], listeners = new Map();
  const storage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
  for (const [name,target] of [['doc',doc],['window',doc.defaultView]]) {
    const add = target.addEventListener.bind(target), remove = target.removeEventListener.bind(target);
    target.addEventListener = (type,fn,opts) => { const key=name+':'+type;let set=listeners.get(key);if(!set)listeners.set(key,set=new Set());set.add(fn);add(type,fn,opts); };
    target.removeEventListener = (type,fn,opts) => { listeners.get(name+':'+type)?.delete(fn);remove(type,fn,opts); };
  }
  const create = doc.createElement;
  doc.createElement = tag => {
    const e = create(tag);
    const attr = e.setAttribute.bind(e);
    e.setAttribute = (k,v) => { attr(k,v);if(k.startsWith('data-'))e.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v); };
    Object.defineProperties(e,{firstChild:{get:()=>e.children[0]??null},nextElementSibling:{get:()=>e.parentNode?.children[e.parentNode.children.indexOf(e)+1]??null}});
    e.getClientRects = () => e.hidden?[]:[e.getBoundingClientRect()];
    if(tag==='canvas'){e.toDataURL=()=> 'data:image/webp;base64,AA==';e.toBlob=cb=>cb(new Blob(['local pixels'],{type:'image/png'}));}
    return e;
  };
  doc.createElementNS = (_ns,tag) => doc.createElement(tag);
  Object.assign(globalThis,{document:doc,window:doc.defaultView,localStorage:storage,sessionStorage:storage,
    Image:class {decode(){return Promise.resolve();}},getComputedStyle:()=>({getPropertyValue:()=> '#182a30'}),
    fetch:async (input,init) => {
      const url = new URL(String(input),repo);
      assert.equal(url.protocol,'file:','the DOM harness never uses the network');
      assert.ok(url.href.startsWith(new URL('content/',repo).href),'only repository content may load');
      requests.push(url.pathname);
      const intercepted = await options.fetch?.(url,init);
      if(intercepted!==undefined)return intercepted;
      return new Response(await readFile(url));
    }});
  const top = doc.createElement('div');top.id='topRight';doc.body.append(top);
  const root = doc.createElement('main');doc.body.append(root);
  const camera = new THREE.PerspectiveCamera(60,16/9,.1,2000);camera.position.set(0,3,7);camera.updateMatrixWorld();
  let releases=0,clones=0,controller,v2=options.v2===true;
  const clone=camera.clone.bind(camera);camera.clone=()=>{clones++;return clone();};
  const content = {};
  for(const name of ['tutorial','npcs','dialogues','collections'])content[name]=JSON.parse(await readFile(new URL(`content/dot3q/${name}.json`,repo)));
  const game = {v2:{getV2Enabled:()=>v2,search:'?v2=0'},net:options.v2?{online:false}:{online:true,quest3:{enabled:()=>false,on:()=>()=>{}}},
    quest3Content:content,signs:[],questEntries:[],camera,renderer:{domElement:{width:640,height:360}},
    pState:{pos:new THREE.Vector3()},world:{},place(){},dayNight:{hours:10,mode:'pho'},surfaceY:()=>0,
    ui:{toast:message=>messages.push(message)},releaseKeys(){releases++;},...options.game};
  const visible = () => [...doc.querySelectorAll('section')].filter(e=>e.isConnected&&!e.hidden&&e.closest('#dot3q-host')&&!e.closest('#dot3q-host').hidden);
  const f = {doc,root,game,messages,requests,listeners,turn,deferred,
    get releases(){return releases;},get clones(){return clones;},get controller(){return controller;},
    setV2(value){v2=value;},
    host(opts){const h=createPhotoJobHost(game,opts);hosts.push(h);return h;},
    snapshot(){return {visible:visible().map(e=>e.id||e.className),focus:doc.activeElement,mode:game.photoMode,releases,toast:game.ui.toast,
      camera:[...camera.matrix.elements,...camera.matrixWorld.elements,...camera.matrixWorldInverse.elements,
        ...camera.projectionMatrix.elements,...camera.projectionMatrixInverse.elements,
        ...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov,camera.aspect,camera.near,camera.far,camera.zoom]};},
    async open(panel){
      if(panel==='v2story'){
        await game.prepareV2Story();
        assert.equal(game.v2Origin.choose(game.v2StoryData.tables.origins.rows[0].id).ok,true);
        await game.openV2Book();
        const open=doc.querySelectorAll('#v2-story-book button').find(b=>b.textContent==='Mở cảnh'&&/^v2story\./.test(b.closest('article')?.dataset.questId));
        assert.ok(open,'the real v2 notebook exposes a scene');await open.onclick();
      }else doc.getElementById('btnQuest3').click();
      if(panel==='story')await doc.querySelector('[data-story-open="menu"]').onclick();
      if(panel==='book')await doc.querySelector('.dot3q-menu button').onclick();
      const selector={menu:'.dot3q-menu',story:'#story3-panel',book:'.dot3q-book',v2story:'#v2-story-scene'}[panel];
      const element=doc.querySelector(selector);assert.ok(element,`real ${panel} was allocated: ${messages}`);assert.equal(element.hidden,false,`real ${panel} is visible`);
      (element.querySelector('button')??element).focus();return element;
    },
    frame(){emit('frame',.016);},rendered(){emit('rendered');},
    destroy(){controller.destroy();},
    async recreate(){v2=false;controller=await init(game);controller.start();v2=true;},
  };
  try {
    controller=await init(game);controller.start();v2=true;
    return await run(f);
  } finally {
    for(const host of hosts)host.dispose();controller?.destroy();
    for(const [key,descriptor] of saved)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
}
