// E9a offline gates. Evidence is external; missing measurements fail closed.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const root=process.cwd(),git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:40e6});
const blob=(ref,file)=>git('show',ref+':'+file),json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
export function write(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');}
const out=arg('out','/work/evidence/e9a/check.json');
export async function staticServer({base,host='127.0.0.1',port=0,html='',inputs}={}){
 const remaps=[],cache=new Map(),sourceHashes={},mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
 const server=http.createServer((req,res)=>{
  try{
   const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
   if(rel==='favicon.ico'){res.writeHead(204).end();return;}
   if(rel==='e9-probe.html'){res.writeHead(200,{'Content-Type':'text/html'}).end(html);return;}
   if(rel.startsWith('__e9_base/')||rel.startsWith('__e9_final/')){const before=rel.startsWith('__e9_base/'),file=rel.slice(before?10:11),ref=before?base:'HEAD';if(!ref||! /^(js|lib|css|tests|tools)\//.test(file)||file.includes('..'))throw Error('revision path');if(!cache.has(rel))cache.set(rel,blob(ref,file));sourceHashes[rel]=sha(cache.get(rel));res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain','Cache-Control':'no-store'}).end(cache.get(rel));return;}

   let file;
   if(rel.startsWith('__e9_ref/')&&inputs)file=path.join(inputs,'pieces',path.basename(rel));
   else{file=path.resolve(root,rel);if(!file.startsWith(root+path.sep))throw Error('path');if(rel.startsWith('assets/')){const lite=path.resolve(root,rel.replace(/^assets\//,'assets_lite/'));if(fs.existsSync(lite)){file=lite;if(!remaps.includes(rel))remaps.push(rel);}}}
   if(!fs.statSync(file).isFile())throw Error('file');if(/\.(?:js|mjs|css)$/.test(rel))sourceHashes[rel]=sha(fs.readFileSync(file));res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404).end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});
 return {origin:`http://${host}:${server.address().port}`,remaps,sourceHashes,close(){server.closeAllConnections();return new Promise(r=>server.close(r));}};
}
async function contracts(){
 const phase=arg('phase'),ref=arg('ref');if(!['requires','provides'].includes(phase)||!ref)throw Error('phase/ref required');
 let section='requires';const checks=[];
 for(const line of fs.readFileSync(arg('spec'),'utf8').split(/\r?\n/)){
  if(line.startsWith('# Provides'))section='provides';const m=line.match(/^(?:REQUIRES: )?([^#].*?) :: (.+)$/);if(!m||section!==phase)continue;
  const source=blob(ref,m[1]);checks.push({file:m[1],regex:m[2],sourceHash:sha(source),pass:new RegExp(m[2]).test(source)});
 }if(!checks.length)throw Error('No contracts');return {phase,ref:git('rev-parse',ref).trim(),checks,pass:checks.every(x=>x.pass)};
}
async function release(){
 const {planBuild,signLikeLiterals,normSign}=await import('../../build_pages.mjs');
 const base=arg('base'),final=arg('final');if(!base||!final)throw Error('committed base/final required');const revisions={};
 for(const [name,ref]of [['base',base],['final',final]]){const manifest=JSON.parse(blob(ref,'tools/pages_manifest.json')),plan=planBuild({repo:root,commit:ref,manifest});revisions[name]={ref:git('rev-parse',ref).trim(),errors:plan.errors};}
 const normalize=s=>{for(const r of Object.values(revisions)){s=s.replaceAll(r.ref,'REV');}return s.replace(/(\.(?:js|mjs|json|css|html)):\d+(?=[:\s])/g,'$1:LINE');};const prior=new Set(revisions.base.errors.map(normalize));
 const newRefusals=revisions.final.errors.filter(e=>!prior.has(normalize(e))),mf=JSON.parse(blob(final,'tools/pages_manifest.json')),counts={'js/act3d/textures.js':1,'js/act3d/chess-pieces.js':2,'js/act3d/chess-set-data.js':1,'js/guide.js':2},literals=[];
 for(const [file,count]of Object.entries(counts)){const src=blob(final,file),entries=mf.signTextAllowed.filter(e=>e?.path===file);literals.push({file,count:entries.length,expected:count,matches:entries.map(e=>({text:e.text,count:src.split('\n').flatMap(line=>signLikeLiterals(line)).filter(x=>x===normSign(e.text)).length})),unchangedOwner:!['js/act3d/chess-set-data.js','js/guide.js'].includes(file)||blob(base,file)===src});}
 const manifestIdentical=blob(base,'tools/pages_manifest.json')===blob(final,'tools/pages_manifest.json');
 return {revisions,newRefusals,manifestIdentical,literals,pass:!newRefusals.length&&manifestIdentical&&literals.every(l=>l.count===l.expected&&l.matches.every(m=>m.count===1)&&l.unchangedOwner)};
}
async function costs(){
 const {measureCosts}=await import('./geometry.mjs');const baseRoot=arg('base-root');if(!baseRoot)throw Error('base-root required');
 const current=await measureCosts(root),base=await measureCosts(baseRoot);const rows=current.cost.map((r,i)=>({...r,base:base.cost[i],pass:r.nightTriangles<=base.cost[i].nightTriangles&&r.dayCalls===base.cost[i].dayCalls&&r.nightCalls===base.cost[i].nightCalls}));
 const fill=current.fill.map((r,i)=>({...r,e9Base:base.fill[i].fill,pass:r.fill<=r.act1+.01+1e-9&&r.fill<=r.preAct1-.08+1e-9}));return {baseRoot,base,current,rows,fill,pass:rows.every(r=>r.pass)&&fill.every(r=>r.pass)};
}
async function labels(){
 const s=json(arg('input'));if(!s.labels?.atlas?.length||!s.labels?.screen?.length)throw Error('missing atlas/screen measurements');
 const finalAtlas=s.labels.atlas.filter(r=>r.revision==='final'),finalScreen=s.labels.screen.filter(r=>r.revision==='final');
 const g1a=finalAtlas.filter(r=>r.label==='viet').every(r=>r.emRatio>=.96875&&r.radiusRatio<=.93),g1b=finalAtlas.every(r=>r.contrast>=4.5),g1c=finalScreen.filter(r=>r.position!=='opening'&&r.emPx>=12).every(r=>r.contrast>=4.5&&r.maskPixels>0),framing=finalScreen.filter(r=>r.label==='viet'&&r.position!=='opening'&&r.nearest&&r.emPx<14);
 const keys=['K','A','E','R','C','H','P','k','a','e','r','c','h','p'],missing=[];
 for(const revision of ['base','final']){
  for(const size of [512,1024])for(const label of ['viet','han'])for(const night of [false,true])for(const key of keys)if(s.labels.atlas.filter(r=>r.revision===revision&&r.size===size&&r.label===label&&r.night===night&&r.key===key).length!==1)missing.push({revision,size,label,night,key});
  for(const hour of [10,21])for(const label of ['viet','han'])for(const position of ['A','B','opening']){
   const rows=s.labels.screen.filter(r=>r.revision===revision&&r.hour===hour&&r.label===label&&r.position===position);
   if(position==='opening'){if(rows.length!==32)missing.push({revision,hour,label,position,count:rows.length});}
   else for(const key of keys.filter(k=>position==='A'?k===k.toUpperCase():k===k.toLowerCase()))if(rows.filter(r=>r.key===key&&r.cell>=82&&r.cell<=88).length!==1)missing.push({revision,hour,label,position,key});
  }
 }
 const complete=!missing.length&&finalAtlas.length===112,env=s.labels.conditions,gated=finalScreen.filter(r=>r.position!=='opening'&&r.emPx>=12);
 const g1d=framing.length?(g1a?'FRAMING-LIMITED':'UNRESOLVED: SIZE STOP'):'PASS';
 return {g1a,g1b,g1c,g1d,framing,complete,missing,gatedFaces:gated.length,smallerFaces:finalScreen.filter(r=>r.position!=='opening'&&r.emPx<12),conditions:env,pass:complete&&g1a&&g1b&&g1c&&env?.dpr===1&&env?.rendererRatio===1&&env?.tier===1&&s.pass===true};
}
async function scope(){
 const base=arg('base');if(!base)throw Error('base required');const changed=git('diff','--name-only',base).trim().split('\n').filter(Boolean),untracked=git('ls-files','--others','--exclude-standard').trim().split('\n').filter(Boolean),files=[...new Set([...changed,...untracked])];
 const runtime=['js/act3d/textures.js','js/act3d/xq-pieces.js','js/act3d/board-hud.js','js/act3d/board-copy.js','js/act3d/chess-pieces.js','js/act3d/chess-outline.js','js/hobby/kite_world.js'];
 const allowed=f=>runtime.includes(f)||['tools/pages_manifest.json','docs/E9a_REPORT.md','KNOWLEDGE.md'].includes(f)||/^tests\/e9_(xq_labels|turn_status|knight|outline|kite_settle)\.test\.mjs$/.test(f)||/^tools\/qa\/e9\/[^/]+\.mjs$/.test(f);
 const violations=files.filter(f=>!allowed(f)).map(f=>'outside allowlist: '+f);
 for(const f of files){if(fs.lstatSync(f).isSymbolicLink())violations.push('symlink: '+f);}
 if(files.includes('KNOWLEDGE.md')){const prior=blob(base,'KNOWLEDGE.md'),now=fs.readFileSync('KNOWLEDGE.md','utf8');if(!now.startsWith(prior)||!/^\s*## E9a \(\d{4}-\d{2}-\d{2}\)/.test(now.slice(prior.length)))violations.push('KNOWLEDGE must append only E9a at EOF');}
 if(files.includes('tools/pages_manifest.json')&&blob(base,'tools/pages_manifest.json')!==fs.readFileSync('tools/pages_manifest.json','utf8'))violations.push('manifest changed: expected both Knight literals preserved');
 if(files.includes('js/act3d/xq-pieces.js')){const before=blob(base,'js/act3d/xq-pieces.js'),after=fs.readFileSync('js/act3d/xq-pieces.js','utf8');if(before.replace('night?.18*(u-.5)*2:0','night?.30*(u-.5)*2:0')!==after)violations.push('xq-pieces outside emissive-only hunk');}
 for(const f of ['js/act3d/board-hud.js','js/act3d/board-copy.js'])if(files.includes(f))violations.push('HUD/copy edit requires reproduced steady-state defect evidence');
 if(files.includes('js/hobby/kite_world.js')){const before=blob(base,'js/hobby/kite_world.js'),after=fs.readFileSync('js/hobby/kite_world.js','utf8'),strip=s=>s.replace(/const orbitEase=[^;]+;/,'const orbitEase=E9;');if(strip(before)!==strip(after))violations.push('kite outside orbit-ease hunk');}
 // Check the actual runtime ownership hunks, not just their filenames.
 const normalizeKnight=source=>{let s=source;const helper=s.indexOf('// Horizontal sections retain the authored X silhouette.');if(helper>=0)s=s.slice(0,helper)+s.slice(s.indexOf('function makeGeometry(kind,tier) {',helper));const a=s.indexOf("  if(kind==='n'){");const b=s.indexOf("  if(kind==='b'){",a);if(a<0||b<0)throw Error('Knight ownership anchors missing');s=s.slice(0,a)+'  E9_KNIGHT\n'+s.slice(b);return s.replace('{darkOnly:tier<3,pixels:tier===1?1.75:1.5}','{darkOnly:tier<3}');};
 if(files.includes('js/act3d/chess-pieces.js')&&normalizeKnight(blob(base,'js/act3d/chess-pieces.js'))!==normalizeKnight(fs.readFileSync('js/act3d/chess-pieces.js','utf8')))violations.push('chess-pieces outside Knight builder/outline argument');
 if(files.includes('js/act3d/chess-outline.js')){const after=fs.readFileSync('js/act3d/chess-outline.js','utf8').replace('createChessOutlines(bodies,night,{darkOnly=false,pixels=1.5}={})','createChessOutlines(bodies,night,{darkOnly=false}={})').replace('pixelWidth={value:pixels}','pixels={value:1.5}').replace('shader.uniforms.outlinePixels=pixelWidth;','shader.uniforms.outlinePixels=pixels;').replace('mesh.userData.outlinePixels=pixelWidth.value;','mesh.userData.outlinePixels=pixels.value;');if(after!==blob(base,'js/act3d/chess-outline.js'))violations.push('outline outside optional pixels uniform/userData hunk');}
 if(files.includes('js/act3d/textures.js')){const before=blob(base,'js/act3d/textures.js'),after=fs.readFileSync('js/act3d/textures.js','utf8'),strip=s=>{const tail=s.slice(s.indexOf('function granite('));s=s.slice(0,s.indexOf('function granite('));return s.replace(/\n\/\/ Label ink is independent[^\n]*\nconst LABEL = [^\n]+;\n/,'\n').replace(/  const ink = [^\n]+;\n/,'').replace('  ctx.fillStyle = ink; ctx.textAlign', '  ctx.fillStyle = col; ctx.textAlign').replace('ctx.strokeStyle = ink;','ctx.strokeStyle = col;').replace(/800 \$\{R \* [\d.]+\}px/,'800 EMpx').replace(/ctx\.(strokeText|fillText)\(opts\.vi, c, c \+ R \* [\d.]+, 1\.7 \* R\)/g,'ctx.$1(opts.vi, c, BASELINE, 1.7 * R)')+tail;};if(strip(before)!==strip(after))violations.push('textures outside label ink/em/baseline hunk');const original=JSON.parse(blob(base,'tools/pages_manifest.json')).signTextAllowed.find(e=>e?.path==='js/act3d/textures.js');if(after.split(original.text).length!==2)violations.push('CJK preload literal changed/duplicated');}
 const denylist=['js/act3d/chess-ai.js','tests/j13b_ai.test.mjs','js/act3d/chess-game.js','js/act3d/chess-set-data.js','js/guide.js','js/device.js','js/act3d/seat.js','js/act3d/board3d.js','js/act3d/board-boot.js','js/act3d/xq-game.js','js/hobby/kite_session.js','js/hobby/kite_sim.js','js/hobby/kite_camera.js','js/hobby/kite_install.js','js/shared/kite.js','js/shared/kite_spots.js'];
 const preserved=denylist.map(file=>({file,base:sha(blob(base,file)),current:sha(fs.readFileSync(file)),pass:sha(blob(base,file))===sha(fs.readFileSync(file))}));if(preserved.some(r=>!r.pass))violations.push('byte-identical owner/contract file changed');
 const {brandHits}=await import('../../ci_brand_grep.mjs');const changedFileBrands=[],inheritedFileBrands=[];
 for(const file of files){const now=fs.readFileSync(file,'utf8');let prior='';try{prior=blob(base,file);}catch{}const signature=(source,hit)=>hit.text+'|'+source.slice(0,hit.index).split('\n').length+'|'+source.split('\n')[source.slice(0,hit.index).split('\n').length-1];const priorRows=new Set(brandHits(prior).map(h=>h.text+'|'+prior.split('\n')[prior.slice(0,h.index).split('\n').length-1]));for(const hit of brandHits(now)){const row=now.split('\n')[now.slice(0,hit.index).split('\n').length-1],entry={file,...hit};(priorRows.has(hit.text+'|'+row)?inheritedFileBrands:changedFileBrands).push(entry);}}
 if(changedFileBrands.length)violations.push('new changed-file brand finding');
 const hunks=git('diff','--unified=0',base,'--',...runtime),hashes=Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(f))]));
 return {base,files,changed,untracked,violations,hunks,hashes,preserved,changedFileBrands,inheritedFileBrands,pass:violations.length===0};
}
async function diagInput(){
 const inputs=path.resolve(arg('inputs')),action=arg('action'),state='/work/evidence/e9a/diag-input-created.json',target=path.join(root,'audit/herokit_keep_v1.json');
 if(action==='cleanup'){let removed=false;if(fs.existsSync(state)){const s=json(state);if(s.target===target&&fs.existsSync(target)&&fs.lstatSync(target).isSymbolicLink()&&fs.readlinkSync(target)===s.source){fs.unlinkSync(target);removed=true;}fs.unlinkSync(state);}return {action,removed,pass:true};}
 if(action!=='setup')throw Error('action setup/cleanup required');const manifest=json(path.join(inputs,'MANIFEST.json')),entry=manifest.files.find(f=>f.path==='qa-inputs/herokit_keep_v1.json');if(!entry)throw Error('MANIFEST input missing');const source=path.join(inputs,entry.path),bytes=fs.readFileSync(source);if(bytes.length!==entry.bytes||sha(bytes)!==entry.sha256)throw Error('MANIFEST SHA mismatch');
 const {parseHeroKeep,rbHash}=await import('../../check_herokit.mjs'),{HERO_META}=await import('../../../js/herokit_data.js');const hash=rbHash(JSON.stringify(parseHeroKeep(bytes.toString('utf8'))));if(HERO_META.keep!=='herokit_keep_v1.json'||hash!==HERO_META.keepHash)throw Error('ENVIRONMENT: keep does not match dispatch HERO_META');
 let created=false;if(!fs.existsSync(target)){fs.mkdirSync(path.dirname(target),{recursive:true});fs.symlinkSync(source,target);write(state,{source,target});created=true;}else if(rbHash(JSON.stringify(parseHeroKeep(fs.readFileSync(target,'utf8'))))!==hash)throw Error('existing keep differs; never overwritten');return {action,source,sha256:sha(bytes),hash,keep:HERO_META.keep,keepHash:HERO_META.keepHash,created,pass:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{const mode=process.argv[2];if(mode==='serve'){const s=await staticServer({host:arg('host','127.0.0.1'),port:Number(arg('port','8177'))});console.log('READY '+s.origin);let stopping=false;for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{if(stopping)return;stopping=true;await s.close();process.exit(0);});}
 else{const fn={contracts,release,costs,labels,scope,'diag-input':diagInput}[mode];if(!fn)throw Error('unknown mode');const result=await fn();write(out,result);console.log(JSON.stringify({mode,pass:result.pass,out}));if(!result.pass)process.exitCode=1;}}
 catch(e){write(out,{pass:false,error:e.stack});console.error(e.stack);process.exitCode=1;}
}
