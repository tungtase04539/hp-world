import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]||'/work/evidence/j13cF',profiles=['pc-t3','portrait-t1','landscape-t1'],rows=[],initial=[],devices=[];
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
for(const profile of profiles){
 const file=path.join(root,'final',profile+'-summary.json');if(!fs.existsSync(file))continue;
 const s=JSON.parse(fs.readFileSync(file));devices.push({profile,pass:s.pass,device:s.device,config:s.config,phase:s.phase,pageerrors:s.pageerrors,requests:s.requests,aoAfterLeave:s.aoAfterLeave});
 for(const kind of ['p','n','b','r','q','k']){
  const dark=[],light=[],ratios=[];
  for(const c of s.cases)for(const square of ['dark','light']){
   const d=c.probes.find(p=>p.name==='dark-on-'+square)?.pieces.find(p=>p.side==='dark'&&p.kind===kind),l=c.probes.find(p=>p.name==='light-on-'+square)?.pieces.find(p=>p.side==='light'&&p.kind===kind);
   if(!d||!l)continue;
   (square==='dark'?dark:light).push(d);ratios.push({table:c.table,square,ratio:(l.body.luminance+.05)/(d.body.luminance+.05),luminanceRatio:l.body.luminance/d.body.luminance});
  }
  if(!dark.length||!light.length)continue;
  const pieces=[...dark,...light];rows.push({profile,kind,darkRim:Math.min(...dark.map(p=>p.rim.contrast)),lightSilhouette:Math.min(...light.map(p=>p.silhouette.contrast)),wholeDark:Math.min(...dark.map(p=>p.silhouette.contrast)),bodyRatio:Math.min(...ratios.map(r=>r.ratio)),bodyLuminanceRatio:Math.min(...ratios.map(r=>r.luminanceRatio)),bodyRGB:[0,1,2].map(k=>median(pieces.map(p=>p.body.rgb[k]))),pairedBodies:ratios});
 }
 for(const c of s.cases){
  const p=c.probes.find(p=>p.name==='initial');if(!p)continue;
  for(const cell of ['a8','e8','c7','b7','d7','f7','h7']){const v=p.pieces.find(p=>p.side==='dark'&&p.cell===cell);if(v)initial.push({profile,table:c.table,cell,square:v.square,bodyRGB:v.body.rgb,bodyLuminance:v.body.luminance,wholeSilhouette:v.silhouette.contrast,rim:v.rim.contrast});}
 }
}
const data={method:'PNG raycast; whole silhouette on light >=2, grazing rim on dark >=3; facing light/dark bodies >=2. Whole-mask dark contrast retained separately.',devices,rows,initial};
fs.writeFileSync(path.join(root,'contrast-summary.json'),JSON.stringify(data,null,2)+'\n');
const out=['| Cấu hình | Quân | Viền / ô tối | Silhouette / ô sáng | Thân sáng/tối | RGB thân tối | Toàn silhouette / ô tối |','|---|---|---:|---:|---:|---|---:|'];
for(const r of rows)out.push(`| ${r.profile} | ${r.kind.toUpperCase()} | ${r.darkRim.toFixed(2)} | ${r.lightSilhouette.toFixed(2)} | ${r.bodyRatio.toFixed(2)} | ${r.bodyRGB.join(',')} | ${r.wholeDark.toFixed(2)} |`);
fs.writeFileSync(path.join(root,'contrast-table.log'),out.join('\n')+'\n');console.log(JSON.stringify({profiles:devices.map(d=>({profile:d.profile,pass:d.pass,phase:d.phase})),rows:rows.length}));
