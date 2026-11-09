// Core design/containment evidence; no browser, random source or variant rewrite.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {environment,features,eligibleFixture,touchedFamilies,build,compare,synthetic,pinned,geometryStats} from './xb2aart_silhouette.mjs';
const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
function inside(p,P){let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){
 const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
}return yes;}
function outside(p,P){if(inside(p,P))return 0;let best=Infinity;for(let i=0;i<P.length;i++){
 const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));
 best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz));
}return best;}
function groundClasses(env,input,assembly){
 const result={},ground=(input.rec.groundHeight??0)+2.5;
 const add=(key,faces)=>{for(const f of faces)for(const v of f.vertices)if(v[1]<ground){
  const type=f.role==='roof'?'roof':key;result[type]=Math.max(result[type]??0,outside([v[0],v[2]],input.rec.footprint));
 }};
 add('wall',assembly.faces);
 for(const part of assembly.parts)add(part.shell?'wall':part.module??part.mod??'part',env.primitiveFaces(part));
 return result;
}
function probability(def,p,value){
 if(!def)return null;
 if(def.type==='switch')return probability(def.cases[p[def.key]]??def.default,p,value);
 if(def.type==='bool')return value===true?def.p:1-def.p;
 if(def.type==='choice'){
  const w=def.weightsBy?.[p[def.weightsKey]]??def.weights;
  return w?.[def.values.findIndex(v=>v===value)]??0;
 }
 return null;
}
export async function audit(root='.',baseRoot='/work/base'){
 const env=await environment(root),base=await environment(baseRoot),core=env.coreInputs().inputs.filter(i=>touchedFamilies.includes(i.kitRaw.family)),
  originals=new Map(base.coreInputs().inputs.filter(i=>touchedFamilies.includes(i.kitRaw.family)).map(i=>[i.rec.index,i])),rows=[],violations=[],materials={},oldMaterials={},shares=[];
 for(const input of core){
  const composition=env.buildingMassing?.(input),a=env.assembleBuilding({...input,profile:'T3',catalog:env.catalog}),old=base.assembleBuilding({...originals.get(input.rec.index),profile:'T3',catalog:base.catalog}),
   classes=groundClasses(env,input,a),before=groundClasses(base,input,old),extra=Object.entries(classes).filter(([key,d])=>d>(before[key]??0)+.050001);
  const family=input.kitRaw.family,refs=materials[family]??(materials[family]=new Map()),oldRefs=new Set();
  const visit=(assembly,raw,params,target)=>{
   const add=p=>{const r=p.material??env.resolveMaterial?.(p,raw,params,env.catalog);if(r?.uid)target.add([p.matRef,p.texRef??'',r.uid].join('|'));};
   for(const p of assembly.parts)if(!p.shell)add(p);
   for(const f of assembly.faces)add(f);
   for(const c of assembly.components??[])visit(c.assembly,c.input.kitRaw,c.input.params,target);
  };
  visit(old,input.kitRaw,input.params,oldRefs);const used=new Set();visit(a,input.kitRaw,input.params,used);
  const knownBefore=oldMaterials[family]??(oldMaterials[family]=new Set());
  for(const ref of oldRefs)knownBefore.add(ref);
  for(const ref of used)refs.set(ref,{ref});
  if(extra.length)violations.push({index:input.rec.index,family,extra:extra.map(([part,d])=>({part,base:before[part]??0,final:d}))});
  rows.push({index:input.rec.index,family,drawn:input.params,composition:a.composition?.kind??a.massing?.kind??'plain',
   keys:a.components?.map(c=>c.key)??[],fallbacks:composition?.fallbacks??a.composition?.fallbacks??[],dropped:a.composition?.dropped??[],
   anchors:a.anchors??[],ground:classes,baseGround:before,cap:a.cap,capTris:a.capTris});
  if(rows.length%5===0)globalThis.gc?.();
 }
 for(const feature of features){
  if(['cornerLot','axisSkew'].includes(feature.param))continue;
  const inputs=core.filter(i=>i.kitRaw.family===feature.family&&!Object.hasOwn(i.rec.ctx??{},feature.param)&&Object.entries(feature.pin??{}).every(([k,v])=>i.params[k]===v)&&eligibleFixture(i,feature)),
   count=inputs.filter(i=>i.params[feature.param]===feature.value).length,
   definition=JSON.parse(fs.readFileSync(path.join(env.root,'content/gfx/kits/variant',feature.family+'.json'))).params[feature.param],
   probs=inputs.map(i=>probability(definition,i.params,feature.value)).filter(p=>typeof p==='number'),
   expected=probs.length?probs.reduce((a,b)=>a+b,0)/probs.length:null,n=inputs.length,
   allowance=expected===null||!n?null:Math.max(.05,3*Math.sqrt(expected*(1-expected)/n));
  shares.push({family:feature.family,param:feature.param,value:feature.value,pin:feature.pin??{},eligible:n,count,
   share:n?count/n:null,excludesContextPins:true,expected,allowance,pass:!n||expected===null||Math.abs(count/n-expected)<=allowance});
 }
 return {schema:'hp.gfx.xb2aart.audit/1',rows,groundViolations:violations,shares,
  materialRefs:Object.fromEntries(Object.entries(materials).map(([f,refs])=>
   [f,[...refs.values()].map(r=>({...r,new:!oldMaterials[f].has(r.ref)})).sort((a,b)=>a.ref.localeCompare(b.ref))]))};
}
export async function pairwise(env){
 const rows=[];
 for(let seed=500;seed<503;seed++){
  const input=synthetic(env,'highrise_new',seed),crowns=['flat_parapet','frame','fins','sloped_glass','rooftop_bar'],
   pinnedInput=pinned(env,input,{corner:'solid',crownH:6}),built=crowns.map(crown=>build(env,pinned(env,pinnedInput,{crown}))),
   eave=pinnedInput.lay.eave,band=[eave-2,eave+8];
  for(let a=0;a<crowns.length;a++)for(let b=a+1;b<crowns.length;b++)rows.push({fixture:seed,family:'highrise_new',a:crowns[a],b:crowns[b],band,
   ...compare(built[a].triangles,built[b].triangles,'side',{band})});
  const temple=synthetic(env,'temple',seed),plans=['nhat','dinh','cong'],halls=plans.map(plan=>build(env,pinned(env,temple,
   {style:'dinh',plan,gate:'none',pond:false,roof:'single','hall.bays':5,'hall.bayW':3.2,'hall.depth':9})));
  for(let a=0;a<plans.length;a++)for(let b=a+1;b<plans.length;b++)rows.push({fixture:seed,family:'temple',a:plans[a],b:plans[b],...compare(halls[a].triangles,halls[b].triangles,'top')});
 }
 return {schema:'hp.gfx.xb2aart.pairwise/1',rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const result=args.includes('--pairwise')?await pairwise(await environment(get('--root','.'))):await audit(get('--root','.'),get('--base','/work/base')),
  text=JSON.stringify(result,null,2)+'\n';if(get('--out'))fs.writeFileSync(get('--out'),text);else process.stdout.write(text);
}
