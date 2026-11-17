import fs from 'node:fs/promises';
import path from 'node:path';
import {freezeThreshold} from '../nqocq3/texture.mjs';
import {verifyFrozenIdentities} from '../nqocq3/geometry.mjs';
import {ROOT,BASE,R1,P2,PATHS,json,sha256,need} from './common.mjs';

export const cropKey=row=>[row.path,row.kind,row.crop,row.mode,row.plateName].join('/');
export function expectedCropKeys(){
  return PATHS.flatMap(asset=>[
    ...['torso','sleeves','back','legs'].flatMap(crop=>['albedo','shaded'].map(mode=>cropKey({path:asset,kind:'cloth',crop,mode,plateName:'none'}))),
    ...['light','dark'].map(plateName=>cropKey({path:asset,kind:'hair',crop:'hair',mode:'shaded',plateName})),
  ]).sort();
}

export function assertBaselineCapture(index,inputs){
  need(index?.schema==='hp.nqocq4-preview/1'&&index.BASE===BASE&&index.R1===R1&&index.P2===P2&&index.phase==='baseline','native BASE identity');
  need(index.repeats===3&&index.browserCount===1&&index.errors?.length===0&&/Metal/.test(index.renderer)&&!/SwiftShader|llvmpipe|software/i.test(index.renderer),'complete native BASE capture');
  need(index.cleanup?.browserClosed&&index.cleanup?.gpuLeaseReleased&&index.cleanup?.serverClosed,'BASE browser/lease cleanup');
  need(JSON.stringify(index.files?.map(r=>r.path))===JSON.stringify(PATHS)&&index.files.every(r=>inputs.files.some(f=>f.path===r.path&&f.sha256===r.sha256)),'16 preimage hashes');
  const quality=index.details.filter(r=>['cloth','hair'].includes(r.type)),keys=new Set();
  need(quality.length===864,'native BASE quality population');
  for(const row of quality){
    const asset=inputs.files.find(r=>r.path===row.path),key=[row.path,row.type,row.crop,row.mode,row.plateName??'none',row.repeat].join('/');
    need(asset&&row.id===asset.id&&row.tierName===asset.tier&&row.sha256===asset.sha256,'native BASE GLB binding');
    need(!keys.has(key),'duplicate native BASE crop');keys.add(key);
    need(row.viewport?.join()==='1280,720'&&row.drawingBuffer?.join()==='1280,720'&&row.camera?.fov===60&&row.camera?.distanceM===2&&Math.abs(row.day-10)<1e-8&&row.clip==='Idle'&&row.fraction===0,'native BASE camera/light/pose');
    need(row.tier===(asset.tier==='lite'?1:3)&&/^[a-f0-9]{64}$/.test(row.pngSha256),'native BASE tier/PNG binding');
  }
  for(const asset of inputs.files)for(const repeat of [0,1,2]){
    for(const crop of ['torso','sleeves','back','legs'])for(const mode of ['shaded','albedo','mask'])need(keys.has([asset.path,'cloth',crop,mode,'none',repeat].join('/')),'missing native cloth crop');
    for(const plateName of ['light','dark'])for(const mode of ['shaded','hair-hidden','mask']){
      const key=[asset.path,'hair','hair',mode,plateName,repeat].join('/');need(keys.has(key),'missing native hair plate');
      const row=quality.find(r=>[r.path,r.type,r.crop,r.mode,r.plateName,r.repeat].join('/')===key);
      need(row.plate===(plateName==='light'?'#E8EEF5':'#20242A'),'native plate identity');
    }
  }
  return true;
}

// Q3's native-readable logo ideal is deliberately absent from release 2b.
// Every other prerequisite remains mandatory. No builder pass flag suffices.
export function assertCalibration(calibration){
  need(calibration?.schema==='hp.nqocq4-calibration/1'&&calibration.BASE===BASE&&calibration.R1===R1&&calibration.P2===P2,'calibration identity');
  need(calibration.capturedBeforeRepairs===true&&calibration.detectorPass===true,'BASE controls/calibration not complete');
  const selections=calibration.selections;
  need(selections?.length===4&&new Set(selections.map(r=>r.kind+'/'+r.tier)).size===4,'cutoff population');
  for(const kind of ['cloth','hair'])for(const tier of ['full','lite']){
    const s=selections.find(r=>r.kind===kind&&r.tier===tier);
    need(s?.selected&&s.repeats===3,'cutoffs not frozen '+kind+'/'+tier);
    const c=s.cutoffs;
    need(kind==='cloth'?Number.isFinite(c?.cloth)&&c.cloth>=8&&c.cloth<=12:
      Number.isFinite(c?.exterior)&&c.exterior>=3&&c.exterior<=6&&Number.isFinite(c?.interior)&&c.interior>=12&&c.interior<=18,'cutoff outside permitted range');
    need(s.trials?.length>0&&JSON.stringify(s.trials.at(-1).cutoffs)===JSON.stringify(c),'selected cutoff trial missing');
  }
  const keys=calibration.rows?.map(cropKey).sort();
  need(JSON.stringify(keys)===JSON.stringify(expectedCropKeys()),'missing/extra/duplicate calibrated native crop rows');
  need(calibration.controls?.length===52&&new Set(calibration.controls.map(r=>r.name)).size===52,'cloth albedo/shaded and hair light/dark control population');
  for(const row of calibration.rows){
    need(row.id&&row.tier===(row.path.startsWith('assets_lite/')?'lite':'full'),'crop tier identity');
    need(row.cutoffSelected===true&&row.pass===true,'failed crop calibration '+cropKey(row));
    const t=freezeThreshold({area:row.threshold?.area,healthy:row.threshold?.healthy,defects:row.threshold?.defects,minimum:row.kind==='cloth'?1000:100});
    const sameCapture=r=>r.kind===row.kind&&r.tier===row.tier&&(r.mode??'shaded')===row.mode&&(row.kind==='cloth'||r.plateName===row.plateName);
    for(const [label,key]of [['healthy','healthy'],['defect','defects']]){
      const expected=calibration.controls.filter(r=>r.label===label&&sameCapture(r)).map(r=>r.repeats.map(s=>s.fraction));
      need(expected.length>0&&JSON.stringify(t[key])===JSON.stringify(expected),'threshold control capture context '+cropKey(row));
    }
    need(t.pass&&['area','cmax','mad','threshold','healthyPass','defectsFail','pass'].every(k=>t[k]===row.threshold[k])&&t.threshold<=.005,'numeric T/controls '+cropKey(row));
    need(row.repeats?.length===3&&row.repeats.every(r=>Number.isFinite(r.fraction)&&r.area===t.area&&/^[a-f0-9]{64}$/.test(r.pngSha256)),'three detector repeats '+cropKey(row));
  }
  const expectedNegatives=['ridge/full','ridge/lite','speckle/full','speckle/lite','hair-fleck/full','hair-fleck/lite','hair-exterior-fleck/full','hair-exterior-fleck/lite','deleted-badge/lite','boxed-badge/lite','displaced-finger/full'].sort();
  need(JSON.stringify(calibration.negativeControls?.map(r=>r.kind+'/'+r.tier).sort())===JSON.stringify(expectedNegatives)&&calibration.negativeControls.every(r=>r.detected===true&&r.gatePass===false),'injected ridge/speckle/fleck/badge/finger controls');
  need(calibration.plates?.length===192&&new Set(calibration.plates.map(r=>r.file)).size===192&&calibration.plates.every(r=>r.pass),'shown/hidden native plates');
  need(calibration.repeatRows?.length===288&&calibration.repeatRows.every(r=>r.count===3),'BASE repeat population');
  need(calibration.inputPass===true&&calibration.missingInputs?.length===0,'required frozen inputs missing');
  need(calibration.failures?.length===0&&calibration.pass===true&&calibration.repairAuthorizedByCalibration===true,'calibration failures remain');
  return true;
}

export async function loadCalibration(out){
  const bytes=await fs.readFile(path.join(out,'calibration.json'));
  const expected=(await fs.readFile(path.join(out,'calibration.json.sha256'),'utf8')).trim().split(/\s+/)[0];
  need(/^[a-f0-9]{64}$/.test(expected)&&sha256(bytes)===expected,'frozen calibration SHA');
  const calibration=JSON.parse(bytes);
  for(const [name,key]of [['inputs.json','inputsSha256'],['baseline-preview/index.json','previewSha256'],['baseline_geometry.json','geometrySha256'],['protected_regions.json','protectedRegionsSha256']])
    need(sha256(await fs.readFile(path.join(out,name)))===calibration[key],'frozen '+name+' binding');
  need(sha256(await fs.readFile(path.join(ROOT,'tests/nqo/fixtures/nqocq4_annotations.json')))===calibration.annotationsSha256,'frozen BASE annotations');
  for(const tool of calibration.tools)need(sha256(await fs.readFile(path.join(ROOT,tool.path)))===tool.sha256,'frozen tool '+tool.path);
  const inputs=await json(path.join(out,'inputs.json'));
  need(JSON.stringify(inputs.files.map(r=>r.path))===JSON.stringify(PATHS),'exact 16 frozen preimages');
  for(const row of inputs.files){const b=await fs.readFile(path.join(out,'preimages',row.path));need(b.length===row.bytes&&sha256(b)===row.sha256,'preimage changed '+row.path);}
  const preview=await json(path.join(out,'baseline-preview/index.json'));assertBaselineCapture(preview,inputs);
  const geometry=await json(path.join(out,'baseline_geometry.json'));
  need(geometry.winter?.length===4&&new Set(geometry.winter.map(r=>r.path)).size===4,'frozen winter identity population');
  for(const row of geometry.winter){
    const frozen=await json(path.join(out,row.file));verifyFrozenIdentities(frozen);
    need(frozen.identitiesSha256===row.identitiesSha256&&frozen.edges.length===row.edges&&row.repeats?.length===3&&row.repeats.every(r=>r.coverage===1&&r.rows.length===frozen.poses.length&&r.rows.every(p=>p.expectedEdges===row.edges&&p.missing.length===0)),'frozen winter identity coverage');
  }
  const protectedRegions=await json(path.join(out,'protected_regions.json'));
  need(JSON.stringify(protectedRegions.rows?.map(r=>r.path))===JSON.stringify(PATHS),'protected 16-file population');
  for(const row of protectedRegions.rows)need(sha256(await fs.readFile(path.join(out,row.file)))===row.maskSha256,'protected mask changed '+row.path);
  assertCalibration(calibration);
  need(geometry.exhaustiveClothIdentityFreeze===true,'all winter cloth hem/sleeve identities not yet frozen; legacy anchors are diagnostic only');
  return {calibration,sha256:expected};
}
