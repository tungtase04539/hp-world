import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {arg,openBox,viewsFor,setupView,measure,toolRoot} from './diet_lib.mjs';
const root=path.resolve(arg('root',process.cwd())),tier=+arg('tier','1'),extra=arg('extra',''),out=path.resolve(arg('out','/work/evidence/xb13/census.json'));
const [width,height]=arg('viewport','1280x720').split('x').map(Number),shots=arg('shots',null),attrib=process.argv.includes('--attrib');
if(![1,2,3].includes(tier)||!width||!height)throw Error('invalid tier/viewport');
let views=viewsFor(root,arg('views','d13')).slice(0,+arg('limit',Infinity));
if(arg('time',null)!==null)views=views.map(v=>({...v,time:+arg('time')/24}));
const golden=path.join(root,'tools/qa/gfx/golden_scenes.json');
const report={schema:1,root,requestedTier:tier,viewport:{width,height},extra,seed:314159,classifier:'X0b js/gfx/subsys.js RULES + known roots; no scene mutation',startedAt:new Date().toISOString(),goldenScenes:fs.existsSync(golden)?'present; inspect schema before adding':'host follow-up',phase:'init',rows:[],errors:[],consoleErrors:[],failedRequests:[],buildLog:[],note:'SwiftShader COUNTS only. Times are not GPU performance. Missing full GLB may use provided lite payload, recorded in assetFallbacks.'};
report.sourceHashes={};
for(const file of ['js/world.js','js/main.js','js/device.js','js/gfx/diet/index.js','js/gfx/diet/classes.js','js/gfx/diet/merge.js','js/gfx/diet/shadow.js']){const f=path.join(root,file);if(fs.existsSync(f))report.sourceHashes[file]=createHash('sha256').update(fs.readFileSync(f)).digest('hex');}
for(const file of ['diet_census.mjs','diet_lib.mjs','diet_classify.mjs'])report.sourceHashes['harness/'+file]=createHash('sha256').update(fs.readFileSync(path.join(toolRoot,'tools/qa/gfx',file))).digest('hex');
fs.mkdirSync(path.dirname(out),{recursive:true});if(shots)fs.mkdirSync(shots,{recursive:true});
const save=()=>fs.writeFileSync(out,JSON.stringify(report));
let game;const watchdog=setTimeout(()=>{report.fatal='run exceeded 90 minutes';save();process.exit(3);},90*60e3);
try{game=await openBox({root,tier,extra,viewport:{width,height},report,save});for(const view of views){report.phase=view.id;save();await setupView(game.pg,view);const row=await measure(game.pg,attrib);
  row.programHashes=row.programCacheKeys.map(k=>createHash('sha256').update(k).digest('hex')).sort();delete row.programCacheKeys;
  report.rows.push({view,...row});save();
  if(shots&&viewsFor(root,'std').some(v=>v.id===view.id)){const file=path.join(shots,view.id+'.png');await game.pg.screenshot({path:file,timeout:300000});report.rows.at(-1).shot=file;save();}
  console.log(view.id,row.calls,row.fullPipeline.calls,row.objects);
}
if(shots&&root.endsWith('/base')){
  const view=views.find(v=>viewsFor(root,'std').some(s=>s.id===v.id));
  if(view){await setupView(game.pg,view);const row=await measure(game.pg,attrib);const file=path.join(shots,view.id+'_repeat.png');await game.pg.screenshot({path:file,timeout:300000});report.noiseFloor={view,...row,shot:file};delete report.noiseFloor.programCacheKeys;save();}
}
report.diag=await game.pg.evaluate(()=>__hp.diag());report.completed=true;}catch(e){report.fatal=e.stack;console.error(e);}finally{if(game)await game.close();clearTimeout(watchdog);report.phase='done';report.finishedAt=new Date().toISOString();save();}
process.exitCode=report.completed&&!report.errors.length?0:1;
