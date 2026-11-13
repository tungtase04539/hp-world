import fs from 'node:fs';
import * as THREE from 'three';
import * as registry from '../../../../js/vehicles.js';
import * as hooks from '../../../../js/gamehooks.js';

export const kinds=['ba_gac','small_truck','container_tractor'];
export function host(){
  const scene=new THREE.Scene(),engine=registry.createVehicles(scene,()=>2,()=>-2,[],null);
  const counts={remove:0,dismount:0,approved:[]};
  const game={scene,camera:new THREE.PerspectiveCamera(),renderer:{},tier:1,
    v2:{search:'?v2=1'},net:{online:true,cfg:{v2:true},economyAccountId:()=> 'fixture'},surfaceY:()=>2,
    pState:{pos:new THREE.Vector3(0,2,0),yaw:0,mounted:null}};
  game.vehicleApi={spawnApproved(...args){counts.approved.push(args);return engine.spawn(args[0],4,8,.2);},
    remove(v){counts.remove++;return engine.remove(v);}};
  game.dismountNow=()=>{counts.dismount++;if(game.pState.mounted)game.pState.mounted.mounted=false;game.pState.mounted=null;};
  return {game,engine,counts};
}
export function template(extra={}){
  return {maker:()=>({mesh:new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial())}),
    speed:8,accel:1,brake:3,rev:2,wb:2,steer:.2,yawCap:.3,land:true,r:.8,feel:'car',v2kind:'nx34b',...extra};
}
export function resources(v){
  const count={geometry:0,buffers:0,material:0,detached:0};
  v.mesh.geometry.addEventListener('dispose',()=>count.geometry++);
  v.mesh.addEventListener('dispose',()=>count.buffers++);
  v.mesh.material.addEventListener('dispose',()=>count.material++);
  v.mesh.addEventListener('removed',()=>count.detached++);
  return count;
}
export function errorsOf(error){return error instanceof AggregateError?error.errors.flatMap(errorsOf):[error.message];}
export function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}

// Self-made DOM for the real fuel chip. Canvas remains the existing net-loader
// fixture; these nodes count only the chip's actual listener/removal operations.
export function chipDocument(){
  const counts={hostRemove:0,rootRemove:0,listenerAdd:0,listenerRemove:0};
  const doc={createElement(tag){
    const listeners=new Map();
    return {ownerDocument:doc,tag,children:[],style:{},setAttribute(){},
      append(...nodes){this.children.push(...nodes);},
      addEventListener(type,fn){listeners.set(fn,type);counts.listenerAdd++;},
      removeEventListener(type,fn){if(listeners.delete(fn))counts.listenerRemove++;},
      remove(){if(this.className==='v2-fuel-host')counts.hostRemove++;else if(this.tag==='section')counts.rootRemove++;},
    };
  }};
  doc.body=doc.createElement('body');doc.body.appendChild=node=>doc.body.children.push(node);
  return {doc,counts};
}

const read=name=>JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8'));
export function worldHarness(){
  const tables=Object.fromEntries(['transit','transit_geo','world_v2','objects','events','economy','needs','world_copy','fleet','fleet_running'].map(name=>[name==='fleet_running'?'running':name,read(name)]));
  const counts={meshes:0,events:0,objects:0,frames:0,interactions:0,fleet:0};
  const layers=new Map();
  const producer=name=>({dispose(){counts[name]++;},update(){},isOpen:()=>false});
  const loadModules=async()=>[
    {startWorldObjects:()=>producer('objects')},
    {startStreetEvents:()=>producer('events')},
    {startWorldMeshes(ctx){
      // These are world/device fixtures only. Actual Three, the vehicle
      // registry, G5b, G15 bootstrap/transit and I1 integration all execute.
      ctx.profile='T1';ctx.map.unregisterLayer=id=>layers.delete(id);
      // No image download or 30-second decoder timer in CPU lifecycle tests.
      const canvasDocument=globalThis.document;
      ctx.document={createElement(tag){
        if(tag!=='img')return canvasDocument.createElement(tag);
        return {set src(value){queueMicrotask(()=>this.onerror?.(Error('NX34b CPU image fixture')));}};
      }};
      return {...producer('meshes'),root:new THREE.Group()};
    }},
    {createSoloWorld:()=>({buy:async()=>({ok:true})})},
    {on(name,fn){const off=hooks.on(name,fn);return ()=>{counts.frames++;off();};},
      addInteraction(fn){const off=hooks.addInteraction(fn);return ()=>{counts.interactions++;off();};}},
    {registerLayer(id,layer){if(layers.has(id))return false;layers.set(id,layer);return true;},setDestination(){}},
    {visiblePhoneApps:()=>[],openPhone(){}},
  ];
  const fleet={revision:0,vehicles:[{id:'vehicle.1',kind:'motorbike',owned:true,fuel:20,condition:100}]};
  return {tables,counts,layers,loadModules,options:{content:{tables,icons:{icons:[]}},now:()=>Date.UTC(2026,10,10),
    ports:{current:()=>true,worldBuy:async()=>({ok:true}),fleet:async()=>{counts.fleet++;return fleet;}},
    document:null,loadModules}};
}
