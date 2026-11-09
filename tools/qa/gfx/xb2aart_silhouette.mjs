// Deterministic CPU coverage/depth measurements; never imports a browser or Three.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const views=Object.freeze({front:[0,1,2],side:[2,1,0],top:[0,2,1]});
export const touchedFamilies=['fr_shop','fr_villa','civic','highrise_new','temple'];
export const features=[
 ...['block','avant_corps','L','T','tower_corner'].map(value=>({family:'fr_villa',param:'plan',value,off:value==='block'?'T':'block',view:value==='tower_corner'?'front':'top',massing:true})),
 ...['added_floor','tin_awning','ac_cluster','closed_balcony'].map(value=>({family:'fr_shop',param:'retrofit',value,off:'none',view:value==='closed_balcony'?'side':'front',massing:value==='added_floor'})),
 {family:'fr_shop',param:'cornerLot',value:true,off:false,view:'top',massing:true},
 {family:'civic',param:'pavilion',value:true,off:false,pin:{style:'fr'},view:'top',massing:true},
 {family:'civic',param:'cornerPavilions',value:true,off:false,pin:{style:'fr'},view:'front',massing:true},
 ...['pediment','attic_balustrade','segmental'].map(value=>({family:'civic',param:'pavilion.top',value,off:value==='pediment'?'segmental':'pediment',pin:{style:'fr',pavilion:true},view:'top',massing:true})),
 ...['bar','L','U','two_bars','T','H','two_blocks_link','courtyard'].map(value=>({family:'civic',param:'plan',value,off:value==='bar'?'U':'bar',pin:{programme:['T','H','two_blocks_link'].includes(value)?'hospital':value==='courtyard'?'office':'school'},view:'top',massing:true})),
 {family:'civic',param:'stairTower',value:true,off:false,pin:{style:'xhcn','stairTower.pos':'end'},view:'front',massing:true},
 {family:'civic',param:'stairTower',value:true,off:false,pin:{style:'xhcn','stairTower.pos':'centre'},view:'front',massing:true},
 {family:'civic',param:'roof',value:'crownHipRed',off:'flat',pin:{style:'moi'},view:'front',massing:true},
 ...['flat_parapet','frame','fins','sloped_glass','rooftop_bar'].map(value=>({family:'highrise_new',param:'crown',value,off:'none',view:'side',massing:true})),
 ...['solid','glazed','chamfer'].map(value=>({family:'highrise_new',param:'corner',value,off:value==='solid'?'chamfer':'solid',view:'front',massing:true})),
 ...['nhat','dinh','cong'].map(value=>({family:'temple',param:'plan',value,off:value==='nhat'?'dinh':'nhat',pin:{style:'dinh'},view:'top',massing:true})),
 ...['mieu','dinh','chua','modern'].map(value=>({family:'temple',param:'style',value,off:'bare',view:'top',massing:true})),
 {family:'temple',param:'bell',value:true,off:false,pin:{style:'chua'},view:'front',massing:true},
 ...[0,1,2,3].map(value=>({family:'temple',param:'stupas',value,off:value===0?1:0,pin:{style:'chua'},view:'front',massing:true})),
 ...['single','double','triple'].map(value=>({family:'temple',param:'roof',value,off:value==='single'?'double':'single',pin:{style:value==='triple'?'modern':'chua'},view:'front',massing:true})),
 ...['none','nghimon2','nghimon4','tamquan'].map(value=>({family:'temple',param:'gate',value,off:value==='none'?'nghimon2':'none',pin:{style:value==='tamquan'?'chua':'dinh'},view:'front',massing:true})),
 {family:'temple',param:'pond',value:true,off:false,pin:{style:'dinh'},view:'top',massing:true},
 {family:'temple',param:'statue',value:true,off:false,pin:{style:'modern'},view:'front',massing:true},
 {family:'temple',param:'axisSkew',value:8,off:0,pin:{style:'dinh',axisSkewOn:true},view:'top',massing:true}
];
// Derived stupa values reuse the original roof draws. The roof's flare is pinned
// independently so a tier comparison changes only the stupa, never hall roofs.
export const stupaFeatures=[
 ...[[3,.44,.76,[.4,.54]],[5,.64,.44,[.54,.72]],[7,.76,.44,[.72,.81]]].map(([tiers,value,off,range])=>
  ({family:'temple',param:'flare',value,off,range,name:'stupa tiers '+tiers,
   pin:{style:'chua',stupas:3,'roofParams.flare':.6},view:'front',massing:true})),
 ...[[4,.36,.59,[.35,.5125]],[6,.53,.36,[.5125,.5625]],[8,.59,.36,[.5625,.61]]].map(([sides,value,off,range])=>
  ({family:'temple',param:'ridgeK',value,off,range,name:'stupa plan '+sides,
   pin:{style:'chua',stupas:3},view:'front',massing:true}))
];
export async function environment(root='.'){
 root=path.resolve(root);const imp=p=>import(pathToFileURL(path.join(root,p)).href);
 const [l0,l1,l2,a,fixtures,data,g,core]=await Promise.all([
  imp('js/gfx/kits/lod0.js'),imp('js/gfx/kits/lod1.js'),imp('js/gfx/kits/lod2.js'),
  imp('js/gfx/kits/assemble.js'),imp('tests/fixtures/gfx_xb2a/inputs.mjs'),
  imp('tools/gfx/bake_kit_cards.mjs'),imp('js/gfx/kits/grammar.js'),imp('tools/gfx/xb1_lib/data.mjs')
 ]);
 const massing=fs.existsSync(path.join(root,'js/gfx/kits/massing.js'))?await imp('js/gfx/kits/massing.js'):{};
 return {root,...l0,...l1,...l2,...a,...fixtures,...g,...massing,
  resolveMaterial:(await imp('js/gfx/kits/dialects.js')).resolveMaterial,
  coreInputs:data.coreInputs,loadCore:core.loadCore,planCards:data.planCards,
  cardSurfaces:(await imp('js/gfx/kits/cards.js')).cardSurfaces};
}
export function pinned(env,input,params){
 if('cornerLot' in params){input={...input,rec:{...input.rec,edgeRoles:params.cornerLot?['front','front','rear','side']:['front','side','rear','side']}};}
 const p={...input.params,...params};
 return {...input,params:p,lay:env.layout(input.rec,input.kitRaw,p)};
}
export function synthetic(env,family,seed=1){
 const dims={fr_villa:[18,18,2],fr_shop:[18,16,3],civic:[44,36,3],highrise_new:[32,30,16],temple:[30,64,1]};
 const [w,d,floors]=dims[family]??[18,24,2],input=env.fixture(family,seed,[[0,0],[w,0],[w,d],[0,d]]);
 input.rec={...input.rec,floors,area:w*d,width:Math.min(w,d),frontage:w,cx:w/2,cz:d/2,ctx:{floors},edgeRoles:['front','side','rear','side']};
 input.lay=env.layout(input.rec,input.kitRaw,input.params);return input;
}
export function featureFixtures(env,core,feature){
 const selected=core.filter(i=>i.kitRaw.family===feature.family&&
  (feature.param==='cornerLot'?i.rec.edgeRoles.filter(r=>r==='front').length>=2:
   feature.param==='axisSkew'?i.params.axisSkewOn:feature.range?
    i.params[feature.param]>=feature.range[0]&&i.params[feature.param]<feature.range[1]:i.params[feature.param]===feature.value)&&
  Object.entries(feature.pin??{}).every(([k,v])=>k.startsWith('roofParams.')||i.params[k]===v)&&eligibleFixture(i,feature)).slice(0,3);
 return Array.from({length:3},(_,i)=>{
  const input=selected[i]??synthetic(env,feature.family,500+i);
  return {label:selected[i]?'RB:'+input.rec.index:'synthetic:'+feature.family+':'+i,
   input:pinned(env,input,{...feature.pin,[feature.param]:feature.value})};
 });
}
// Geometric/conditional eligibility, independent of measured D or IoU. Shared by
// --root base and candidate runs; no fixture is chosen from a measurement result.
export function eligibleFixture(input,feature){
 const P=input.rec.footprint,a=P[input.rec.frontEdge??0],b=P[((input.rec.frontEdge??0)+1)%P.length],
  length=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/length,(b[1]-a[1])/length],
  local=P.map(p=>[(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],-(p[0]-a[0])*u[1]+(p[1]-a[1])*u[0]]),
  size=[0,1].map(k=>Math.max(...local.map(p=>p[k]))-Math.min(...local.map(p=>p[k]))),[W,D]=size;
 if(feature.family==='fr_villa')return W>=7&&D>=5;
 if(feature.family==='fr_shop')return feature.value!=='added_floor'||input.rec.floors>=2&&D>=2;
 if(feature.family==='civic'){
  if(feature.param==='plan')return W>=15&&D>=12;
  if(feature.param==='cornerPavilions')return input.lay.edges[input.rec.frontEdge??0].bays.length>=9;
 }
 if(feature.family==='temple'){
  const need=p=>{
   const style=p.style,plan=p.plan??'nhat',rear=plan==='dinh'?6:plan==='cong'?8.5:0;
   return (p['hall.depth']??(style==='mieu'?4:style==='modern'?10:8.5))+
    (style==='mieu'?2:6)+(style==='mieu'||p.gate==='none'?0:3)+
    (style==='chua'?6+5+(p.stupas>0?4:0):0)+(rear?rear+3:0);
  };
  const p={...input.params,...feature.pin,[feature.param]:feature.value};
  // Require only the zones requested by these pinned on/off forms. Every
  // shorter core compound is counted in the separate packing/fallback audit.
  return D>=Math.max(need(p),need({...p,[feature.param]:feature.off}));
 }
 return true;
}
export function streetTriangles(built,input){
 const P=input.rec.footprint,a=P[input.rec.frontEdge??0],b=P[((input.rec.frontEdge??0)+1)%P.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/length,(b[1]-a[1])/length];
 const area=P.reduce((n,p,i)=>n+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0),out=area>0?[u[1],-u[0]]:[-u[1],u[0]],triangles=[];
 const round=x=>Math.round(x*1e5)/1e5;
 for(const chunk of [...built.chunks,...(built.emit?.positions?[built.emit]:[])]){
  const v=chunk.positions,local=Array.from({length:v.length/3},(_,j)=>{const x=v[j*3]-a[0],z=v[j*3+2]-a[1];return [round(x*u[0]+z*u[1]),round(v[j*3+1]-(input.rec.groundHeight??0)),round(x*out[0]+z*out[1])];});
  for(let j=0;j<chunk.index.length;j+=3)triangles.push([local[chunk.index[j]],local[chunk.index[j+1]],local[chunk.index[j+2]]]);
 }
 return triangles;
}
export function geometryStats(triangles){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const t of triangles)for(const p of t)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}
 return {triangles:triangles.length,bbox:{min,max},maxHeight:max[1]};
}
export function raster(triangles,view,{resolution=.1,bounds,band}={}){
 const [u,v,d]=views[view];if(!views[view])throw Error('Unknown view '+view);
 let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 for(const t of triangles)for(const p of t)for(let k=0;k<2;k++){const x=p[k?v:u]/resolution;lo[k]=Math.min(lo[k],Math.floor(x));hi[k]=Math.max(hi[k],Math.ceil(x));}
 if(bounds)({lo,hi}=bounds);
 const width=Math.max(1,hi[0]-lo[0]),height=Math.max(1,hi[1]-lo[1]);
 if(width*height>32e6)throw Error('Raster exceeds 32M pixels; use coarse neighbour mode');
 const depth=new Float32Array(width*height).fill(-Infinity),orient=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
 for(const triangle of triangles){
  const t=triangle.map(p=>[p[u]/resolution,p[v]/resolution,p[d]]),area=orient(t[0],t[1],t[2][0],t[2][1]);if(Math.abs(area)<1e-8)continue;
  const x0=Math.max(lo[0],Math.floor(Math.min(...t.map(p=>p[0])))),x1=Math.min(hi[0]-1,Math.ceil(Math.max(...t.map(p=>p[0]))));
  const y0=Math.max(lo[1],Math.floor(Math.min(...t.map(p=>p[1])))),y1=Math.min(hi[1]-1,Math.ceil(Math.max(...t.map(p=>p[1]))));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const a=orient(t[1],t[2],x+.5,y+.5)/area,b=orient(t[2],t[0],x+.5,y+.5)/area,c=1-a-b;
   if(a< -1e-7||b< -1e-7||c< -1e-7)continue;
   const h=a*t[0][2]+b*t[1][2]+c*t[2][2];
   if(band&&view!=='top'&&((y+.5)*resolution<band[0]||(y+.5)*resolution>band[1]))continue;
   const index=(y-lo[1])*width+x-lo[0];if(h>depth[index])depth[index]=Math.round(h*1e4)/1e4;
  }
 }
 return {lo,hi,width,height,depth,resolution};
}
export function compare(a,b,view,options={}){
 const [u,v]=views[view],resolution=options.resolution??.1;
 const bounds={lo:[Infinity,Infinity],hi:[-Infinity,-Infinity]};
 for(const triangles of [a,b])for(const triangle of triangles)for(const p of triangle)for(const [i,axis]of [u,v].entries()){
  bounds.lo[i]=Math.min(bounds.lo[i],Math.floor(p[axis]/resolution));bounds.hi[i]=Math.max(bounds.hi[i],Math.ceil(p[axis]/resolution));
 }
 const x=raster(a,view,{...options,bounds}),y=raster(b,view,{...options,bounds});let union=0,intersection=0,difference=0;
 for(let i=0;i<x.depth.length;i++){const pa=Number.isFinite(x.depth[i]),pb=Number.isFinite(y.depth[i]);if(!pa&&!pb)continue;union++;if(pa&&pb)intersection++;if(pa!==pb||Math.abs(x.depth[i]-y.depth[i])>.10001)difference++;}
 return {iou:union?intersection/union:1,D:union?difference/union:0,union,intersection,difference,resolution:x.resolution};
}
export function pgm(file,r){const bytes=Buffer.alloc(r.width*r.height);for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++)bytes[(r.height-y-1)*r.width+x]=Number.isFinite(r.depth[y*r.width+x])?255:0;fs.writeFileSync(file,Buffer.concat([Buffer.from(`P5\n${r.width} ${r.height}\n255\n`),bytes]));}
export function silhouetteHash(triangles){
 return sha(['front','top'].map(view=>{const r=raster(triangles,view,{resolution:.5}),mask=Buffer.from(r.depth.map(x=>Number.isFinite(x)?1:0));return r.lo.join(',')+'/'+r.hi.join(',')+':'+sha(mask);}).join('|'));
}
export function build(env,input,profile='T3',lod=0){
 const assembly=env.assembleBuilding({...input,profile:profile==='T0'?'T1':profile,catalog:env.catalog});
 const surfaces=lod===1?env.cardSurfaces(input,{catalog:env.catalog}):[],metadata=new Map(surfaces.map(s=>[s.key,{set:'silhouette',layer:0,meta:s}])),cards={catalog:{sets:[]},layerOf:key=>metadata.get(key)};
 const built=lod===0?env.buildBuildingChunks({...input,assembly},{profile,catalog:env.catalog}):lod===1?env.buildLod1Chunks({...input,assembly},{profile,cards,catalog:env.catalog}):env.buildLod2Chunks({...input,assembly},{profile,catalog:env.catalog});
 return {built,assembly,triangles:streetTriangles(built,input),parts:assembly.parts.map(p=>p.key).sort()};
}
function segmentTouch(a,b,c,d){
 const ux=b[0]-a[0],uz=b[1]-a[1],length=Math.hypot(ux,uz);if(length<1)return false;
 const distance=p=>Math.abs(ux*(p[1]-a[1])-uz*(p[0]-a[0]))/length;
 if(distance(c)>.3||distance(d)>.3)return false;
 const t=p=>((p[0]-a[0])*ux+(p[1]-a[1])*uz)/length;
 return Math.min(length,Math.max(t(c),t(d)))-Math.max(0,Math.min(t(c),t(d)))>=1;
}
export async function neighbours(env,families){
 const inputs=env.coreInputs().inputs.filter(i=>families.includes(i.kitRaw.family)),source=env.loadCore().records,rows=[],grid=new Map(),pairs=[],counts={};
 for(const input of inputs){const {rec,params:p}=input,{triangles}=build(env,input,'T1',0),front=input.lay.edges[rec.frontEdge??0],a=rec.footprint[rec.frontEdge??0],b=rec.footprint[((rec.frontEdge??0)+1)%rec.footprint.length];
  const row={index:rec.index,id:rec.id,family:input.kitRaw.family,front:[(a[0]+b[0])/2,(a[1]+b[1])/2],road:source[rec.index]?.roadId,paint:JSON.stringify([p.paint,p.paint2,p.wallMat,p.wall,p.wallTint,p.palette,p.roofMat,p.roofToken]),silhouette:silhouetteHash(triangles),input};
  const gx=Math.floor(row.front[0]/60),gz=Math.floor(row.front[1]/60);
  for(let x=gx-1;x<=gx+1;x++)for(let z=gz-1;z<=gz+1;z++)for(const old of grid.get(x+','+z)??[]){
   const same=old.family===row.family&&old.road!=null&&old.road===row.road&&Math.hypot(row.front[0]-old.front[0],row.front[1]-old.front[1])<=60;
   const touch=rec.footprint.some((a,i)=>old.input.rec.footprint.some((c,j)=>segmentTouch(a,rec.footprint[(i+1)%rec.footprint.length],c,old.input.rec.footprint[(j+1)%old.input.rec.footprint.length])));
   if(!same&&!touch)continue;const identical=old.silhouette===row.silhouette&&old.paint===row.paint;
   const count=counts[row.family]??(counts[row.family]={buildings:0,pairs:0,identical:0});count.pairs++;count.identical+=identical?1:0;
   pairs.push({a:old.index,b:row.index,party:touch,sameStreet:same,identical});
  }
  (counts[row.family]??(counts[row.family]={buildings:0,pairs:0,identical:0})).buildings++;
  const key=gx+','+gz;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(row);rows.push(row);
 }
 return {schema:'hp.gfx.xb2aart.neighbours/1',resolution:.5,counts,pairs,buildings:rows.map(({input,...r})=>r)};
}
export async function measureFeatures(env,{families=touchedFamilies,previews,onRow,featureList=features}={}){
 const core=env.coreInputs().inputs,rows=[];
 for(const feature of featureList.filter(f=>families.includes(f.family)))for(const {label,input}of featureFixtures(env,core,feature)){
  const on=build(env,input),off=build(env,pinned(env,input,{[feature.param]:feature.off})),presence=compare(on.triangles,off.triangles,feature.view),row={family:feature.family,param:feature.param,value:feature.value,label,index:input.rec.index,synthetic:label.startsWith('synthetic'),presence,stats:geometryStats(on.triangles),partDelta:{added:on.parts.filter(k=>!off.parts.includes(k)),removed:off.parts.filter(k=>!on.parts.includes(k))},triangleDelta:on.built.tris-off.built.tris,x12:[]};
  for(const profile of ['T3','T2','T2M','T1']){
   const l0=profile==='T3'?on:build(env,input,profile),metrics={profile,lod0:{},lod1:{},lod2:{},missingParts:on.assembly.parts.filter(p=>p.massing&&!l0.parts.includes(p.key)).map(p=>p.key)};
   for(const view of Object.keys(views))metrics.lod0[view]=compare(on.triangles,l0.triangles,view);
   if(['T3','T2M','T1'].includes(profile)){
    const l1=build(env,input,profile,1),l2=build(env,input,profile,2);
    for(const view of Object.keys(views))metrics.lod1[view]=compare(l0.triangles,l1.triangles,view);
    metrics.lod2={top:compare(l0.triangles,l2.triangles,'top'),heightDelta:geometryStats(l2.triangles).maxHeight-geometryStats(l0.triangles).maxHeight};
   }row.x12.push(metrics);
  }
  const t0=build(env,input,'T0',1),t3=build(env,input,'T3',1);row.t0={};for(const view of Object.keys(views))row.t0[view]=compare(t0.triangles,t3.triangles,view);
  rows.push(row);
  if(feature.name)row.featureName=feature.name;
  onRow?.(rows);
  globalThis.gc?.(); // optional offline heap release; no effect on measurement bytes
  if(previews){fs.mkdirSync(previews,{recursive:true});pgm(path.join(previews,feature.family+'_'+feature.param+'_'+feature.value+'_'+input.rec.index+'.pgm'),raster(on.triangles,feature.view));}
 }
 return {schema:'hp.gfx.xb2aart.silhouette/1',resolution:.1,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d,env=await environment(get('--root','.'));
 let result;
 if(args.includes('--neighbours'))result=await neighbours(env,get('--neighbours').split(','));
 else if(args.includes('--fixture')){
  const name=get('--fixture'),definitions=JSON.parse(fs.readFileSync(new URL('../../../tests/fixtures/gfx_xb2aart/visual.json',import.meta.url))),
   definition=definitions.find(f=>f.name===name);
  if(!definition)throw Error('Unknown named fixture '+name);
  const input=pinned(env,synthetic(env,definition.family,501),definition.params),
   built=build(env,input,get('--profile','T3'),Number(get('--lod','0')));
  result={fixture:name,profile:get('--profile','T3'),lod:Number(get('--lod','0')),...geometryStats(built.triangles),parts:built.parts};
  if(get('--pgm'))for(const view of Object.keys(views)){
   fs.mkdirSync(get('--pgm'),{recursive:true});pgm(path.join(get('--pgm'),name+'-'+view+'.pgm'),raster(built.triangles,view));
  }
 }
 else if(args.includes('--indices')){
  const indices=get('--indices').split(',').map(Number),core=env.coreInputs().inputs;result={rows:core.filter(i=>indices.includes(i.rec.index)).map(input=>{const b=build(env,input,get('--profile','T3'),Number(get('--lod','0')));return {index:input.rec.index,...geometryStats(b.triangles),parts:b.parts};})};
 }else result=await measureFeatures(env,{families:get('--families',touchedFamilies.join(',')).split(','),
  featureList:args.includes('--stupa-forms')?stupaFeatures:features,previews:get('--pgm'),
  onRow:get('--out')?rows=>fs.writeFileSync(get('--out')+'.partial.json',JSON.stringify({rows})+'\n'):undefined});
 const text=JSON.stringify(result,null,2)+'\n',out=get('--out');if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,text);console.log(JSON.stringify({out,rows:result.rows?.length,counts:result.counts,sha256:sha(text)}));}else process.stdout.write(text);
}
