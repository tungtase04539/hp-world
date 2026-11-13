import {readFile} from 'node:fs/promises';
import * as THREE from '../../../../lib/three.module.js';
import {createTestDocument,turn} from '../../../../tools/qa/i1d_test_support.mjs';
import {createV2Registry} from '../../../../js/v2/registry.js';
import {startI1Client} from '../../../../js/v2/integration/boot.js';
import {createPhotoMode} from '../../../../js/ui/photo4.js';
import {emit} from '../../../../js/gamehooks.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../../../js/shared/v2/clock.js';

// Behavior DOM/canvas/time ports only: Photo4, G6, I1, G2 and runner are real.
// Real PNG raster/encoding is separately exercised by browser.mjs.
export async function fixture(run,options={}) {
  const saved=new Map(['document','window','performance','Image','getComputedStyle'].map(k=>[k,globalThis[k]]));
  const originalDate=Date.now,doc=createTestDocument(),encodings=[],events=doc.defaultView;
  let mono=10000,wall=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3),mode,opens=0,client;
  Date.now=()=>wall;
  globalThis.document=doc;globalThis.window=events;globalThis.performance={now:()=>mono};
  globalThis.Image=class {decode(){return Promise.resolve();}};
  globalThis.getComputedStyle=()=>({getPropertyValue:()=> '#182a30'});
  const create=doc.createElement;
  doc.createElement=tag=>{
    const e=create(tag);
    const setAttribute=e.setAttribute.bind(e);
    e.setAttribute=(key,value)=>{setAttribute(key,value);if(key.startsWith('data-'))e.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);};
    Object.defineProperties(e,{firstChild:{get:()=>e.children[0]??null},nextElementSibling:{get:()=>e.parentNode?.children[e.parentNode.children.indexOf(e)+1]??null}});
    e.getClientRects=()=>e.hidden?[]:[e.getBoundingClientRect()];
    if(tag==='canvas'){
      e.toDataURL=()=> 'data:image/webp;base64,AA==';
      e.toBlob=(cb,type)=>encodings.push({canvas:e,copiedMono:mono,done:(blob=new Blob(['node canvas port'],{type}))=>cb(blob)});
    }
    return e;
  };
  doc.createElementNS=(_ns,tag)=>doc.createElement(tag);
  const root=doc.createElement('main');doc.body.append(root);
  const camera=new THREE.PerspectiveCamera(60,16/9,.1,2000);camera.position.set(0,3,7);
  const game={v2:{getV2Enabled:()=>true,buildFlag:true},scene:new THREE.Scene(),camera,
    renderer:{domElement:{width:640,height:360}},tier:0,net:{online:false,cfg:{v2:true},economyAccountId:()=> 'fixture'},pState:{pos:new THREE.Vector3(0,0,0)},
    quest3Content:{collections:{quests:[]}},dayNight:{mode:'pho'},surfaceY:()=>0,
    ui:{toast:message=>messages.push(message)},releaseKeys(){},soOptions:{setInterval:()=>1,clearInterval(){},import:false}};
  const messages=[];
  game.openPhoto=async opts=>{
    opens++;await Promise.resolve();
    try{if(options.registrationFailure?.())return;
      mode??=createPhotoMode({ctx:game,entitlements:()=>[],lang:()=> 'vi'});mode.show(opts);
    }catch(error){messages.push(error.message);}
  };
  const registry=createV2Registry();registry.init(game);
  if(options.game)Object.assign(game,options.game);
  const deps={registry,storage:null,eventTarget:events,
    fetch:async url=>new Response(await readFile(new URL(url))),
    setInterval:()=>1,clearInterval(){},warn(){},
    startWorld:async()=>({sample(){},dispose(){}}),
    installSpecial:()=>({setLotStates(){},dispose(){}}),mountNeeds:()=>({refresh(){},dispose(){}}),...options.deps};
  const f={doc,root,game,events,encodings,messages,turn,
    get client(){return client;},get photo(){return mode;},get opens(){return opens;},get mono(){return mono;},
    advance(ms){mono+=ms;},wallJump(ms){wall+=ms;},
    async boot(){client=await startI1Client(game,deps);return client;},
    offer(){return client.jobs.solo.offers().find(x=>x.jobId==='chup_anh');},
    nearby(task){game.pState.pos.set(task.view.position.x,0,task.view.position.z);},
    click(action){const b=root.querySelector(`[data-service-action="${action}"]`);if(!b)throw Error('missing '+action);b.click();},
    frame(){emit('frame',.016);},rendered(){emit('rendered');},
    async shutter(){doc.querySelector('.a4-shutter').click();await turn();emit('rendered');},
    async encode(){const e=encodings.shift();if(!e)throw Error('no Photo4 toBlob');await e.done();await turn();},
  };
  try{return await run(f);}finally{client?.dispose();game.photoJobHost?.dispose?.();mode?.destroy();Date.now=originalDate;for(const [k,v]of saved)if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
}
