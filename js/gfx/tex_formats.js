/** Pure r186 KTX2Loader format/size contract. budget = {profiles: BUDGET, rules}.
 * Rules are supplied by the caller; this module never fetches policy or imports tools.
 */
const TARGETS = Object.freeze({
  ASTC_4x4: {format:37808,bpp:8,block:[4,4,16],transcoder:10},
  BC7: {format:36492,bpp:8,block:[4,4,16],transcoder:7},
  BC1: {format:33777,bpp:4,block:[4,4,8],transcoder:2},
  BC3: {format:33779,bpp:8,block:[4,4,16],transcoder:3},
  ETC2_RGB: {format:37492,bpp:4,block:[4,4,8],transcoder:0},
  ETC2_RGBA: {format:37496,bpp:8,block:[4,4,16],transcoder:1},
  ETC1: {format:36196,bpp:4,block:[4,4,8],transcoder:0},
  RGBA32: {format:1023,bpp:32,block:[1,1,4],transcoder:13},
});
export function predictFormat(mapKind, caps = {}) {
  if (!['albedo','albedoA','nrao','mask'].includes(mapKind)) throw new RangeError(`Unknown map kind: ${mapKind}`);
  const alpha=mapKind==='albedoA'||mapKind==='nrao', uastc=mapKind==='nrao';
  // ETC1S: ETC2 > ETC1 (opaque only) > BC7 > BC1/3. UASTC: ASTC > BC7 > ETC2 > ETC1 (opaque only) > BC1/3.
  const order=uastc?['astc','bptc','etc2','etc1','s3tc']:['etc2','etc1','bptc','s3tc'];
  let name='RGBA32';
  for(const cap of order) {
    if(!caps[cap] || (cap==='etc1'&&alpha))continue;
    name=({astc:'ASTC_4x4',bptc:'BC7',etc2:alpha?'ETC2_RGBA':'ETC2_RGB',etc1:'ETC1',s3tc:alpha?'BC3':'BC1'})[cap];break;
  }
  const t=TARGETS[name];return {name,...t,block:[...t.block],fallback:name==='RGBA32'};
}
export function formatTarget(enumValue) {
  for(const [name,t] of Object.entries(TARGETS))if(t.format===enumValue)return {name,...t,block:[...t.block],fallback:name==='RGBA32'};
  throw new RangeError(`Unknown texture target enum: ${enumValue}`);
}
export function levelBytes(w,h,target) {
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)throw new RangeError('Invalid texture size');
  const [bw,bh,bytes]=target.block;return Math.ceil(w/bw)*Math.ceil(h/bh)*bytes;
}
export function mipCount(w,h) { return Math.floor(Math.log2(Math.max(w,h)))+1; }
export function chainBytes(w,h,levels,target,layers=1) {
  if(!Number.isInteger(levels)||levels<1||!Number.isInteger(layers)||layers<1)throw new RangeError('Invalid mip/layer count');
  let sum=0;for(let i=0;i<levels;i++){sum+=levelBytes(w,h,target)*layers;w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));}return sum;
}
function context(budget) {
  const profiles=budget?.profiles??budget, rules=budget?.rules;
  if(!profiles?.T3||!profiles?.T2M||!profiles?.T0)throw new TypeError('Texture budget needs the owner profile table');
  return {profiles,rules};
}
export function variantSize(row,file,budget) {
  const declared=(row.maps?.albedo??row.maps?.mask)?.variants;
  if(declared){
    const size=declared[file];
    if(!size||![size.w,size.h].every(n=>Number.isSafeInteger(n)&&n>0)||size.levels!==mipCount(size.w,size.h))throw new TypeError(`Invalid variant dimensions: ${row.uid??row.id}/${file}`);
    return {w:size.w,h:size.h};
  }
  const {profiles,rules}=context(budget),sizes=rules?.sizes;
  const b=profiles[file==='full'?(sizes?.fullProfile??'T3'):(sizes?.liteProfile??'T2M')];
  const hero=!!row.hero&&!['decal','poster','mask','card'].includes(row.kind);
  let edge=hero?b.heroTexRes:b.tilingTexRes;
  if(row.kind==='mask')edge/=sizes?.maskDivisor??2;
  const sourceW=row.w??row.maps?.albedo?.w??row.maps?.mask?.w,sourceH=row.h??row.maps?.albedo?.h??row.maps?.mask?.h;
  if(!sourceW||!sourceH)throw new TypeError(`Missing dimensions: ${row.uid??row.id}`);
  const scale=Math.min(1,edge/Math.max(sourceW,sourceH));
  return {w:Math.max(1,Math.floor(sourceW*scale)),h:Math.max(1,Math.floor(sourceH*scale))};
}
export function pickVariant(profile,row,budget) {
  const {profiles,rules}=context(budget),b=profiles[profile];if(!b)throw new RangeError(`Unknown profile: ${profile}`);
  const full=rules?.sizes?.fullProfiles??['T3','T2'];let file=full.includes(profile)?'full':'lite';
  let desired=!!row.hero&&b.heroTexRes!=null&&!['decal','poster','mask','card'].includes(row.kind)?b.heroTexRes:b.tilingTexRes;
  if(row.kind==='mask')desired/=rules?.sizes?.maskDivisor??2;
  if((rules?.sizes?.rowLiteProfiles??['T1']).includes(profile))desired=Math.min(desired,row.lite??((rules?.sizes?.t1DetailClasses??['ground.','wall.']).some(c=>row.class?.startsWith(c))?b.tilingTexRes:profiles[rules?.sizes?.fallbackLiteProfile??'T0'].tilingTexRes));
  let base=variantSize(row,file,budget);
  // Published source sizes can be below the policy cap. Use the FULL chain
  // when its mip can supply that cap; never pretend a smaller LITE has it.
  if(file==='lite'&&(row.maps?.albedo??row.maps?.mask)?.variants&&Math.max(base.w,base.h)<desired){
    const larger=variantSize(row,'full',budget);
    if(Math.max(larger.w,larger.h)>Math.max(base.w,base.h)){file='full';base=larger;}
  }
  let w=base.w,h=base.h,skipLevels=0;
  while(Math.max(w,h)>desired && (w>1||h>1)){w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));skipLevels++;}
  return {file,topSize:Math.max(w,h),skipLevels,w,h,levels:mipCount(w,h)};
}
export function rowMapKinds(row) {
  if(row.maps)return Object.keys(row.maps);
  return row.kind==='mask'?['mask']:['decal','poster','card'].includes(row.kind)?['albedo']:['albedo','nrao'];
}
export function mapKind(row,map) {return map==='albedo'&&((row.alphaMeaning&&row.alphaMeaning!=='none')||row.hasAlpha||row.alphaFromDark||row.metalMask)?'albedoA':map;}
export function residentBytes(rows,profile,caps,budget) {
  let bytes=0;const byFormat={},perRow=[];
  for(const row of rows) {
    const v=pickVariant(profile,row,budget);let rowBytes=0;const maps={};
    for(const map of rowMapKinds(row)){
      const target=predictFormat(mapKind(row,map),caps),layers=row.maps?.[map]?.layers??1;
      const n=chainBytes(v.w,v.h,v.levels,target,layers);rowBytes+=n;byFormat[target.name]=(byFormat[target.name]??0)+n;maps[map]={bytes:n,target:target.name};
    }
    bytes+=rowBytes;perRow.push({uid:row.uid,bytes:rowBytes,variant:v,maps});
  }
  return {bytes,MiB:bytes/1048576,byFormat,rows:perRow};
}
export function fitsBudget(rows,profile,caps,budget) {
  const resident=residentBytes(rows,profile,caps,budget),{profiles}=context(budget),limit=profiles[profile].gfx2TexMiB*1048576;
  return {...resident,limit,fits:resident.bytes<=limit,overBytes:Math.max(0,resident.bytes-limit)};
}
