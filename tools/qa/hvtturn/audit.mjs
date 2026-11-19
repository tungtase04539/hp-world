// HVTTURN2: production movement/vehicle functions; no synthetic motion policy.
await import('../../../tests/net/register.mjs');
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {ROOT,production,read} from '../centralstrip/fixture.mjs';
export async function prepare(){
 const T=await production('lib/three.module.js');
 const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');MeshoptDecoder.useWorkers=()=>{};
 globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
 const wm=await import(pathToFileURL(ROOT+'/js/world.js').href+'?centralstrip-world');
 const {playerVolumeIndex}=await production('js/footprints.js');
 const world={decks:wm.DECKS,resolveCollisions(){}};world.landmarkCollision=playerVolumeIndex(world);
 const source=read('js/main.js'),state={pos:new T.Vector3(),yaw:0,vy:0,onGround:true,mounted:null};
 const resolve=Function('world','groundHeight','pushOutNPCs','_trafficRef',source.slice(source.indexOf('const onHighDeck ='),source.indexOf('let _vehRefY ='))+';return resolveAll;')(world,wm.groundHeight,()=>{},null);
 const input={forward:1,right:0,run:true},cam={yaw:0},player={group:new T.Group(),animate(){}};
 const movement=source.slice(source.indexOf('function tryMove('),source.indexOf('// ============ Lên / xuống phương tiện'));
 const foot=Function('world','surfaceY','pState','WORLD_BOUNDS','input','cam','player','resolveAll','_fwd','_rgt','wrapPI','consumeJump','audio','WALK','RUN','GRAV','JUMP',movement+';return {tryMove,updatePlayerOnFoot};')(world,wm.surfaceY,state,wm.WORLD_BOUNDS,input,cam,player,resolve,new T.Vector3(),new T.Vector3(),a=>Math.atan2(Math.sin(a),Math.cos(a)),()=>false,{event(){}},3,7,26,6.5);
 const {createVehicles}=await production('js/vehicles.js');const {createFeel}=await production('js/vehfeel.js');let v;
 const vehicles=createVehicles(new T.Scene(),(x,z)=>wm.surfaceY(x,z,v?.pos.y??20),wm.groundHeightNoDeck,[],resolve,{moveBlock:(...p)=>world.decks.crossesParapet(...p)});
 const pool={};for(const kind of ['motorbike','car'])pool[kind]=vehicles.spawn(kind,0,0,0);
 const plan=world.decks.hvtEnd;
 function start(kind,x,z,heading,speed,jump=0){
  const y=world.decks.topAt(x,z);state.pos.set(x,y+jump,z);state.vy=0;state.onGround=!jump;
  if(kind==='foot'){v=null;cam.yaw=heading-Math.PI;input.run=speed>3;input.forward=speed/(input.run?7:3);}
  else {v=pool[kind];v.pos.set(x,y+jump,z);v.heading=heading;v.vel=speed;v.mounted=true;v.feel=createFeel(kind==='motorbike'?'moto':'car');}
  return v?.pos??state.pos;
 }
 const step=(kind,dt,speed,steer=0)=>kind==='foot'?foot.updatePlayerOnFoot(dt,0):vehicles.update(v,dt,Math.sign(speed),steer,0);
 const retreat=(kind,speed,fps)=>{if(kind==='foot')input.forward=-input.forward;else v.vel=speed>=0?-v.rev:3;for(let i=0;i<fps;i++)step(kind,1/fps,speed>=0?-1:1);};
 return {T,world,wm,plan,state,foot,pool,start,step,retreat};
}
export async function sweep({dense=false}={}){
 const f=await prepare(),{plan,world}=f,rows=[],summary={trajectories:0,steps:0,exits:0,below:0,median:0,stuck:0,retreats:0,byKind:{}};
 // Entire median, and 300 m before the opening on both carriageways.
 const zs=[];for(let z=plan.barrier+2;z<=-970;z+=dense?3:12)zs.push(z);
 for(const z of zs){const s=plan.section(z);for(const kind of ['foot','motorbike','car']){
 const r=kind==='foot'?.45:kind==='car'?2.35:.8;
 const xs=[s.left+r+.5,s.west,s.west+plan.west.w/2-r-.5,s.east-plan.east.w/2+r+.5,s.east,s.right-r-.5];
 if(z<plan.south-(kind==='car'?3:1.4))xs.push((s.west+s.east)/2);
 for(const x of xs)for(const fps of [60,20])for(const speed of (kind==='foot'?[3,7]:kind==='car'?[-3,3,8,13.89]:[-2.2,3,7,11.11]))for(let a=0;a<16;a+=dense?1:2){
 const heading=a*Math.PI/8,p=f.start(kind,x,z,heading,speed),start={x:p.x,y:p.y,z:p.z};let fail=null;
 if(!Number.isFinite(p.y))continue;
 for(let i=0;i<Math.ceil(.8*fps);i++){
 f.step(kind,1/fps,speed);summary.steps++;
 const q=plan.section(p.z),on=world.decks.yAt(p.x,p.z,start.y);
 if(p.z<plan.barrier-.1||p.x<q.left-.2||p.x>q.right+.2){fail='exit';break;}
 if(p.y<q.y-.4||!Number.isFinite(on)){fail='below';break;}
 if(p.z>plan.south+.3&&p.x>q.west+plan.west.w/2+.16&&p.x<q.east-plan.east.w/2-.16){fail='median';break;}
 }
 if(!fail&&Math.hypot(p.x-start.x,p.z-start.z)<Math.abs(speed)*.8*.7){const end={x:p.x,z:p.z};f.retreat(kind,speed,fps);summary.retreats++;if(Math.hypot(p.x-end.x,p.z-end.z)<.08)fail='stuck';}
 summary.trajectories++;summary.byKind[kind]=(summary.byKind[kind]??0)+1;
 if(fail){summary[fail==='exit'?'exits':fail]++;rows.push({kind,fps,speed,heading,start,end:{x:p.x,y:p.y,z:p.z},fail});}
 }
 }}
 return {summary,failures:rows,plan:{south:plan.south,north:plan.north,barrier:plan.barrier,sections:zs.map(z=>({z,...plan.section(z)}))}};
}
export function sketch(result){
 const sx=x=>60+(x+105)*8,sz=z=>50+(z+1590)*1.08;
 const points=result.plan.sections,poly=[...points.map(s=>`${sx(s.left)},${sz(s.z)}`),...points.slice().reverse().map(s=>`${sx(s.right)},${sz(s.z)}`)].join(' ');
 const median=points.filter(s=>s.z>result.plan.south),medianPoly=[...median.map(s=>`${sx(s.gapLeft)},${sz(s.z)}`),...median.slice().reverse().map(s=>`${sx(s.gapRight)},${sz(s.z)}`)].join(' ');
 const n=result.summary;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><rect width="900" height="900" fill="#eef3f5"/><g font-family="sans-serif" fill="#26384c"><text x="24" y="28" font-size="20">HVTTURN2 — escape map / bản đồ điểm mất mặt cầu</text><polygon points="${poly}" fill="#b5bec6" stroke="#26384c"/><polygon points="${medianPoly}" fill="#697783"/><line x1="370" x2="590" y1="${sz(result.plan.barrier)}" y2="${sz(result.plan.barrier)}" stroke="#ab301d" stroke-width="5"/><text x="600" y="${sz(result.plan.barrier)+5}">End barrier · z=${result.plan.barrier}</text><text x="600" y="${sz(result.plan.south)}">Median cap · z=${result.plan.south}</text><text x="600" y="${sz(-1236)}">300 m approach</text><text x="30" y="800">Red = first unsafe pose; full trajectories and headings are in the accompanying JSON.</text><text x="30" y="830">${n.trajectories} trajectories · ${n.steps} steps · ${n.retreats??0} reverse/retreat checks</text><text x="30" y="858">Exits: ${n.exits} · Below deck: ${n.below} · Median: ${n.median} · Stuck: ${n.stuck}</text></g>${result.failures.map(r=>`<circle cx="${sx(r.end.x)}" cy="${sz(r.end.z)}" r="2" fill="#e72427" opacity=".5"/>`).join('')}</svg>`;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const result=await sweep({dense:process.argv.includes('--dense')}),out=process.argv[process.argv.indexOf('--out')+1];fs.writeFileSync(out+'.json',JSON.stringify(result,null,2));fs.writeFileSync(out+'.svg',sketch(result));console.log('HVTTURN2_SWEEP '+JSON.stringify(result.summary));process.exit(0);}
