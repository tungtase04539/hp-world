import {greetNearby,openJobExperience,shouldShowExperienceSign,worldWaypoint} from './discover_actions.js';
import * as THREE from 'three';
import {on,addInteraction} from './gamehooks.js';
import {setExperienceSpots,openExperienceLayer,getMapInfo} from './map2/index.js';
import {openPhone,notify} from './phone/registry.js';
import {setProp,setAttr,setStyle} from './ui/hud-dom.js';

const KEY='hp3d.experience.tried.v1',SETTINGS='hp3d.experience.settings.v1',NEAR='hp3d.experience.near.v1';
let spots=[];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')||fallback;}catch{return fallback;}};
const storedTried=read(KEY,[]);
const tried=new Set(Array.isArray(storedTried)?storedTried.filter(x=>typeof x==='string').slice(0,100):[]);
const options={signs:true,toasts:true,...read(SETTINGS,{})};
export const experienceSpots=()=>spots;
export const experienceTried=()=>tried;
export function markExperience(source){const spot=spots.find(s=>s.source===source||s.id===source||s.online&&s.kind===source);if(!spot||tried.has(spot.id))return;tried.add(spot.id);try{localStorage.setItem(KEY,JSON.stringify([...tried]));}catch{}document.dispatchEvent(new CustomEvent('hp3d:experience-tried',{detail:{id:spot.id}}));}
export function experienceOptions(){return options;}
export function setExperienceOption(key,value){if(!(key in options))return;options[key]=!!value;try{localStorage.setItem(SETTINGS,JSON.stringify(options));}catch{}}
const KINDS=new Set(['cafe','chess','exercise','shuttle','fish','kite','checkin','quan','shipper','photographer','musician','guide','quancoc','shop','mall']);
const TALENTS=new Set(['trade','drive','craft','social','river','heritage','sport','arts']);
function valid(s){return s&&/^[a-z0-9-]+$/.test(s.id)&&KINDS.has(s.kind)&&Number.isFinite(s.x)&&Number.isFinite(s.z)&&Math.hypot(s.x,s.z)<4000&&['name','description','receives'].every(k=>['vi','en'].every(l=>typeof s[k]?.[l]==='string'&&s[k][l].length>5))&&Number.isInteger(s.minutes)&&s.minutes>=2&&s.minutes<=5&&TALENTS.has(s.talent)&&typeof s.source==='string'&&s.source.length>1&&typeof s.host==='string'&&s.host.length>2&&(s.online===undefined||typeof s.online==='boolean');}
export async function initDiscover(game){
 try{const r=await fetch('content/discover/spots.json');if(!r.ok)throw Error('catalog');const data=await r.json();if(!Array.isArray(data)||!data.every(valid)||new Set(data.map(s=>s.id)).size!==data.length)throw Error('schema');spots=data;}catch(e){console.warn('[discover]',e);return;}
 setExperienceSpots(spots);
 document.addEventListener('hp3d:experience-complete',e=>markExperience(e.detail?.source));
 // This event is a command from the story, not the phone's own lifecycle event.
 window.addEventListener('hp3d:phone-open',e=>{if(e.detail?.app==='map'&&e.detail?.layer==='experience')openExperienceLayer();});
 const overlay=document.createElement('div');overlay.id='experienceSigns';overlay.className='pc-kit';document.body.append(overlay);
 const help=document.createElement('div');help.id='experienceHelp';help.className='pc-kit';help.hidden=true;document.body.append(help);let helpTimer;
 document.addEventListener('hp3d:experience-start',e=>{const s=spots.find(p=>p.source===e.detail?.source||p.id===e.detail?.source);if(!s||tried.has(s.id))return;const en=document.documentElement.lang==='en';help.textContent=(en?'Try this · ':'Thử việc này · ')+(en?s.name.en:s.name.vi)+' · '+(en?s.description.en:s.description.vi)+' '+(en?'Follow the activity controls; this is optional.':'Làm theo nút trong hoạt động nhé; bạn có thể dừng bất cứ lúc nào.');help.hidden=false;clearTimeout(helpTimer);helpTimer=setTimeout(()=>help.hidden=true,150000);});
 const coachTargets={cafe:'life.cafe.join',chess:'life.chess.join',exercise:'life.exercise.join',shuttle:'life.shuttle.join',fish:'life.fish.cast',kite:'life.kite.fly',checkin:'life.checkin',quan:'quan.open',shipper:'quest.job.shipper',photographer:'quest.job.photographer',musician:'quest.job.musician',guide:'quest.job.guide',quancoc:'quest.job.quancoc'};
 let experienceCoachTarget=null,coachTimer;
 document.addEventListener('hp3d:experience-start',e=>{const s=spots.find(p=>p.source===e.detail?.source||p.id===e.detail?.source);const target=s&&coachTargets[s.kind];if(!target||tried.has(s.id)||game.coach?.target)return;queueMicrotask(()=>{if(game.coach?.target)return;experienceCoachTarget=target;game.coach?.point(target,{text:document.documentElement.lang==='en'?'Use this control to try the activity.':'Bấm nút này để thử hoạt động nhé.',pulse:true});clearTimeout(coachTimer);coachTimer=setTimeout(()=>{if(game.coach?.target===target)game.coach.clear();experienceCoachTarget=null;},150000);});});
 document.addEventListener('hp3d:experience-tried',()=>{help.hidden=true;clearTimeout(helpTimer);});
 document.addEventListener('hp3d:experience-tried',()=>{if(experienceCoachTarget&&game.coach?.target===experienceCoachTarget)game.coach.clear();experienceCoachTarget=null;clearTimeout(coachTimer);});
 const budget=1;
 const waypoint=document.createElement('button');waypoint.type='button';waypoint.className='experienceSign trackedWaypoint';waypoint.hidden=true;waypoint.onclick=()=>openPhone('maps');overlay.append(waypoint);
 const labels=spots.map(s=>{const b=document.createElement('button');b.type='button';b.className='experienceSign';b.textContent=document.documentElement.lang==='en'?s.name.en:s.name.vi;b.onclick=()=>{openExperienceLayer();};overlay.append(b);return {s,b};});
 const nearestLabels=labels.slice();let sortX=0,sortZ=0;
 const byDistance=(a,b)=>Math.hypot(a.s.x-sortX,a.s.z-sortZ)-Math.hypot(b.s.x-sortX,b.s.z-sortZ);
 // One texture and one instanced draw call for every visible world icon.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ink=canvas.getContext('2d');ink.fillStyle='#092a2e';ink.beginPath();ink.arc(32,32,24,0,Math.PI*2);ink.fill();ink.strokeStyle='#ffd178';ink.lineWidth=2;ink.stroke();ink.fillStyle='#ffd178';ink.font='bold 32px sans-serif';ink.textAlign='center';ink.textBaseline='middle';ink.fillText('✳',32,33);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const geometry=new THREE.PlaneGeometry(1,1);const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,toneMapped:false});const icons=new THREE.InstancedMesh(geometry,material,budget);icons.count=0;icons.frustumCulled=false;icons.renderOrder=1000;game.scene.add(icons);const dummy=new THREE.Object3D(),fade=new THREE.Color();window.addEventListener('pagehide',()=>{game.scene.remove(icons);icons.dispose();geometry.dispose();material.dispose();texture.dispose();},{once:true});
 const projected=new THREE.Vector3();let last=0;const nearState=read(NEAR,{});let lastToast=Number(nearState.at)||0;const greeted=new Set(Array.isArray(nearState.ids)?nearState.ids:[]);
 const positionLabel=(b,target)=>{
  projected.set(target.x,game.surfaceY(target.x,target.z)+4,target.z).project(game.camera);
  setProp(b,'hidden',projected.z<0||projected.z>1||Math.abs(projected.x)>1||Math.abs(projected.y)>1);
  // Keep the existing bottom-centre anchor; move the projected point without
  // invalidating layout. This producer already runs at 4 Hz.
  if(!b.hidden){
   setStyle(b,'left','0px');setStyle(b,'top','0px');
   setStyle(b,'transform',`translate(${((projected.x+1)*innerWidth/2).toFixed(2)}px, ${((1-projected.y)*innerHeight/2).toFixed(2)}px) translate(-50%, -100%)`);
  }
  return !b.hidden;
 };
 on('frame',()=>{
  const now=performance.now();if(now-last<250)return;last=now;
  const p=game.pState.pos;if(!p)return;
  const target=worldWaypoint(getMapInfo().destination,game.hudObjectiveTarget);
  const blocked=document.getElementById('phone')?.hidden===false||game.interior?.active||game.home?.active;
  let shown=0;
  if(target){
   setAttr(waypoint,'data-target-x',String(target.x));setAttr(waypoint,'data-target-z',String(target.z));
   const label='↑ '+target.label;if(waypoint.textContent!==label)waypoint.textContent=label;
   if(blocked)setProp(waypoint,'hidden',true);
   else if(positionLabel(waypoint,target)){
    const distance=Math.hypot(p.x-target.x,p.z-target.z);
    dummy.position.set(target.x,game.surfaceY(target.x,target.z)+4,target.z);dummy.quaternion.copy(game.camera.quaternion);dummy.scale.setScalar(Math.min(1.2,.35+distance*.008));dummy.updateMatrix();icons.setMatrixAt(0,dummy.matrix);fade.setScalar(1);icons.setColorAt(0,fade);shown=1;
   }
  }else{setProp(waypoint,'hidden',true);if(waypoint.hasAttribute('data-target-x'))waypoint.removeAttribute('data-target-x');if(waypoint.hasAttribute('data-target-z'))waypoint.removeAttribute('data-target-z');}
  sortX=p.x;sortZ=p.z;nearestLabels.sort(byDistance);let localShown=0;
  for(const {s,b} of nearestLabels){
   const distance=Math.hypot(p.x-s.x,p.z-s.z);
   greetNearby({s,distance,greeted,enabled:options.toasts,now:Date.now(),lastToast,send:()=>notify({app:'maps',title:document.documentElement.lang==='en'?`Nearby: ${s.name.en}`:`Gần đây có ${s.name.vi}`,action:openExperienceLayer}),save:stamp=>{lastToast=stamp;try{localStorage.setItem(NEAR,JSON.stringify({ids:[...greeted],at:lastToast}));}catch{}}});
   if(!shouldShowExperienceSign({enabled:options.signs,hasDestination:!!target,distance,shown:localShown,phoneOpen:blocked})){setProp(b,'hidden',true);continue;}
   if(positionLabel(b,s))localShown++;
  }
  icons.count=shown;icons.visible=shown>0;if(shown){icons.instanceMatrix.needsUpdate=true;if(icons.instanceColor)icons.instanceColor.needsUpdate=true;}
 });
 // Life and Leisure already own their E interactions; this adds a direct prompt for the
 // other activities without changing their action handlers or reward rules.
 addInteraction(p=>spots.filter(s=>!['cafe','chess','exercise','shuttle','fish','kite','checkin','shop','mall'].includes(s.kind)&&(!s.online||game.net?.online)&&Math.hypot(p.x-s.x,p.z-s.z)<4).map(s=>({kind:'experience',d:Math.max(0,Math.hypot(p.x-s.x,p.z-s.z)-.1),label:`<b>E</b> — ${document.documentElement.lang==='en'?'Try this':'Thử việc này'}: ${document.documentElement.lang==='en'?s.name.en:s.name.vi}`,run(){document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:s.source}}));if(s.kind==='quan')openPhone('quan');else openJobExperience(document,()=>game.ui.toast(document.documentElement.lang==='en'?'Jobs temporarily unavailable. Please try again.':'Ngh? ?ang t?m ngh?, b?n th? l?i nh?.'));}})));
 game.experience={spots,tried,mark:markExperience,options,icons};
}
