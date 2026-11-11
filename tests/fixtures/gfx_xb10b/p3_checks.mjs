// QA-only pre-drive barrier for the unchanged XB10a probe. Preload with --import.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
export async function prepareDrive(page, {timeoutMs=300000, out=process.env.XB10_PRE_DRIVE_OUT}={}) {
  const started=Date.now(), samples=[];
  const save=record=>{if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'street-before-drive.json'),JSON.stringify(record,null,2)+'\n');}};
  let record;
  do {
    const sample=await page.evaluate(()=>({at:performance.now(),stats:__hp.gfx?.street?.stats?.()??null}));
    if(out&&samples.length===0){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'street-initial.json.gz'),gzipSync(JSON.stringify(sample)));}
    const raw=sample.stats;sample.stats=raw?{profile:raw.profile,passIds:raw.passIds,passCounts:raw.passCounts,frame:raw.frame,updateMedianMs:raw.updateMedianMs,updateSamples:raw.updateSamples}:null;
    samples.push(sample);
    const s=sample.stats, admitted=!!s?.frame?.ready&&s.frame.failure==null&&[3,4,5,6,7,8].every(p=>(s.passCounts?.[p]??0)>0);
    record={schema:'hp-xb10-street-barrier/1',timeoutMs,elapsedMs:Date.now()-started,samples,pass:admitted};save(record);
    if(admitted){if(out)fs.writeFileSync(path.join(out,'street-admitted.json.gz'),gzipSync(JSON.stringify({at:sample.at,stats:raw})));break;}
    if(s?.frame?.failure!=null||Date.now()-started>=timeoutMs)throw Error('XB5b: street admission failed after bounded wait: '+JSON.stringify(s));
    await page.waitForTimeout(Math.min(1000,timeoutMs-(Date.now()-started)));
  } while(true);
  await page.evaluate(record=>{
    const h=__hp,j=h.gfx?.warmup?.journal;if(!j)throw Error('GBFXa: missing program journal');
    j.mark('ready');
    window.__xb10Ready={admission:record,at:performance.now(),programs:h.renderer.info.programs.length,samples:[]};
    window.__xb10ReadyOff=h.hooks.on('rendered',()=>window.__xb10Ready.samples.push({at:performance.now(),programs:h.renderer.info.programs.length}));
  },record);
  return record;
}
export async function probeChecks({page,profile}) {
  const evidence=await page.evaluate(()=>{
    window.__xb10ReadyOff?.();const r=window.__xb10Ready,j=__hp.gfx?.warmup?.journal;
    let events=null,error=null;try{events=j?.events('ready')??null;}catch(e){error=String(e);}
    return {ready:r??null,events,error,at:performance.now(),programs:__hp.renderer.info.programs.length,street:__hp.gfx?.street?.stats?.()??null};
  });
  const r=evidence.ready,flat=!!r&&evidence.at-r.at>=60000&&r.samples.length>0&&r.samples.every(s=>s.programs===r.programs)&&evidence.programs===r.programs&&Array.isArray(evidence.events)&&evidence.events.every(e=>e.phase!=='create');
  return {schema:'hp-xb10-probe-checks/1',profile,checks:[
    {id:'streetAdmission',pass:r?.admission?.pass===true,evidence:{admission:r?.admission??null,after:evidence.street}},
    {id:'programsFlat',pass:flat,evidence}
  ]};
}
if(process.env.XB10_PRE_DRIVE==='1') {
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  const launch=chromium.launch;
  chromium.launch=async function(...args){
    const browser=await launch.apply(this,args),newContext=browser.newContext;
    browser.newContext=async function(...args){
      const context=await newContext.apply(this,args),newPage=context.newPage;
      context.newPage=async function(...args){
        const page=await newPage.apply(this,args),down=page.keyboard.down;let prepared=false;
        page.keyboard.down=async function(key,...rest){if(key==='ArrowUp'&&!prepared){prepared=true;await prepareDrive(page);}return down.call(this,key,...rest);};
        return page;
      };return context;
    };return browser;
  };
}
