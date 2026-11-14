// Pure certificate rules: callers supply observations; absent evidence never passes.
export const CLIPS = Object.freeze(['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand']);
export const NPC5_JOINTS = Object.freeze(['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase','Spine02','Spine01','Spine','LeftShoulder','LeftArm','LeftForeArm','LeftHand','neck','Head','head_end','headfront','RightShoulder','RightArm','RightForeArm','RightHand']);
export const NQ_PATHS = Object.freeze(['assets','assets_lite'].flatMap(d => ['hs','hsw','cn','le'].flatMap(k => ['male','female'].map(g => `${d}/n2/nq_${k}_${g}.glb`))));
const finite = Number.isFinite;
const sameSet = (a,b) => Array.isArray(a) && a.length === b.length && new Set(a).size === b.length && b.every(x => a.includes(x));
const verdict = (failures, extra={}) => ({pass:failures.length === 0, failures, ...extra});
const median = a => { const s=a.slice().sort((a,b)=>a-b),n=s.length; return n ? (s[Math.floor((n-1)/2)]+s[Math.floor(n/2)])/2 : NaN; };
const epsilon = 1e-9;

function imageDimensions(bytes, mime) {
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (mime==='image/png' && bytes.length>=24 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71) return {width:d.getUint32(16),height:d.getUint32(20)};
  if (mime==='image/jpeg' && bytes.length>=4) {
    for(let i=2;i+8<bytes.length;){
      if(bytes[i++]!==255)continue;
      const marker=bytes[i++];if(marker===216||marker===217)continue;
      const n=d.getUint16(i);if(n<2||i+n>bytes.length)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker))return {width:d.getUint16(i+5),height:d.getUint16(i+3)};
      i+=n;
    }
  }
  return {width:null,height:null};
}
export function glbFacts(input) {
  if (!(input instanceof Uint8Array) || input.byteLength<20) throw new Error('GLB header missing');
  const d=new DataView(input.buffer,input.byteOffset,input.byteLength);
  if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)throw new Error('GLB magic/version');
  if(d.getUint32(8,true)!==input.byteLength)throw new Error('GLB length mismatch');
  let doc,bin=new Uint8Array(),jsonCount=0,binCount=0;
  for(let pos=12;pos<input.byteLength;){
    if(pos+8>input.byteLength)throw new Error('GLB chunk header length');
    const n=d.getUint32(pos,true),kind=d.getUint32(pos+4,true);pos+=8;
    if(n%4||pos+n>input.byteLength)throw new Error('GLB chunk length');
    if(kind===0x4e4f534a){jsonCount++;doc=JSON.parse(new TextDecoder().decode(input.subarray(pos,pos+n)).trim());}
    else if(kind===0x004e4942){binCount++;bin=input.subarray(pos,pos+n);}
    pos+=n;
  }
  if(jsonCount!==1||binCount>1||doc?.asset?.version!=='2.0')throw new Error('GLB JSON/BIN invalid');
  const access=doc.accessors||[],primitives=(doc.meshes||[]).flatMap(m=>m.primitives||[]);
  let triangles=0;
  for(const p of primitives){
    const count=access[p.indices??p.attributes?.POSITION]?.count;
    if(!Number.isInteger(count)||count<0)throw new Error('GLB primitive accessor');
    if((p.mode??4)===4){if(count%3)throw new Error('GLB triangle index count');triangles+=count/3;}
    else if([5,6].includes(p.mode))triangles+=Math.max(0,count-2);
    else throw new Error('GLB non-triangle primitive');
  }
  const maps=(doc.images||[]).map(image=>{
    const bv=doc.bufferViews?.[image.bufferView];
    if(!bv||bv.buffer!==0||!Number.isInteger(bv.byteLength)||(bv.byteOffset??0)+bv.byteLength>bin.length)return {width:null,height:null,mime:image.mimeType,external:true};
    return {...imageDimensions(bin.subarray(bv.byteOffset??0,(bv.byteOffset??0)+bv.byteLength),image.mimeType),mime:image.mimeType,bytes:bv.byteLength};
  });
  const joints=[...new Set((doc.skins||[]).flatMap(s=>s.joints||[]))].map(i=>doc.nodes?.[i]?.name);
  return {bytes:input.byteLength,triangles,clips:(doc.animations||[]).map(a=>a.name),joints,maps,
    meshopt:(doc.extensionsUsed||[]).includes('EXT_meshopt_compression'),meshes:doc.meshes?.length??0};
}
export function glbVerdict(f, tier, {oversize=false}={}) {
  const failures=[],lite=tier==='lite';
  if(!f||!['full','lite'].includes(tier))return verdict(['invalid facts/tier']);
  if(!finite(f.triangles)||f.triangles<=0||f.triangles>(lite?14900:29900))failures.push('triangle cap');
  if(!sameSet(f.clips,CLIPS))failures.push('eight exact clips');
  if(!sameSet(f.joints,NPC5_JOINTS))failures.push('24 NPC5 joints');
  if(!f.maps?.length||f.maps.some(m=>!finite(m.width)||!finite(m.height)||m.width<=0||m.height<=0||Math.max(m.width,m.height)>(lite?1024:2048)))failures.push('texture dimensions');
  if(lite&&!f.meshopt)failures.push('lite meshopt');
  if(!finite(f.bytes)||f.bytes<=0||(!oversize&&f.bytes>25*1024*1024))failures.push('byte cap');
  return verdict(failures);
}
export function pinVerdict(p) {
  const f=[],r=p?.receipt,log=p?.published,rows=p?.files||[];
  if(p?.schema!=='hp.nqocq2-bundle/1')f.push('manifest schema');
  if(!r||r.files!==16||r.parent!==p.expectedParent||r.assetsSha!==p.S||r.manifestSha256!==p.manifestSha256||!/^[a-f0-9]{64}$/.test(p.manifestSha256||''))f.push('receipt/manifest');
  if(!log||log.assetsSha!==p.S||log.parent!==r?.parent||log.files!==16||log.tarSha256!==r?.tarSha256||!/^[a-f0-9]{64}$/.test(log.tarSha256||''))f.push('publication');
  if(!p?.requiredAncestors?.length||p.requiredAncestors.some(sha=>!p.ancestors?.some(a=>a.sha===sha&&a.ok===true)))f.push('ancestry');
  if(!sameSet(rows.map(x=>x.path),NQ_PATHS)||rows.some(x=>!/^[a-f0-9]{64}$/.test(x.sha256||'')||x.actualSha256!==x.sha256||!Number.isInteger(x.bytes)||x.bytes<=0||x.actualBytes!==x.bytes))f.push('sixteen certified hashes/bytes');
  if(!p?.diff?.length||p.diff.some(x=>{
    if(!NQ_PATHS.includes(x.path)||!['A','M'].includes(x.status))return true;
    if(x.status==='M'){const row=rows.find(r=>r.path===x.path);return !row||!finite(row.previousBytes)||row.previousBytes!==x.parentBytes||row.previousSha256!==x.parentSha256||!/^[a-f0-9]{64}$/.test(row.previousSha256||'');}
    return false;
  })||new Set(p?.diff?.map(x=>x.path)).size!==p?.diff?.length)f.push('certified diff');
  return verdict(f);
}
const profiles = Object.freeze({T1:{tier:1,mem:300,calls:180,tris:1e6,memDelta:18,triDelta:8*800,ratio:1.08},T2M:{tier:2,mem:450,calls:260,tris:1.8e6,memDelta:70,triDelta:8*1500,ratio:1.08},T3:{tier:3,mem:1536,calls:650,tris:6e6,memDelta:70,triDelta:8*1500,ratio:1.05}});
export function perfVerdict(rows, profile) {
  const f=[],budget=profiles[profile];if(!budget)return verdict(['profile']);
  if(!Array.isArray(rows)||!rows.length)return verdict(['no measured rows']);
  const metrics=['gpuMemMiB','calls','tris','programs','frame_p95'];
  if(rows.some(r=>r.valid!==true||r.errors!==0||(!Number.isInteger(r.frames)||r.frames<60)||r.tier!==budget.tier||r.profile!==profile||!/Apple/i.test(r.gpu)||/SwiftShader|llvmpipe|software/i.test(r.gpu)||!r.viewport||!/^[a-f0-9]{40}$/.test(r.S||'')||metrics.some(k=>!finite(r[k])||r[k]<0)||r.frame_p95<=0||!Number.isInteger(r.distinctTemplates)||r.distinctTemplates<1||r.distinctTemplates>8))f.push('invalid measurement identity/counters');
  const groups=new Map();
  for(const r of rows){const cold=r.phase==='fresh',k=[r.view,cold?'fresh':r.pair].join('|');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(cold?{...r,order:r.run}:r);}
  const views=new Map();for(const r of rows.filter(r=>r.phase!=='fresh')){if(!views.has(r.view))views.set(r.view,new Set());views.get(r.view).add(r.pair);}
  if(!views.size)f.push('ABBA observations missing');
  if(rows.some(r=>r.phase==='fresh')&&!groups.has('square|fresh'))f.push('square fresh boots missing');
  if([...views].some(([v,pairs])=>!v||pairs.size<5))f.push('five ABBA pairs per view required');
  const comparisons=[];
  for(const [id,g]of groups){
    const sorted=g.slice().sort((a,b)=>a.order-b.order);
    if(sorted.length!==4||sorted.some((r,i)=>r.order!==i||r.side!==['A','B','B','A'][i])||g.some(r=>['gpu','tier','profile','viewport','S','distinctTemplates'].some(k=>r[k]!==g[0][k]))){f.push('incomplete/incompatible ABBA '+id);continue;}
    const a=Object.fromEntries(metrics.map(k=>[k,median(g.filter(r=>r.side==='A').map(r=>r[k]))]));
    const b=Object.fromEntries(metrics.map(k=>[k,median(g.filter(r=>r.side==='B').map(r=>r[k]))]));
    const inherited=a.gpuMemMiB>budget.mem||a.calls>budget.calls||a.tris>budget.tris;
    const delta=Object.fromEntries(metrics.map(k=>[k,b[k]-a[k]]));
    const failures=[];
    if(inherited){
      if(delta.gpuMemMiB>budget.memDelta*g[0].distinctTemplates+epsilon)failures.push('GPU memory delta');
      if(delta.calls>16)failures.push('calls +16');
      if(delta.programs>1)failures.push('programs +1');
      if(delta.tris>budget.triDelta)failures.push('triangle delta');
    }else{
      if(b.gpuMemMiB>budget.mem)failures.push('GPU memory budget');
      if(b.calls>budget.calls)failures.push('call budget');
      if(b.tris>budget.tris)failures.push('triangle budget');
    }
    if(b.frame_p95/a.frame_p95>budget.ratio+epsilon)failures.push('frame p95 ratio');
    comparisons.push({id,a,b,delta,inherited,ratio:b.frame_p95/a.frame_p95,failures});
    f.push(...failures.map(reason=>id+': '+reason));
  }
  return verdict(f,{profile,budget,inherited:comparisons.some(c=>c.inherited),comparisons,finding:f.length?'NQOD4R':null});
}
const vec = (p,n=3) => Array.isArray(p)&&p.length===n&&p.every(finite);
const horizontal = (a,b) => Math.hypot(a[0]-b[0],a[2]-b[2]);
export function slideVerdict(samples, clip) {
  let max=0,anchor=null,count=0;const limit=clip==='Walk'?.03:clip==='Run'?.04:NaN;
  for(const s of samples||[]){if(!vec(s.position)||typeof s.planted!=='boolean')return verdict(['invalid plant observation']);if(!s.planted){anchor=null;continue;}if(!anchor)anchor=s.position;else{max=Math.max(max,horizontal(anchor,s.position));count++;}}
  return verdict(!count||!finite(limit)||max>limit+epsilon?['plant slide']:[],{maxM:max,limitM:limit,plantIntervalsWithMotion:count});
}
export function groundGapVerdict(gaps) {
  const ok=Array.isArray(gaps)&&gaps.length>0&&gaps.every(finite);
  const min=ok?Math.min(...gaps):null,max=ok?Math.max(...gaps):null;
  return verdict(!ok||min<-.02-epsilon||max>.03+epsilon?['ground gap']:[],{minM:min,maxM:max});
}
export function hipsDriftVerdict(first,last) {
  const drift=vec(first)&&vec(last)?horizontal(first,last):NaN;
  return verdict(!finite(drift)||drift>.02+epsilon?['hips drift']:[],{driftM:finite(drift)?drift:null});
}
export function quaternionAngle(a,b) {
  if(!vec(a,4)||!vec(b,4))return NaN;
  const na=Math.hypot(...a),nb=Math.hypot(...b);if(na<=0||nb<=0)return NaN;
  return 2*Math.acos(Math.min(1,Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0)/(na*nb))))*180/Math.PI;
}
export function loopSeamVerdict(bones) {
  const angles=(bones||[]).map(b=>({bone:b.bone,angle:quaternionAngle(b.first,b.last)}));
  return verdict(!angles.length||angles.some(a=>!a.bone||!finite(a.angle)||a.angle>3+epsilon)?['loop seam']:[],{angles});
}
export function popVerdict(frames) {
  const angles=(frames||[]).map(s=>({angle:quaternionAngle(s.from,s.to)/(s.dt*60),crossfade:s.crossfade,dt:s.dt}));
  return verdict(!angles.length||angles.some(s=>!finite(s.angle)||!finite(s.dt)||s.dt<=0||typeof s.crossfade!=='boolean'||(!s.crossfade&&s.angle>25+epsilon))?['non-crossfade pop']:[],{maxDegPer60Hz:angles.length?Math.max(...angles.filter(s=>!s.crossfade).map(s=>s.angle),0):null});
}
export function sitGapVerdict(samples) {
  const gaps=(samples||[]).map(s=>s.hipsY-s.seatY),feet=groundGapVerdict((samples||[]).map(s=>s.footGap));
  return verdict(!gaps.length||gaps.some(g=>!finite(g)||g<-epsilon||g>.03+epsilon)||!feet.pass?['sit hips/feet gap']:[],{gapsM:gaps,feet});
}
export function stretchVerdict(edges) {
  const ratios=(edges||[]).map(e=>e.skinned/e.bind);
  return verdict(!ratios.length||edges.some(e=>!finite(e.bind)||e.bind<=0||!finite(e.skinned)||e.skinned<0)||ratios.some(r=>!finite(r)||r>1.5+epsilon)?['hem/flap stretch']:[],{maxRatio:ratios.length?Math.max(...ratios):null});
}
export function gestureVerdict(clip, samples) {
  if(!samples?.length||samples.some(s=>!vec(s.hand)||!vec(s.head)))return verdict(['gesture observations missing']);
  if(clip==='Wave'){const peak=Math.max(...samples.map(s=>s.hand[1]-s.head[1]));return verdict(peak<=-.1?['wave hand peak']:[],{peakRelativeM:peak});}
  if(clip==='Phone'){const fraction=samples.filter(s=>Math.hypot(...s.hand.map((v,i)=>v-s.head[i]))<=.2+epsilon).length/samples.length;return verdict(fraction<.5?['phone hand distance']:[],{nearFraction:fraction});}
  return verdict(['gesture clip']);
}
export function scopeVerdict(s) {
  const f=[],hs=s?.key==='hs',winter=s?.key==='hsw',cn=s?.key==='cn',female=s?.gender==='female';
  if(!s||!['hs','hsw','cn','le'].includes(s.key)||!['male','female'].includes(s.gender)||s.reviewed!==true)return verdict(['scope review missing']);
  if(!Array.isArray(s.logos)||!sameSet(s.logos,hs||winter?['right_upper_sleeve']:[]))f.push('right sleeve only logo');
  if(hs&&female){if(s.tag!=='THPT NGÔ QUYỀN'||s.tagLocation!=='left_chest')f.push('female tag/diacritics');if(!Array.isArray(s.navyRegions)||s.navyRegions.some(x=>!['collar','v_lapels','cuffs','patch'].includes(x)))f.push('female navy regions');}
  else if(s.tag!==null&&s.tag!=='')f.push('unexpected lettering');
  if(hs&&!female&&(s.chestNavyPixels!==0||s.pocketEdgesVisible!==true))f.push('male white chest/pocket');
  if(winter&&(s.stripesContinuous!==true||!sameSet(s.navyRegions,['collar','hem','cuffs'])))f.push('winter stripes/navy');
  if(s.bow!==false&&!(hs&&female&&s.bow===true))f.push('bow scope');
  if(s.cap!==cn||s.tassel!==cn)f.push('cap/tassel scope');
  if(!s.deltaE00?.length||s.deltaE00.some(d=>!finite(d)||d>18))f.push('concept colour deltaE00');
  return verdict(f);
}
export function diagDelta(a,b) {
  if(!Array.isArray(a?.classes)||!Array.isArray(a?.js)||!Array.isArray(b?.classes)||!Array.isArray(b?.js))return verdict(['diagnostic observations missing']);
  const classes=b.classes.filter(x=>!a.classes.includes(x)),js=b.js.filter(x=>!a.js.includes(x));
  return verdict(classes.length||js.length?['new diagnostic classes/JS errors']:[],{classes,js});
}
