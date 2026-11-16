import {getShuttleGear,DEFAULT_SHUTTLE} from '../shared/shuttle_skins.js';
import {createShuttleSkin,shuttleCss} from '../act3d/shuttle_skin.js';
import {copyC,openShuttleBag,shuttleCStyle,shuttleStates,suggestionMemory,suggestionFor,mountShuttleSuggestion} from '../ui3/shuttle-bag.js';
import {shuttleIcon} from '../ui3/shuttle-ladder.js';
import {closeActivity} from '../ui3/activity-overlay.js';
import {on} from '../gamehooks.js';

export function install(api){
 const {registry}=api,memory=suggestionMemory();let pending=null,active=null;
 const atNight=()=>{const clock=getShuttleGear()?.game.dayNight;return clock?.night!==undefined?clock.night>.5:Number.isFinite(clock?.hours)&&(clock.hours<6||clock.hours>=18);};
 if(globalThis.document?.head)shuttleCStyle();
 registry.registerHeaderAction({id:'shuttle-bag',vi:copyC('title',undefined,'vi'),en:copyC('title',undefined,'en'),icon:shuttleIcon(),open(){closeActivity();void openShuttleBag({back:()=>api.open()});}});
 const route=async id=>{await api.controller.leave();closeActivity();return getShuttleGear()?.directions(id);};
 registry.registerResultSlot(result=>{
  if(!(result.stagesCleared?.length||result.starsBefore<12&&result.starsAfter>=12||result.starsBefore<20&&result.starsAfter>=20))return null;
  const host=document.createElement('div');host.className='shuttle-c-slot';
  void (async()=>{const gear=getShuttleGear();if(!gear)return;const progress=await gear.getProgress();await gear.refresh();
   const item=suggestionFor(result,progress,shuttleStates(gear),memory);if(!item||!host.isConnected)return;
   host.append(mountShuttleSuggestion(item,{directions:route}));memory.mark(item.id);
   registry.toast({icon:shuttleIcon(),title:copyC('saleTitle'),sub:copyC('saleSub',{name:copyC(item.id)})});
  })().catch(()=>{});return host;
 });
 registry.registerSkinProvider(tier=>{
  const id=getShuttleGear()?.equip().shuttle||DEFAULT_SHUTTLE;
  if(tier===0)return {css:shuttleCss(id),glow:false};
  pending?.dispose();pending=createShuttleSkin(id,tier);
  return {materials:pending.materials,glow:false};
 });
 registry.events.addEventListener('progress',event=>getShuttleGear()?.setProgress(event.detail));
 registry.events.addEventListener('run:start',()=>{
  const world=api.controller.session?.world;if(!world||!pending)return;
  const skin=pending;pending=null;active=skin;
  // A owns its court/lifecycle. Its public mesh root carries C's cosmetic only.
  // A's original geometries still receive A's normal disposal; that event releases C.
  const original=world.shuttle.root.children[0];for(const child of world.shuttle.root.children)child.visible=false;
  world.shuttle.root.add(skin.root);original.geometry.addEventListener('dispose',()=>{skin.dispose();if(active===skin)active=null;});
  world.group.traverse(object=>{if(object.isLine)object.material.color.set(skin.trailColour);});
  world.stats.shuttleTriangles=skin.triangles;world.stats.textureSize=skin.textureSize;
  skin.update({night:atNight(),reducedMotion:api.settings.reducedMotion});
 });
 on('frame',()=>active?.update({night:atNight(),time:performance.now(),reducedMotion:api.settings.reducedMotion}));
 void api.getProgress().catch(()=>{});
}
