export async function probeChecks({page,profile}) {
  const evidence=await page.evaluate(()=>{
    const journal=__hp.gfx?.warmup?.journal,at=performance.now(),sinceMs=at-62000;
    return {at,sinceMs,available:!!journal,events:journal?.events({sinceMs})??null,warmDone:journal?.events('warm-done')??null};
  });
  return {schema:'hp-xb10-probe-checks/1',profile,checks:[{id:'programsFlat',pass:evidence.available&&Array.isArray(evidence.events)&&evidence.events.length===0,evidence}]};
}
