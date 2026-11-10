// Metre-scale, original geometry. The oracle digest is recorded on the supplied
// pristine base; there is no clock, renderer or admission-threshold substitute.
export function envelope({angle=0,tx=0,tz=0,canopy=false,poles=[],trees=[],obstHit=()=>false}={}){
 const c=Math.cos(angle),s=Math.sin(angle),point=(t,l)=>({x:tx+c*t-s*l,z:tz+s*t+c*l});
 const S={id:'repro',ax:tx,az:tz,ux:c,uz:s,nx:-s,nz:c,L:100,n:34,off:0,c:'p',
  xs:{curb:5,fac:20},walkWidth:0,ok:Array(34).fill(1),occ:Array(34).fill(0)};
 const body={min:[-4,0,-2],max:[4,2,2]},top={min:[-5,2.6,-3],max:[5,3,3]};
 const row={pass:4,pose:{...point(14,10),y:0,yaw:-angle},body,...(canopy?{canopyBounds:top}:{})};
 const input={CELL:3,poleI:[],poleLampI:[],trafoI:[],treeAnchors:[],onCarriage:()=>false,obstHit};
 for(const {t,l,kind=0,ownSide=false,bucket='poleI'} of poles)input[bucket].push({...point(t,l),kind,...(ownSide?{S}: {})});
 input.treeAnchors=trees.map(([t,l])=>point(t,l));
 return {state:{input,hour:10},group:{id:'envelope',S,rows:[row]},body,canopy:canopy?top:null};
}

export function oracleCases(){
 const out=[];
 for(const angle of [0,.37,Math.PI/4,Math.PI/2,-.73])for(const [tx,tz] of [[0,0],[1345.13,-875.27]]){
  const base={angle,tx,tz};
  for(const extra of [
   {},{poles:[{t:18,l:12}]},{poles:[{t:19.1,l:12,kind:2,ownSide:true}]},
   {poles:[{t:19.1,l:12,kind:2,bucket:'trafoI'}]},
   {canopy:true,poles:[{t:9,l:13,bucket:'poleLampI'}]},
   {trees:[[18,12]]},{canopy:true,trees:[[9,13]]},
   {poles:[{t:10-.22-1e-7,l:8}]},{poles:[{t:10-.22-1e-7+1e-12,l:8}]},
   {poles:[{t:10-.22-1e-7-1e-12,l:8}]},
   {poles:[{t:18,l:12}],obstHit:()=>true},
  ])out.push(envelope({...base,...extra}));
 }
 return out;
}
