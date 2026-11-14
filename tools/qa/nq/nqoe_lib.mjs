// Deterministic evidence checks. Callers supply bytes/measurements; no I/O or GPU
// work happens in these functions. A passing fixture is never a live certificate.
import {createHash} from 'node:crypto';
import {inspectGLB, imageInfo, JOINTS} from '../../npcm/validate.mjs';

export const NQ_CLIPS = Object.freeze(['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand']);
export const NQ_PATHS = Object.freeze(['hs','hsw','cn','le'].flatMap(k =>
  ['male','female'].map(g => `assets/n2/nq_${k}_${g}.glb`)).sort());
export const NQ_ALL_PATHS = Object.freeze([...NQ_PATHS,...NQ_PATHS.map(p=>p.replace(/^assets\//,'assets_lite/'))].sort());
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sha1 = v => typeof v === 'string' && /^[a-f0-9]{40}$/.test(v);
const sha256 = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const finite = v => typeof v === 'number' && Number.isFinite(v);
const vec = (v,n=3) => Array.isArray(v) && v.length === n && v.every(finite);
const sameSet = (a,b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length
  && new Set(a).size === a.length && [...a].sort().join('\0') === [...b].sort().join('\0');
const verdict = (failures, facts={}) => ({pass:failures.length===0,failures,...facts});
const median = a => {const s=[...a].sort((x,y)=>x-y),i=s.length>>1;return s.length?(s.length%2?s[i]:(s[i-1]+s[i])/2):null;};
const distance = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]));

/** Inspect final GLB bytes, including compressed accessors, not manifest claims. */
export function glbFacts(bytes, {lite=false, oversize=false}={}) {
  const failures=[];
  try {
    if (!(bytes instanceof Uint8Array)) throw Error('GLB bytes required');
    const model=inspectGLB(Buffer.from(bytes)),g=model.json;
    if(g.buffers?.some(b=>b.uri)||g.images?.some(i=>i.uri)) failures.push('external resource');
    const clips=(g.animations??[]).map(a=>a.name);
    if(!sameSet(clips,NQ_CLIPS)) failures.push('exactly eight canonical clips required');
    const joints=g.skins?.[0]?.joints?.map(i=>g.nodes?.[i]?.name)??[];
    if(g.skins?.length!==1||!sameSet(joints,JOINTS)) failures.push('24 NPC5 joints required');
    let tris=0;
    for(const m of g.meshes??[]) for(const p of m.primitives??[]) {
      if((p.mode??4)!==4) throw Error('triangle primitive required');
      const pos=model.accessor(p.attributes?.POSITION);
      const ix=p.indices===undefined?null:model.accessor(p.indices);
      const count=ix?.length??pos.length/3;
      if(!pos.length||pos.length%3||count%3||ix?.some(i=>!Number.isInteger(i)||i<0||i>=pos.length/3)) throw Error('invalid triangle indices');
      tris+=count/3;
      const ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0);
      if(ji.length!==pos.length/3*4||jw.length!==ji.length) throw Error('skin dimensions');
      for(let i=0;i<jw.length;i+=4){
        if(Math.abs(jw[i]+jw[i+1]+jw[i+2]+jw[i+3]-1)>1e-4) throw Error('skin weights not normalized');
        for(let k=0;k<4;k++)if(jw[i+k]<0||jw[i+k]>1||!Number.isInteger(ji[i+k])||ji[i+k]<0||ji[i+k]>=24) throw Error('skin palette/weight');
      }
    }
    if(!tris||tris>(lite?14900:29900)) failures.push(lite?'lite triangle cap 14900':'full triangle cap 29900');
    for(const a of g.animations??[]) {
      if(!a.channels?.length||!a.samplers?.length) throw Error('empty animation');
      for(const c of a.channels)if(!a.samplers[c.sampler]||!g.nodes?.[c.target?.node])throw Error('invalid animation channel');
      for(const s of a.samplers){
        const input=model.accessor(s.input),output=model.accessor(s.output);
        if(!input.length||!output.length||input.some((v,i)=>i&&v<=input[i-1])) throw Error('invalid animation timeline');
      }
    }
    const maps=(g.images??[]).map(i=>{
      const info=imageInfo(Buffer.from(model.view(i.bufferView)),i.mimeType);
      if(!(info.w>0&&info.h>0)||Math.max(info.w,info.h)>(lite?1024:2048)) failures.push('texture dimension cap');
      return {width:info.w,height:info.h,encoding:info.encoding};
    });
    if(!maps.length) failures.push('embedded maps required');
    const meshopt=g.extensionsRequired?.includes('EXT_meshopt_compression')===true
      && g.bufferViews?.some(v=>!!v.extensions?.EXT_meshopt_compression)===true;
    if(lite&&!meshopt) failures.push('lite EXT_meshopt_compression required');
    if(bytes.byteLength>25*1024*1024&&(!oversize||lite)) failures.push('25 MiB cap; lite cannot be OVERSIZE');
    return verdict(failures,{bytes:bytes.byteLength,sha256:hash(bytes),tris,clips,joints,maps,meshopt,lite});
  } catch(error) {return verdict([...failures,error.message],{lite});}
}

/** Proof fields are computed by the I/O boundary from local Git and receipts.
 * No missing object, dry-run commit, or receipt is interpreted as approval. */
export function pinVerdict(proof={}) {
  if(!proof||typeof proof!=='object')return verdict(['pin proof required']);
  const failures=[],{p0,s,cQ2,b,published,publication,manifestText,objects,ancestors,filesAtS,filesAtParent,diff}=proof;
  for(const [name,value] of Object.entries({p0,s,cQ2,b}))if(!sha1(value))failures.push('missing/invalid '+name);
  let manifest;
  try {manifest=JSON.parse(manifestText);} catch {failures.push('Q2 manifest bytes unavailable/invalid');}
  if(!published||!publication) failures.push('published receipt and log receipt required');
  if(published?.published===false||/dry/i.test(published?.schema??''))failures.push('dry-run is not publication');
  if(manifest?.schema!=='hp.nqocq2-bundle/1') failures.push('Q2 manifest schema');
  if(!sha1(published?.parent)||manifest?.expectedParent!==published?.parent) failures.push('Q2 parent mismatch');
  if(typeof manifestText!=='string'||!sha256(published?.manifestSha256)||hash(manifestText??'')!==published?.manifestSha256) failures.push('manifest SHA256 mismatch');
  if(published?.assetsSha!==cQ2||!sha1(published?.assetsSha)) failures.push('published C_Q2 mismatch');
  if(proof.q2Parent!==published?.parent)failures.push('local C_Q2 parent mismatch');
  if(published?.files!==16||publication?.files!==16) failures.push('publication must contain 16 files');
  if(!sha256(published?.tarSha256)||published?.tarSha256!==publication?.tarSha256
    ||published?.parent!==publication?.parent||cQ2!==publication?.assetsSha) failures.push('publication/log disagreement');
  const rows=Array.isArray(manifest?.files)?manifest.files:[];
  if(!sameSet(rows.map(r=>r?.path),NQ_ALL_PATHS)) failures.push('exactly 16 canonical GLB rows required');
  const byPath=new Map(rows.filter(Boolean).map(r=>[r.path,r]));
  const validRow=r=>r&&sha256(r.sha256)&&Number.isSafeInteger(r.bytes)&&r.bytes>0;
  for(const row of rows)if(!validRow(row))failures.push('invalid file row '+row?.path);
  for(const commit of new Set([p0,s,cQ2,b,published?.parent]))if(!sha1(commit)||objects?.[commit]!==true) failures.push('missing local object '+String(commit));
  for(const from of new Set([p0,cQ2,b]))if(ancestors?.[`${from}:${s}`]!==true) failures.push('ancestry missing '+from+' -> '+s);
  const actual=Array.isArray(filesAtS)?filesAtS:[];
  if(!sameSet(actual.map(r=>r?.path),NQ_ALL_PATHS)) failures.push('all 16 S blobs required');
  for(const row of actual){const expected=byPath.get(row?.path);if(!validRow(row)||row.sha256!==expected?.sha256||row.bytes!==expected?.bytes)failures.push('S hash/bytes mismatch '+row?.path);}
  if(!Array.isArray(diff)) failures.push('P0..S diff required');
  const extras=new Map((Array.isArray(proof.certifiedExtras)?proof.certifiedExtras:[]).filter(Boolean).map(r=>[r.path,r]));
  let sidecars=0;
  for(const change of Array.isArray(diff)?diff:[]) {
    if(!change){failures.push('invalid diff row');continue;}
    if(!['A','M'].includes(change.status)){failures.push('forbidden diff status '+change.status+' '+change.path);continue;}
    const row=byPath.get(change.path),extra=extras.get(change.path);
    if(!row){
      const json=/^assets\/n2\/nq_[a-z0-9_]+\.json$/.test(change.path);
      if(json)sidecars++;
      if(!validRow(extra)||extra.status!==change.status||extra.sha256!==change.sha256||extra.bytes!==change.bytes
        ||(!json&&extra.absentAtP0!==true)||!sha1(extra.commit)||ancestors?.[`${extra.commit}:${s}`]!==true) failures.push('uncertified diff '+change.path);
      continue;
    }
    if(change.sha256!==row.sha256||change.bytes!==row.bytes) failures.push('diff final blob mismatch '+change.path);
    if(change.status==='M') {
      const previous=Array.isArray(filesAtParent)?filesAtParent.find(r=>r?.path===change.path):null;
      if(!sha256(row.previousSha256)||!Number.isSafeInteger(row.previousBytes)||row.previousBytes<=0
        ||row.previousSha256!==previous?.sha256||row.previousBytes!==previous?.bytes
        ||change.previousSha256!==row.previousSha256||change.previousBytes!==row.previousBytes) failures.push('uncertified modification '+change.path);
    }
  }
  if(sidecars>2) failures.push('more than two NQ sidecars');
  return verdict(failures,{p0,s,cQ2,b,files:rows});
}

/** Review the literal registry without evaluating browser modules. */
export function registrationVerdict(paths, collected) {
  const failures=[];
  if(!sameSet(paths,NQ_PATHS))failures.push('NQ_FILES must contain eight canonical paths');
  for(const p of NQ_PATHS)if(!collected?.includes(p))failures.push('not collected '+p);
  return verdict(failures);
}

const PERF=Object.freeze({T1:{tier:1,mem:300,calls:180,tris:1e6,deltaMem:18,deltaTris:6400,ratio:1.08,width:430,height:932,dsf:3},
  T2M:{tier:2,mem:450,calls:260,tris:1.8e6,deltaMem:70,deltaTris:12000,ratio:1.08,width:390,height:844},
  T3:{tier:3,mem:1536,calls:650,tris:6e6,deltaMem:70,deltaTris:12000,ratio:1.05,width:1280,height:720}});
export function perfVerdict(rows, profile) {
  const cap=PERF[profile],failures=[],pairs=[];
  if(!cap||!Array.isArray(rows)||!rows.length)return verdict(['profile and measured rows required']);
  if(rows.some(r=>!r||typeof r!=='object'))return verdict(['invalid measurement row']);
  let identity;
  const groups=new Map(),boots=rows.filter(r=>r.phase==='boot');
  if(boots.length!==4)failures.push('exactly four fresh-boot observations required');
  for(const row of rows){
    const label=`${row.view}/${row.pair}/${row.order}`;
    if(!/Apple/i.test(row.gpu??'')||!/Metal/i.test(row.gpu??'')||/SwiftShader|llvmpipe|software/i.test(row.gpu??''))failures.push('Apple Metal required '+label);
    if(row.tier!==cap.tier||row.profile!==profile||!sha1(row.s)||!sameSet(Object.keys(row.viewport??{}),['width','height'])
      ||row.viewport?.width!==cap.width||row.viewport?.height!==cap.height)failures.push('measurement identity '+label);
    const id=JSON.stringify([row.gpu,row.s,row.profile,row.tier,row.viewport,row.dsf,row.cpuThrottle]);
    if(identity&&id!==identity)failures.push('mixed measurement identities');identity??=id;
    if(profile==='T1'&&(row.dsf!==3||row.cpuThrottle!==4||row.touch!==true||row.ios!==true||row.fullNqRequests!==0))failures.push('iPhone/lite provenance '+label);
    if(profile==='T2M'&&row.touch!==true)failures.push('T2M touch provenance');
    if(!Array.isArray(row.errors)||row.errors.length||row.httpNqErrors!==0)failures.push('NQ/page/console errors '+label);
    for(const k of ['gpuMemMiB','calls','tris','programs','textures','frameP95'])if(!finite(row[k])||row[k]<0||(k==='frameP95'&&row[k]===0))failures.push('missing metric '+k+' '+label);
    if(!['A','B'].includes(row.side))failures.push('invalid side '+label);
    for(const k of ['calls','tris','programs','textures'])if(!Number.isSafeInteger(row[k]))failures.push('invalid count '+k+' '+label);
    if(!finite(row.settleMs)||row.settleMs<1800||!finite(row.loadsFlatMs)||row.loadsFlatMs<3000
      ||!Number.isSafeInteger(row.modelLoadsBefore)||row.modelLoadsBefore<0||row.modelLoadsBefore!==row.modelLoadsAfter)failures.push('unsettled measurement '+label);
    if(row.phase==='abba'){
      if(!Number.isInteger(row.pair)||row.pair<0||row.pair>=5||!Number.isInteger(row.order)||row.order<0||row.order>3||row.side!==['A','B','B','A'][row.order])failures.push('ABBA slot '+label);
      if(!Number.isInteger(row.frames)||row.frames<60||!finite(row.settleMs)||row.settleMs<1800
        ||!finite(row.loadsFlatMs)||row.loadsFlatMs<3000||!Number.isSafeInteger(row.modelLoadsBefore)
        ||row.modelLoadsBefore<0||row.modelLoadsBefore!==row.modelLoadsAfter)failures.push('unsettled/short sample '+label);
      const key=`${row.view}:${row.pair}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
    }else if(row.phase!=='boot')failures.push('unknown perf phase');
  }
  if(!rows.every(r=>finite(r.elapsedSeconds)&&r.elapsedSeconds>=0)||Math.max(...rows.map(r=>r.elapsedSeconds))<400)failures.push('400 seconds of evidence required');
  for(const order of ['A-first','B-first'])for(const side of ['A','B'])if(boots.filter(r=>r.bootOrder===order&&r.side===side).length!==1)failures.push('fresh boot missing/duplicated '+order+'/'+side);
  for(const order of ['A-first','B-first']){
    const a=boots.find(r=>r.bootOrder===order&&r.side==='A'),b=boots.find(r=>r.bootOrder===order&&r.side==='B');
    if(!a||!b)continue;
    for(const [key,limit,delta] of [['gpuMemMiB',cap.mem,cap.deltaMem*8],['calls',cap.calls,16],['tris',cap.tris,cap.deltaTris],['programs',Infinity,1]]){
      if((a[key]>limit?b[key]-a[key]>delta:b[key]>limit)||(key==='programs'&&b[key]-a[key]>delta))failures.push('fresh boot budget '+key+' '+order);
    }
  }
  for(const view of ['square','yard','far'])for(let i=0;i<5;i++){
    const group=groups.get(`${view}:${i}`)??[];
    if(group.length!==4||!sameSet(group.map(r=>r.order),[0,1,2,3])){failures.push('incomplete ABBA '+view+'/'+i);continue;}
    const a=group.filter(r=>r.side==='A'),b=group.filter(r=>r.side==='B');
    const pair={view,pair:i,inherited:[],delta:{},frameRatio:median(b.map(r=>r.frameP95))/median(a.map(r=>r.frameP95))};
    if(b.some(r=>r.extraTemplates!==8))failures.push('eight distinct outfits required '+view+'/'+i);
    for(const [key,limit,delta] of [['gpuMemMiB',cap.mem,cap.deltaMem*8],['calls',cap.calls,16],['tris',cap.tris,cap.deltaTris],['programs',Infinity,1]]){
      const base=median(a.map(r=>r[key])),candidate=Math.max(...b.map(r=>r[key]));pair.delta[key]=candidate-base;
      if(base>limit){pair.inherited.push(key);if(candidate-base>delta)failures.push('inherited delta '+key+' '+view+'/'+i);}
      else if(candidate>limit)failures.push('absolute budget '+key+' '+view+'/'+i);
      if(key==='programs'&&candidate-base>delta)failures.push('program delta '+view+'/'+i);
    }
    pairs.push(pair);
  }
  if(groups.size!==15)failures.push('exactly three views by five ABBA pairs required');
  for(const view of ['square','yard','far']){
    const ratios=pairs.filter(r=>r.view===view).map(r=>r.frameRatio);
    if(ratios.length!==5||!ratios.every(finite)||median(ratios)>cap.ratio)failures.push('frame p95 ratio '+view);
  }
  return verdict(failures,{profile,pairs,frameSignal:Object.fromEntries(['square','yard','far'].map(view=>{
    const ratios=pairs.filter(r=>r.view===view).map(r=>r.frameRatio);
    return[view,{medianRatio:median(ratios),slowerPairs:ratios.filter(r=>r>1).length,pairs:ratios.length}];
  })),finding:failures.length?'NQOD4R':null,memoryMeaning:'__hp.gfx.stats.bytes allocation estimates; not driver VRAM'});
}

export function slideVerdict(contacts, clip) {
  const failures=[],limit=clip==='Walk'?30:clip==='Run'?40:null;let maxMm=0;
  if(!limit||!Array.isArray(contacts)||!contacts.length)return verdict(['measured Walk/Run plant contacts required']);
  for(const contact of contacts){
    if(!Array.isArray(contact)||contact.length<2||contact.some(p=>!vec(p))){failures.push('invalid plant contact');continue;}
    for(let i=0;i<contact.length;i++)for(let j=0;j<i;j++)maxMm=Math.max(maxMm,1000*Math.hypot(contact[i][0]-contact[j][0],contact[i][2]-contact[j][2]));
  }
  if(maxMm>limit+1e-8)failures.push('plant slide exceeds '+limit+' mm');
  return verdict(failures,{maxMm,limitMm:limit});
}
export function groundGapVerdict(gaps) {
  const valid=Array.isArray(gaps)&&gaps.length>0&&gaps.every(finite);
  return verdict(!valid?['measured ground gaps required']:gaps.some(v=>v<-.02-1e-10||v>.03+1e-10)?['foot gap outside -2..+3 cm']:[],{min:valid?Math.min(...gaps):null,max:valid?Math.max(...gaps):null});
}
export function quaternionDegrees(a,b) {
  if(!vec(a,4)||!vec(b,4)||Math.abs(Math.hypot(...a)-1)>1e-3||Math.abs(Math.hypot(...b)-1)>1e-3)throw Error('unit quaternions required');
  const dot=a.reduce((s,v,i)=>s+v*b[i],0)/(Math.hypot(...a)*Math.hypot(...b));
  return 2*Math.acos(Math.min(1,Math.abs(dot)))*180/Math.PI;
}
export function loopSeamVerdict(start,end) {
  const failures=[];let maxDegrees=0;
  if(!start||!end||!Object.keys(start).length||!sameSet(Object.keys(start),Object.keys(end)))return verdict(['matching bone rotations required']);
  try{for(const bone of Object.keys(start))maxDegrees=Math.max(maxDegrees,quaternionDegrees(start[bone],end[bone]));}catch(e){failures.push(e.message);}
  if(maxDegrees>3+1e-8)failures.push('loop seam exceeds 3 degrees');
  return verdict(failures,{maxDegrees});
}
export function popVerdict(frames) {
  const failures=[];let maxDegreesPer60HzFrame=0,compared=0;
  if(!Array.isArray(frames)||frames.length<2)return verdict(['per-frame rotations required']);
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i],dt=b.t-a.t;
    if(!finite(a.t)||!finite(b.t)||dt<=0||dt>.05||!a.rotations||!b.rotations||!Object.keys(a.rotations).length||!sameSet(Object.keys(a.rotations),Object.keys(b.rotations))){failures.push('invalid frame sample');continue;}
    if(a.crossfade===true||b.crossfade===true)continue;
    try{for(const bone of Object.keys(a.rotations)){maxDegreesPer60HzFrame=Math.max(maxDegreesPer60HzFrame,quaternionDegrees(a.rotations[bone],b.rotations[bone])/(dt*60));compared++;}}catch(e){failures.push(e.message);}
  }
  if(!compared)failures.push('no non-crossfade observations');
  if(maxDegreesPer60HzFrame>25+1e-8)failures.push('non-crossfade pop exceeds 25 degrees/frame');
  return verdict(failures,{maxDegreesPer60HzFrame,compared});
}
export function hipsDriftVerdict(start,end) {
  if(!vec(start)||!vec(end))return verdict(['measured hips positions required']);
  const driftM=Math.hypot(end[0]-start[0],end[2]-start[2]);
  return verdict(driftM>.02+1e-10?['hips drift exceeds 2 cm/loop']:[],{driftM});
}
export function sitGapVerdict({hipsY,seatY,feetY,floorY}={}) {
  if(![hipsY,seatY,floorY].every(finite)||!Array.isArray(feetY)||feetY.length!==2||!feetY.every(finite))return verdict(['seat, hips and both feet measurements required']);
  const gapM=hipsY-seatY,feet=groundGapVerdict(feetY.map(y=>y-floorY)),failures=[...feet.failures];
  if(gapM<0||gapM>.03+1e-10)failures.push('sit hips-seat gap must be 0..3 cm');
  return verdict(failures,{gapM,feet});
}
export function stretchVerdict(bindEdges,skinnedEdges) {
  const failures=[];let maxRatio=0;
  if(!Array.isArray(bindEdges)||!bindEdges.length||!Array.isArray(skinnedEdges)||bindEdges.length!==skinnedEdges.length)return verdict(['matching bind/skinned cloth edges required']);
  for(let i=0;i<bindEdges.length;i++){
    const a=bindEdges[i],b=skinnedEdges[i];
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==2||b.length!==2||![...a,...b].every(v=>vec(v))||distance(...a)<=1e-8){failures.push('invalid cloth edge');continue;}
    maxRatio=Math.max(maxRatio,distance(...b)/distance(...a));
  }
  if(maxRatio>1.5+1e-10)failures.push('cloth stretch exceeds 1.5');
  return verdict(failures,{maxRatio});
}

// CIEDE2000, D65 Lab inputs. No RGB distance substituted for the colour gate.
export function deltaE00(a,b) {
  if(!vec(a)||!vec(b))throw Error('finite Lab colours required');
  const rad=d=>d*Math.PI/180,deg=r=>(r*180/Math.PI+360)%360;
  const [l1,a1,b1]=a,[l2,a2,b2]=b,c1=Math.hypot(a1,b1),c2=Math.hypot(a2,b2),c=(c1+c2)/2;
  const g=.5*(1-Math.sqrt(c**7/(c**7+25**7))),ap1=(1+g)*a1,ap2=(1+g)*a2,cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2);
  const h1=cp1?deg(Math.atan2(b1,ap1)):0,h2=cp2?deg(Math.atan2(b2,ap2)):0;
  const dl=l2-l1,dc=cp2-cp1,dh=!cp1||!cp2?0:Math.abs(h2-h1)<=180?h2-h1:h2-h1>180?h2-h1-360:h2-h1+360;
  const dH=2*Math.sqrt(cp1*cp2)*Math.sin(rad(dh/2)),lm=(l1+l2)/2,cm=(cp1+cp2)/2;
  const hm=!cp1||!cp2?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:h1+h2<360?(h1+h2+360)/2:(h1+h2-360)/2;
  const t=1-.17*Math.cos(rad(hm-30))+.24*Math.cos(rad(2*hm))+.32*Math.cos(rad(3*hm+6))-.20*Math.cos(rad(4*hm-63));
  const sl=1+.015*(lm-50)**2/Math.sqrt(20+(lm-50)**2),sc=1+.045*cm,sh=1+.015*cm*t;
  const rt=-2*Math.sqrt(cm**7/(cm**7+25**7))*Math.sin(rad(60*Math.exp(-(((hm-275)/25)**2))));
  return Math.sqrt((dl/sl)**2+(dc/sc)**2+(dH/sh)**2+rt*(dc/sc)*(dH/sh));
}
export function scopeVerdict(row={}) {
  if(!row||typeof row!=='object')return verdict(['scope measurements required']);
  const failures=[],{key,gender,logoPixels,tag,navyRegions,extras,colours}=row;
  const uniform=key==='nq_hs'||key==='nq_hsw',femaleHs=key==='nq_hs'&&gender==='female';
  if(!['nq_hs','nq_hsw','nq_cn','nq_le'].includes(key)||!['male','female'].includes(gender))failures.push('look/gender required');
  const regions=['rightSleeve','leftSleeve','chest','back'];
  if(!logoPixels||regions.some(k=>!Number.isSafeInteger(logoPixels[k])||logoPixels[k]<0))failures.push('measured logo regions required');
  else for(const r of regions)if((uniform&&r==='rightSleeve')?logoPixels[r]<=0:logoPixels[r]!==0)failures.push('logo scope '+r);
  if(typeof tag!=='string'||(femaleHs?tag!=='THPT NGÔ QUYỀN':tag!==''))failures.push('tag scope/spelling');
  if(!Array.isArray(navyRegions))failures.push('measured navy regions required');
  if(femaleHs&&(!row.patchVisible||!row.diacriticsVerified||!['collar','lapels','cuffs','patch'].every(r=>navyRegions?.includes(r))
    ||navyRegions?.some(r=>!['collar','lapels','cuffs','patch','trousers'].includes(r))))failures.push('female HS navy/tag scope');
  if(key==='nq_hs'&&gender==='male'&&(row.chestNavyPixels!==0||row.pocketEdgesVisible!==true))failures.push('male HS chest/pocket');
  if(key==='nq_hsw'&&(row.stripesFrontContinuous!==true||row.stripesBackContinuous!==true||!['collar','hem','cuffs'].every(r=>navyRegions?.includes(r))
    ||navyRegions?.some(r=>!['collar','hem','cuffs','trousers'].includes(r))))failures.push('winter stripes/navy');
  if(!Array.isArray(extras)||new Set(extras).size!==extras.length||extras.some(x=>!['cap','tassel','bow'].includes(x))
    ||(key==='nq_cn'?!extras?.includes('cap')||!extras?.includes('tassel'):extras?.includes('cap')||extras?.includes('tassel'))
    ||(extras?.includes('bow')&&!femaleHs))failures.push('cap/tassel/bow scope');
  const deltas=[];
  if(!Array.isArray(colours)||!colours.length)failures.push('approved-concept colour samples required');
  else for(const c of colours){try{const d=deltaE00(c.actual,c.approved);deltas.push(d);if(d>18)failures.push('colour DeltaE00 exceeds 18');}catch(e){failures.push(e.message);}}
  return verdict(failures,{deltaE00:deltas});
}
export function diagDelta(base,candidate) {
  if(!Array.isArray(base)||!Array.isArray(candidate))return verdict(['both diagnostic lists required']);
  const identity=r=>typeof r==='string'?r:JSON.stringify([r.kind,r.class,r.message]);
  const remaining=new Map();for(const row of base){const k=identity(row);remaining.set(k,(remaining.get(k)??0)+1);}
  const added=[];for(const row of candidate){const k=identity(row),n=remaining.get(k)??0;if(n)remaining.set(k,n-1);else added.push(row);}
  return verdict(added.map(r=>'new diagnostic '+identity(r)),{added});
}
