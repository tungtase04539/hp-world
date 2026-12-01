/** QA-only root tagging. Explicit gfxSys always wins; inherited tags avoid tagging every mesh.
 * beginSplit patches object callbacks for ONE frame and reads actual renderer.info deltas:
 * groups, instances, drawRange, lines, points and shadow views are counted by the renderer.
 * hideSys(scene, name, on) is a render-side delta: it does not stop simulation CPU.
 */
import { qaAllowed } from '../qagate.js';
import { SUBSYS_GROUP } from './budget.js';
export const SUBSYSTEMS=Object.freeze(Object.keys(SUBSYS_GROUP));
// Names observed in the shipped scene; refined against the smoke scene-tree dumps.
export const RULES=Object.freeze([
  ['hlod',/hlod|horizon_bridges_ports/i], ['cityx',/cityx|horizon_city|hcity/i],
  ['landmarks',/^(lmp?_|landmark|bridge_group|hvt_|binh_|opera|lechan|market_site)/i],
  ['veg',/tree|hedge|bush|flower|parterre|garden_bed|grass_tuft|lawn_blade/i],
  ['water',/water|rain|splash|ripple|wake|foam/i], ['sky',/sky|cloud|stars|moon|sun_disc/i],
  ['npc',/npc|pedestrian|ped_|crowd/i], ['traffic',/traffic|car_batch|bus_batch/i],
  ['actors',/humanoid|player|avatar|vehicle|boat|scooter|motorbike|bicycle|pet_|animal|cyclos|ride_|life_|act3d|hobby|chess|kite|fishing/i],
  ['ui',/label|nametag|marker|prompt|quest_pin|billboard_ui/i],
  ['ground',/ground|terrain|landuse|lawn|sand|shore|beach|cleared_dirt|dirt_lot|nendat|rubble/i],
  ['street',/road|sidewalk|paving|street|lamp|bench|fence|rail|median|bollard|planter|prop|pavement|path|wire|cable|drain|curb|sign|ramp|quay|pier|decal|tram|promenade|ringpanel|night_parks|night_bulbs|plaza|tuongopda/i],
  ['buildings',/building|house|facade|infill|roof|kit_|herokit|^fab_|parcel_wall|^s\d_|^mrg|block|fabric|shop|tower|warehouse|port_kho/i],
]);
export function subsystemOf(object) {
  for(let o=object;o;o=o.parent)if(SUBSYSTEMS.includes(o.userData?.gfxSys))return o.userData.gfxSys;
  return 'other';
}
function named(object) {
  const name=`${object.name||''} ${object.parent?.name||''}`;
  for(const [sys,re] of RULES)if(re.test(name))return sys;
  if(object.userData?.kind==='house'||object.userData?.kind==='tower')return 'buildings';
  return null;
}
export function tagRoots(scene,hp={}) {
  const known=new Map(),visited=new Set();
  function gather(value,sys,depth=0) {
    if(!value||typeof value!=='object'||visited.has(value)||depth>4)return;visited.add(value);
    if(value.isObject3D){if(value!==scene)known.set(value,sys);return;}
    if(ArrayBuffer.isView(value))return;
    if(Array.isArray(value)){for(const o of value)gather(o,sys,depth+1);return;}
    for(const [key,v] of Object.entries(value)) {
      if(['scene','camera','renderer','parent','geometry','material','uniforms','userData'].includes(key))continue;
      if(v && typeof v==='object')gather(v,sys,depth+1);
    }
  }
  for(const [value,sys] of [[hp?.world?.trees,'veg'],[hp?.horizonCity,'cityx'],[hp?.world?.cityx,'cityx'],[hp?.cityx,'cityx'],[hp?.traffic,'traffic'],[hp?.npc4,'npc'],[hp?.vehicles,'actors'],[hp?.player,'actors'],[hp?.world?.water,'water'],[hp?.world?.tbWater,'water'],[hp?.world?.flowerPickups,'veg'],[hp?.world?.flowerbeds?.group,'veg'],[hp?.world?.fabric?.meshes,'buildings'],[hp?.world?.props?.meshes,'street'],[hp?.world?.props?.cableMeshes,'street'],[hp?.world?.lmProc,'landmarks'],[hp?.world?.lakeFurniture,'street'],[hp?.world?.nightParks,'street'],[hp?.dayNight?.skyDome,'sky'],[hp?.world?.landmarks,'landmarks']])gather(value,sys);
  // Known roots first, regardless of the name of an ancestor.
  for(const [o,sys] of known)if(!o.userData?.gfxSys){o.userData ||= {};o.userData.gfxSys=sys;}
  function visit(o,inherited,isRoot=false) {
    const explicit=o.userData?.gfxSys;
    let sys=explicit||inherited;
    if(!sys){sys=named(o);if(sys){o.userData ||= {};o.userData.gfxSys=sys;}}
    const children=o.children||[];
    // Unknown scene children are roots too. Do not stamp every anonymous mesh in a group.
    if(!sys && isRoot){o.userData ||= {};o.userData.gfxSys='other';sys='other';}
    for(const child of children)visit(child,sys,false);
  }
  for(const o of scene.children||[])visit(o,null,true);
  return scene;
}
const hidden=new WeakMap();
export function hideSys(scene,name,on,loc) {
  if(!qaAllowed(loc))throw new Error('hideSys requires local QA');
  if(!SUBSYSTEMS.includes(name))throw new RangeError(`Unknown subsystem: ${name}`);
  let groups=hidden.get(scene);if(!groups){groups=new Map();hidden.set(scene,groups);}
  if(!on){const saved=groups.get(name);if(saved){for(const [o,visible] of saved)o.visible=visible;groups.delete(name);}return;}
  if(groups.has(name))return;
  const saved=new Map();scene.traverse(o=>{if(o.userData?.gfxSys===name){saved.set(o,o.visible);o.visible=false;}});groups.set(name,saved);
}
// One dispatcher per installed object/property, with independently releasable observers.
// Detached dispatchers can remain inside application wrappers; empty observers make them inert.
const callbackLayers=new WeakMap();
function callbackLayer(original,before) {
  const observers=new Set();
  const wrapper=function() {
    if(before) {
      const result=original?original.apply(this,arguments):undefined;
      for(const observe of observers)observe();
      return result;
    }
    for(const observe of observers)observe();
    return original?original.apply(this,arguments):undefined;
  };
  return {observers,wrapper};
}
function observeCallback(object,name,before,observe) {
  let properties=callbackLayers.get(object),layer=properties?.get(name);
  const own=Object.getOwnPropertyDescriptor(object,name);
  if(!layer||own?.value!==layer.wrapper) {
    let descriptor=own;
    for(let proto=Object.getPrototypeOf(object);!descriptor&&proto;proto=Object.getPrototypeOf(proto))descriptor=Object.getOwnPropertyDescriptor(proto,name);
    if(descriptor?.writable===false)throw new TypeError(`Cannot measure non-writable callback: ${name}`);
    layer=callbackLayer(object[name],before);
    const installed={value:layer.wrapper,writable:true,enumerable:own?.enumerable??true,configurable:own?.configurable??true};
    Object.defineProperty(object,name,installed);
    layer.own=own;layer.installed=installed;
    if(!properties){properties=new Map();callbackLayers.set(object,properties);}
    properties.set(name,layer);
  }
  layer.observers.add(observe);
  return ()=>{
    layer.observers.delete(observe);
    if(layer.observers.size)return;
    try {
      const current=Object.getOwnPropertyDescriptor(object,name),installed=layer.installed;
      // A reassignment or descriptor change belongs to the application, including a
      // replacement that delegates to this dispatcher. Never overwrite that change.
      if(current?.value===installed.value&&current.writable===installed.writable&&current.enumerable===installed.enumerable&&current.configurable===installed.configurable) {
        if(layer.own)Object.defineProperty(object,name,layer.own);
        else delete object[name];
      }
    } finally {
      if(properties.get(name)===layer)properties.delete(name);
      if(!properties.size&&callbackLayers.get(object)===properties)callbackLayers.delete(object);
    }
  };
}
export function beginSplit(scene,renderer) {
  const rows=Object.fromEntries(SUBSYSTEMS.map(sys=>[sys,{callsMain:0,callsShadow:0,trisMain:0,trisShadow:0}])),release=[],active=[];
  let done=false;
  function finish() {
    if(!done) {
      done=true;let error;
      for(let i=release.length-1;i>=0;i--)try{release[i]();}catch(e){error??=e;}
      release.length=0;active.length=0;scene=null;renderer=null;
      if(error)throw error;
    }
    return rows;
  }
  function patch(o,beforeName,afterName,shadow) {
    const row=rows[subsystemOf(o)],pending=[];
    release.push(observeCallback(o,beforeName,true,()=>{
      const info=renderer.info.render,frame={calls:info.calls,tris:info.triangles,childCalls:0,childTris:0};
      pending.push(frame);active.push(frame);
    }));
    release.push(observeCallback(o,afterName,false,()=>{
      const frame=pending.pop();if(!frame)return;
      const info=renderer.info.render,calls=Math.max(0,info.calls-frame.calls),tris=Math.max(0,info.triangles-frame.tris);
      const index=active.lastIndexOf(frame);active.splice(index,1);
      row[shadow?'callsShadow':'callsMain']+=Math.max(0,calls-frame.childCalls);
      row[shadow?'trisShadow':'trisMain']+=Math.max(0,tris-frame.childTris);
      // A nested render has its own row/pass; exclude its inclusive delta from its parent.
      if(index>0){active[index-1].childCalls+=calls;active[index-1].childTris+=tris;}
    }));
  }
  try {
    scene.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints||o.isSprite){patch(o,'onBeforeRender','onAfterRender',false);patch(o,'onBeforeShadow','onAfterShadow',true);}});
  } catch(error) {
    try{finish();}finally{throw error;}
  }
  return {finish};
}
