// Self-made synthetic walls, slots and road facts. No generated-world data is copied.
export function sceneInput({hour=12,density=-1,use='moto',shop='sua_xe',count=4,width=120,cls='t',overlays=[],sidewalk=10,sharedSlot=false,...extra}={}){
 const sides=[],facades=[];
 for(let i=0;i<count;i++){
  const x=40+300*i,id=`${100+i}:0:-1`,n=Math.floor(width/3),fac=3+sidewalk;
  sides.push({ri:100+i,si:0,c:cls,side:-1,ax:x,az:40,ux:1,uz:0,nx:0,nz:1,L:width,n,off:0,ok:Array(n).fill(1),xs:{curb:3,hw:3,sw:sidewalk,fac,park:6},overlays});
  facades.push({id:'wall'+i,side:id,A:[x,40+fac],B:[x+width,40+fac],normal:[0,0,-1],family:'tube_house_g2',floors:2,groundUse:use,
   bays:Array.from({length:n},(_,k)=>({id:`wall${i}/b${String(k).padStart(3,'0')}`,x:x+(k+.5)*3,z:40+fac,width:3,groundUse:use,shopType:shop})),doors:[]});
 }
 if(sharedSlot)facades[0].bays.push({...facades[0].bays[86],id:'wall0/b-shared',x:300.7,width:1.4});
 return {sides,facades,hour,bikeDensity:()=>density,panoSpots:[],groundY:()=>2,inBuilding:()=>false,onCarriage:(x,z)=>z<43,nearPano:()=>false,...extra};
}
export const emptyFootprints=()=>({D:{nB:0,nV:0,vStart:new Uint32Array([0]),dead:[],edge:[]},grid:{at:()=>-1,near:()=>{}}});

// A small explicit plan for adapter-only tests. Each row has actual members.
export function visualPlan(profile='T3',types=['scooter','underbone','manual_sport','ebike','bicycle'],extras={}){
 const bikes=types.map((type,i)=>({id:'bike-'+i,pass:6,kind:'bike',bucket:'bikes_mid',count:1,rowId:'row-'+i,groupId:'row-'+i,cell:'0:0',side:'fixture',
  pose:{x:30+i*3,y:2,z:30,yaw:0},scale:[1,1,1],type,appearance:{paintSeed:i,optionSeed:17+i,helmetOnMirror:false,helmetOnSeat:false,raincoat:false,cover:false,...extras}}));
 const bikeRows=bikes.map(b=>({id:b.rowId,pass:6,kind:'bikeRow',bucket:'bikes_mid',count:0,groupId:b.rowId,cell:b.cell,side:b.side,pose:{...b.pose},scale:[1,1,1],memberIds:[b.id],memberCount:1,
  memberFootprints:[{id:b.id,polygon:[[b.pose.x-.3,29.05],[b.pose.x+.3,29.05],[b.pose.x+.3,30.95],[b.pose.x-.3,30.95]]}],bounds:[b.pose.x-.3,2,29.05,b.pose.x+.3,3.5,30.95]}));
 return {profile,bikes,bikeRows,bikeLods:{near:profile==='T0'?[]:bikes.map(b=>b.id),mid:bikes.map(b=>b.id)}};
}
