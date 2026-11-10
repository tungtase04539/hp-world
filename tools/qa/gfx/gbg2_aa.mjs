// Additional GBG1FUFU A/A invariants. Pixel acceptance remains xb2ch_compare's
// unchanged strict result; a failed/missing repeat never admits the next source.
import {isDeepStrictEqual as equal} from 'node:util';

export function evaluateAA(reports, comparisons) {
 const issues=[];
 const fail=message=>issues.push(message);
 if(reports?.length!==3)fail('three independent boots required');
 if(comparisons?.length!==3)fail('three pairwise strict comparisons required');
 const first=reports?.[0];
 for(const [repeat,r] of (reports??[]).entries()){
  const label='repeat '+(repeat+1);
  if(!r?.pass||r.browserAudit?.status!=='PASS'||r.browserAudit.observedBrowserProcesses!==1||
    r.browserAudit.maxConcurrent!==1||!r.browserAudit.allBrowsersClosed)fail(label+': capture/audit failed');
  if(!r?.renderer?.gpu||/software|swiftshader|unknown/i.test(r.renderer.gpu))fail(label+': real GPU required');
  if(r?.views?.length!==16)fail(label+': all 16 views required');
  if(!equal(r?.protocol,first?.protocol)||!equal(r?.sourceHashes,first?.sourceHashes)||
    !equal(r?.renderer,first?.renderer)||r?.base!==first?.base)fail(label+': same-source protocol changed');
  for(let index=0;index<8;index++)for(const night of [0,1]){
   const offset=2*index+night,v=r?.views?.[offset],id='C'+(index+1)+'_'+(night?'night':'day');
   if(v?.id!==id){fail(label+': missing/reordered '+id);continue;}
   const a=v.aa,target=10000000+1000000*offset,phase=60200+10000*index+5000*night;
   const reset={ms:target,timestamp:target,held:true,stepMs:1000/30,visualPhase:phase,budget:0,rng:314159+offset};
   let end=target;for(let i=0;i<8;i++)end+=1000/30;
   if(!equal(a?.reset,reset)||a?.rendered!==8||a?.after?.ms!==end||a?.after?.timestamp!==end||
     a?.after?.held!==true||a?.after?.visualPhase!==phase||a?.after?.budget!==0)fail(label+': fixed-final contract '+id);
   if(v.samples?.length!==8||!v.samples.every(s=>s.steps===1)||!v.prepared?.ready||!v.drawSettle?.ready||
     !v.settle?.ready||!(v.pixels?.std>=4))fail(label+': incomplete/unprepared '+id);
   if(!a?.settings||!Number.isFinite(a.settings.exposure))fail(label+': missing render settings '+id);
   if(repeat)for(const key of ['reset','after','rendered','settings']){
    if(!equal(a?.[key],first?.views?.[offset]?.aa?.[key]))fail(label+': repeat drift '+id+'/'+key);
   }
  }
 }
 for(const [index,c] of (comparisons??[]).entries()){
  if(!c?.pass||c.comparisonMode!=='strict'||c.views?.length!==16||
    !c.views.every(v=>v.pass&&v.identical&&v.diffPixels===0&&!v.rendererNoise))fail('strict pair '+index+' failed');
 }
 return {status:issues.length?'FAIL':'PASS',issues};
}
