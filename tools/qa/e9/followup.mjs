// E9aF paired measurements use the frozen E9a baseline and a committed candidate.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {arg,write,staticServer,sha} from './check.mjs';
import {launch} from '../act1f_browser.mjs';
import {enterWorld,captureLabels,captureKnights,worldHealth,makeSheets} from './capture.mjs';
const base=arg('base'),out=arg('out','/work/evidence/e9af/visual'),inputs=arg('inputs','/work/attach/E9-in');
const mode=arg('mode','all'),trialFile=arg('trials'),trials=trialFile?JSON.parse(fs.readFileSync(trialFile,'utf8')):[];
const resume=process.argv.includes('--resume-t3');
if(!['all','labels'].includes(mode))throw Error('--mode must be all or labels');
if(!base)throw Error('--base required');
fs.mkdirSync(out,{recursive:true});
const html='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/board3d.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></head><body></body></html>';
const server=await staticServer({base,html,inputs}),browser=await launch();
const candidate=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const summary=resume?JSON.parse(fs.readFileSync(path.join(out,'summary.json'),'utf8')):{base,candidate,phase:'atlas',labels:{atlas:[],screen:[],pairs:[]},turn:{},health:[],images:[],sheets:[],errors:[],requests:[],pass:false};
if(resume&&(summary.base!==base||summary.candidate!==candidate||summary.phase!=='world TIER 3'||summary.health.length!==1))throw Error('Resume requires the same candidate and completed TIER1 capture');
const harness=Object.fromEntries(['followup','capture','world','raster','check'].map(n=>['tools/qa/e9/'+n+'.mjs',sha(fs.readFileSync('tools/qa/e9/'+n+'.mjs'))]));
if(resume)summary.resume={from:summary.phase,candidate,qaHarnessHashes:harness};else summary.qaHarnessHashes=harness;
const save=()=>write(path.join(out,'summary.json'),summary);
try {
 if(!resume){
 const ctx=await browser.newContext({baseURL:server.origin,viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await ctx.newPage();
 page.on('pageerror',e=>summary.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)summary.requests.push({url:r.url(),status:r.status()});});
 await page.goto('/e9-probe.html');
 for(const revision of ['base','final']){
  const atlas=await page.evaluate(async revision=>{const {atlasMetrics}=await import('/tools/qa/e9/raster.mjs');return atlasMetrics({prefix:revision==='base'?'/__e9_base':'/__e9_final',revision});},revision);
  summary.labels.atlas.push(...atlas.rows);summary[revision+'Fonts']=atlas.fonts;
  for(const im of atlas.sheets)fs.writeFileSync(path.join(out,im.name),Buffer.from(im.png,'base64'));save();
 }
 await ctx.close();
 }
 for(const tier of resume?[3]:mode==='labels'?[1]:[1,3]){
  summary.phase='world TIER '+tier;save();const world=await enterWorld(browser,server.origin,{tier,width:tier===1?390:960,height:tier===1?844:540},summary);
  try {
   if(tier===1)await captureLabels(world.page,out,summary,save,{turns:false,trials});
   if(mode!=='labels'){summary.phase='knights TIER '+tier;save();await captureKnights(world.page,out,summary,save,tier);}
   await worldHealth(world.page,world.health);
  }finally{await world.ctx.close();}save();
 }
 if(mode==='all'){summary.phase='sheets';save();await makeSheets(browser,server.origin,out,summary,inputs);}
 const atlas=summary.labels.atlas.filter(r=>r.revision==='final'),screen=summary.labels.screen.filter(r=>r.revision==='final'&&r.position!=='opening'),viet=atlas.filter(r=>r.label==='viet'),nearest=screen.filter(r=>r.label==='viet'&&r.nearest),cjk=screen.filter(r=>r.label==='han'&&r.emPx>=12);
 summary.gates={g1a:viet.every(r=>r.emRatio>=.96875&&r.emRatio<=1.05&&r.radiusRatio<=.93),g1d:nearest.length===28&&nearest.every(r=>r.emPx>=14),atlasContrast:Math.min(...atlas.map(r=>r.contrast)),cjkFaces:cjk.length,cjkScreenContrast:Math.min(...cjk.map(r=>r.contrast)),screenContrast:Math.min(...screen.filter(r=>r.emPx>=12).map(r=>r.contrast)),maxRadius:Math.max(...viet.map(r=>r.radiusRatio)),nearestEmRange:[Math.min(...nearest.map(r=>r.emPx)),Math.max(...nearest.map(r=>r.emPx))]};
 summary.pass=summary.gates.g1a&&summary.gates.g1d&&summary.gates.atlasContrast>=7.46&&summary.gates.cjkFaces===28&&summary.gates.cjkScreenContrast>=4.74&&summary.gates.screenContrast>=4.5&&summary.baseFonts.viet&&summary.finalFonts.viet&&summary.finalFonts.han&&!summary.errors.length&&!summary.requests.length&&summary.health[0].pass;
 summary.browserPass=summary.health.every(h=>h.pass);
 if(trials.length){
  summary.trialResults=trials.map(trial=>{const rows=summary.labels.trials.filter(r=>JSON.stringify(r.trial)===JSON.stringify(trial)).flatMap(r=>r.rows.filter(r=>r.nearest));return {trial,faces:rows.length,minContrast:Math.min(...rows.map(r=>r.contrast)),minEm:Math.min(...rows.map(r=>r.emPx)),pass:rows.length===14&&rows.every(r=>r.contrast>=4.5&&r.emPx>=14)};});
  summary.pass=summary.trialResults.some(r=>r.pass)&&summary.health[0].pass;
 }
 summary.phase='complete';
}catch(e){summary.error=e.stack;process.exitCode=1;}
finally{summary.sourceHashes=server.sourceHashes;summary.assetRemaps=server.remaps;save();await browser.close();await server.close();}
console.log(JSON.stringify({pass:summary.pass,gates:summary.gates,error:summary.error}));if(!summary.pass)process.exitCode=1;
