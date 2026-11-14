// Winter-only cloth repair. Selection is captured BEFORE changing any weights.
import { inspectGLB } from '../../npcm/validate.mjs';
import { writeGlb, align4 } from '../../lib/glb_io.mjs';
import { prepareSkin, posedVertices } from '../../npc4_skin_check.mjs';
import { bonesFor } from './anatomy.mjs';
export function appendAccessor(glb,values,type,componentType=5126){
  const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},width=widths[type],size=componentType===5123?2:4;
  if(!width||values.length%width)throw Error('NQOCW accessor dimensions');
  const bytes=Buffer.alloc(values.length*size);for(let i=0;i<values.length;i++)componentType===5123?bytes.writeUInt16LE(values[i],i*size):bytes.writeFloatLE(values[i],i*size);
  const start=align4(glb.bin.length),view=glb.json.bufferViews.length,id=glb.json.accessors.length;
  glb.bin=Buffer.concat([glb.bin,Buffer.alloc(start-glb.bin.length),bytes]);glb.json.bufferViews.push({buffer:0,byteOffset:start,byteLength:bytes.length});
  glb.json.accessors.push({bufferView:view,componentType,type,count:values.length/width});glb.json.buffers[0].byteLength=glb.bin.length;return id;
}
export function winterClothSelection(glb){
  const model=inspectGLB(writeGlb(glb)),g=model.json,p=g.meshes[0].primitives[0],positions=model.accessor(p.attributes.POSITION),joints=model.accessor(p.attributes.JOINTS_0),weights=model.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),n=positions.length/3;
  let floor=Infinity,top=-Infinity;for(let i=1;i<positions.length;i+=3){floor=Math.min(floor,positions[i]);top=Math.max(top,positions[i]);}
  const height=top-floor,hem=new Uint8Array(n),sleeves=new Uint8Array(n),repair=new Uint8Array(n);
  for(let i=0;i<n;i++){
    let arm=0,hand=0,torso=0,leg=0,head=0;for(let k=0;k<4;k++){
      const name=names[joints[i*4+k]],w=weights[i*4+k];if(/(?:Fore)?Arm$/.test(name))arm+=w;if(/Hand/.test(name))hand+=w;if(/Hips|Spine/.test(name))torso+=w;if(/Leg/.test(name))leg+=w;if(/head|neck/i.test(name))head+=w;
    }
    const y=(positions[i*3+1]-floor)/height;
    hem[i]=Number(y>=.56&&y<=.63&&torso>.25&&arm<.25&&leg<.5);
    sleeves[i]=Number(y>=.45&&y<=.90&&arm>.5&&hand<.25);
    repair[i]=Number(y>=.43&&y<=.90&&hand<.25&&head<.25&&(arm>.08||(torso>.25&&arm<.25&&leg<.5&&y>=.52&&y<=.69)));
  }
  return{positions,uv:model.accessor(p.attributes.TEXCOORD_0),joints,weights,names,indices:model.accessor(p.indices),hem,sleeves,repair,height,floor};
}
export function smoothWinterSkin(input,{passes=48,blend=.6}={}){
  if(!Number.isInteger(passes)||passes<1||passes>48||blend<=0||blend>.75)throw Error('NQOCW bounded skin smoothing');
  const glb={json:structuredClone(input.json),bin:Buffer.from(input.bin)},selection=winterClothSelection(input),{positions,joints,weights,names,indices,repair,hem}=selection,n=positions.length/3;
  const groups=[],groupOf=new Int32Array(n),byPosition=new Map();
  for(let i=0;i<n;i++){
    const key=[0,1,2].map(k=>Math.round(positions[i*3+k]*1e5)).join(','),id=byPosition.get(key)??groups.length;
    if(id===groups.length){byPosition.set(key,id);groups.push([]);}groups[id].push(i);groupOf[i]=id;
  }
  const neighbours=groups.map(()=>new Set()),selected=groups.map(ids=>ids.every(i=>repair[i])),hems=groups.map(ids=>ids.some(i=>hem[i]));
  for(let t=0;t<indices.length;t+=3)for(let k=0;k<3;k++){
    const a=groupOf[indices[t+k]],b=groupOf[indices[t+(k+1)%3]];if(a!==b){neighbours[a].add(b);neighbours[b].add(a);}
  }
  let fields=groups.map(ids=>{const w=new Float64Array(names.length);for(const i of ids)for(let k=0;k<4;k++)w[joints[i*4+k]]+=weights[i*4+k]/ids.length;return w;});
  const constrain=(w,id)=>{
    // Hem cloth is above the hip crease; stray lower-leg influences cause
    // sitting tears. Preserve the torso mixture, remove only leg leakage.
    for(let j=0;j<w.length;j++)if(/Leg/.test(names[j]))w[j]=0;
    const sum=w.reduce((s,v)=>s+v,0);if(sum<=0)throw Error('NQOCW unweighted cloth');for(let j=0;j<w.length;j++)w[j]/=sum;return w;
  };
  for(let pass=0;pass<passes;pass++)fields=fields.map((own,id)=>{
    if(!selected[id])return own;const next=Float64Array.from(own,v=>v*(1-blend)),ids=[...neighbours[id]];let total=0;
    const first=groups[id][0],factors=ids.map(other=>{
      const second=groups[other][0],d=Math.hypot(...[0,1,2].map(k=>positions[first*3+k]-positions[second*3+k]));const w=1/Math.max(.002,d);total+=w;return w;
    });
    if(!total)return constrain(Float64Array.from(own),id);
    ids.forEach((other,k)=>{for(let j=0;j<own.length;j++)next[j]+=fields[other][j]*blend*factors[k]/total;});return constrain(next,id);
  });
  // A ribbed waist is attached to the pelvis rather than the thighs. The
  // entire measured hem follows Hips, with C1 continuous transitions above
  // and below it. Rest positions and the authored hip animation are retained.
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},hip=names.indexOf('Hips');
  groups.forEach((ids,id)=>{
    if(!selected[id])return;const i=ids[0],y=(positions[i*3+1]-selection.floor)/selection.height;
    let arm=0;for(let k=0;k<4;k++)if(/Arm|Hand/.test(names[joints[i*4+k]]))arm+=weights[i*4+k];
    if(arm>=.25||y<.52||y>.69)return;
    const amount=smooth((y-.52)/.04)*smooth((.69-y)/.06);
    for(let j=0;j<fields[id].length;j++)fields[id][j]=fields[id][j]*(1-amount)+Number(j===hip)*amount;
  });
  const outJoints=Uint16Array.from(joints),outWeights=Float32Array.from(weights);let changed=0,maxWeightDelta=0;
  groups.forEach((ids,id)=>{if(!selected[id])return;
    const top=Array.from(fields[id],(weight,joint)=>({weight,joint})).sort((a,b)=>b.weight-a.weight||a.joint-b.joint).slice(0,4),sum=top.reduce((s,v)=>s+v.weight,0);
    for(const i of ids){changed++;const old=new Map(Array.from({length:4},(_,k)=>[joints[i*4+k],weights[i*4+k]]));
      for(let k=0;k<4;k++){outJoints[i*4+k]=top[k].joint;outWeights[i*4+k]=top[k].weight/sum;maxWeightDelta=Math.max(maxWeightDelta,Math.abs(outWeights[i*4+k]-(old.get(top[k].joint)??0)));}
    }
  });
  const p=glb.json.meshes[0].primitives[0];p.attributes.JOINTS_0=appendAccessor(glb,outJoints,'VEC4',5123);p.attributes.WEIGHTS_0=appendAccessor(glb,outWeights,'VEC4');
  return{glb,selection,report:{passes,blend,changed,maxWeightDelta,weldToleranceM:.00001,minimumEdgeDistanceM:.002,method:'welded inverse-edge-length Laplacian weights, four normalized influences; hem leg leakage removed',restPose:'positions, normals, joints and inverse bind matrices unchanged; independent bind identity measured',selection:'source weights; immutable hem/sleeve population for before/after'}};
}
export async function jacketStretch(glb,selection=winterClothSelection(glb)){
  const single={json:structuredClone(glb.json),bin:glb.bin};single.json.meshes[0].primitives=single.json.meshes[0].primitives.slice(0,1);
  const data=await prepareSkin(single),positions=data.positions,regions={},allSamples=[];
  const length=(p,a,b)=>Math.hypot(...[0,1,2].map(k=>p[a*3+k]-p[b*3+k]));
  for(const name of ['hem','sleeves']){
    const mask=selection[name],edges=[],seen=new Set();
    for(let t=0;t<selection.indices.length;t+=3)for(let k=0;k<3;k++){
      const a=selection.indices[t+k],b=selection.indices[t+(k+1)%3],key=a<b?a+','+b:b+','+a;if(!mask[a]||!mask[b]||seen.has(key))continue;seen.add(key);const rest=length(positions,a,b);if(rest>1e-6)edges.push({a,b,rest});
    }
    if(selection.edgePopulations?.[name])edges.splice(0,edges.length,...selection.edgePopulations[name]);
    if(!edges.length)throw Error('NQOCW empty stretch population '+name);
    regions[name]={vertices:mask.reduce((s,v)=>s+v,0),edges:edges.length,p99:0,max:0};
    regions[name]._edges=edges;
  }
  let bindMaxErrorM=0;const bind=posedVertices(data);for(let i=0;i<positions.length;i+=3)bindMaxErrorM=Math.max(bindMaxErrorM,Math.hypot(...[0,1,2].map(k=>bind[i+k]-positions[i+k])));
  for(const clip of data.animations.filter(c=>['Walk','Run','SitDown','Sit'].includes(c.name))){
    const duration=Math.max(...clip.channels.map(c=>c.times.at(-1)));
    for(const fraction of [0,.25,.5,.75,1]){
      const posed=posedVertices(data,clip,duration*fraction),row={clip:clip.name,fraction};
      for(const name of Object.keys(regions)){
        const ratios=regions[name]._edges.map(({a,b,rest})=>length(posed,a,b)/rest).sort((a,b)=>a-b),p99=ratios[Math.ceil(ratios.length*.99)-1],max=ratios.at(-1);
        row[name]={p99,max};regions[name].p99=Math.max(regions[name].p99,p99);regions[name].max=Math.max(regions[name].max,max);
      }allSamples.push(row);
    }
  }
  for(const region of Object.values(regions))delete region._edges;
  const p99=Math.max(...Object.values(regions).map(r=>r.p99)),max=Math.max(...Object.values(regions).map(r=>r.max));
  return{p99,max,hardPass:p99<=2,targetPass:p99<=1.5,bindMaxErrorM,regions,samples:allSamples,population:'unchanged source hem/sleeve masks; bind edges > 1 micrometre'};
}
export function remapClothSelection(glb,source){
  const output=winterClothSelection(glb),key=(s,i)=>[...s.positions.slice(i*3,i*3+3),...s.uv.slice(i*2,i*2+2)].map(v=>Math.round(v*1e6)).join(','),lookup=new Map();
  for(let i=0;i<output.positions.length/3;i++)lookup.set(key(output,i),i);
  const map=Int32Array.from({length:source.positions.length/3},(_,i)=>{const j=lookup.get(key(source,i));if(j===undefined)throw Error('NQOCWF packed vertex changed');return j;});
  output.edgePopulations={};
  for(const name of ['hem','sleeves']){
    output[name].fill(0);for(let i=0;i<map.length;i++)if(source[name][i])output[name][map[i]]=1;
    const edges=[],seen=new Set();for(let t=0;t<source.indices.length;t+=3)for(let k=0;k<3;k++){
      const a=source.indices[t+k],b=source.indices[t+(k+1)%3],id=a<b?a+','+b:b+','+a;
      if(!source[name][a]||!source[name][b]||seen.has(id))continue;seen.add(id);
      const rest=Math.hypot(...[0,1,2].map(k=>source.positions[a*3+k]-source.positions[b*3+k]));if(rest>1e-6)edges.push({a:map[a],b:map[b],rest});
    }output.edgePopulations[name]=edges;
  }return output;
}
