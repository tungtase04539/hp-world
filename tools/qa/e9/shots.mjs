// E9a one-process A/B browser measurements; no production measurement hook.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {arg,write,staticServer,sha} from './check.mjs';
import {launch} from '../act1f_browser.mjs';
import {turnMatrix} from './dom.mjs';
import {enterWorld,captureLabels,captureKnights,worldHealth,makeSheets} from './capture.mjs';
const base=arg('base'),out=arg('out','/work/evidence/quality/e9a'),inputs=arg('inputs','/work/attach/E9-in');
if(!base)throw Error('--base required');fs.mkdirSync(out,{recursive:true});
const html='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/board3d.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></head><body></body></html>';
const server=await staticServer({base,html,inputs}),browser=await launch(),summary={base,phase:'prepare',labels:{atlas:[],screen:[],pairs:[]},turn:{},health:[],images:[],sheets:[],errors:[],requests:[],pass:false};
summary.candidateRef=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();summary.qaHarnessHashes=Object.fromEntries(['shots','capture','dom','world','raster','check'].map(n=>['tools/qa/e9/'+n+'.mjs',sha(fs.readFileSync('tools/qa/e9/'+n+'.mjs'))]));
const save=()=>write(path.join(out,process.argv.includes('--prepare')?'prepare.json':'summary.json'),summary);
try{
 const ctx=await browser.newContext({baseURL:server.origin,viewport:{width:390,height:844},deviceScaleFactor:1,serviceWorkers:'block'}),p=await ctx.newPage();p.on('pageerror',e=>summary.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)summary.requests.push({url:r.url(),status:r.status()});});
 const domShot=async c=>{const file=`${c.revision}-dom-${c.id}-${c.lang}-${c.width}x${c.height}-${c.name.replace(/[^a-z0-9]+/gi,'-')}.png`;await p.screenshot({path:path.join(out,file)});summary.images.push({file,type:'turn',...c});};
 summary.turn.base=await turnMatrix(p,{prefix:'/__e9_base',revision:'base',onShot:domShot});save();
 const atlas=await p.evaluate(async()=>{const {atlasMetrics}=await import('/tools/qa/e9/raster.mjs');return atlasMetrics({prefix:'/__e9_base',revision:'base'});});summary.labels.atlas.push(...atlas.rows);summary.fonts=atlas.fonts;for(const im of atlas.sheets)fs.writeFileSync(path.join(out,im.name),Buffer.from(im.png,'base64'));save();
 if(process.argv.includes('--prepare')){
  summary.fit=await p.evaluate(async()=>{const {fitLabels}=await import('/tools/qa/e9/raster.mjs');return fitLabels();});save();
  summary.maximumTrial=await p.evaluate(async()=>{const {atlasMetrics}=await import('/tools/qa/e9/raster.mjs');const trials=[];for(const baseline of [.03,0,.06]){const r=await atlasMetrics({prefix:'/__e9_base',revision:'trial',overrideEm:1.05,overrideBaseline:baseline,images:false});const v=r.rows.filter(x=>x.label==='viet');trials.push({em:1.05,baseline,maxRadius:Math.max(...v.map(x=>x.radiusRatio)),rows:v});}return trials;});summary.pass=summary.turn.base.pass&&summary.fonts.viet&&summary.fonts.han&&!summary.errors.length&&!summary.requests.length;
 }else{
  summary.turn.final=await turnMatrix(p,{prefix:'/__e9_final',revision:'final',onShot:domShot});save();
  const finalAtlas=await p.evaluate(async()=>{const {atlasMetrics}=await import('/tools/qa/e9/raster.mjs');return atlasMetrics({prefix:'/__e9_final',revision:'final'});});summary.labels.atlas.push(...finalAtlas.rows);summary.finalFonts=finalAtlas.fonts;for(const im of finalAtlas.sheets)fs.writeFileSync(path.join(out,im.name),Buffer.from(im.png,'base64'));
  for(const [key,file]of [['minimumFit','/work/evidence/e9a/label-fit.json'],['sizeScan','/work/evidence/e9a/label-scan-fast.json']]){if(!fs.existsSync(file))throw Error('missing fitting evidence '+file);summary.labels[key]=JSON.parse(fs.readFileSync(file));}
  await ctx.close();save();
  summary.phase='world TIER1';save();const phone=await enterWorld(browser,server.origin,{tier:1,width:390,height:844},summary);
  try{await captureLabels(phone.page,out,summary,save);summary.phase='Knight TIER1';save();await captureKnights(phone.page,out,summary,save,1);await worldHealth(phone.page,phone.health);}finally{await phone.ctx.close();}save();
  summary.phase='world TIER3';save();const pc=await enterWorld(browser,server.origin,{tier:3,width:960,height:540},summary);
  try{await captureKnights(pc.page,out,summary,save,3);await worldHealth(pc.page,pc.health);}finally{await pc.ctx.close();}save();
  summary.phase='sheets';save();await makeSheets(browser,server.origin,out,summary,inputs);
  summary.pass=summary.turn.base.pass&&summary.turn.final.pass&&summary.turn.world.every(r=>r.pass)&&summary.health.every(r=>r.pass)&&!summary.errors.length&&!summary.requests.length&&summary.finalFonts.viet&&summary.finalFonts.han;
  summary.phase='complete';summary.sourceHashes=server.sourceHashes;summary.assetRemaps=server.remaps;
 }
}catch(e){summary.error=e.stack;process.exitCode=1;}finally{summary.sourceHashes=server.sourceHashes;summary.assetRemaps=server.remaps;save();await browser.close();await server.close();}
console.log(JSON.stringify({pass:summary.pass,error:summary.error,turn:summary.turn.base?.pass,max:summary.maximumTrial?.map(t=>({em:t.em,baseline:t.baseline,radius:t.maxRadius})),atlasMinimum:Math.min(...summary.labels.atlas.map(r=>r.contrast))}));if(!summary.pass)process.exitCode=1;
