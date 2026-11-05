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
export function beginSplit(scene,renderer) {
  const rows=Object.fromEntries(SUBSYSTEMS.map(sys=>[sys,{callsMain:0,callsShadow:0,trisMain:0,trisShadow:0}])),restore=[];
  function patch(o,beforeName,afterName,shadow) {
    const before=o[beforeName],after=o[afterName],ownBefore=Object.hasOwn(o,beforeName),ownAfter=Object.hasOwn(o,afterName);
    let c=0,t=0;const row=rows[subsystemOf(o)];
    o[beforeName]=function(){if(before)before.apply(this,arguments);c=renderer.info.render.calls;t=renderer.info.render.triangles;};
    o[afterName]=function(){const info=renderer.info.render;row[shadow?'callsShadow':'callsMain']+=Math.max(0,info.calls-c);row[shadow?'trisShadow':'trisMain']+=Math.max(0,info.triangles-t);if(after)after.apply(this,arguments);};
    restore.push(()=>{if(ownBefore)o[beforeName]=before;else delete o[beforeName];if(ownAfter)o[afterName]=after;else delete o[afterName];});
  }
  scene.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints||o.isSprite){patch(o,'onBeforeRender','onAfterRender',false);patch(o,'onBeforeShadow','onAfterShadow',true);}});
  let done=false;
  return {finish(){if(!done){for(let i=restore.length-1;i>=0;i--)restore[i]();done=true;}return rows;}};
}
