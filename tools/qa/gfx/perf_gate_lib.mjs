/** CSV schema 5: fixed public column order; blank = unavailable, never estimated GPU time. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
export const CSV_HEADER='schema,phase,run,pair,order,side,GPU,TIER,profile,profileSource,renderScale,viewport,view,targetFps,valid,frame_p50,frame_p95,frame_p99,frame_min,cpu_frame_p50,cpu_frame_p95,cpu_render_p95,gpu_p50,gpu_p95,calls_main,calls_shadow,calls_post,calls_total,tris_main,tris_shadow,tris_post,tris_total,programs,tex_MiB,geo_MiB,rt_MiB,host_stalls,errors';
export function abba(pairs=5){if(!Number.isInteger(pairs)||pairs<1)throw new RangeError('pairs');return Array.from({length:pairs},(_,pair)=>['A','B','B','A'].map((side,order)=>({pair,order,side,run:pair*4+order}))).flat();}
export function validRow(gpu,software=false){return software||/SwiftShader|llvmpipe|software|Basic Render|Mesa OffScreen/i.test(gpu)?0:1;}
export function csvRow(row){return CSV_HEADER.split(',').map(k=>{const v=row[k]??'',s=String(v);return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;}).join(',');}
export function parseCSV(text){
  const records=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if(c==='\n'&&!quoted){row.push(cell.replace(/\r$/,''));if(row.some(Boolean))records.push(row);row=[];cell='';}else cell+=c;}
  if(cell||row.length){row.push(cell);records.push(row);}const keys=records.shift()||[];return records.map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]])));
}
const median=a=>{if(!a.length)return null;const s=a.slice().sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
function abbaIntegrityError(row,reason) {
  const pair=String(row.pair),viewport=String(row.viewport),view=String(row.view);
  return Object.assign(new Error(`Invalid ABBA pair ${pair} (${viewport}/${view}): ${reason}`),{code:'ERR_ABBA_INTEGRITY',pair,viewport,view});
}
function abbaNumber(value) {
  return typeof value==='number'?value:typeof value==='string'&&value.trim()!==''?Number(value):NaN;
}
function abbaFailure(row) {
  return row.valid===false||row.valid==='false'||row.valid===0||row.valid==='0'||abbaNumber(row.errors)>0;
}
function compareAbbaIdentity(first,row,fields,presenceOnly=false) {
  for(const field of fields){
    if((first[field]===undefined)!==(row[field]===undefined)||(!presenceOnly&&String(first[field])!==String(row[field])))throw abbaIntegrityError(row,`incompatible ${field}`);
  }
}
function validateAbbaRows(rows,metrics) {
  const groups=new Map(),views=new Map(),identity=['phase','GPU','TIER','profile','profileSource','targetFps'];let firstValid;
  for(const row of rows){
    const failed=abbaFailure(row);
    if(row.renderScale!==undefined){const scale=abbaNumber(row.renderScale);if(!Number.isFinite(scale)||scale<=0)throw abbaIntegrityError(row,'invalid renderScale');}
    // Golden startup failures are diagnostic records, not scheduled ABBA cells.
    if(failed&&row.pair===undefined&&row.order===undefined&&(row.run==='boot'||row.run==='plans')){
      if(row.side!=='A'&&row.side!=='B')throw abbaIntegrityError(row,'invalid side');
      if(metrics.some(metric=>Number.isFinite(row[metric])))throw abbaIntegrityError(row,'unscheduled diagnostic has measurements');
      continue;
    }
    for(const field of ['pair','run'])if(row[field]!==undefined){const value=abbaNumber(row[field]);if(!Number.isFinite(value)||value<0)throw abbaIntegrityError(row,`invalid ${field}`);}
    const slot=abbaNumber(row.order);
    if(!Number.isInteger(slot)||slot<0||slot>3)throw abbaIntegrityError(row,'invalid order slot');
    if(row.side!==['A','B','B','A'][slot])throw abbaIntegrityError(row,'side does not match ABBA slot');
    const key=`${row.viewport}|${row.view}|${row.pair}`;
    if(!groups.has(key))groups.set(key,{slots:new Set()});
    const group=groups.get(key);
    if(group.slots.has(slot))throw abbaIntegrityError(row,`duplicate order slot ${slot}`);
    group.slots.add(slot);
    // Failed windows still occupy a slot, but cannot supply measurement identity.
    if(failed)continue;
    if(firstValid){
      compareAbbaIdentity(firstValid,row,identity);
      compareAbbaIdentity(firstValid,row,['viewport','view'],true);
    }else firstValid=row;
    if(group.firstValid)compareAbbaIdentity(group.firstValid,row,['viewport','view']);else group.firstValid=row;
    const id=`${row.viewport}/${row.view}`;
    if(views.has(id))compareAbbaIdentity(views.get(id),row,['viewport','view']);else views.set(id,row);
  }
}
export function pairedSummary(rows,metrics=['frame_p95','cpu_frame_p95','cpu_render_p95','gpu_p95','calls_main','calls_total','tris_main','tris_total']) {
  validateAbbaRows(rows,metrics);
  const groups=new Map(),byView={},all={},overallPairs={};
  for(const r of rows){const key=`${r.viewport}|${r.view}|${r.pair}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
  const describe=d=>{const m=median(d);return {pairs:d.length,medianDelta:m,signConsistency:d.length?d.filter(v=>Math.sign(v)===Math.sign(m)).length/d.length:null,deltas:d};};
  for(const [key,group] of groups){const [viewport,view]=key.split('|'),id=`${viewport}/${view}`;byView[id] ||= {};
    for(const metric of metrics){const timing=/^(frame_|cpu_|gpu_)/.test(metric);if(timing&&group.some(r=>!+r.valid))continue;
      const a=group.filter(r=>r.side==='A').map(r=>r[metric]).filter(Number.isFinite),b=group.filter(r=>r.side==='B').map(r=>r[metric]).filter(Number.isFinite);
      if(a.length!==2||b.length!==2)continue;
      const delta=median(b)-median(a);(byView[id][metric] ||= []).push(delta);((overallPairs[metric] ||= {})[group[0].pair] ||= []).push(delta);
    }
  }
  for(const [metric,pairs] of Object.entries(overallPairs))all[metric]=Object.values(pairs).map(values=>values.reduce((sum,v)=>sum+v,0)/values.length);
  return {byView:Object.fromEntries(Object.entries(byView).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([m,d])=>[m,describe(d)]))])),overall:Object.fromEntries(Object.entries(all).map(([m,d])=>[m,describe(d)])),timingVerdict:null,invalidRows:rows.filter(r=>!+r.valid).length};
}
export function compareD13(rows,text,tier){const base=parseCSV(text).filter(r=>+r.TIER===+tier&&r.phase==='after2');return rows.map(r=>{const b=base.filter(b=>b.view===r.view),calls=median(b.map(x=>+x.calls)),tris=median(b.map(x=>+x.triangles));return {view:r.view,side:r.side,run:r.run,baselineRows:b.length,callsRatio:calls?r.calls_main/calls:null,trisRatio:tris?r.tris_main/tris:null};});}
export function d13Views(standard){return [...standard,...[0,1].map(i=>({id:`high_${i}`,kind:'cam',x:0,z:-400*i,yaw:.5+i,pitch:.8,dist:1500})),...Array.from({length:8},(_,i)=>({id:`far_${i}`,kind:'cam',x:[0,0,-600,1300][i%4],z:[0,-1200,300,-700][i%4],yaw:i*Math.PI/4,pitch:.65,dist:4200,time:i===7?.9:.55})),...[[826,-172.9,0],[-1066.7,197.3,Math.PI/2],[-469.9,83,Math.PI],[206.4,-407.9,3*Math.PI/2],[-61.2,-769.3,.8]].map(([x,z,yaw],i)=>({id:`street_extra_${i}`,kind:'cam',x,z,yaw,pitch:.02,dist:.1}))];}
export async function staticServer(root,{liteFallback=false}={}) {
  root=path.resolve(root);const substitutions=[];
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
  const server=http.createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    let name;try{name=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch{res.writeHead(400).end();return;}
    let file=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(root+path.sep)||name.includes('\0')){res.writeHead(403).end();return;}
    if(liteFallback&&name.startsWith('/assets/')&&name.endsWith('.glb')&&!fs.existsSync(file)){const alt=path.join(root,'assets_lite',name.slice('/assets/'.length));if(fs.existsSync(alt)){file=alt;if(!substitutions.includes(name))substitutions.push(name);}}
    fs.stat(file,(e,st)=>{if(e||!st.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':st.size});if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));return {port:server.address().port,substitutions,close:()=>new Promise(r=>server.close(r))};
}
export async function enterSolo(page){
  await page.waitForFunction(()=>window.__hp?.teleport&&(!document.getElementById('startBtn')?.classList.contains('loading')),null,{timeout:900000});
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&!b.classList.contains('hidden')&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:600000});
}
