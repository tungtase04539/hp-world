import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';

const out=path.resolve(process.env.ACT_COMPACT_OUT||'C:/Users/Admin/hp-world-work/act-compact-out/states');
const port=Number(process.env.ACT_COMPACT_PORT||17793);
fs.mkdirSync(out,{recursive:true});
const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),method:'Actual game and solo authority. Fixed VN 19:00 is installed before reducer construction; UI/city themes vary independently. Only positions and wall clock are QA fixtures. All four real rendering TIERs are checked with the original HUD enabled.',runs:[]};
const save=()=>fs.writeFileSync(path.join(out,'states.json'),JSON.stringify(report,null,2));
const host=await serveActivities({port});let g;
try{
 for(const tier of [0,1,2,3]){
  const mobile=tier%2===1;
  console.log('States TIER',tier,mobile?'phone':'PC');
  g=await openGame({port,quality:'auto',viewport:mobile?{width:390,height:844}:{width:1280,height:720},mobile,seed:314159,blockServiceWorkers:true,extra:`&assetsrc=pages&qaTier=${tier}&time=12&timefreeze=1`,initialStorage:{'hp3d.coach.enabled':'off'},beforeNavigate:async p=>{
   await p.addInitScript(()=>{const NativeDate=Date,offset=NativeDate.parse('2026-10-25T19:00:00+07:00')-NativeDate.now();globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}};});
  }});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));assert.equal(g.tier,tier);
  const p=g.pg,row={tier:g.tier,gpu:g.gpu,mobile,checks:[],screenshots:[]};report.runs.push(row);save();
  await p.evaluate(async()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();});
  const open=async view=>{
   await p.evaluate(async view=>{
    (await import('/js/ui3/activity-overlay.js')).closeActivity();
    if(['fish','kite','photo'].includes(view)){
     const data=await import('/js/shared/life2.js'),point=view==='fish'?data.FISHING_SPOTS[0]:view==='kite'?data.KITE_FIELDS[0]:data.CHECKINS[0];
     __hp.teleport(point.x,point.z,0,0,6);await new Promise(r=>setTimeout(r,180));(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:view});
    }else{
     const id=view==='chess'?'chess-opera':view==='cafe'?'opera-tea':view==='shuttle'?'shuttle-opera':view,point=__hp.life.points.find(p=>p.id===id);
     __hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,180));__hp.life.open(id);
    }
   },view);
   await p.locator('#activityOverlay[open]').waitFor();await p.waitForTimeout(220);
  };
  const shot=async name=>{const file=`tier${tier}-${name}.jpg`;await p.screenshot({path:path.join(out,file),quality:95,scale:'css'});row.screenshots.push(file);save();};
  for(const theme of ['day','night']){
   await p.evaluate(theme=>{hp3dTheme.setMode(theme);__hp.setTime(theme==='day'?.5:22/24);},theme);
   for(const view of ['chess','cafe','shuttle','exercise-lake','exercise-opera','fish','kite','photo']){
    await open(view);
    const surface=await p.locator('#activityOverlay').evaluate(dialog=>({background:getComputedStyle(dialog).backgroundColor,backdrop:getComputedStyle(dialog,'::backdrop').backgroundColor,blurs:[dialog,...dialog.querySelectorAll('*')].filter(e=>['backdrop-filter','-webkit-backdrop-filter'].some(k=>{const value=getComputedStyle(e).getPropertyValue(k);return value&&value!=='none';})).map(e=>e.className)}));
    assert.equal(surface.blurs.length,0,JSON.stringify({tier,theme,view,surface}));assert.doesNotMatch(surface.background,/rgba\(/);assert.match(surface.backdrop,/rgba\([^)]*,\s*0\)/);
    row.checks.push({theme,view,...surface});
    if(view.startsWith('exercise-')){
     await p.waitForFunction(()=>document.querySelector('.act-life-exercise-tools')?.textContent.includes('Tập 05:00–07:00 giờ VN'));
     await p.locator('[data-action=exercise]').click();await p.waitForFunction(()=>document.querySelector('.life-notice')?.textContent==='Nhóm tập lúc 5–7 giờ sáng.');
     assert.equal(await p.evaluate(view=>__hp.life.states.get(view)?.progress?.exercise?.point===view,view),false,'outside-hours authority rejects joining');
     assert.equal(await p.locator('.act-life-beat').isDisabled(),true);
     await shot(`${theme}-${view}-outside-hours`);
    }else if(tier>=2&&view==='cafe'){
     assert.ok(await p.locator('[data-action=join]').isVisible());await shot(`${theme}-cafe-before-join`);
    }else if(tier>=2&&view==='chess'){
     assert.ok(await p.locator('[data-coach="life.chess.join"]').isVisible());await shot(`${theme}-chess-before-join`);
     await p.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();await shot(`${theme}-chess-options`);
    }else if(tier>=2&&view==='photo'){
     await p.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();__hp.teleport(500,500,0,0,6);await new Promise(r=>setTimeout(r,180));(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'photo'});});
     await p.waitForTimeout(220);assert.ok(await p.locator('[data-coach="life.checkin.route"]').count()>0);await shot(`${theme}-checkin-away`);
    }
   }
  }
  row.errors=g.errors;row.httpErrors=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);await g.close();g=null;save();
 }
 report.ok=true;
}catch(error){report.error=error.stack;process.exitCode=1;}
finally{save();await g?.close();await new Promise(r=>host.close(r));}
