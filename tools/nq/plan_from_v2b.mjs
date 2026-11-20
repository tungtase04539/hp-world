// Import private references once; ship only numeric, reproducible plan data.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {fixedStreetExclusions} from './fixed_streets.mjs';

export const ROOT=fileURLToPath(new URL('../../',import.meta.url));
export const DATA=path.join(ROOT,'tools/nq/data/nq_plan_v2b.min.json');
const sha=s=>createHash('sha256').update(s).digest('hex');
const clone=v=>JSON.parse(JSON.stringify(v));
const round=v=>typeof v==='number'?+v.toFixed(9):Array.isArray(v)?v.map(round):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,round(x)])):v;
export const centre=P=>P.reduce((a,p)=>a.map((v,i)=>v+p[i]/P.length),[0,0]);
const add=(p,d)=>p.map((v,i)=>v+d[i]);
const sub=(p,q)=>p.map((v,i)=>v-q[i]);
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1];
const unit=p=>p.map(v=>v/Math.hypot(...p));
const same=(a,b)=>Math.hypot(...sub(a,b))<.26;

// Numerical decisions from task 3 / PC rows, never imported prose or pixels.
const OVERRIDES={
  D6:{pc:[22,23,25],eave:10.4,ridge:13.1,storeys:2,bays:9,projectingBays:3,projection:.1,upperFloor:5.0,roof:2,overhang:.7,fascia:.35,hipCapWidth:.16,hipCapLift:.025,stageWidth:6,stageReveal:.25,canopyDepth:.9,canopyHeight:3.95,windowReveal:.225,windowArchRise:.38,archivoltWidth:.2,archivoltProjection:.05,sillProjection:.15,centralStair:{width:5.6,depth:9.2,front:-2.2,landing:1.8,steps:16}}, // D6CORE1: owner 20/11, centre behind the stage; N119/N120 return flights.
  D7:{pc:[5,12,24],eave:7.55,ridge:10.0,storeys:2,bays:13,upperFloor:4.05,verandaDepth:2.2,roof:1,eastEnd:2,overhang:.5,yardOverhang:.95,fascia:.35,hipCapWidth:.16,hipCapLift:.025,pierWidth:1.15,pierDepth:.6,archRiseSpan:.15,capitalHeight:.5,capitalOverhang:.09},
  D8:{pc:[6,20],eave:7.55,ridge:10.0,storeys:2,bays:13,upperFloor:4.05,verandaDepth:2.2,roof:1,eastEnd:1,overhang:.5,yardOverhang:.95,fascia:.35,hipCapWidth:.16,hipCapLift:.025,pierWidth:1.15,pierDepth:.6,archRiseSpan:.15,capitalHeight:.5,capitalOverhang:.09},
  J1:{pc:[22,24],eave:7.55,ridge:10.0,storeys:2,upperFloor:4.05,lightWell:[3,8],roof:1,overhang:.5,fascia:.35,hipCapWidth:.16,hipCapLift:.025,pierWidth:1.15,pierDepth:.6,archRiseSpan:.15,capitalHeight:.5,capitalOverhang:.09},
  J2:{pc:[20,21,22],eave:8.1,ridge:10.7,storeys:2,upperFloor:4.05,verandaExtension:10,terraceBox:[-5.2,0,-13,-7],roof:2,overhang:.5,yardOverhang:.95,fascia:.35,hipCapWidth:.16,hipCapLift:.025,pierWidth:1.15,pierDepth:.6,archRiseSpan:.15,capitalHeight:.5,capitalOverhang:.09},
  D1:{pc:[16,17,26],eave:12.4,ridge:15.3,storeys:3,windowRows:4,groundFloor:6.1,mezzanine:3.2,crossGables:1,crossGableFraction:.49,crossGableWidth:9,roof:1,overhang:.5,streetOverhang:0,fascia:.35,hipCapWidth:.16,hipCapLift:.025,windowReveal:.18},
  D2:{pc:[2,14],eave:8.85,ridge:9.42,storeys:2,roof:2,eastFenceDistance:2.5,roofInset:1.8,tilePitch:27,slabDepth:1.6,slabHeight:4.65,slabThickness:.3,glassRecess:.22,fascia:.3,hipCapWidth:.16,hipCapLift:.025,westPanelProjection:.08},
  // F1 owner decision: PC03's old street-half tower is contradicted by N036/N075/N129.
  D3:{pc:[4,26],eave:8.6,ridge:10.77,storeys:2,roof:2,southGable:1,southPediment:1,overhang:.5,fascia:.35,hipCapWidth:.16,hipCapLift:.025,windowWidth:2.9,pilasterWidth:.6},
  D4:{pc:[6,7,8],eave:9,ridge:11.66,storeys:2,roof:2,loggiaDepth:3,loggiaBays:8,westArcade:0,westWallShift:.3,northShift:0,frontFenceDistance:.65,southProjection:0,overhang:.5,fascia:.35,hipCapWidth:.16,hipCapLift:.025,pierWidth:.8,pierDepth:.45,archRiseSpan:.15,capitalHeight:.5,capitalOverhang:.09},
  D9:{pc:[18,19],rise:3.2,storeys:0,roof:0,parapet:.9},
  G1:{pc:[10],passage:4.2,pedestrianWidth:1.65,pedestrianOffset:3.725,pierWidth:.8,archCrown:3.5,archRise:.7,ridge:6.92,eave:5.05,roof:2,overhang:.5,fascia:.35,hipCapWidth:.16,hipCapLift:.025},
  G1a:{pc:[10],offset:6.2,inset:1.65,ridge:4.5,eave:3.25,storeys:1,roof:2,overhang:.25,fascia:.3,hipCapWidth:.16,hipCapLift:.025},
  G1b:{pc:[10],offset:-6.2,inset:1.65,ridge:4.5,eave:3.25,storeys:1,roof:2,overhang:.25,fascia:.3,hipCapWidth:.16,hipCapLift:.025},
  G2:{pc:[11],passage:5.6,ridge:6.2,eave:4.7,roof:1,overhang:.5,fascia:.35,hipCapWidth:.16,hipCapLift:.025},
  P1:{top:.8},F1:{base:.8,top:11.4,radius:.4},C1:{radius:.52,centre:10.5,frontOffset:.792,ringRadius:.65},C2:{base:10.4,top:13,span:8.55,vergeForward:.75,fascia:.45,moulding:.3,recess:.1,roofDepth:6.4,consoleOffset:2.25,consoleWidth:.87,consoleHeight:2.6,consoleDepth:.7},
  W1:{relief:.1,copingHeight:.3,plinthHeight:.18,pilasterWidth:.35,capitalWidth:.5},W2:{relief:.1,copingHeight:.3,plinthHeight:.18,pilasterWidth:.35,capitalWidth:.5},W3:{relief:.1,copingHeight:.3,plinthHeight:.18,pilasterWidth:.35,capitalWidth:.5},
  T24:{include:1,eastFenceDistance:1.45,northFenceDistance:1.55,height:12,crownRadius:4.3,planterWidth:1.8,planterHeight:.35},
  S2:{pc:[12],bay:3},S8:{pc:[5],bay:13},S9:{bay:13},L1:{pc:[12,13],bay:2},
  N1:{top:2.83,roof:3},T20:{include:1},T21:{include:1},T23:{include:1},
};

export function importSources(planFile,photoFile,out=DATA) {
  const planBytes=fs.readFileSync(planFile),photoBytes=fs.readFileSync(photoFile),p=JSON.parse(planBytes);
  const numeric=v=>typeof v==='number'||typeof v==='boolean'||v===null? v:Array.isArray(v)?v.map(numeric):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x!=='string').map(([k,x])=>[k,numeric(x)])):undefined;
  const frames=Object.fromEntries(Object.entries(p.meta.frames).filter(([,v])=>typeof v==='object').map(([k,v])=>[k,numeric(v)]));
  const elements=p.elements.map(e=>{
    const out={id:e.id,kind:e.kind};
    for(const key of ['poly','poly2','point','line','yard_face','height_m','facing_deg','size_m','diameter_m','radius_m','bays_est','bay_m_est','crown_centre'])if(e[key]!==undefined)out[key]=clone(e[key]);
    out.storeys=e.storeys_yard??e.storeys_street??0;
    out.frame_stale=!!e.frame_stale_v2b;out.uncertain=e.flag==='chua-chac';out.model=e.source==='model';
    if(e.frame){out.frame=numeric(e.frame);out.frame.side=e.frame.side;
      if(e.frame_stale_v2b&&e.poly){const f=frames[e.frame.side],u=e.poly.map(q=>dot(sub(q,f.a),f.t)),v=e.poly.map(q=>dot(sub(q,f.a),f.n));Object.assign(out.frame,{u0:Math.min(...u),u1:Math.max(...u),v0:Math.min(...v),v1:Math.max(...v)});}}
    out.roof=OVERRIDES[e.id]?.roof??(e.roof_vi?.includes('hông')?2:e.roof_vi?.includes('bằng')?0:1);
    return out;
  });
  const data={version:2,lot:clone(p.lot),sha256:{plan:sha(planBytes),photoLinks:sha(photoBytes)},meta:{frames,kv_v2b:{origin:p.meta.kv_v2b.transform_if_applied.origin,axis:p.meta.kv_v2b.transform_if_applied.axis_dir_along,default:1.0493}},overrides:OVERRIDES,elements};
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(round(data))+'\n');return data;
}

export function derivePlan(data,kv=1.0493) {
  if(!(kv>=.98&&kv<=1.06))throw Error('KV_YARD outside reviewed range');
  const e=Object.fromEntries(data.elements.map(q=>[q.id,clone(q)])),o=data.meta.kv_v2b.origin,a=unit(data.meta.kv_v2b.axis),n=[-a[1],a[0]];
  const T=p=>add(p,n.map(v=>v*dot(sub(p,o),n)*(kv-1)));
  const rigid=(q,d)=>{for(const k of ['poly','poly2','line','yard_face'])if(q[k])q[k]=q[k].map(p=>add(p,d));for(const k of ['point','crown_centre'])if(q[k])q[k]=add(q[k],d);};
  for(const [id,values]of Object.entries(data.overrides))if(e[id])Object.assign(e[id],clone(values));
  // PC12: bay index, rather than either conflicting approximate x estimate.
  const north=e.D7,face=north.yard_face,t=unit(sub(face[1],face[0])),nn=[-t[1],t[0]],L=Math.hypot(...sub(face[1],face[0])),bw=L/north.bays;
  const grid=(bay,d0,d1)=>{const x0=(bay-1)*bw,x1=bay*bw;return [[x0,d0],[x1,d0],[x1,d1],[x0,d1]].map(([u,v])=>add(face[0],add(t.map(x=>x*u),nn.map(x=>x*v))));};
  e.S2.poly=grid(3,-2.2,-8.2);e.L1.poly=grid(2,-2.2,-9.3);e.S8.poly=grid(13,-2.2,-8.2);
  e.S3.poly=grid(3,0,1.8);
  // Fixed back wall; only the two front vertices move by the common transform.
  north.poly=north.poly.map(p=>face.some(q=>same(p,q))?T(p):p);north.yard_face=face.map(T);
  const dm=sub(T(centre(e.D8.yard_face)),centre(e.D8.yard_face));
  for(const id of ['D8','V2','S9','S14','S15','S16','S17','S18','R1'])rigid(e[id],dm);
  // Slide the D8 western edge along J2's existing east wall; its south line
  // remains fixed. This is a line intersection, never a box from a stale frame.
  if(kv!==1){const p=e.J2.poly[2],q=e.J2.poly[3],v=sub(q,p),cross=(u,w)=>u[0]*w[1]-u[1]*w[0];
    for(const [i,j]of [[0,1],[3,2]]){const c=e.D8.poly[i],d=e.D8.poly[j],w=sub(d,c),den=cross(w,v);if(Math.abs(den)>1e-9)e.D8.poly[i]=add(c,w.map(x=>x*cross(sub(p,c),v)/den));}
    const south=e.J2.poly[3],back=e.D8.poly[3];if(dot(sub(back,south),n)>0){
      // Keep this corner on the J2 south line; clip that small triangular tip.
      const line=e.J2.poly[4],v2=sub(line,south),front=e.D8.poly[0],w=sub(back,front),den=cross(w,v2);
      if(Math.abs(den)>1e-9)e.D8.poly[3]=add(front,w.map(x=>x*cross(sub(south,front),v2)/den));
    }
  }
  for(const id of ['V1','S3','S4','S5','S11','S12','S13','S19']){
    const q=e[id],anchor=q.point??centre(q.poly);rigid(q,sub(T(anchor),anchor));
  }
  // The internal stairs and classroom are tied to the front's bay grid.
  for(const id of ['S2','S8','L1']){
    const q=e[id],anchor=add(face[0],t.map(x=>x*((q.bay-.5)*bw)));rigid(q,sub(T(anchor),anchor));
  }
  for(const q of Object.values(e))if((/^(K[1-9]|M[1-5]|B[123678]|T[23457]|T1[5-8]|Q[1-3]|U\d+|Z1|X1)$/.test(q.id))){const anchor=q.point??centre(q.poly??q.line);rigid(q,sub(T(anchor),anchor));}
  // D4 west wall only (PC06); its original tile-roof east wall is fixed.
  const d4=e.D4,dt=unit(sub(d4.poly[1],d4.poly[0])),east=[dt[1],-dt[0]];
  for(const i of [2,3])d4.poly[i]=add(d4.poly[i],east.map(x=>x*d4.westWallShift));
  d4.loggia=[d4.poly[0],d4.poly[1],add(d4.poly[1],east.map(x=>x*d4.loggiaDepth)),add(d4.poly[0],east.map(x=>x*d4.loggiaDepth))];
  // Owner B2 16/11: being inside the cadastral lot did not clear the fences.
  // D2: intersect its existing north/south lines with the new W1-parallel
  // east face. Do not translate the approved west end or north face.
  const fenceFrame=id=>{const [a,b]=e[id].line,u=unit(sub(b,a));let n=[-u[1],u[0]];if(dot(sub(centre(data.lot),a),n)<0)n=n.map(v=>-v);return {a,u,n};};
  const w1=fenceFrame('W1'),w2=fenceFrame('W2'),w3=fenceFrame('W3');
  const d2=e.D2,cut=p=>dot(sub(p,w1.a),w1.n)-d2.eastFenceDistance,out=[];
  for(let i=0;i<d2.poly.length;i++){
    const a=d2.poly[i],b=d2.poly[(i+1)%d2.poly.length],fa=cut(a),fb=cut(b);
    if(fa>=0)out.push(a);if((fa>=0)!==(fb>=0))out.push(add(a,sub(b,a).map(v=>v*fa/(fa-fb))));
  }d2.poly=out;
  // D4: clearance first, then rotate the complete block/loggia about the
  // SOUTH front end. A centre pivot would pinch the fixed D8 lane.
  const pivot=d4.loggia[2],shift=w2.n.map(v=>v*(d4.frontFenceDistance-dot(sub(pivot,w2.a),w2.n))),movedPivot=add(pivot,shift);
  const angle=Math.atan2(w2.u[1],w2.u[0])-Math.atan2(dt[1],dt[0]),c=Math.cos(angle),s=Math.sin(angle);
  const rotate=p=>{const v=sub(add(p,shift),movedPivot);return add(movedPivot,[c*v[0]-s*v[1],s*v[0]+c*v[1]-d4.northShift]);};
  d4.poly=d4.poly.map(rotate);d4.loggia=d4.loggia.map(rotate);
  // Photo N139/N027: the corner tree has a raised planter INSIDE both walls.
  const tree=data.overrides.T24,aa=dot(w1.a,w1.n)+tree.eastFenceDistance,bb=dot(w3.a,w3.n)+tree.northFenceDistance,den=w1.n[0]*w3.n[1]-w1.n[1]*w3.n[0];
  e.T24={id:'T24',kind:'tree',...clone(tree),point:[(aa*w3.n[1]-w1.n[1]*bb)/den,(w1.n[0]*bb-aa*w3.n[0])/den],height_m:{top_est:tree.height,crown_radius:tree.crownRadius}};
  const clockN=unit(sub(e.G1.point,e.C1.point));e.C1.point=add(e.C1.point,clockN.map(v=>v*e.C1.frontOffset));
  // Symmetric gatehouses, preserving their photographed 3.3 x 3.9 m forms.
  const g=e.G1,gdir=[Math.cos(g.facing_deg*Math.PI/180),Math.sin(g.facing_deg*Math.PI/180)];
  for(const id of ['G1a','G1b']){const q=e[id],target=add(add(g.point,gdir.map(v=>v*q.offset)),[-Math.sin(g.facing_deg*Math.PI/180)*q.inset,Math.cos(g.facing_deg*Math.PI/180)*q.inset]);rigid(q,sub(target,q.point));}
  e.G1.pedestrian=[-1,1].map(s=>add(g.point,gdir.map(v=>v*g.pedestrianOffset*s)));
  // Exposed connector strips expand as the host faces retreat; lot footprints
  // of J1/J2 remain fixed and their junction edges are shared exactly.
  e.J1.yard_face=[e.D7.yard_face[0],e.D6.yard_face[0]];
  e.J2.yard_face=[e.D6.yard_face[1],e.D8.poly[0]];
  // Ground is later triangulated as the fixed lot minus these footprints.
  e.Y1.poly=[e.D7.yard_face[0],e.D6.yard_face[0],e.D6.yard_face[1],e.D8.poly[0],e.D8.yard_face[1],e.D7.yard_face[1]];
  for(const id of ['Y4','Y6'])e[id].poly=e[id].poly.map(p=>{
    const original=data.elements.find(q=>q.id==='D8').poly;
    const i=original.findIndex(q=>same(q,p));return i>=0?e.D8.poly[i]:p;
  });
  for(const q of Object.values(e)){
    if(q.poly){const edge=q.yard_face??[q.poly[0],q.poly[1]],u=unit(sub(edge[1],edge[0])),v=[-u[1],u[0]];
      q.basis={origin:edge[0],u,n:v,length:Math.hypot(...sub(edge[1],edge[0]))};
    }
    delete q.model;delete q.frame_stale;delete q.uncertain;
  }
  // D6CORE1: retain the shipped FLAGGAME/NQDANHNHAN1 overlays when regenerating.
  // These exact records are already in the owner-pinned live base.
  e.F1.height_m.top_model=17;e.F1.top=17.4;
  e.L2={id:'L2',kind:'door_anchor',host:'D8',floor:1,bayFromEast:3,verandaInset:1.1,roomsFromEast:['32','31','30']};
  return round({KV_YARD:kv,Y0:2,lot:data.lot,publicSurfaceExclusions:fixedStreetExclusions(data.lot),axis:{origin:o,a,n},frames:data.meta.frames,elements:e});
}

export function generate(data,kv=1.0493){
  return `// GENERATED by tools/nq/plan_from_v2b.mjs; do not edit.\n// plan sha256 ${data.sha256.plan}; photo-links sha256 ${data.sha256.photoLinks}; KV_YARD ${kv}.\nconst freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};\nexport const NQ_PLAN=freeze(${JSON.stringify(derivePlan(data,kv))});\nexport const {KV_YARD,Y0}=NQ_PLAN;\n`;
}
function main(args){
  const opt=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
  const data=args.includes('--import')?importSources(args[args.indexOf('--import')+1],args[args.indexOf('--import')+2]):JSON.parse(fs.readFileSync(DATA));
  const kv=Number(opt('--kv',1.0493)),out=path.resolve(opt('--out',path.join(ROOT,'js/lm/thptnq_plan.js')));
  fs.writeFileSync(out,generate(data,kv));console.log(JSON.stringify({out,kv,elements:data.elements.length,sha256:data.sha256}));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2));
