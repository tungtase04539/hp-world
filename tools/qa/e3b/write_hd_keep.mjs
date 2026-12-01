// Viết bảng lỗ từ quyết định đã đo (không tự đổi ngưỡng ảnh). --fit <table.json.gz> khớp đúng lượng tử RB.
import fs from 'node:fs';
import { readJSON } from './rb_table.mjs';
import { decodeRB } from '../../../js/buildings_data.js';
import { RB_B64 } from '../../../js/buildings_real.js';
import { centroid } from '../../bgeom.mjs';
const input=readJSON('/work/evidence/e3b/hd_decisions.json'),file=new URL('../../../js/hdzone.js',import.meta.url);
const ai=process.argv.indexOf('--fit'),table=ai>=0?Object.values(readJSON(process.argv[ai+1]).rows).flat():null;
const D=decodeRB(RB_B64),exact=Array.from({length:D.nB},(_,b)=>{const pts=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)pts.push([D.x[v],D.z[v]]);return {pts,c:centroid(pts)};});
const keep=input.decisions.filter(c=>c.status==='restore').map(c=>{
  let pts=c.pts.map(p=>p.map(v=>+v.toFixed(1)));
  if(table){const near=table.filter(r=>Math.hypot(r.centroid[0]-c.c[0],r.centroid[1]-c.c[1])<=2).sort((a,b)=>Math.hypot(a.centroid[0]-c.c[0],a.centroid[1]-c.c[1])-Math.hypot(b.centroid[0]-c.c[0],b.centroid[1]-c.c[1]));if(!near.length)throw new Error('Không có RB để fit lỗ '+c.id);pts=near[0].pts;}
  // Bảng QA làm tròn đỉnh 5 số lẻ; lỗ cần đúng Float32 để lề 1,5 m không hụt vài micromét.
  if(table){const b=exact.reduce((a,b)=>Math.hypot(a.c[0]-c.c[0],a.c[1]-c.c[1])<Math.hypot(b.c[0]-c.c[0],b.c[1]-c.c[1])?a:b);pts=b.pts;}
  const styles={};for(const o of c.support)styles[o.style]=(styles[o.style]||0)+(o.sure?1:0.35);
  const style=Object.entries(styles).sort((a,b)=>b[1]-a[1])[0][0];
  return {id:c.id,c:c.c.map(v=>+v.toFixed(4)),floors:c.floors,style,near:c.near,mid:c.mid,curb:['c4f47ac2','50cf7d58','8f1252b0'].some(p=>c.id.startsWith(p)),pts};
});
const source=fs.readFileSync(file,'utf8'),start=source.indexOf('export const HD_KEEP = '),end=source.indexOf('\n];',start);
if(start<0||end<0)throw new Error('HD_KEEP marker');
fs.writeFileSync(file,source.slice(0,start)+'export const HD_KEEP = [\n'+keep.map(k=>'  '+JSON.stringify(k)).join(',\n')+'\n];'+source.slice(end+3));
fs.writeFileSync(new URL('../../../tests/e3b_hd_candidates.json',import.meta.url),JSON.stringify(input.decisions,null,2)+'\n');
