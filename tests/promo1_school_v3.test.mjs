await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {pathToFileURL}=await import('node:url');
const T=await import('three');
const base=process.env.PROMOE_BASE_REF;
const read=file=>base?execFileSync('git',['show',base+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(file,'utf8');
const load=async source=>import('data:text/javascript;base64,'+Buffer.from(source.replaceAll("'/js/", "'"+pathToFileURL(process.cwd()+'/js/').href).replaceAll("'./grip.mjs'",JSON.stringify(pathToFileURL(process.cwd()+'/tools/promo/school/grip.mjs').href))).toString('base64'));
const {SITE}=await import('../js/nq/site.js');
const {yardLayout}=await import('../js/nq/yard/decor.js');
const {createYardWrite,createFilmDrum}=base?{}:await load(read('tools/promo/school/gestures.mjs'));
const {createBoardReach}=base?await load(read('tools/promo/school/props.mjs')):{};
const finalSchoolShot=base?s=>structuredClone(s):(await import('../tools/promo/school/v3.mjs')).finalSchoolShot;
const doc=JSON.parse(read('tools/promo/film_tri_an_30s.json'));
const captureCharacterSource=base?s=>s:(await import('../tools/promo/school/crowd.mjs')).captureCharacterSource;

test('capture grip uses normalized skin weights instead of expanding integer weights 255 times',()=>{
  const source='(function(si,sw){let weight=0;const i=0,index=1;for(let k=0;k<4;k++)if(si.array[i*4+k]===index)weight+=sw.array[i*4+k];return weight;})';
  const sum=new Function('return '+captureCharacterSource(source))();
  const si=new T.Uint16BufferAttribute([1,1,0,0],4);
  for(const sw of [new T.Uint8BufferAttribute([64,191,0,0],4,true),new T.Uint16BufferAttribute([16384,49151,0,0],4,true)])assert.ok(Math.abs(sum(si,sw)-1)<1e-6,'grip delta weight stays 1');
});

test('yard chalk touches the rotated dark board through strokes and line changes',()=>{
  const group=new T.Group(),palm=new T.Vector3(),scene=new T.Scene();scene.add(group);
  const player={group,setHold(spec){palm.fromArray(spec.right);group.localToWorld(palm);},palmWorld(side,out){return out.copy(palm);},n1Status:()=>({lod:'full'})};
  const hp={THREE:T,scene,player,pState:{pos:new T.Vector3(),yaw:0}};
  const gesture=(base?createBoardReach:createYardWrite)(hp),display=yardLayout(SITE).display,a=display.yaw*Math.PI/180;
  const normal=new T.Vector3(Math.sin(a),0,Math.cos(a)),centre=new T.Vector3(display.x,3.74,display.z).addScaledVector(normal,.071);
  const chalk=scene.getObjectByName('promo_board_chalk');
  let maxGap=0;
  for(let i=0;i<150;i++){
    gesture.place?.();group.position.copy(hp.pState.pos);group.rotation.y=hp.pState.yaw;group.updateMatrixWorld(true);
    gesture.update(i/60);chalk.updateMatrixWorld(true);
    const tip=chalk.localToWorld(new T.Vector3(0,base?.0425:.0375,0));
    const gap=Math.abs(tip.clone().sub(centre).dot(normal));maxGap=Math.max(maxGap,gap);
    assert.ok(tip.y>3.1&&tip.y<4.3,'chalk stays within the dark rectangle');
  }
  assert.ok(maxGap<.022,'chalk contact / 2cm line lift, measured gap '+maxGap);
});

test('owner 16:40 golden-hour correction brightens the yard without changing its path or cuts',()=>{
  const s=doc.shots.find(s=>s.id==='f06b_san_hoang_hon'),fixed=finalSchoolShot(s);
  assert.deepEqual(fixed.camera,s.camera);assert.deepEqual(fixed.frames,[1050,1200]);
  assert.ok(fixed.time[1]<16.5,'sun stays above the roofs');
  assert.ok(fixed.render.exposureScale>=1.2,'faces and facade are lifted');
  assert.equal(fixed.timeRel,undefined,'old dusk-relative clock must not override the new hour');
});

test('opening reshoot changes only the camera; salute, clocks and intervals remain approved',()=>{
  for(const id of ['f01_cong_mo','f02_chao_co']){
    const s=doc.shots.find(s=>s.id===id),actual=finalSchoolShot(s);assert.deepEqual(id==='f01_cong_mo'?{...actual,camera:s.camera,labels:s.labels}:actual,s);
  }
  assert.deepEqual(doc.shots.filter(s=>s.frames[0]<1200).map(s=>s.frames),[[0,300],[300,450],[450,600],[600,750],[750,900],[900,1050],[1050,1200]]);
});

test('film drum aims the live palm and stick tip on every beat, with rebound between beats',{skip:!!base},async()=>{
  const {NQ_PLAN}=await import('../js/lm/thptnq_plan.js');
  const {drumPose}=await import('../js/lm/thptnq_r1_pose.js');
  const {drummerSpot,contactPoint}=await import('../js/nq/world/drum_strike.js');
  const pose=drumPose(NQ_PLAN),y0=NQ_PLAN.Y0,spot=drummerSpot(pose,y0),group=new T.Group(),palm=new T.Vector3(),scene=new T.Scene();
  scene.add(group);const stick=new T.Group();scene.add(stick);const hits=[];
  const rig={group,setHold(spec){group.localToWorld(palm.fromArray(spec.right));},palmWorld(side,out){return out.copy(palm);},n1Status:()=>({lod:'full'})};
  const drum={spot,y0,pose,stick,contacts:{mat:contactPoint(pose,'mat',y0),tang:contactPoint(pose,'tang',y0)},strike(surface){hits.push(surface);}};
  const hp={THREE:T,player:rig,pState:{pos:new T.Vector3(),yaw:0},nq:{qa:{drum}}},gesture=createFilmDrum(hp);
  let rebound=0;
  for(let frame=0;frame<150;frame++){
    gesture.update(frame/60,true);const state=gesture.state();
    const actual=stick.localToWorld(new T.Vector3(0,-.60,0));
    assert.ok(actual.distanceTo(new T.Vector3(...state.tip))<1e-8,'receipt matches rendered geometry');
    if(frame%30===0)assert.ok(actual.distanceTo(new T.Vector3(...drum.contacts[state.surface]))<1e-6,'contact is on the beat');
    if(frame===9)rebound=actual.distanceTo(new T.Vector3(...drum.contacts.mat));
  }
  assert.deepEqual(hits,['mat','tang','mat','tang','mat']);assert.ok(rebound>.3,'clear rebound by 0.15 seconds');
});
