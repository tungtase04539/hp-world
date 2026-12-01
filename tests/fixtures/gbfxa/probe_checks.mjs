export async function probeChecks({page,profile}) {
  const evidence=await page.evaluate(()=>{
    const journal=__hp.gfx?.warmup?.journal,at=globalThis.__goldenClock?.nativeNow?.()??performance.now();
    const evidence={at,available:!!journal,events:null,warmDone:null};
    try{if(!journal?.events||!journal?.mark)throw Error('Program journal/ready mark unavailable');evidence.events=journal.events('ready');}
    catch(error){evidence.error=String(error.message??error);}
    try{evidence.warmDone=journal?.events?.('warm-done')??null;}catch(error){evidence.error??=String(error.message??error);}
    return evidence;
  });
  return {schema:'hp-xb10-probe-checks/1',profile,checks:[{id:'programsFlat',pass:evidence.available&&!evidence.error&&Array.isArray(evidence.events)&&evidence.events.length===0,evidence}]};
}
