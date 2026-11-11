// DOM and authoritative transport harness around the real initInteriors.
// This does not implement client traversal; rejected packets expose its mistakes.
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {createTestDocument} from '../../../../tools/qa/i1d_test_support.mjs';
import {init} from '../../../../js/v2/registry.js';
import {initInteriors} from '../../../../js/interior/index.js';
import {emit} from '../../../../js/gamehooks.js';
import {shop4RoomContract,encodeNode,decodeCell,selectable,shop4Neighbours} from '../../../../js/shared/shop4_room.js';
import {mount as mountShop4} from '../../../../js/phone/shop4.js';
import {loadTables} from '../../harness.mjs';

const tables=loadTables(undefined,['economy','shops','places']);
const lot={id:'lot.k1.nx53b',kind:'front',zone:'k1'};
tables.shops.lots.push(lot);

export const turn=()=>new Promise(resolve=>setImmediate(resolve));
export const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
export function watchScene(scene){
  const seen=new Map();
  const add=o=>{if(o?.dispose&&!seen.has(o)){seen.set(o,0);o.addEventListener('dispose',()=>seen.set(o,seen.get(o)+1));}};
  scene.traverse(o=>{
    if(o.isInstancedMesh)add(o);add(o.geometry);
    for(const mat of [o.material].flat().filter(Boolean)){
      add(mat);for(const value of Object.values(mat))if(value?.isTexture)add(value);
    }
  });
  return {seen,assertDisposed(){assert.ok(seen.size>0);for(const [o,n]of seen)assert.equal(n,1,o.type+' '+(o.name||''));}};
}
export function harness({online=true,type='banh_da_cua',level=1,cap=4,holder=false,tier=1,metadata=true}={}){
  const names=['document','window','localStorage','sessionStorage','setInterval','clearInterval','setTimeout'];
  const old=names.map(n=>globalThis[n]),doc=createTestDocument(),win=doc.defaultView,values=new Map();
  const create=doc.createElement;
  doc.createElement=tag=>{
    const element=create(tag);if(tag!=='canvas')return element;
    const ink=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
      measureText:s=>({width:String(s).length*14}),getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h})},
      {get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>{target[key]=value;return true;}});
    element.getContext=()=>ink;return element;
  };
  doc.body.classList.toggle=(name,value)=>value?doc.body.classList.add(name):doc.body.classList.remove(name);
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
  const intervals=new Map();let intervalId=0;
  Object.assign(globalThis,{document:doc,window:win,localStorage:storage,sessionStorage:storage,
    setInterval:fn=>{intervals.set(++intervalId,fn);return intervalId;},clearInterval:id=>intervals.delete(id),
    setTimeout:(fn,ms,...args)=>old[6](fn,ms===180?0:ms,...args)});
  init({v2:{search:'?v2=1'}});
  const place={id:'shop4:'+lot.id,lotId:lot.id,kind:'shop4',lotKind:'front',kitMaxLevel:cap,
    shopType:type,label:'Cửa hàng',x:10,z:20,gameHour:()=>12};
  const data={type,level,node:0,others:[],metadata,account:'guest',roomId:'fixture-room',shard:0,
    holderAccount:holder?'guest':'owner',
    solo:{level,places:[{id:place.lotId,shopType:type,open:true,holder:'solo'}]},handler:null,wire:[],scenes:[],toasts:[]};
  const graph=()=>shop4RoomContract(data.type,data.level);
  const person=(n,id=data.account)=>{const node=graph().nodes[n];return {account_id:id,display_name:id,...encodeNode(n),cell:0,
    pose:{x:node.x,y:node.y,z:node.z,yaw:node.yaw,node:n,seatId:node.kind==='seat'?node.id:null}};};
  const snapshot=()=>({location:place.id,roomId:data.roomId,shard:data.shard,cell:0,items:[],messages:[],
    people:[person(data.node),...structuredClone(data.others)],...(data.metadata?{shopKit:{version:1,shopType:data.type,
      designType:data.type==='chup_anh'?'tiem_anh':data.type,level:data.level,spacing:graph().spacing}}:{})});
  let inFlight=0,maxInFlight=0;
  async function authority(body){
    if(body.action==='leave')return {ok:true,data:{left:true}};
    if(body.action==='join')data.node=0;
    if(body.action==='move'){
      assert.deepEqual(Object.keys(body).sort(),['action','cell','x','z']);assert.equal(body.cell,0);
      const room=graph(),n=decodeCell(body.x,body.z),node=room.nodes[n];
      assert.ok(node&&(node.activeMask&(1<<(room.level-1))),'active authority node');
      assert.ok(selectable(node,{isHolder:data.account===data.holderAccount}),'authority permission');
      assert.ok(shop4Neighbours(room,data.node).includes(n),'every packet must be one real graph edge');
      if(node.kind==='seat'&&data.others.some(p=>p.pose?.node===n||p.pose?.seatId===node.id))return {ok:false,error:'seat_occupied'};
      data.node=n;
    }
    return {ok:true,data:snapshot()};
  }
  const renderer={info:{render:{calls:0,triangles:0}},getSize:v=>v.set(1280,720),setRenderTarget:target=>assert.equal(target,null),
    render(scene,camera){data.scenes.push(scene);data.camera=camera;}};
  const game={tier,renderer,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),pState:{pos:{x:10,z:20}},
    ui:{toast:s=>data.toasts.push(s),registerModal(){}},audio:{setInterior(){}},shop4:{state:()=>data.solo},
    shop4Geometry:{lotDoor:()=>({x:10,z:20})},
    net:{online,economyAccountId:()=>data.account,async interior(path,body,account){
      data.wire.push({path,body:structuredClone(body),account});inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);
      try{return await (data.handler?data.handler(body,()=>authority(body)):authority(body));}finally{inFlight--;}
    }}};
  const api=initInteriors(game);
  // Feed /v1/shop4's owned-lot response through the real phone publisher. The
  // place mapper deliberately has no holderId; only production may attach it.
  async function publish(){
    const account=data.account,host=doc.createElement('div');doc.body.append(host);
    const state={ok:true,solo:false,level:data.level,wallet:0,cap:0,storage:[],available:[],offers:[],notices:[],queues:{},
      places:account===data.holderAccount?[{id:place.lotId,kind:'front',holder:data.holderAccount,open:true,
        shopType:data.type,till:0}]:[]};
    const off=mountShop4(host,{game},{api:{tables,account,current:()=>data.account===account,
      state:async()=>structuredClone(state)}});
    try{for(let i=0;i<4;i++)await turn();}finally{off();host.remove();}
    return state;
  }
  return {api,game,place,data,doc,win,graph,person,snapshot,renderer,
    publish,
    get maxInFlight(){return maxInFlight;},
    async enter(p=place){if(online&&holder)await publish();await api.enter(p);return api.snapshot;},
    async click(label){const b=doc.body.querySelectorAll('button').find(b=>b.textContent===label);assert.ok(b,'button '+label);await b.onclick();},
    async poll(){assert.equal(intervals.size,1);await [...intervals.values()][0]();},
    key(key,code=key){const event=new Event('keydown',{cancelable:true});Object.assign(event,{key,code});win.dispatchEvent(event);},
    frame(){emit('frame');},
    paint(){api.render(renderer);return data.scenes.at(-1);},
    close(){win.dispatchEvent(new Event('pagehide'));for(let i=0;i<names.length;i++){if(old[i]===undefined)delete globalThis[names[i]];else globalThis[names[i]]=old[i];}}
  };
}
