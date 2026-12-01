// CAMKEYS2: the original complete orbit/input matrix remains an explicit QA tool.
await import('../../../tests/net/register.mjs');
if(process.argv.includes('--base'))await import('./camkeys2_base.mjs');
const {continuousInputs}=await import('./continuity.mjs');
const {writeFileSync}=await import('node:fs');
const at=process.argv.indexOf('--out'),out=at<0?null:process.argv[at+1];
const deviceAt=process.argv.indexOf('--device'),device=deviceAt<0?null:process.argv[deviceAt+1];
if(device&&!['pc','phone'].includes(device))throw Error('Use --device pc or phone');
if(device)process.env.HP_TIER=device==='phone'?'1':'3';
const rows=[];
if(!device){
  // The device module is cached: each tier needs its own process and real mesh.
  const {spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
  for(const name of ['pc','phone']){
    const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--device',name,...(process.argv.includes('--base')?['--base']:[])],{env:{...process.env,HP_TIER:name==='phone'?'1':'3'},encoding:'utf8',timeout:900000,maxBuffer:16*1024*1024});
    if(child.error||![0,1].includes(child.status))throw child.error||Error('CAMKEYS2 sweep child failed: '+child.stderr);
    process.stdout.write(child.stdout);process.stderr.write(child.stderr);
    rows.push(...child.stdout.split('\n').filter(s=>s.startsWith('CAMKEYS2_SWEEP ')).map(s=>JSON.parse(s.slice(15))));
  }
  if(rows.length!==3)throw Error('Expected PC axes plus phone axes and diagonals');
}else for(const phone of [device==='phone'])for(const kind of ['axes','diagonals']){
  if(!phone&&kind==='diagonals')continue;
  const inputs=phone?Array.from({length:4},(_,i)=>{const a=(i*2+(kind==='diagonals'?1:0))*Math.PI/4;return [Math.cos(a)*.7,Math.sin(a)*.7];}):[[1,0],[0,-1],[-1,0],[0,1]];
  const start=performance.now(),r=await continuousInputs(inputs,{full:true,warmup:8,aspect:phone?932/430:16/9,checkGeometry:true});
  const row={device:phone?'phone':'pc',tier:+process.env.HP_TIER,kind,seconds:(performance.now()-start)/1000,...r};rows.push(row);
  console.log('CAMKEYS2_SWEEP '+JSON.stringify(row));
  if(out)writeFileSync(out,JSON.stringify({base:process.argv.includes('--base'),rows},null,2)+'\n');
}
if(out)writeFileSync(out,JSON.stringify({base:process.argv.includes('--base'),rows},null,2)+'\n');
process.exitCode=rows.some(r=>r.screenOver30||r.flips||r.hidden||r.occluded||r.clip)?1:0;
