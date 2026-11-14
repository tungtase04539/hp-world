await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const zlib=await import('node:zlib');
const {execFileSync}=await import('node:child_process');
const {pathToFileURL,fileURLToPath}=await import('node:url');

test('TRJAMR sidecar measures road churn in 600 s bins without changing simulation state',()=>{
  const fixtures=fileURLToPath(new URL('./fixtures/trjamr/',import.meta.url));
  fs.mkdirSync(fixtures,{recursive:true});
  const temp=fs.mkdtempSync(path.join(fixtures,'churn-'));
  try{
    const log=path.join(temp,'churn.json.gz');
    const source=process.env.TRJAMR_BASE_ROOT
      ?pathToFileURL(path.join(process.env.TRJAMR_BASE_ROOT,'tools/qa/trjam/sidecar.mjs'))
      :new URL('../../tools/qa/trjam/sidecar.mjs',import.meta.url);
    const program=`
      process.env.TRJAM_LOG=${JSON.stringify(log)};
      const {observeTrjam}=await import(${JSON.stringify(source.href)});
      const a={audioId:1,type:'bike',v:2,stationary:0},b={audioId:2,type:'car',v:1,stationary:0},w={audioId:3,type:'walk',v:1};
      const traffic={agents:[a,w],junctionControl:{state:new Map(),waitGraph:new Map()},update(){return 37;}};
      const before=JSON.stringify(traffic.agents);
      observeTrjam(traffic);
      if(traffic.update(.05,0,{x:0,z:0})!==37||JSON.stringify(traffic.agents)!==before)throw Error('sidecar mutated simulation');
      traffic.agents=[a,b,w];traffic.update(.05,5,{x:0,z:0});
      traffic.agents=[b,w];traffic.update(.05,599.95,{x:0,z:0});
      traffic.agents=[a,w];traffic.update(.05,600,{x:0,z:0});
    `;
    execFileSync(process.execPath,['--input-type=module','-e',program],{timeout:30000,stdio:'pipe'});
    const [row]=JSON.parse(zlib.gunzipSync(fs.readFileSync(log)));
    assert.deepEqual(row.churn,[
      {start:0,end:600,spawn:2,despawn:1},
      {start:600,end:1200,spawn:1,despawn:1},
    ],'TRJAMR BASE must expose observed churn before the retirement cap can be frozen');
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
