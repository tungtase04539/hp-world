// Record real paint entry points without a browser or rasteriser.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

export function recordingDocument() {
  const log = [], elements = [], stack = new WeakMap();
  let section = '', nextCanvas = 0;
  const value = v => v?.recordId ?? (typeof v === 'object' && v !== null ? 'object' : v);
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.listeners = new Map(); this.classList = {add(){},remove(){},contains(){return false;}}; this.value = ''; this.open = false; elements.push(this); }
    append(...nodes) { this.children.push(...nodes); }
    appendChild(n) { this.append(n); return n; }
    setAttribute() {}
    get options() { return this.children; }
    get selectedOptions() { return this.children.filter(o => o.selected); }
    addEventListener(k, fn) { this.listeners.set(k, fn); }
    removeEventListener(k) { this.listeners.delete(k); }
    async dispatchEvent(e) { return this.listeners.get(e.type)?.(e); }
    showModal() { this.open = true; }
    close() { this.open = false; this.listeners.get('close')?.(); }
    remove() {}
    focus() {}
    click() { return this.onclick?.(); }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    getContext() {
      if (this.context) return this.context;
      const id = this.recordId = 'canvas:' + nextCanvas++, state = {};
      const record = (op, args) => log.push({section, canvas:id, op, args:args.map(value), state:{...state}});
      const ctx = new Proxy(state, {
        get(target, key) {
          if (key in target) return target[key];
          if (key === 'canvas') return this;
          if (key === 'measureText') return s => { record(key, [s]); return {width:41 * [...s].length,actualBoundingBoxAscent:26,actualBoundingBoxDescent:7}; };
          if (key === 'createLinearGradient' || key === 'createRadialGradient') return (...args) => { record(key,args); return {recordId:'gradient',addColorStop(...args){record('addColorStop',args);}}; };
          if (key === 'getImageData' || key === 'createImageData') return (...args) => { const [w,h] = args.slice(-2); return {data:new Uint8ClampedArray(w*h*4),width:w,height:h}; };
          return (...args) => {
            record(key,args);
            if (key === 'save') { const frames = stack.get(ctx) ?? []; frames.push({...target}); stack.set(ctx,frames); }
            if (key === 'restore') { const saved = stack.get(ctx)?.pop(); for (const k of Object.keys(target)) delete target[k]; Object.assign(target,saved); }
          };
        },
        set(target,key,v) { target[key] = value(v); return true; },
      });
      return this.context = ctx;
    }
    toBlob(fn) { fn(new Blob(['paint'],{type:'image/png'})); }
    toDataURL() { return ''; }
  }
  const document = new Element('document');
  document.documentElement = {lang:'vi'};
  document.createElement = tag => new Element(tag);
  document.body = new Element('body');
  document.getElementById = id => elements.find(e => e.id === id) ?? null;
  return {document, elements, log, section(name){section=name;}};
}

export async function paintLog(root = new URL('../../../../', import.meta.url), {refused = false,stampTotal = 4,postcardName,postcardLang = 'vi'} = {}) {
  const dom = recordingDocument(), saved = new Map();
  const patch = (key,v) => { saved.set(key,Object.getOwnPropertyDescriptor(globalThis,key)); Object.defineProperty(globalThis,key,{configurable:true,writable:true,value:v}); };
  const mod = file => import(new URL(file,root));
  const window = new (class extends EventTarget {
    handlers = new Map();
    addEventListener(k,fn){this.handlers.set(k,fn);}
    async dispatchEvent(e){return this.handlers.get(e.type)?.(e);}
  })();
  patch('document',dom.document); patch('window',window);
  patch('Image',class {recordId='image'; async decode(){} });
  patch('createImageBitmap',async()=>({recordId:'bitmap',width:1104,height:620,close(){}}));
  patch('localStorage',{getItem(){return null;},setItem(){}});
  patch('fetch',async url => {
    const input = new URL(String(url),root), relative=input.href.startsWith(root.href)?input.href.slice(root.href.length):null;
    if (relative && /^content\/[a-z0-9_./-]+\.json$/.test(relative)) return {ok:true,json:async()=>JSON.parse(readFileSync(new URL(relative,root),'utf8'))};
    throw Error('No network in paint fixture');
  });
  patch('setInterval',()=>0);
  const name = refused ? 'NQSCHOOL#1234' : 'Hải An#1234';
  const label = refused ? 'NQSCHOOL' : 'Hội phố';
  // Three nonempty 52-unit lines: the original renderer issues all three calls.
  const notice = refused ? 'NQSCHOOL' : 'Ghé ngồi cùng nhé. '.repeat(7).slice(0,126);
  try {
    const THREE = await import('three');
    const {createNameTags} = await mod('js/net/nametags.js');
    const {setLang} = await mod('js/i18n.js');
    for (const lang of ['vi','en']) {
      setLang(lang);dom.document.documentElement.lang=lang;
      dom.section('nametags.'+lang);
      const tags=createNameTags({scene:new THREE.Scene(),declutter:false});
      const camera=new THREE.PerspectiveCamera(55,16/9,.1,200);camera.position.set(0,3,10);camera.lookAt(0,1,0);camera.updateMatrixWorld();
      for(const [id,ro,badge] of [[1,0,0],[2,1,1],[3,12,0]]) {
        tags.emote(id,refused?'letters':'👋',1000);
        for(let frame=0;frame<5;frame++) {
          tags.begin(camera,.1); tags.args.set([id-2,1,0,10,0,100,.1]);tags.tagA(id,name,badge,true,ro);tags.end();tags.mesh.onBeforeRender({copyTextureToTexture(){}});
        }
      }
      tags.dispose();
    }
    setLang('vi');dom.document.documentElement.lang='vi';
    dom.section('club_world');
    const {createClubWorld}=await mod('js/club_world.js');
    const clubs=createClubWorld({scene:new THREE.Scene(),surfaceY:()=>0});
    await clubs.apply({serverAt:0,headquarters:[{id:'front',x:0,z:0}],trophies:[],flags:[],clubs:[{id:'fixture',name:label,notice,badge:{part:'anchor',color:'#168b88'},level:5,headquarters:'front',lease_until:'2099-01-01T00:00:00Z'}]});clubs.dispose();
    dom.section('quan');
    const {initQuanWorld}=await mod('js/phone/quan.js');
    initQuanWorld({scene:new THREE.Scene(),surfaceY:()=>0,net:{online:true,quan:async()=>({ok:true,stall:{account_id:'fixture',name:label,x:1,z:2,stock:2}})}});
    await new Promise(resolve=>setImmediate(resolve));
    dom.section('entrances');
    const {createEntrances}=await mod('js/interior/entrances.js');
    const entrances=createEntrances({scene:new THREE.Scene(),surfaceY:()=>0});
    entrances.setClubPlaces([{id:'club:fixture',label,x:0,z:0,wallX:0,wallZ:0,yaw:0}]);entrances.dispose();
    const {createRoomScene}=await mod('js/interior/scene.js');
    for(const lang of ['vi','en']) {
      dom.document.documentElement.lang=lang;
      dom.section('scene.club.'+lang);
      const view=createRoomScene({id:'club:fixture',kind:'club',label,notice,level:1},1);view.dispose();
    }
    dom.document.documentElement.lang='vi';
    const {interiorPlaces}=await mod('js/shared/interior.js');
    for(const kind of ['shop','mall']) {
      dom.section('scene.'+kind);
      const view=createRoomScene(interiorPlaces().find(p=>p.kind===kind),1);
      if(kind==='mall')for(let cell=1;cell<6;cell++)view.update({cell});view.dispose();
    }
    dom.section('shop4');
    const {createShop4Scene}=await mod('js/interior/shop4.js');
    const shop=createShop4Scene({shopType:'banh_da_cua',name:{vi:'Quán phố',en:'Town stall'},sign:label,gameHour:()=>12},1);
    shop.update({place:{shopType:'banh_da_cua',sign:refused?'NQSCHOOL':'Quán mới',gameHour:()=>12}});shop.dispose();
    const {DATA:market}=await mod('js/interior/special/data_chosat.js');
    const {createChosatScene}=await mod('js/interior/special/chosat.js');
    for(const cell of market.market.cells) {dom.section('chosat.'+cell.id);const view=createChosatScene({cell:cell.id,tier:1,npcFill:false});view.dispose();}
    const {DATA:theatre}=await mod('js/interior/special/data_nhahat.js');
    const {createNhahatScene}=await mod('js/interior/special/nhahat.js');
    for(const cell of Object.values(theatre.theatre).filter(c=>c.id)) {dom.section('nhahat.'+cell.id);const view=createNhahatScene({cell:cell.id,tier:1});view.dispose();}
    dom.section('postcard');
    dom.document.documentElement.lang=postcardLang;
    const {rememberPhoto}=await mod('js/ui/tour-photos.js');
    rememberPhoto(new Blob(['local']),{tags:['tour']});
    const {installPostcard}=await mod('js/ui/tour-postcard.js');
    installPostcard(()=>postcardName??(refused?'NQSCHOOL':'Hải An'));
    await window.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail:{total:stampTotal}}));
    await window.dispatchEvent(new CustomEvent('hp3d:postcard-open'));
    const status=dom.elements.filter(e=>e.tagName==='p').map(e=>e.textContent);
    if(!dom.log.some(e=>e.section==='postcard'&&e.op==='fillText'))throw Error('postcard fixture did not paint: '+JSON.stringify(status));
    const log=dom.log;
    return {sha:createHash('sha256').update(JSON.stringify(log)).digest('hex'),log};
  } finally {
    for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
}
