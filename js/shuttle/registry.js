/** DACAU2A extension contract (B/C own only ext_b/ext_c and their own modules).
 * initShuttle creates the registry, binds getProgress, installs A's tabs, then B, C.
 * registerTab({id,order,vi,en,mount(host,phone,api) -> {destroy?}|void}) -> unregister.
 * Tabs sort by order then id; vi/en are authored labels, never player input.
 * registerHeaderAction({id,vi,en,icon,open(api)}) -> unregister.
 * registerResultSlot(fn(result) -> Element|null) -> unregister (in registration order).
 * registerPlayMode(mode,{where:{x,z,r,label},start(level,settings,api)}) -> unregister.
 * net (L9/10) and daily starts delegate before A's court/controller setup;
 * the mode owner applies its where distance gate and owns the returned lifecycle.
 * registerSimMode(mode,factory(level,opts)->{next,press,tick,result,finish,maxFlightMs})
 * is the SAME pure engine registry used by the controller/solo replay.
 * registerSkinProvider(fn(tier)->{materials,glow,css}|null) -> unregister; last wins.
 * css is a map of CSS custom properties for the TIER 0 shuttle swatch.
 * getProgress() -> Promise<{levels:[{level,bits,stars,best,cleared,open}],totalStars,
 * unlockedStages,free:{best,bestStreak},windowPct,achievements,unlockedKinds}>.
 * events: EventTarget, CustomEvent detail for run:start, run:end, progress.
 * result includes starsBefore,starsAfter,stagesCleared[],newBits,newStars,money,
 * bonusXp,newRecord,unlockedStages[],newAchievements[],chips[]. No client scores sent.
 * toast({icon,title:UiText,sub:UiText}) lasts 3.2 seconds, at most two visible.
 * Server sibling: registerAction(name,fn(q,id,body)); registerLevel(levelOrMode,
 * {sim,beforeStart(q,id,body,pos)->{seed?},afterFinish(q,id,run,result)->{chips}}).
 * All server hooks run with the account lock INSIDE the reward transaction.
 */
import {registerSimMode} from '../shared/shuttle_sim.js';
import {setUiText} from '../shared/ui_text.js';
export {registerSimMode} from '../shared/shuttle_sim.js';
export function createRegistry() {
 const tabs=new Map(),headerActions=new Map(),playModes=new Map(),resultSlots=[],skins=[],events=new EventTarget();
 let getter=async()=>null;
 const put=(map,key,value)=>{map.set(key,value);return ()=>{if(map.get(key)===value)map.delete(key);};};
 const add=(array,value)=>{array.push(value);return ()=>{const i=array.indexOf(value);if(i>=0)array.splice(i,1);};};
 return {events,registerTab:t=>put(tabs,t.id,t),registerHeaderAction:a=>put(headerActions,a.id,a),registerResultSlot:fn=>add(resultSlots,fn),registerPlayMode:(mode,spec)=>put(playModes,mode,spec),registerSimMode,registerSkinProvider:fn=>add(skins,fn),
  tabs:()=>[...tabs.values()].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)),headerActions:()=>[...headerActions.values()],resultSlots:()=>[...resultSlots],playMode:mode=>playModes.get(mode)||null,skin:tier=>{for(let i=skins.length-1;i>=0;i--){const value=skins[i](tier);if(value)return value;}return null;},
  getProgress:()=>getter(),bindProgress:fn=>{getter=fn;},toast};
}
const toasts=[];
export function toast({icon,title,sub}) {
 if(!globalThis.document?.body)return ()=>{};
 const n=document.createElement('aside');n.className='shuttle-kit shuttle-toast';n.setAttribute('role','status');
 if(icon?.nodeType)n.append(icon);
 const text=document.createElement('div'),a=document.createElement('strong'),b=document.createElement('span');setUiText(a,title);if(sub)setUiText(b,sub);text.append(a,b);n.append(text);document.body.append(n);toasts.push(n);
 while(toasts.length>2)toasts.shift().remove();toasts.forEach((t,i)=>t.style.setProperty('--toast-index',i));
 const timer=setTimeout(remove,3200);function remove(){clearTimeout(timer);n.remove();const i=toasts.indexOf(n);if(i>=0)toasts.splice(i,1);}return remove;
}
export const registry=createRegistry();
export const events=registry.events;
export const registerTab=spec=>registry.registerTab(spec);
export const registerHeaderAction=spec=>registry.registerHeaderAction(spec);
export const registerResultSlot=fn=>registry.registerResultSlot(fn);
export const registerPlayMode=(mode,spec)=>registry.registerPlayMode(mode,spec);
export const registerSkinProvider=fn=>registry.registerSkinProvider(fn);
export const getProgress=()=>registry.getProgress();
