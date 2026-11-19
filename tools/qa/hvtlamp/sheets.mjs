await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),T=await import('../../../lib/three.module.js');
const out='/Users/macstudio/hp-world-work/jobs-out/LAMP_SHARED',job='/Users/macstudio/hp-world-work/jobs-out/HVTLAMP1R';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
for(const tag of ['before','after']){
 const data=JSON.parse(fs.readFileSync(job+'/inventory-'+tag+'.json'));
 for(const tier of [1,3]){
  const width=tier===3?1280:960,height=tier===3?720:540,c=new T.PerspectiveCamera(62,width/height,.1,6000);c.position.set(-50,360,-790);c.lookAt(-50,5,-900);c.updateMatrixWorld(true);
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="${tag}-t${tier}-10-interchange.png" width="${width}" height="${height}"/>`;
  for(const p of data.rows.filter(p=>p.system==='buildBridges')){const v=new T.Vector3(p.x,p.y,p.z).project(c),x=(v.x+1)*width/2,y=(1-v.y)*height/2;if(v.z>1||x<0||x>width||y<0||y>height)continue;svg+=`<circle cx="${x}" cy="${y}" r="4" fill="${p.hits.length?'#ff443b':'#57ffc5'}" stroke="#15232b"/>`;}
  svg+=`<rect x="8" y="8" width="380" height="38" rx="5" fill="#102832"/><text x="20" y="33" fill="white" font-family="sans-serif" font-size="17">${tag}: ${data.bridgeCount} lamps; ${data.violations.length} intrusions</text></svg>`;
  fs.writeFileSync(`${out}/${tag}-t${tier}-marked.svg`,svg);
 }
}
const cases=['owner',...JSON.parse(fs.readFileSync(out+'/after-capture.json')).runs[0].shots.filter(p=>p.time===21&&p.name!=='owner').map(p=>p.name)];
let html='<!doctype html><meta charset="utf-8"><title>HVTLAMP1R — Đối chứng / Comparison</title><style>body{margin:24px;background:#10202a;color:#eaf5ff;font:16px system-ui}section{margin-bottom:32px}.pair{display:flex;gap:12px}.pair img{width:49%;height:auto}h1{font-size:26px}h2{font-size:19px}a{color:#78e8c5}</style><h1>HVTLAMP1R — Đối chứng / Comparison</h1><p>Packaged 32ef7417 → 065ec9859; ANGLE Metal / Apple M5 Ultra; 0 page errors. The owner viewpoint is reconstructed from the described defect.</p>';
for(const tier of [3,1]){html+=`<h2>Tier ${tier}: marked GPU overhead</h2><div class="pair"><img src="before-t${tier}-marked.svg"><img src="after-t${tier}-marked.svg"></div>`;for(const time of [21,10])for(const name of cases){const before=name==='owner'?(time===21?'before-owner':'photo-before'):'before';if(name==='owner'&&time===10)continue;html+=`<section><h2>T${tier} · ${time}:00 · ${esc(name)}</h2><div class="pair"><img loading="lazy" src="${before}-t${tier}-${time}-${name}.png"><img loading="lazy" src="after-t${tier}-${time}-${name}.png"></div></section>`;}}
html+='<p><a href="night-luminance.json">Night luminance</a> · <a href="after-capture.json">GPU capture receipt</a></p>';
fs.writeFileSync(out+'/HVTLAMP1R_SHEET.html',html);
