#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadScenes } from './golden_lib.mjs';
const forbidden=/audit|pano|streetview|satellite|google/i;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function allowed(p){if(forbidden.test(p))throw Error('Forbidden imagery path: '+p);}
export function readManifest(input){
  allowed(input);const file=fs.realpathSync(input);allowed(file);const m=JSON.parse(fs.readFileSync(file,'utf8'));
  if(m.schema!=='hp-golden-run/1'||!Array.isArray(m.images))throw Error('Expected hp-golden-run/1 manifest');
  const root=path.dirname(file),seen=new Set(),images=[];
  for(const image of m.images){
    allowed(image.file||'');if(typeof image.file!=='string'||!/^[-\w]+\.png$/.test(image.file))throw Error('Invalid render filename');
    const key=[image.scene,image.cond,image.cam].join(':');if(seen.has(key))throw Error('Duplicate render');seen.add(key);
    // Failed captures without a file remain explicit placeholders.
    if(!image.sha256){if(image.error)continue;throw Error('Missing render digest');}
    const full=fs.realpathSync(path.join(root,image.file));allowed(full);if(!full.startsWith(root+path.sep))throw Error('Render escapes run directory');
    const bytes=fs.readFileSync(full);if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Only PNG game renders are accepted');
    if(createHash('sha256').update(bytes).digest('hex')!==image.sha256)throw Error('Render digest mismatch: '+image.file);
    images.push({...image,input:full});
  }
  return {...m,images};
}
export function shortGpu(value){
  const name=String(value??'?');
  if(/swiftshader/i.test(name))return 'phần mềm (SwiftShader)';
  return name.replace(/^ANGLE\s*\([^,]*,\s*/i,'').replace(/,\s*(?:D3D|OpenGL|Vulkan|Metal).*$/i,'')
    .replace(/\s*Direct3D.*$/i,'').replace(/\s*\(0x[0-9a-f]+\)/ig,'').replace(/\)+$/,'').replace(/Google\s*,?\s*/ig,'').trim()||'?';
}
const css=`
:root{--bg:#f5f3ef;--card:#fff;--text:#202a2e;--muted:#59656c;--line:#d6dcdf;--accent:#205c51;--button:#e6eeeb;--placeholder:#e1e4e6;--badge:#f5e6bd;--approved:#256c44;--fix:#914423;color-scheme:light}
@media(prefers-color-scheme:dark){:root{--bg:#131b20;--card:#1c282f;--text:#e9eff0;--muted:#b3c0c5;--line:#40515b;--accent:#90d2bd;--button:#2d4645;--placeholder:#354148;--badge:#514829;--approved:#8dd4aa;--fix:#f1b493;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}header,main{max-width:1400px;margin:auto;padding:20px}header{border-bottom:1px solid var(--line)}h1{font-size:1.65rem;margin:0 0 8px}h2{font-size:1.35rem;margin:0}h3{font-size:1.1rem;margin:22px 0 8px}p{margin:6px 0 12px}.scene{background:var(--card);border:1px solid var(--line);border-radius:12px;margin-bottom:26px;padding:18px;min-width:0}.columns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.view{border-top:1px solid var(--line);padding-top:12px;margin-top:12px}summary{cursor:pointer;font-weight:650;padding:10px 0;min-height:44px}.camera-label{font-weight:650}figure{margin:0;min-width:0}.column-title{font-weight:650;margin-bottom:6px}img{display:block;max-width:100%;height:auto;background:var(--placeholder)}.image-link{display:flex;justify-content:center;align-items:flex-start;background:var(--placeholder);border-radius:5px;overflow:hidden}.image-link img{max-height:450px;object-fit:contain}.placeholder{min-height:56px;font-size:.85rem;display:grid;place-items:center;background:var(--placeholder);color:var(--muted);border-radius:5px}.meta{font-size:.78rem;color:var(--muted);margin:6px 0}.badge{font-size:.78rem;display:block;background:var(--badge);padding:5px 8px;margin-top:5px;border-radius:4px}.verdict{border-top:1px solid var(--line);margin-top:20px;padding-top:16px}.buttons{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}button{font:inherit;font-weight:600;color:var(--text);background:var(--button);border:1px solid var(--line);border-radius:7px;min-height:44px;padding:8px 16px;cursor:pointer}button[aria-pressed=true]{outline:3px solid var(--accent);outline-offset:1px}button[data-verdict=duyet]{color:var(--approved)}button[data-verdict=can_sua]{color:var(--fix)}textarea{display:block;width:100%;max-width:100%;min-height:80px;padding:10px;font:inherit;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:6px}label{display:block;margin-top:12px}#count{font-weight:700}#copy-data{margin-top:10px}dialog{background:var(--card);color:var(--text);border:1px solid var(--line);max-width:96vw;max-height:96vh;padding:12px}dialog::backdrop{background:#000b}dialog img{max-height:80vh;max-width:90vw;object-fit:contain;margin:auto}a{color:var(--accent)}@media(max-width:699px){header,main{padding:12px}.scene{padding:12px}.columns{grid-template-columns:minmax(0,1fr)}.image-link img{max-height:none}.column-title{margin-top:6px}.view{margin-top:18px}h1{font-size:1.4rem}}
`;
function script(round){return `
const round=${JSON.stringify(round)},key='hp-golden-verdict:'+round,ids=Array.from(document.querySelectorAll('.scene'),e=>e.dataset.scene);
let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
const results=Object.fromEntries(ids.map(id=>[id,{id,verdict:['duyet','can_sua'].includes(saved[id]?.verdict)?saved[id].verdict:null,note:typeof saved[id]?.note==='string'?saved[id].note:''}]));
function update(){document.getElementById('count').textContent='Đã duyệt '+Object.values(results).filter(s=>s.verdict==='duyet').length+'/8';for(const card of document.querySelectorAll('.scene'))for(const b of card.querySelectorAll('[data-verdict]'))b.setAttribute('aria-pressed',String(results[card.dataset.scene].verdict===b.dataset.verdict));try{localStorage.setItem(key,JSON.stringify(results));}catch{}}
for(const card of document.querySelectorAll('.scene')){const row=results[card.dataset.scene],note=card.querySelector('textarea');note.value=row.note;note.addEventListener('input',()=>{row.note=note.value;update();});for(const b of card.querySelectorAll('[data-verdict]'))b.addEventListener('click',()=>{row.verdict=row.verdict===b.dataset.verdict?null:b.dataset.verdict;update();});}
const payload=()=>({round,scenes:ids.map(id=>({...results[id]})),ts:new Date().toISOString()});
document.getElementById('copy').addEventListener('click',async()=>{const text=JSON.stringify(payload(),null,2),box=document.getElementById('copy-data');box.value=text;box.hidden=false;try{await navigator.clipboard.writeText(text);document.getElementById('copy-status').textContent='Đã chép kết quả';}catch{box.focus();box.select();document.getElementById('copy-status').textContent='Chọn và chép nội dung bên dưới';}});
const viewer=document.getElementById('viewer');for(const a of document.querySelectorAll('.image-link'))a.addEventListener('click',e=>{if(typeof viewer.showModal!=='function')return;e.preventDefault();const image=document.createElement('img');image.src=a.getAttribute('href');image.alt=a.querySelector('img').alt;document.getElementById('viewer-image').replaceChildren(image);viewer.showModal();});document.getElementById('close-viewer').addEventListener('click',()=>viewer.close());update();
`;}
export async function buildGallery({before,pc,phone,round,out,jpeg}){
  if(!Number.isInteger(Number(round))||Number(round)<1)throw Error('Round must be a positive integer');round=Number(round);
  const inputs=[before,pc,phone].map(readManifest),data=await loadScenes();fs.mkdirSync(out,{recursive:true});
  let sharp=null;if(jpeg!==undefined){if(!(Number(jpeg)>=1&&Number(jpeg)<=100))throw Error('JPEG quality must be 1–100');try{const req=createRequire(new URL('../../../server/package.json',import.meta.url));sharp=req('sharp');}catch{}}
  const columns=['Trước','Mới · PC','Mới · Điện thoại'],maps=inputs.map(()=>new Map()),generated=[];
  for(let col=0;col<inputs.length;col++)for(const image of inputs[col].images){
    if(!/^C[1-8]$/.test(image.scene)||!['main','variant'].includes(image.cond)||!['walk','bike','high'].includes(image.cam))continue;
    let rel='img/'+col+'/'+image.file;if(sharp)rel=rel.replace(/\.png$/,'.jpg');
    const full=path.join(out,rel);fs.mkdirSync(path.dirname(full),{recursive:true});
    if(sharp)await sharp(image.input).resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).jpeg({quality:Number(jpeg)}).toFile(full);
    else fs.copyFileSync(image.input,full);generated.push(full);
    maps[col].set([image.scene,image.cond,image.cam].join(':'),{...image,full:rel,thumb:rel});
  }
  const render=(s,cond,cam,col)=>{const m=inputs[col],key=[s.id,cond,cam].join(':'),i=maps[col].get(key);
    const beforePose=maps[0].get(key)?.state?.applied?.camera,pose=i?.state?.applied?.camera;
    const poseChanged=col>0&&beforePose&&pose&&(Math.abs(beforePose.fov-pose.fov)>1e-5||['eye','target'].some(k=>beforePose[k]?.some((v,n)=>Math.abs(v-pose[k]?.[n])>1e-5)));
    return '<figure><figcaption class="column-title">'+columns[col]+'</figcaption>'+(!i?'<div class="placeholder">Chưa chụp</div>':
      '<a class="image-link" href="'+esc(i.full)+'"><img src="'+esc(i.thumb)+'" alt="'+esc(s.name+' · '+s.conditions[cond].label+' · '+cam+' · '+columns[col])+'"></a>'+
      (m.env==='box'?'<span class="badge">Ảnh hộp (đồ hoạ phần mềm) — chỉ để xem bố cục, chưa phải màu thật</span>':'')+
      (poseChanged?'<span class="badge">Góc chụp khác ảnh Trước; cần chụp lại cùng góc để so sánh.</span>':'')+
      (i.pass===false?'<span class="badge">Ảnh chưa qua kiểm tra chụp cảnh.</span>':'')+
      '<p class="meta">Tier '+esc(i.state?.tier??m.tier??'?')+' · '+esc(shortGpu(i.state?.gpu??m.gpu))+' · profile '+esc(typeof(i.state?.profile??m.profile)==='object'?JSON.stringify(i.state?.profile??m.profile):i.state?.profile??m.profile??'chưa có')+' · '+(i.settle?.settled?'đã ổn định':'chưa ổn định')+'</p>')+'</figure>';};
  const cards=data.scenes.map(s=>'<article class="scene" data-scene="'+s.id+'"><h2>'+s.id+' · '+esc(s.name)+'</h2><p>'+esc(s.place)+'</p><p>'+esc(s.conditions.main.label+' / '+s.conditions.variant.label)+'</p><details'+(s.id==='C1'?' open':'')+'><summary>Xem 6 góc chụp</summary>'+['main','variant'].map(cond=>{
    const c=s.conditions[cond];return '<section><h3>'+esc(c.label)+' · '+esc(c.hour)+' · '+esc(({clear:'Trời quang',cloudy:'Nhiều mây',drizzle:'Mưa phùn',showers:'Mưa rào',fog:'Sương mù'})[c.weather]||c.weather)+' · '+esc(c.date)+'</h3>'+['walk','bike','high'].map(cam=>'<div class="view"><p class="camera-label">'+({walk:'Tầm đi bộ',bike:'Góc theo xe',high:'Góc cao'}[cam])+'</p><div class="columns">'+[0,1,2].map(col=>render(s,cond,cam,col)).join('')+'</div></div>').join('')+'</section>';
  }).join('')+'</details><div class="verdict"><div class="buttons"><button data-verdict="duyet" aria-pressed="false">Duyệt</button><button data-verdict="can_sua" aria-pressed="false">Cần sửa</button></div><label for="note-'+s.id+'">Ghi chú</label><textarea id="note-'+s.id+'"></textarea></div></article>').join('\n');
  const html='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Duyệt cảnh mẫu · Vòng '+round+'</title><style>'+css+'</style></head><body><header><h1>Duyệt tám cảnh mẫu · Vòng '+round+'</h1><p>Trước | Mới · PC | Mới · Điện thoại</p><p id="count">Đã duyệt 0/8</p><button id="copy">Chép kết quả</button><p id="copy-status" role="status"></p><textarea id="copy-data" aria-label="Kết quả duyệt dạng JSON" hidden></textarea></header><main>'+cards+'</main><dialog id="viewer"><button id="close-viewer">Đóng</button><div id="viewer-image"></div></dialog><script>'+script(round)+'</script></body></html>';
  fs.writeFileSync(path.join(out,'index.html'),html);generated.push(path.join(out,'index.html'));
  const template={round,scenes:data.scenes.map(s=>({id:s.id,verdict:null,note:''})),ts:null};fs.writeFileSync(path.join(out,'verdict.template.json'),JSON.stringify(template,null,2)+'\n');generated.push(path.join(out,'verdict.template.json'));
  const files=[];const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile())files.push(f);}};walk(out);
  const bytes=files.reduce((sum,f)=>sum+fs.statSync(f).size,0),result={out:path.resolve(out),bytes,files:files.length,jpeg:!!sharp,warnings:[]};if(bytes>60e6)result.warnings.push('Gallery exceeds 60 MB');if(files.length>250)result.warnings.push('Gallery exceeds 250 files');return result;
}
export async function main(argv=process.argv.slice(2)){const o={};for(let i=0;i<argv.length;i+=2){const k=argv[i].replace(/^--/,'');if(!['before','pc','phone','round','out','jpeg'].includes(k)||!argv[i+1])throw Error('Invalid gallery option');o[k]=argv[i+1];}for(const k of ['before','pc','phone','round','out'])if(!o[k])throw Error('Missing --'+k);const r=await buildGallery(o);console.log(JSON.stringify(r));for(const w of r.warnings)console.warn(w);return r;}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
