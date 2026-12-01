// Sample every frame: node tools/qa/gpulock.mjs run -- node tools/promo/hen/check_yaw.mjs
// Check existing master / pose-only sidecars:
// node tools/promo/hen/check_yaw.mjs --input E/motion-hen
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {makeCut} from './edition_a.mjs';
import {makeCut as episodeTwoCut,castAtFrame} from './edition_b.mjs';
import {onlyLampCut,expectedCast} from './only_lamp_cut.mjs';

// Follow running extrema. Small steps accumulate, but jitter at a held angle
// cannot become a reversal until it retreats more than six degrees from a peak.
export function yawTrace(samples){
  if(!samples.length||!samples.every(Number.isFinite))throw Error('Missing yaw samples');
  let angle=samples[0],low=angle,high=angle,peak=angle,direction=0,reversals=0;
  for(let i=1;i<samples.length;i++){
    const delta=samples[i]-samples[i-1];
    angle+=delta-360*Math.round(delta/360);
    low=Math.min(low,angle);high=Math.max(high,angle);
    if(!direction){
      if(angle-low>6)direction=1;
      else if(high-angle>6)direction=-1;
      peak=angle;
    }else if(direction*(angle-peak)>=0)peak=angle;
    else if(direction*(peak-angle)>6){direction=-direction;peak=angle;reversals++;}
  }
  return {span:high-low,reversals};
}
export function checkBeat(shot,record){
  if(record.beat!==shot.key||record.start!==shot.start||record.end!==shot.end||
     record.yaw?.length!==shot.end-shot.start)throw Error(shot.key+' missing frames');
  const byActor=new Map();
  for(const [index,{frame,actors}] of record.yaw.entries()){
    const expected=shot.castAt?.(frame)??shot.cast;
    if(frame!==shot.start+index||!actors||expected.some(id=>!Object.hasOwn(actors,id)))
      throw Error(shot.key+' incomplete cast or frame '+frame);
    for(const [id,angles] of Object.entries(actors)){
      if(!Array.isArray(angles)||angles.length!==3||!angles.every(Number.isFinite))throw Error(shot.key+' invalid bearings for '+id);
      const runs=byActor.get(id)??[];
      if(!runs.length||frame!==runs.at(-1).end+1)runs.push({end:frame,values:[]});
      runs.at(-1).end=frame;runs.at(-1).values.push(angles);byActor.set(id,runs);
    }
  }
  return [...byActor].map(([id,runs])=>{
    const traces=project=>runs.map(({values})=>yawTrace(values.map(project)));
    const summary=parts=>({span:Math.max(...parts.map(p=>p.span)),reversals:Math.max(...parts.map(p=>p.reversals))});
    const chestRuns=traces(([head,,chest])=>head-chest);
    const hips=summary(traces(([head,hip])=>head-hip)),torso=summary(chestRuns);
    const face=summary(traces(([head])=>head)),body=summary(traces(([,hip])=>hip));
    const scan=[hips,torso,face,body].some(p=>p.reversals>1);
    const idleSwing=chestRuns.some(p=>p.span>8&&p.reversals>0);
    return {id,frames:runs.reduce((n,run)=>n+run.values.length,0),hips,torso,face,body,pass:!scan&&!idleSwing};
  });
}
export function yawTable(beats,read){
  const lines=['| Beat | Actor | Frames | Head − hips ° | Head − torso ° | Head world ° | Hips world ° | Result |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |'];
  let pass=true;
  const cell=p=>p.span.toFixed(2)+' / '+p.reversals;
  for(const shot of beats){
    const rows=checkBeat(shot,read(shot));
    if(!rows.length)lines.push('| '+shot.key+' | — | '+(shot.end-shot.start)+' | — | — | — | — | PASS |');
    for(const row of rows){
      lines.push('| '+[shot.key,row.id,row.frames,...[row.hips,row.torso,row.face,row.body].map(cell),row.pass?'PASS':'FAIL'].join(' | ')+' |');
      if(!row.pass)pass=false;
    }
  }
  return {table:lines.join('\n'),pass};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--post')){
    const {checkPost}=await import('./post_yaw.mjs');
    const rows=checkPost(checkBeat);
    for(const r of rows)console.log(r.beat,r.frames,r.actors,r.pass?'PASS':'FAIL '+r.failed.join(','));
    process.exit(rows.every(r=>r.pass)?0:1);
  }
  if(process.argv.includes('--repair')){
    const {repairYaw}=await import('./repair_yaw.mjs');
    console.log(repairYaw(yawTable));process.exit(0);
  }
  if(process.argv.includes('--light')){
    const {lightYaw}=await import('./light_yaw.mjs');
    console.log(lightYaw(yawTable));process.exit(0);
  }
  const story=process.argv.includes('--only-lamp'),episodeTwo=story||process.argv.includes('--ep2');
  const i=process.argv.indexOf('--input'),dir=i<0?(story?'E/only-lamp/edit':episodeTwo?'E/master':'E/motion-hen'):process.argv[i+1];
  if(i<0&&!episodeTwo){
    const shoot=fileURLToPath(new URL('shoot.mjs',import.meta.url));
    execFileSync(process.execPath,[shoot,'--mode','motion','--out',dir],{stdio:'inherit'});
  }
  const timeline=JSON.parse(fs.readFileSync(path.join(os.homedir(),'hp-world-work/promo/hen',episodeTwo?'ep2':'ep1b','timeline.json')));
  const cut=story?onlyLampCut(timeline):episodeTwo?episodeTwoCut(timeline).map(s=>({...s,castAt:f=>castAtFrame(s,f)})):makeCut(timeline);
  if(story)for(const s of cut)s.castAt=f=>expectedCast(s,f,cut);
  const select=process.argv.find(a=>a.startsWith('--beats='))?.slice(8).split(',');
  if(select?.some(key=>!cut.some(s=>s.key===key)))throw Error('Unknown beat selection');
  const beats=select?cut.filter(s=>select.includes(s.key)):cut;
  const {table,pass}=yawTable(beats,s=>JSON.parse(fs.readFileSync(path.join(dir,s.id+'.json'))));
  console.log(table);
  if(!pass)process.exitCode=1;
}
