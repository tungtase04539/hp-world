await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {setup,poseAudit,cameraHost,geometryIssues}=await import('../tools/qa/staircam/audit.mjs');
const {replayMatrix}=await import('../tools/qa/staircam/replay_matrix.mjs');
const {canonical,digest}=await import('../tools/qa/integ2/census.mjs');
const d6Pins=JSON.parse(fs.readFileSync(new URL('../tools/qa/d6core/camera-pins.json',import.meta.url)));
if(!process.env.STAIRCAM1_CHILD){
  for(const tier of [1,3])test('STAIRCAM1 production camera T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),STAIRCAM1_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,[...process.execArgv,'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:300000,maxBuffer:8<<20});
    console.log(r.stdout);assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  });
}else{
  const ctx=await setup();
  test('real hide state: all treads, landings, approaches; 8 yaws x 4 pitches x up/down',()=>{
    const r=poseAudit(ctx);console.log('STAIRCAM1_POSES '+JSON.stringify({tier:ctx.b.k.tier,...r}));
    assert.equal(r.hidden,0,'production cam.hid');assert.equal(r.blocked,0,'two-sided emitted geometry visibility');assert.equal(r.short,0,'minimum third-person boom');assert.equal(r.outside,0,'authored hall/open-side bounds');assert.equal(r.clip,0,'four near-plane corners clear actual triangles');
  });
  test('replay real-input up/down walks: visible, clear near plane, no camera jumps',()=>{
    const recorded=JSON.parse(fs.readFileSync(new URL('../tools/qa/staircam/walks-base.json',import.meta.url)));
    assert.equal(recorded.base,'74882c498dbdc5005706526fb12bd30f651561e1');const rows=[];
    for(const route of recorded.routes){
      const H=cameraHost(ctx);H.camera.aspect=ctx.b.k.tier===1?932/430:16/9;H.camera.updateProjectionMatrix();Object.assign(H.cam,{pitch:.25,dist:4,cur:4,snap:true});
      let previous=null;const row={id:route.id,frames:0,hidden:0,blocked:0,clip:0,maxStep:0};
      for(const f of route.frames){H.pState.pos.fromArray(f.p);H.cam.yaw=f.yaw;H.update(1/60);const issue=geometryIssues(ctx,H,route.id.split('_')[0]);row.frames++;row.hidden+=!!H.cam.hid;row.blocked+=issue.blocked;row.clip+=issue.clip;if(previous)row.maxStep=Math.max(row.maxStep,H.camera.position.distanceTo(previous));previous=H.camera.position.clone();}
      rows.push(row);assert.equal(row.hidden,0,route.id);assert.equal(row.blocked,0,route.id);assert.equal(row.clip,0,route.id);assert.ok(row.maxStep<.6,JSON.stringify(row));
    }
    console.log('STAIRCAM1_WALK_REPLAY '+JSON.stringify({tier:ctx.b.k.tier,rows}));
  });
  test('300 outside/ground frames retain authenticated exact pins; 200 upper frames use NQEND1 visibility',()=>{
    const recorded=JSON.parse(fs.readFileSync(new URL('../tools/qa/staircam/outside-base.json',import.meta.url)));let frames=0,upperFrames=0;
    // owner 20/11: D6 corridor section and central stair. Replay authenticates the
    // live base, then replaces only 24 D6-facing yard frames; city pins stay exact.
    assert.equal(digest(canonical(recorded)),d6Pins.fixtureHash);
    assert.equal(d6Pins.base,'64498e7c743af6537978c7196cd4a4b5567064bb');
    assert.equal(d6Pins.overrides.length,24);assert.ok(d6Pins.tiers.includes(ctx.b.k.tier));
    const pins=new Map(d6Pins.overrides.map(p=>[p.index,p]));
    // INTEG2: the reference is the integration parent 5ee1c77d7 (A+B+NQROOF1 without STAIRCAM1); see the provenance field.
    // NQROOF1 moved 22 D7-veranda frames relative to 74882c498; STAIRCAM1 itself still changes none of the 500.
    assert.equal(recorded.base,'5ee1c77d76fffaaff3ba0dd9b48bc453aa9ce66a');assert.equal(recorded.recordedBase,'74882c498dbdc5005706526fb12bd30f651561e1');
    for(const row of recorded.cases){const H=cameraHost(ctx);for(const {input,expected}of row.frames){H.pState.pos.fromArray(input.p);Object.assign(H.cam,input);H.update(1/60);
      // NQEND1 C owner decision: the two upper-veranda cases intentionally use
      // the constrained corridor orbit. City, yard and ground-veranda pins stay exact.
      if(row.name==='D7_veranda_1'||row.name==='D8_veranda_1'){
        const c=H.camera.position,p=H.pState.pos;
        assert.equal(!!H.cam.hid,false,row.name);assert.ok(H.cam.cur>=1.1-1e-7,row.name);
        assert.ok(ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.2,p.z,.05,.15,true,true)<0||ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.7,p.z,.05,.15,true,true)<0,row.name+' visible through actual geometry');upperFrames++;
      }else{
        const pin=pins.get(frames);
        if(pin){assert.equal(row.name,'yard');assert.deepEqual(pin.input,input);assert.deepEqual(pin.before,expected);assert.equal(!!H.cam.hid,false);}
        assert.deepEqual(JSON.parse(JSON.stringify({eye:H.camera.position.toArray(),rotation:H.camera.quaternion.toArray(),cur:H.cam.cur,hid:!!H.cam.hid,head:H.cam.head})),pin?.after??expected,row.name+' '+frames);
      }
      frames++;
    }}assert.equal(frames,500);assert.equal(upperFrames,200);console.log('STAIRCAM1_OUTSIDE '+JSON.stringify({tier:ctx.b.k.tier,frames,identical:276,d6Exact:24,upperFrames}));
  });
  test('continuous real-input routes at all 8 yaws and 4 pitches retain visibility, clearance and a bounded camera step',()=>{
    for(const distance of [3,13]){const r=replayMatrix(ctx,{distance});console.log('STAIRCAM1_CONTINUOUS '+JSON.stringify({...r,rows:undefined}));
    assert.equal(r.frames,51648);assert.deepEqual(r.failures,[]);assert.ok(r.maxStep<.35,'no camera cut: '+r.maxStep);}
  });
}
