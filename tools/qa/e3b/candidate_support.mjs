// Đối chiếu missing.mjs: cùng năm tia/quan sát và cửa sổ near/mid; lưu oi và floorsSure, không ghi thẻ tên.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeCaster, loadFacadeFP, obsHalfFov } from '../../gen_facade_fp.mjs';
import { decodeRB } from '../../../js/buildings_data.js';
import { centroid, absArea } from '../../bgeom.mjs';
const tree = path.resolve(process.argv[2] || '.'), output = process.argv[3] || '/work/evidence/e3b/hd_support.json';
const candidates=JSON.parse(fs.readFileSync(new URL('../../../tests/e3b_hd_candidates.json',import.meta.url))), ids=new Set(candidates.map(c=>c.id));
const csv=line=>{const out=[];let s='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c==='"'){if(line[i+1]==='"'){s+='"';i++;}else q=false;}else s+=c;}else if(c==='"')q=true;else if(c===','){out.push(s);s='';}else s+=c;}out.push(s);return out;};
const lines=fs.readFileSync(path.join(tree,'tools/ov_buildings.csv'),'utf8').split(/\r?\n/),header=csv(lines[0]),col=n=>header.indexOf(n);
const raw=[],meta=[],UX=111320*Math.cos(20.85750*Math.PI/180),SH={'Microsoft ML Buildings':[-1,-1],'Google Open Buildings':[-1,-2.5]};
for(const line of lines.slice(1)){if(!line)continue;const r=csv(line),match=r[col('wkt')].match(/\(\(([^()]*)\)/);if(!match)continue;const sh=SH[r[col('src')]]||[0,0];
  const p=match[1].split(',').map(s=>s.trim().split(/\s+/).map(Number)).map(([lo,la])=>[(lo-106.68182)*UX+sh[0],-(la-20.85750)*110574+sh[1]]);p.pop();
  const c=[0,1].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length);if(Math.hypot(...c)>1750)continue;raw.push(p);meta.push({id:r[col('id')],src:r[col('src')]});
}
const RB=await import(pathToFileURL(path.join(tree,'js/buildings_real.js'))),D=decodeRB(RB.RB_B64),polys=[];
for(let b=0;b<D.nB;b++){const p=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)p.push([D.x[v],D.z[v]]);polys.push(p);}
const FP=loadFacadeFP(pathToFileURL(path.join(tree,'audit/facade_fp.json'))),C=Object.fromEntries(FP.cols.map((k,i)=>[k,i]));
const cg=makeCaster(polys),cr=makeCaster(raw),byId=new Map(candidates.map(c=>[c.id,[]]));
for(let oi=0;oi<FP.obs.length;oi++){
  const o=FP.obs[oi],pano=FP.panos[o[C.pano]],depth=o[C.depth],style=FP.enums.style[o[C.style]];
  if(!['pano_016','pano_017','pano_018','pano_019'].includes(pano[0])||depth>1||!['tube','tube_old','colonial','villa','construction'].includes(style))continue;
  const win=depth===0?[0,32]:[9,72],rawHits=new Map();let hitN=0;
  // missing.mjs utilise FP.halfFov (les données de cette base sont toutes v2).
  const tan=Math.tan(FP.halfFov*Math.PI/180);
  for(let k=0;k<5;k++){const x=o[C.x0]+(o[C.x1]-o[C.x0])*(0.15+0.7*k/4),a=o[C.heading]*Math.PI/180+Math.atan((x-0.5)*2*tan),dx=Math.sin(a),dz=-Math.cos(a);
    const h=cg.cast(pano[1],pano[2],dx,dz,null,win[1]);if(h&&h.t>=win[0]-3){hitN++;continue;}
    const hr=cr.cast(pano[1],pano[2],dx,dz,null,win[1]);if(hr&&hr.t>=2)rawHits.set(hr.bi,(rawHits.get(hr.bi)||0)+1);
  }
  if(hitN>=2)continue;
  for(const [ri,n]of rawHits)if(n>=2&&ids.has(meta[ri].id))byId.get(meta[ri].id).push({oi,pano:pano[0],heading:o[C.heading],x0:o[C.x0],x1:o[C.x1],depth:['near','mid'][depth],style,floors:o[C.floors],sure:!!o[C.sure],rawRays:n});
}
const median=rows=>{const a=rows.filter(r=>r.floors>0).map(r=>({v:r.floors,w:r.sure?1:0.35})).sort((a,b)=>a.v-b.v),total=a.reduce((s,r)=>s+r.w,0);let sum=0;for(const r of a){sum+=r.w;if(sum>=total/2)return r.v;}return null;};
const decisions=candidates.map(c=>{
  const support=byId.get(c.id),near=support.filter(r=>r.depth==='near').length,mid=support.length-near,restore=near>=1||mid>=2;
  const floors=restore?Math.max(1,Math.min(4,median(support))):null;
  return {id:c.id,src:c.src,c:c.c,area:c.area,pts:c.pts,near,mid,support,status:restore?'restore':'leave',median:median(support),floors,
    reason:restore?'Ảnh pano_016–019: ≥1 near hoặc ≥2 mid; trung vị trọng số sure=1, unsure=0.35, kẹp 1–4.':c.id.startsWith('cd296670')?'Ngoài Hoàng Diệu; pano_071 không thuộc ảnh hỗ trợ phục hồi, kế hoạch wave 7 coi là lô trống.':'Chỉ một quan sát mid, không đủ ngưỡng phục hồi.'};
});
fs.writeFileSync(output,JSON.stringify({tree,rawCount:raw.length,decisions},null,2)+'\n');
console.log(JSON.stringify(decisions.map(({id,near,mid,status,floors,median})=>({id:id.slice(0,8),near,mid,status,floors,median}))));
