const build=process.argv[2];
const deadline=Date.now()+120_000;
while(Date.now()<deadline){
  try{
    const r=await fetch('https://play.phocang.app/healthz',{redirect:'error',signal:AbortSignal.timeout(5000)});
    const h=await r.json();
    if(r.ok&&h.ok&&h.build===build)process.exit(0);
  }catch{}
  await new Promise(r=>setTimeout(r,3000));
}
process.exitCode=1;
