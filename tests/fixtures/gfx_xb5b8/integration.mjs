import {producerState} from '../gfx_xb5b6/scene.mjs';
import {placeStreet} from '../../../js/gfx/street/place.js';
import {dressingCosts} from '../../../js/gfx/street/cull.js';

export function input(){
 const I=producerState().input;
 // The renderer fixture concatenates independent producer scenes. Its original
 // callback closes over only the tea side; make the combined fixture's spatial
 // lookup cover the same complete canonical side set as production input.js.
 return {...I,nearSides(x,z,r=0){return I.sides.filter(S=>{
  const along=(x-S.ax)*S.ux+(z-S.az)*S.uz,lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;
  return along>=-r&&along<=S.L+r&&lat>=-r&&lat<=S.xs.fac+r;
 });}};
}
export const collections=['items','wires','facades','signs','seats','bikes','bikeRows','decals'];
export function stream(plan){return Object.fromEntries(collections.map(k=>[k,plan[k]]));}
export function shuffledInput(){
 const I=input();
 return {...I,sides:[...I.sides].reverse(),bays:[...I.bays].reverse(),frontages:[...I.frontages].reverse()};
}
// Only the emission is sharded. Every worker plans against the same full T3
// occupancy, including parents in neighbouring cells; no window is a new city.
export function shard(cells){
 const plan=placeStreet(input(),{cells:null});
 const globalIds=[...new Set(collections.filter(k=>k!=='signs').flatMap(k=>plan[k].map(r=>r.id)))].sort();
 const part=Object.fromEntries(collections.map(k=>[k,plan[k].filter(r=>cells.includes(r.cell??Math.floor(r.x/300)+':'+Math.floor(r.z/300)))]));
 part.canonicalSeq=Object.fromEntries(collections.filter(k=>k!=='signs').flatMap(k=>part[k].map(r=>[r.id,globalIds.indexOf(r.id)])));return part;
}
export function controlFactory(){
 const instances=[];
 const factory=plan=>{
  let resolve,reject,closed=false;
  const ready=new Promise((yes,no)=>{resolve=yes;reject=no;});ready.catch(()=>{});
  const api={plan,ready,meshes:[],updates:0,disposeCalls:0,failUpdate:false,resolve,reject,
   update(){api.updates++;if(api.failUpdate)throw Error('injected view failure');},
   frameStats:()=>({ready:!closed,complete:false,resources:{canvases:0,textureBytes:0},calls:0,submittedTriangles:0}),
   dispose(){if(!closed){api.disposeCalls++;closed=true;}}};
  instances.push(api);return api;
 };
 return {factory,instances};
}
export function budgetFixture({count=1,omit=false}={}){
 const expectedCells=['0:0','1:0'],plans={};
 for(const [i,id]of expectedCells.entries()){
  const x=i*300+140;
  plans[id]={profile:'T1',input:{sides:[],bays:[]},items:Array.from({length:count},(_,j)=>({id:id+'/bin/'+j,item:'bin_120',pass:4,kind:'clutter',bucket:'clutter',cell:id,
   pose:{x:x+j*.02,y:2,z:140,yaw:0},scale:[1,1,1]})),wires:[],facades:[],signs:[],seats:[],bikes:[],bikeRows:[],decals:[],bikeLods:{near:[],mid:[]}};
 }
 if(omit)delete plans['1:0'];
 const sample=cost=>({n:1,callsP95:{main:cost.street.calls,total:cost.street.calls+cost.street.shadowCalls},
  trisP95:{total:cost.street.submittedTriangles+cost.street.shadowSubmittedTriangles},gfx2TexMiB:0,programsBase:0,programs:1});
 return {expectedCells,goldenScenes:[],plans,planForCell:(id,p)=>p==='T1'?plans[id]:null,
  worldSample:(id,p,view)=>sample(dressingCosts(plans[id],view)),sample};
}
