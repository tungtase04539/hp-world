// NQENTER1: assemble the complete, unretouched door-prompt contact sheet.
import fs from 'node:fs';
import path from 'node:path';
const out=path.resolve(process.argv[2]??'/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final');
const entries=JSON.parse(fs.readFileSync(new URL('../../../content/nq/entries.json',import.meta.url))).rooms;
const proof=JSON.parse(fs.readFileSync(path.join(out,(process.argv[3]??'after')+'.json')));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cell=(entry,tier)=>{
  const row=proof.runs.find(r=>r.tier===tier)?.entries.find(r=>r.id===entry.id);
  if(!row)return '<td>NOT CAPTURED</td>';
  const visible=(row.prompt.nearestEntryId===undefined||row.prompt.nearestEntryId===entry.id)&&(row.prompt.promptVisible&&row.prompt.prompt?.includes(entry.label.vi)||row.prompt.touchVisible&&(row.prompt.touchLabel?.includes(entry.label.vi)||entry.type==='namesake classroom'&&row.prompt.touchLabel?.includes(entry.number)));
  const entered=row.inside?row.inside.indoor&&row.inside.entryId===entry.id&&!row.back.indoor:null;
  return '<td><a href="'+esc(row.thumbnail)+'"><img loading="lazy" src="'+esc(row.thumbnail)+'" width="250"></a><p>'+(visible?'Prompt visible':'PROMPT MISSING')+' · '+(entered===null?'entry not sampled':entered?'enter / leave passed':'ENTRY FAILED')+'</p></td>';
};
const rows=entries.map(e=>'<tr><td>'+esc(e.id)+'<br>'+esc(e.label.vi)+'<br>'+esc(e.label.en)+'</td><td>'+esc(e.block)+' / '+(e.floor+1)+'<br>'+esc(e.type)+'<br>'+esc(e.placement)+'</td><td>'+esc([e.door.x,e.door.y,e.door.z].join(', '))+'<br>yaw '+e.door.yaw+'°<br>'+esc(e.cell)+'</td>'+cell(e,3)+cell(e,1)+'</tr>').join('\n');
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>NQENTER1 door proof</title><style>body{font:15px system-ui;color:#1a302c;background:#f9f7ee;margin:24px}table{border-collapse:collapse}th,td{border:1px solid #bac8c2;padding:10px;vertical-align:top}img{height:145px;object-fit:contain;background:#203a35}p{margin:5px 0}th{background:#e3ece7}a{color:#175b4f}</style><h1>NQENTER1 — 47 entries</h1><p>Packaged dist · ANGLE Metal · PC tier 3 and touch tier 1. Click each original screenshot. Bay-fallback marks an unconfirmed shell opening; a visible prompt does not prove a walkable route from the gate.</p><p>Page errors: '+proof.pageErrors.length+' · Console errors: '+proof.consoleErrors.length+' · Failures: '+proof.failures.length+'</p><table><thead><tr><th>Room</th><th>Block / floor / type</th><th>World door x,y,z / outward yaw / cell</th><th>PC T3</th><th>Touch T1</th></tr></thead><tbody>'+rows+'</tbody></table>');
const csv=['id,block,floor,type,label_vi,label_en,x,y,z,yaw,cell,placement',...entries.map(e=>[e.id,e.block,e.floor+1,e.type,e.label.vi,e.label.en,e.door.x,e.door.y,e.door.z,e.door.yaw,e.cell,e.placement].map(s=>'"'+String(s).replaceAll('"','""')+'"').join(','))];
fs.writeFileSync(path.join(out,'entries.csv'),csv.join('\n')+'\n');
if(fs.existsSync(path.join(out,'before-samples.json'))){
  const before=JSON.parse(fs.readFileSync(path.join(out,'before-samples.json')));
  const shot=(row)=>row?'<a href="'+esc(row.thumbnail)+'"><img src="'+esc(row.thumbnail)+'" width="250"></a>':'—';
  const sampleRows=before.runs[0].entries.map(sample=>'<tr><th>'+esc(sample.id)+'</th>'+[3,1].map(tier=>{
    const a=before.runs.find(r=>r.tier===tier).entries.find(r=>r.id===sample.id),b=proof.runs.find(r=>r.tier===tier).entries.find(r=>r.id===sample.id);
    return '<td>'+shot(a)+'</td><td>'+shot(b)+'<p>'+['inside','back'].map(s=>'<a href="'+esc(b.thumbnail.replace('_prompt.png','_'+s+'.png'))+'">'+s+'</a>').join(' · ')+'</p></td>';
  }).join('')+'</tr>').join('\n');
  fs.writeFileSync(path.join(out,'before-after.html'),'<!doctype html><meta charset="utf-8"><title>NQENTER1 before / after</title><style>body{font:15px system-ui;margin:24px}table{border-collapse:collapse}td,th{padding:8px;border:1px solid #bbb}img{height:180px;object-fit:contain;background:#183532}</style><h1>NQENTER1 — 10 sampled doors</h1><p>Original screenshots. Base 32ef7417 → packaged code f78d46d80. Each after entry and exit verified by real input. Phone means touch emulation, qaTier=1, on the same Metal GPU.</p><table><tr><th>Room</th><th>PC before</th><th>PC after</th><th>Touch before</th><th>Touch after</th></tr>'+sampleRows+'</table>');
}
console.log('NQENTER1_CATALOG entries='+entries.length);
