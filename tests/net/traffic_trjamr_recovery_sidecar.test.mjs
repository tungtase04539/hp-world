await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const zlib=await import('node:zlib');
const {execFileSync}=await import('node:child_process');
const {pathToFileURL,fileURLToPath}=await import('node:url');

test('TRJAMR sidecar records the complete live physical set, pass outcome and capped pending retire without writes',()=>{
  const fixtures=fileURLToPath(new URL('./fixtures/trjamr/',import.meta.url));
  fs.mkdirSync(fixtures,{recursive:true});
  const temp=fs.mkdtempSync(path.join(fixtures,'recovery-'));
  try{
    const log=path.join(temp,'recovery.json.gz');
    const source=process.env.TRJAMR_BASE_ROOT
      ?pathToFileURL(path.join(process.env.TRJAMR_BASE_ROOT,'tools/qa/trjam/sidecar.mjs'))
      :new URL('../../tools/qa/trjam/sidecar.mjs',import.meta.url);
    const program=`
      process.env.TRJAM_LOG=${JSON.stringify(log)};
      const {observeTrjam}=await import(${JSON.stringify(source.href)});
      const a={audioId:1,type:'car',v:0,stationary:211},b={audioId:2,type:'car',v:0,stationary:213};
      a.kinematicBlocker=b;b.rollbackBlocker=a;
      const origin=Object.freeze({x:0,z:0,done:false});
      const set=Object.freeze({kind:'cycle',attemptAt:120,acted:false,retired:true,
        members:new Map([[a,origin],[b,origin]])});
      a.gridlockRetire=Object.freeze({set,progress:0});
      Object.freeze(a);Object.freeze(b);
      const stats=Object.freeze({walk:0,exit:0,cycle:1,pass:0,replan:0,retire:2,retireInView:2,deadlock:1});
      const jc={state:new Map(),waitGraph:new Map([[a,new Set([b])],[b,new Set([a])]]),
        gridlock:Object.freeze({active:new Set([set]),stats})};
      const traffic={agents:Object.freeze([a,b]),junctionControl:jc,update(){return 37;}};
      const before=JSON.stringify([Object.keys(a),Object.keys(b),[...set.members.values()],stats]);
      observeTrjam(traffic);
      if(traffic.update(.05,210,{x:0,z:0})!==37)throw Error('update return changed');
      traffic.agents=Object.freeze([a]);traffic.update(.05,215,{x:0,z:0});
      if(JSON.stringify([Object.keys(a),Object.keys(b),[...set.members.values()],stats])!==before)
        throw Error('sidecar mutated authoritative state');
    `;
    execFileSync(process.execPath,['--input-type=module','-e',program],{timeout:30000,stdio:'pipe'});
    const [row]=JSON.parse(zlib.gunzipSync(fs.readFileSync(log)));
    const first=row.samples[0].recovery;
    assert.ok(first,'BASE sidecar omits physical recovery evidence');
    assert.equal(first.sets[0].physical,true);
    assert.equal(first.sets[0].pass,'absent');
    assert.equal(first.stats.retireInView,2);
    assert.deepEqual(first.sets[0].members,[
      {id:1,stationary:211,kinematic:2,rollback:null,retiring:true,fade:0},
      {id:2,stationary:213,kinematic:null,rollback:1,retiring:false,fade:null},
    ]);
    assert.equal(row.samples[1].recovery.sets[0].physical,false,'a departed blocker is not a live physical cycle');
    assert.deepEqual(row.samples[1].recovery.sets[0].ids,[1]);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('TRJAMR recovery snapshot distinguishes pending, ineffective and effective passes without admitting traffic',async()=>{
  const source=process.env.TRJAMR_BASE_ROOT
    ?pathToFileURL(path.join(process.env.TRJAMR_BASE_ROOT,'tools/qa/trjam/sidecar.mjs'))
    :new URL('../../tools/qa/trjam/sidecar.mjs',import.meta.url);
  const {recoverySnapshot}=await import(source.href);
  assert.equal(typeof recoverySnapshot,'function','BASE sidecar has no recovery snapshot');
  const a=Object.freeze({audioId:1,type:'car'}),b=Object.freeze({audioId:2,type:'car'});
  for(const [pass,want] of [[undefined,'absent'],[{},'pending'],[{evaluated:true,ineffective:true},'ineffective'],
    [{evaluated:true,ineffective:false},'effective']]){
    const set=Object.freeze({kind:'cycle',pass,replanned:true,members:new Map([[a,{}],[b,{}]])});
    const traffic={agents:[a,b],junctionControl:{gridlock:{active:new Set([set]),stats:{}}}};
    const [row]=recoverySnapshot(traffic).sets;
    assert.equal(row.pass,want);assert.equal(row.replanned,true);assert.equal(row.physical,false);
  }
});
