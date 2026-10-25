import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LIFE_POINTS} from '../js/shared/life.js';
import {FISHING_SPOTS,KITE_FIELDS,CHECKINS} from '../js/shared/life2.js';
import {QUAN_ZONE} from '../js/shared/quan.js';
import {JOB_IDS,jobAvailable} from '../js/shared/jobs3.js';
import {landAt,isWater,ROADS_DT} from '../js/terrain.js';
import {LM} from '../js/mapdata.js';
import {interiorPlaces} from '../js/shared/interior.js';

const spots=JSON.parse(readFileSync(new URL('../content/discover/spots.json',import.meta.url),'utf8'));
const schema=JSON.parse(readFileSync(new URL('../content/discover/spots.schema.json',import.meta.url),'utf8'));
const npcs=JSON.parse(readFileSync(new URL('../content/dot3q/npcs.json',import.meta.url),'utf8')).npcs;
const names=new Set(),sources=new Map([...LIFE_POINTS,...FISHING_SPOTS.map(p=>({...p,kind:'fish'})),...KITE_FIELDS.map(p=>({...p,kind:'kite'})),...CHECKINS.map(p=>({...p,kind:'checkin'})),{...QUAN_ZONE,kind:'quan'}].map(p=>[p.id,p]));
for(const p of interiorPlaces())sources.set(p.id,p);
const landmark={station:[LM.station[0]+42,LM.station[1]+8],opera:[LM.opera[0]+40,LM.opera[1]+45],lake:[LM.lake[0],LM.lake[1]+68]};
const counts=new Map();for(const n of npcs){const anchor=landmark[n.landmarkId],i=counts.get(n.landmarkId)||0;counts.set(n.landmarkId,i+1);if(anchor)sources.set(n.id,{x:anchor[0]+6+i*12,z:anchor[1]+4,kind:'job-host'});}
sources.set('guide',{x:10,z:14,kind:'job-host'});
const kinds=new Set(['cafe','chess','exercise','shuttle','fish','kite','checkin','quan','shop','mall',...JOB_IDS]);
function distanceRoad(p){let best=Infinity;for(const road of ROADS_DT){const pts=road.pts;for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(p.x-ax-t*dx,p.z-az-t*dz));}}return best;}
test('reviewed experiences use real activity anchors on reachable land',()=>{
 assert.ok(spots.length>=12);
 for(const s of spots){for(const key of schema.items.required)assert.ok(Object.hasOwn(s,key),s.id+' missing '+key);for(const key of Object.keys(s))assert.ok(Object.hasOwn(schema.items.properties,key),s.id+' unexpected '+key);assert.match(s.id,new RegExp(schema.items.properties.id.pattern));assert.ok(!names.has(s.id));names.add(s.id);assert.ok(kinds.has(s.kind)&&schema.items.properties.kind.enum.includes(s.kind),s.id);for(const key of ['name','description','receives'])for(const lang of schema.$defs.translated.required)assert.ok(typeof s[key]?.[lang]==='string'&&s[key][lang].length>=schema.$defs.translated.properties[lang].minLength,s.id+' '+key+' '+lang);assert.ok(Number.isInteger(s.minutes)&&s.minutes>=schema.items.properties.minutes.minimum&&s.minutes<=schema.items.properties.minutes.maximum,s.id);assert.ok(schema.items.properties.talent.enum.includes(s.talent));const source=sources.get(s.source);assert.ok(source,s.id+' missing activity');assert.equal(source.kind,JOB_IDS.includes(s.kind)?'job-host':s.kind,s.id+' wrong activity');assert.ok(Math.hypot(s.x-source.x,s.z-source.z)<.02,s.id+' wrong position');assert.ok(landAt(s.x,s.z)>.99&&!isWater(s.x,s.z),s.id+' water');assert.ok(distanceRoad(s)<100,s.id+' unreachable');if(JOB_IDS.includes(s.kind))assert.ok(jobAvailable(s.kind),s.id+' unavailable job');}
 for(const kind of kinds)if(!['xeom','taxi','fisher'].includes(kind))assert.ok(spots.some(s=>s.kind===kind),kind+' missing');
 for(const talent of ['trade','drive','craft','social','river','heritage','sport','arts'])assert.ok(spots.some(s=>s.talent===talent),talent+' missing');
});
