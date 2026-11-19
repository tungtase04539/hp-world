// NQLINK1: review original native-GPU frames without copying private reference photos.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/LINK_SHARED');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
let body='<h1>NQLINK1 · Hành lang nối thông / Connected corridors</h1><p>Packaged base 32ef741 → runtime eadc3da. Original native Metal captures, real KeyW movement. Click a frame to view its full resolution.</p>';
for(const tier of ['pc','phone'])for(const floor of [0,1]){
 const suffix=floor?'':'-ground',folders=[`NQLINK1-packaged-base-${tier}${suffix}`,`NQLINK1-complete-${tier}${suffix}`],labels=['Trước / Before','Sau / After'];
 const captures=folders.map(f=>JSON.parse(fs.readFileSync(path.join(root,f,'capture.json'),'utf8')));
 if(captures.some(c=>!c.complete||c.pageErrors.length||c.httpErrors.length))throw Error('incomplete or errored capture '+tier);
 if(!captures[0].packaged.pass||!captures[1].packaged.pass||captures[1].routes.some(r=>!r.pass||r.rescues))throw Error('manifest/walk proof failed '+tier);
 body+=`<h2>${tier==='pc'?'PC · tier 3':'Phone · qaTier=1'} · Tầng / floor ${floor+1}</h2>`;
 for(const wing of ['D7','D8']){
  body+=`<h3>${wing==='D7'?'Phải / Right · D7 → J1 → D6':'Trái / Left · D8 → J2 → D6'}</h3>`;
  for(let i=0;i<2;i++){
   const route=captures[i].routes.find(r=>r.id.startsWith(wing+'_'));
   if(route.strip.length!==12)throw Error('expected 12 original frames');
   body+=`<h4>${labels[i]} · ${route.pass?'PASS':'BLOCKED'} · ${route.reached}/${route.waypoints}</h4><div class="strip">`;
   for(const [j,file] of route.strip.entries()){const url=esc(folders[i]+'/'+file);body+=`<a href="${url}"><img loading="lazy" src="${url}" alt="${wing} ${labels[i]} frame ${j+1}"><span>${j+1}</span></a>`;}
   body+='</div>';
  }
 }
 body+='<h3>Ngày / đêm · sân / hành lang / Day and night · yard and corridor</h3><div class="stills">';
 for(let i=0;i<2;i++)for(const file of captures[i].stills){const url=esc(folders[i]+'/'+file);body+=`<figure><a href="${url}"><img loading="lazy" src="${url}" alt="${esc(file)}"></a><figcaption>${labels[i]} · ${esc(file)}</figcaption></figure>`;}
 body+='</div><h3>Keyboard loop receipts</h3><table><tr><th>Build</th><th>Route</th><th>Reached</th><th>Rescues</th><th>Result</th></tr>';
 for(let i=0;i<2;i++)for(const r of captures[i].routes)body+=`<tr><td>${labels[i]}</td><td>${esc(r.id)}</td><td>${r.reached}/${r.waypoints}</td><td>${r.rescues}</td><td>${r.pass?'PASS':'BLOCKED'}</td></tr>`;
 body+='</table><p>'+folders.map(f=>`<a href="${esc(f)}/capture.json">${esc(f)} · manifest, GPU, errors and movement trace</a>`).join('<br>')+'</p>';
}
fs.writeFileSync(path.join(root,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>NQLINK1 evidence</title><style>body{margin:24px;background:#17191d;color:#eee;font:16px/1.5 system-ui}a{color:#91d8ff}.strip{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}.strip a{position:relative}.strip span{position:absolute;top:0;left:0;background:#000b;padding:2px 8px}img{display:block;width:100%;height:auto}.stills{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}figure{margin:0}td,th{border:1px solid #555;padding:4px 12px;text-align:left}table{border-collapse:collapse}@media(max-width:900px){.strip{grid-template-columns:repeat(3,minmax(0,1fr))}.stills{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>${body}</html>
`);
console.log(path.join(root,'index.html'));
