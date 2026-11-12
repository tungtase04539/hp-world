import {ruleFunction,ruleError} from '../econ.js';
import {validateSoEntry,soProgress} from '../so.js';
import {soRewards} from './rewards.js';
import {resolveSoPlace} from './places.js';
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
const time=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const exact=(o,required,optional=[])=>plain(o)&&required.every(k=>Object.hasOwn(o,k))&&Object.keys(o).every(k=>required.includes(k)||optional.includes(k));
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
const sorted=a=>unique(a)&&a.every((v,i)=>typeof v==='string'&&(i===0||a[i-1]<v));
const eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(plain(v))return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));return v;}
function safeJson(value,budget){
 const seen=new Set();let nodes=0;
 function walk(v,depth){
  if(++nodes>budget||depth>32)return false;
  if(v===null||typeof v==='boolean')return true;if(typeof v==='number')return Number.isFinite(v);if(typeof v==='string')return v.length<=budget;
  if(!v||typeof v!=='object'||seen.has(v))return false;seen.add(v);
  if(!plain(v)&&(!Array.isArray(v)||Object.getPrototypeOf(v)!==Array.prototype))return false;
  if(Reflect.ownKeys(v).some(k=>typeof k!=='string'||['__proto__','prototype','constructor'].includes(k)))return false;
  const d=Object.getOwnPropertyDescriptors(v);
  if(Object.entries(d).some(([k,p])=>!Object.hasOwn(p,'value')||(!p.enumerable&&!(Array.isArray(v)&&k==='length'))))return false;
  if(Array.isArray(v)&&(Object.keys(v).length!==v.length||Object.keys(v).some((k,i)=>k!==String(i))))return false;
  for(const [k,p]of Object.entries(d))if(k!=='length'||!Array.isArray(v))if(!walk(p.value,depth+1))return false;
  seen.delete(v);return true;
 }
 return walk(value,0);
}
const bytes=v=>new TextEncoder().encode(JSON.stringify(v)).length;
function context(c){const r=c?.pages?.layout?.rules?.api;return plain(c?.byId)&&Array.isArray(c.rows)&&r&&['metadataMaxBytes','maxImportIds','albumCapacity','imageMaxBytes','tileMaxBytes','imageLongEdge','tileWidth','tileHeight','bodyMaxBytes'].every(k=>positive(r[k]))&&Array.isArray(r.weatherStates)?r:null;}
const member=(c,id)=>typeof id==='string'&&Object.hasOwn(c.byId,id);
const landmark=(c,id)=>id===null||typeof id==='string'&&Object.values(c.places).some(p=>p.kind==='landmark'&&p.ref===id);
function weather(v,r){return exact(v,['state','precipitation'])&&r.weatherStates.includes(v.state)&&Number.isFinite(v.precipitation)&&v.precipitation>=0&&v.precipitation<=1;}
function shot(v,c){
 if(!exact(v,['capturedAtMs','width','height','position','camera','landmarkId','tags'])||!time(v.capturedAtMs)||!positive(v.width)||!positive(v.height)||!landmark(c,v.landmarkId)||!unique(v.tags)||v.tags.some(t=>typeof t!=='string')||!exact(v.position,['x','y','z'])||!Object.values(v.position).every(Number.isFinite)||!exact(v.camera,['x','y','z','qx','qy','qz','qw','fov'])||!Object.values(v.camera).every(Number.isFinite))return false;
 const cam=v.camera;return cam.fov>0&&cam.fov<180&&Number.isFinite(Math.hypot(cam.qx,cam.qy,cam.qz,cam.qw))&&Math.hypot(cam.qx,cam.qy,cam.qz,cam.qw)>0;
}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decodeBase64(s,maxBytes){
 if(typeof s!=='string'||s.length===0||s.length>4*Math.ceil(maxBytes/3)||s.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))return null;
 const padding=s.endsWith('==')?2:s.endsWith('=')?1:0,length=s.length/4*3-padding;if(length>maxBytes)return null;
 if(padding===2&&(alphabet.indexOf(s.at(-3))&15)!==0||padding===1&&(alphabet.indexOf(s.at(-2))&3)!==0)return null;
 const out=new Uint8Array(length);let at=0;
 for(let i=0;i<s.length;i+=4){const n=(alphabet.indexOf(s[i])<<18)|(alphabet.indexOf(s[i+1])<<12)|((s[i+2]==='='?0:alphabet.indexOf(s[i+2]))<<6)|(s[i+3]==='='?0:alphabet.indexOf(s[i+3]));if(at<length)out[at++]=n>>16&255;if(at<length)out[at++]=n>>8&255;if(at<length)out[at++]=n&255;}
 return out;
}
/** Structural JPEG validation: bounded decode, markers/SOF/SOS/entropy bounds, exact EOI. */
function jpeg(s,maxBytes,dimensions){
 const b=decodeBase64(s,maxBytes);if(!b||b.length<4||b[0]!==255||b[1]!==216)return false;let i=2,frame=null,scan=false;
 const u16=p=>(b[p]<<8)|b[p+1];
 while(i<b.length){
  if(b[i++]!==255)return false;while(b[i]===255)i++;if(i>=b.length)return false;const marker=b[i++];
  if(marker===217)return i===b.length&&frame!==null&&scan;
  if(marker===0||marker===216||marker>=208&&marker<=215||marker===1)return false;
  if(i+2>b.length)return false;const len=u16(i);if(len<2||i+len>b.length)return false;
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
   if(frame||len<11)return false;const h=u16(i+3),w=u16(i+5),components=b[i+7];if(!positive(h)||!positive(w)||components<1||components>4||len!==8+3*components||!dimensions(w,h))return false;frame={w,h,components};
  }
  if(marker===218){
   if(!frame||len<6||b[i+2]<1||b[i+2]>frame.components||len!==6+2*b[i+2])return false;i+=len;const start=i;
   while(i<b.length){if(b[i]!==255){i++;continue;}let j=i+1;while(b[j]===255)j++;if(j>=b.length)return false;if(b[j]===0||b[j]>=208&&b[j]<=215){i=j+1;continue;}break;}
   if(i===start)return false;scan=true;continue;
  }
  i+=len;
 }
 return false;
}
/** catalog is an optional third parsed context; required membership/policy validation fails closed without it. */
export const validateSoRequest = ruleFunction((action,body,catalog)=>{
 const r=context(catalog);if(!r)return ruleError('invalid_so_context');
 const shapes={import:['action','requestId','ids'],visit:['action','requestId','entryId'],mission:['action','requestId','missionId','photoId','shot'],tell:['action','requestId','entryId','enabled'],albumPost:['requestId','photoId','shot','image','tile'],albumDelete:['requestId']};
 if(!Object.hasOwn(shapes,action))return ruleError('invalid_so_action');
 if(!safeJson(body,r.bodyMaxBytes)||!exact(body,shapes[action])||!uuid(body.requestId)||Object.hasOwn(body,'action')&&body.action!==action)return ruleError('invalid_so_request');
 if(bytes(body)>r.bodyMaxBytes)return ruleError('so_body_too_large');
 const metadata=action==='albumPost'?{...body,image:'',tile:''}:body;if(bytes(metadata)>r.metadataMaxBytes)return ruleError('so_metadata_too_large');
 if(action==='import'&&(!Array.isArray(body.ids)||body.ids.length>r.maxImportIds||body.ids.some(id=>!member(catalog,id))))return ruleError('invalid_so_request');
 if(action==='visit'){const p=resolveSoPlace(catalog,body.entryId);if(!member(catalog,body.entryId)||!p||p.waiting)return ruleError('invalid_so_request');}
 if(action==='tell'&&(!member(catalog,body.entryId)||catalog.byId[body.entryId].page!=='stories'||catalog.byId[body.entryId].legacySource==='titles'||typeof body.enabled!=='boolean'))return ruleError('invalid_so_request');
 if(action==='mission'&&(!member(catalog,body.missionId)||catalog.byId[body.missionId].kind!=='mission'||!uuid(body.photoId)||!shot(body.shot,catalog)))return ruleError('invalid_so_request');
 if(action==='albumPost'){
  if(!uuid(body.photoId)||!shot(body.shot,catalog))return ruleError('invalid_so_request');
  if(!jpeg(body.image,r.imageMaxBytes,(w,h)=>Math.max(w,h)<=r.imageLongEdge)||!jpeg(body.tile,r.tileMaxBytes,(w,h)=>w===r.tileWidth&&h===r.tileHeight))return ruleError('invalid_so_image');
 }
 return true;
});
function entry(e,id,c){
 if(!member(c,id)||!exact(e,['id','page','state','seenAt',...(e?.state==='confirmed'?['confirmedAt']:[])],['stamps'])||e.id!==id||validateSoEntry(e)!==true)return false;
 if(e.stamps!==undefined&&(!plain(e.stamps)||Object.keys(e.stamps).some(k=>!['tim','nem','hoc'].includes(k))||!Object.values(e.stamps).every(time)))return false;
 return true;
}
function evidence(e,entries,c,r){
 if(!exact(e,['fishMaxG','missions'])||!plain(e.fishMaxG)||!plain(e.missions))return false;
 const confirmed=id=>member(c,id)&&entries[id]?.state==='confirmed';
 for(const [id,g]of Object.entries(e.fishMaxG))if(!confirmed(id)||c.byId[id].page!=='ca'||!positive(g))return false;
 for(const [id,v]of Object.entries(e.missions))if(!confirmed(id)||c.byId[id].kind!=='mission'||!exact(v,['photoId','confirmedAtMs','hour','weather'])||!uuid(v.photoId)||!time(v.confirmedAtMs)||!Number.isFinite(v.hour)||v.hour<0||v.hour>=24||!weather(v.weather,r))return false;
 return true;
}
function state(v,c,r){
 if(!exact(v,['entries','progress','rewards','toldStories','evidence'])||!plain(v.entries)||Object.entries(v.entries).some(([id,e])=>!entry(e,id,c))||!evidence(v.evidence,v.entries,c,r)||!sorted(v.toldStories)||v.toldStories.some(id=>!member(c,id)||c.byId[id].page!=='stories'||c.byId[id].legacySource==='titles'||v.entries[id]?.state!=='confirmed'))return false;
 return eq(v.progress,soProgress({entries:v.entries},c))&&eq(v.rewards,soRewards(v.progress,{entries:v.entries,evidence:v.evidence},c));
}
function photo(v,c,r){
 return exact(v,['id','capturedAtMs','hour','weather','landmarkId','missionId','frameId'])&&uuid(v.id)&&time(v.capturedAtMs)&&Number.isFinite(v.hour)&&v.hour>=0&&v.hour<24&&weather(v.weather,r)&&landmark(c,v.landmarkId)&&(v.missionId===null||member(c,v.missionId)&&c.byId[v.missionId].kind==='mission')&&v.frameId===(v.missionId===null?'polaroid':'tem');
}
function verdict(v){
 const order=['inFrame','size','level','hour','weather','distance'];if(!exact(v,['pass','checks','reasons'])||!exact(v.checks,order)||typeof v.pass!=='boolean'||Object.values(v.checks).some(b=>typeof b!=='boolean')||!Array.isArray(v.reasons)||v.reasons.length>2)return false;
 const failed=order.filter(k=>!v.checks[k]);return v.pass===(failed.length===0)&&v.reasons.length===Math.min(2,failed.length)&&v.reasons.every((r,i)=>exact(r,['code','vi','en'])&&r.code===failed[i]&&typeof r.vi==='string'&&r.vi.length>0&&typeof r.en==='string'&&r.en.length>0);
}
export const validateSoResponse = ruleFunction((kind,value,catalog)=>{
 const r=context(catalog);if(!r)return ruleError('invalid_so_context');if(!['state','mission','albumList','albumPost','albumDelete'].includes(kind))return ruleError('invalid_so_response_kind');
 if(!safeJson(value,r.bodyMaxBytes*4))return ruleError('invalid_so_response');let ok=false;
 if(kind==='state')ok=state(value,catalog,r);
 if(kind==='mission')ok=exact(value,['state','verdict'])&&state(value.state,catalog,r)&&verdict(value.verdict);
 if(kind==='albumList')ok=exact(value,['photos','capacity'])&&value.capacity===r.albumCapacity&&Array.isArray(value.photos)&&value.photos.length<=r.albumCapacity&&new Set(value.photos.map(p=>p?.id)).size===value.photos.length&&value.photos.every(p=>photo(p,catalog,r));
 if(kind==='albumPost')ok=exact(value,['photo'])&&photo(value.photo,catalog,r);
 if(kind==='albumDelete')ok=exact(value,['deleted'])&&uuid(value.deleted);
 return ok?true:ruleError('invalid_so_response');
});
