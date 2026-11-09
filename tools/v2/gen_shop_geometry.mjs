#!/usr/bin/env node
// D7 is approved input. Only this generator writes shop_geometry_data.js.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

// Emitted with the data so generation and the runtime version boundary use
// precisely the same pure validator. No Node/browser dependency in its body.
export function shopGeometryDataProblem(data){
  const fail=reason=>reason;
  const finite=Number.isFinite;
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
  // D7 frames are rounded to three decimal places, coordinates to centimetres.
  const unit=p=>point(p)&&Math.abs(Math.hypot(...p)-1)<=0.0015;
  const rect=r=>r&&[r.minX,r.maxX,r.minZ,r.maxZ].every(finite)&&r.minX<r.maxX&&r.minZ<r.maxZ;
  const ids='hs.k1.quang_truong_nha_hat hs.k1.quan_hoa hs.k1.tuong_le_chan hs.k1.den_nghe hs.k1.rap_thang_tam hs.k2.nha_tho_lon hs.k2.bao_tang hs.k2.buu_dien hs.k2.hoang_van_thu hs.k2.dien_bien_phu hs.k3.cho_sat_cong_bac hs.k3.cho_sat_cong_nam hs.k3.ho_tam_bac hs.k3.den_tam_ky hs.k3.truong_tran_phu hs.k4.ben_binh hs.k4.pho_ben_binh hs.k4.cu_chinh_lan hs.k4.tam_bac_ben_song hs.k4.ha_ly hs.k5.ga_hai_phong hs.k5.ga_phia_nam hs.k5.nha_ken hs.k5.le_loi hs.k5.pham_ngu_lao hs.k6.cong_cang hs.k6.hoang_dieu hs.k6.le_thanh_tong hs.k6.minh_khai hs.k6.tran_khanh_du hs.k7.chua_du_hang hs.k7.dinh_hang_kenh hs.k7.du_hang hs.k7.ho_sen hs.k7.hang_kenh hs.k8.cong_viet_tiep hs.k8.viet_tiep_phia_san hs.k8.san_lach_tray hs.k8.lach_tray hs.k8.thanh_nien'.split(' ');
  if(data?.version!==1||data.frame?.units!=='m'||data.frame?.x!=='east'||data.frame?.z!=='south'||data.frame?.origin!=='opera')return fail('version_or_frame');
  const sources=data.provenance?.sources;
  if(data.provenance?.design!=='D7'||data.provenance?.sourceNoibo!=='44e739d9'||!Array.isArray(sources)||sources.length!==2||
    sources[0].file!=='fronts.json'||sources[0].bytes!==156306||sources[0].sha256!=='d5ac03ca8f5b6981283e3633aa313c25d228217272465fbcb424b520320ffcb7'||
    sources[1].file!=='cart_hotspots.json'||sources[1].bytes!==21548||sources[1].sha256!=='881a379fffb2a6a4168d61bf76c0944e03cc23c57b851f686196a9b308a7bacd')return fail('provenance');
  if(!Array.isArray(data.fronts)||data.fronts.length!==120||!Array.isArray(data.hotspots)||data.hotspots.length!==40)return fail('cardinality');
  const expected=new Set();
  for(let k=1;k<=8;k++)for(let n=1;n<=15;n++)expected.add(`lot.k${k}.f${String(n).padStart(2,'0')}`);
  let rects=0;
  for(const f of data.fronts){
    if(!f||!expected.delete(f.id)||f.zone!==f.id.split('.')[1])return fail('front_id');
    const z=f.doorZone;
    if(!f.door||![f.door.x,f.door.z,f.yaw,f.span,f.frontLen,f.roadHalfWidth,f.sidewalkW].every(finite)||
      f.span<=0||f.frontLen<=0||f.roadHalfWidth<=0||f.sidewalkW<=0||!point(f.wallA)||!point(f.wallB)||
      !unit(f.u)||!unit(f.n)||Math.abs(f.u[0]*f.n[0]+f.u[1]*f.n[1])>0.002||
      !z||!point(z.c)||!unit(z.u)||!finite(z.hu)||!finite(z.hn)||z.hu<=0||z.hn<=0||
      Math.hypot(z.u[0]-f.u[0],z.u[1]-f.u[1])>0.002||
      !Number.isInteger(f.building?.hintIndex)||f.building.hintIndex<0)return fail('front_frame:'+f.id);
    const dx=f.wallB[0]-f.wallA[0],dz=f.wallB[1]-f.wallA[1],length=Math.hypot(dx,dz);
    if(length<=0||Math.abs(length-f.span)>0.04||f.span>f.frontLen||Math.abs((dx*f.u[0]+dz*f.u[1])/length-1)>0.002||
      Math.hypot((f.wallA[0]+f.wallB[0])/2-f.door.x,(f.wallA[1]+f.wallB[1])/2-f.door.z)>0.03||
      Math.hypot(Math.sin(f.yaw)-f.n[0],Math.cos(f.yaw)-f.n[1])>0.002)return fail('front_bounds:'+f.id);
    const centreN=(f.sidewalkW+0.1)/2;
    if(Math.abs(f.span-Math.min(f.frontLen-0.6,8))>0.01||Math.abs(z.hu-(f.span/2+0.6))>0.011||
      Math.abs(z.hn-(f.sidewalkW+0.5)/2)>0.011||
      Math.hypot(z.c[0]-f.door.x-centreN*f.n[0],z.c[1]-f.door.z-centreN*f.n[1])>0.02)return fail('door_zone_coverage:'+f.id);
    const count=Math.ceil(2*z.hu/1.5);
    if(!Array.isArray(f.doorRects)||f.doorRects.length!==count)return fail('door_count:'+f.id);
    for(let i=0;i<count;i++){
      const r=f.doorRects[i];if(!rect(r))return fail('door_bounds:'+f.id);
      const a=-z.hu+2*z.hu*i/count,b=-z.hu+2*z.hu*(i+1)/count;
      const corners=[a,b].flatMap(u=>[-z.hn,z.hn].map(n=>[z.c[0]+u*z.u[0]+n*f.n[0],z.c[1]+u*z.u[1]+n*f.n[1]]));
      const bounds=[Math.min(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[1]))];
      if(['minX','maxX','minZ','maxZ'].some((key,j)=>Math.abs(r[key]-bounds[j])>0.03))return fail('door_coverage:'+f.id);
    }
    rects+=count;
  }
  if(expected.size||rects!==586)return fail('door_cardinality');
  const hotspots=new Set(ids),zones=new Map();
  for(const h of data.hotspots){
    if(!h||!hotspots.delete(h.id)||h.zone!==h.id.split('.')[1]||![h.x,h.z,h.radius,h.limit].every(finite)||
      h.radius!==25||h.limit!==3||!['sidewalk','plaza'].includes(h.surface))return fail('hotspot_id_or_bounds');
    zones.set(h.zone,(zones.get(h.zone)??0)+1);
  }
  if(hotspots.size||zones.size!==8||[...zones.values()].some(n=>n!==5))return fail('hotspot_cardinality');
  return null;
}

const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
export function generateShopGeometry(input){
  const manifest=JSON.parse(fs.readFileSync(path.join(input,'manifest.json'),'utf8'));
  if(manifest.schemaVersion!==1||manifest.design!=='D7'||manifest.sourceNoibo!=='44e739d9'||manifest.fronts!==120||manifest.hotspots!==40)throw Error('invalid_manifest');
  const sources=[],json={};
  // Verify exact approved source bytes before parsing/using geometry.
  for(const file of ['fronts.json','cart_hotspots.json','design_excerpt.md']){
    const bytes=fs.readFileSync(path.join(input,file)),row=manifest.files?.find(row=>row.name===file);
    if(!row||row.bytes!==bytes.length||row.sha256!==digest(bytes))throw Error('source_hash:'+file);
    if(file.endsWith('.json')){sources.push({file,bytes:bytes.length,sha256:digest(bytes)});json[file]=JSON.parse(bytes);}
  }
  const frontSource=json['fronts.json'],hotspotSource=json['cart_hotspots.json'];
  for(const source of [frontSource,hotspotSource])if(source.meta?.noibo!=='44e739d9'||!source.meta?.frame?.includes('+x east, +z SOUTH'))throw Error('source_frame');
  for(let i=1;i<=8;i++)if(frontSource.counts?.['k'+i]!==15)throw Error('source_counts');
  const fronts=frontSource.fronts?.map(f=>({id:f.id,zone:f.zone,door:f.door,yaw:f.yaw,u:f.u,n:f.n,span:f.span,frontLen:f.frontLen,
    wallA:f.wallA,wallB:f.wallB,roadHalfWidth:f.roadHalfWidth,sidewalkW:f.sidewalkW,building:{hintIndex:f.building?.hintIndex},doorZone:f.doorZone,doorRects:f.doorRects}));
  const hotspots=hotspotSource.hotspots?.map(h=>({id:h.id,zone:h.zone,x:h.x,z:h.z,radius:h.radius,limit:h.limit,surface:h.surface}));
  const data={version:1,frame:{units:'m',x:'east',z:'south',origin:'opera'},provenance:{design:'D7',sourceNoibo:manifest.sourceNoibo,sources},
    fronts:fronts?.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),hotspots:hotspots?.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)};
  const problem=shopGeometryDataProblem(data);if(problem)throw Error('invalid_geometry:'+problem);
  // One row per line; field/order choices above are stable across locales/time.
  const rows=JSON.stringify(data).replace('"fronts":[','"fronts":[\n').replace('],"hotspots":[','],\n"hotspots":[\n').replaceAll('},{"id":','},\n{"id":');
  return '// Generated by tools/v2/gen_shop_geometry.mjs; do not edit. D7 coordinates are unchanged.\n'+
    'export const SHOP_GEOMETRY_DATA_VERSION = 1;\n'+
    'export '+shopGeometryDataProblem.toString()+'\n'+
    'const freeze=value=>{if(value&&typeof value==="object"){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};\n'+
    'export const SHOP_GEOMETRY_DATA=freeze('+rows+');\n';
}

function main(){
  const args=process.argv.slice(2);let input,out=fileURLToPath(new URL('../../js/v2/shop_geometry_data.js',import.meta.url)),check=false;
  for(let i=0;i<args.length;i++){
    if(args[i]==='--input')input=args[++i];else if(args[i]==='--out')out=args[++i];else if(args[i]==='--check')check=true;else throw Error('unknown_argument:'+args[i]);
  }
  if(!input||!out)throw Error('usage: --input <NX27-in> [--out <file>] [--check]');
  const bytes=generateShopGeometry(input);
  if(check){if(fs.readFileSync(out,'utf8')!==bytes)throw Error('generated_data_differs');}
  else{fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,bytes);}
  console.log(`SHOP_GEOMETRY ${check?'check':'write'} fronts=120 doors=586 hotspots=40 sha256=${digest(bytes)}`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{main();}catch(error){console.error(error.message);process.exitCode=1;}
