// CAMKEYS2: the original complete orbit/input matrix remains an explicit QA tool.
await import('../../../tests/net/register.mjs');
if(process.argv.includes('--base'))await import('./camkeys2_base.mjs');
const {continuousInputs}=await import('./continuity.mjs');
const {writeFileSync}=await import('node:fs');
const at=process.argv.indexOf('--out'),out=at<0?null:process.argv[at+1];
const rows=[];
for(const phone of [false,true])for(const kind of ['axes','diagonals']){
  if(!phone&&kind==='diagonals')continue;
  const inputs=phone?Array.from({length:4},(_,i)=>{const a=(i*2+(kind==='diagonals'?1:0))*Math.PI/4;return [Math.cos(a)*.7,Math.sin(a)*.7];}):[[1,0],[0,-1],[-1,0],[0,1]];
  const start=performance.now(),r=await continuousInputs(inputs,{full:true,warmup:8,aspect:phone?932/430:16/9,checkGeometry:true});
  const row={device:phone?'phone':'pc',kind,seconds:(performance.now()-start)/1000,...r};rows.push(row);
  console.log('CAMKEYS2_SWEEP '+JSON.stringify(row));
  if(out)writeFileSync(out,JSON.stringify({base:process.argv.includes('--base'),rows},null,2)+'\n');
}
process.exitCode=rows.some(r=>r.screenOver30||r.flips||r.hidden||r.occluded||r.clip)?1:0;
