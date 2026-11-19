await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {pathToFileURL}=await import('node:url');
const THREE=await import('three');
const base=process.env.PROMOA2_BASE_REF;
const read=file=>base?execFileSync('git',['show',base+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(file,'utf8');
const load=async file=>import('data:text/javascript;base64,'+Buffer.from(read(file).replaceAll("'../camera.mjs'",JSON.stringify(pathToFileURL(process.cwd()+'/tools/promo/camera.mjs').href)).replaceAll("'./opening.mjs'",JSON.stringify(pathToFileURL(process.cwd()+'/tools/promo/school/opening.mjs').href))).toString('base64'));
const {shotPositions}=await load('tools/promo/school/scene.mjs');
const {createPhotoFlash}=await load('tools/promo/school/props.mjs');
const {createCamera,sampleCamera}=await import('../tools/promo/camera.mjs');
const file='tools/promo/film_tri_an_30s.json',doc=JSON.parse(read(file));
const get=id=>doc.shots.find(s=>s.id===id);
const poses=s=>sampleCamera(createCamera(s.camera,{duration:s.duration,aspect:.75,ground:()=>2}),{duration:s.duration,fps:60});

test('class camera stays at chest height, pushes from 4-6 m, and all twelve faces look toward it',()=>{
  const s=get('f06_anh_lop'),group=shotPositions(s.id).slice(0,12),camera=poses(s);
  for(const c of camera){
    assert.ok(c.pos[1]-2.8>=1.4&&c.pos[1]-2.8<=1.6,'stage-relative camera height');
    const centre=group.reduce((a,p)=>[a[0]+p.x/12,a[1]+p.z/12],[0,0]);
    const distance=Math.hypot(c.pos[0]-centre[0],c.pos[2]-centre[1]);
    assert.ok(distance>=4&&distance<=6,'portrait group distance');
    for(const p of group){const dx=c.pos[0]-p.x,dz=c.pos[2]-p.z;assert.ok((Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz)/Math.hypot(dx,dz)>.9,'face turns toward lens');}
  }
  assert.ok(camera.at(-1).pos[0]<camera[0].pos[0],'slow push toward the stage');
  assert.ok(s.render.exposureScale>1,'face exposure');
  assert.ok(s.time[0]>6&&s.time[0]<9,'eastern golden sun lights east-facing group');
});

test('the flash peaks exactly on frame 990, before the collective applause',()=>{
  let lamp;
  class PointLight extends THREE.PointLight{constructor(...args){super(...args);lamp=this;}}
  const flash=createPhotoFlash({THREE:{PointLight},scene:new THREE.Scene(),camera:{position:new THREE.Vector3()}});
  const samples=Array.from({length:150},(_,i)=>{flash.update(i/60);return lamp.intensity;});
  assert.equal(samples.indexOf(Math.max(...samples)),90);
  assert.ok(samples[89]>0&&samples[91]>0);
  assert.equal(samples[84],0);assert.equal(samples[96],0);
});

test('board stays close for all 150 frames, with the top image ray below the street skyline',()=>{
  const s=get('f04_bang_tri_an'),camera=poses(s);
  for(const c of camera){
    const dx=c.look[0]-c.pos[0],dz=c.look[2]-c.pos[2];
    const pitch=Math.atan2(c.look[1]-c.pos[1],Math.hypot(dx,dz))*180/Math.PI;
    assert.ok(pitch+c.fov/2<0,'upper image ray must not reveal shop signs beyond the wall');
    assert.ok(Math.hypot(c.pos[0]+207.762,c.pos[2]-263.486)<4.1,'messages readable throughout the hold');
  }
  assert.ok(Math.hypot(...camera[0].pos.map((v,i)=>v-camera.at(-1).pos[i]))<.3,'quiet reading hold');
});

test('fifteen welcoming actors occupy the near gate yard without standing in the camera rail',()=>{
  const s=get('f01_cong_mo'),rows=shotPositions(s.id),welcome=rows.slice(40,55),camera=poses(s);
  assert.equal(welcome.length,15);
  for(const p of welcome){
    assert.ok(p.x>-222&&p.x<-211,'greeting crowd immediately inside the gate');
    for(const c of camera)assert.ok(Math.hypot(p.x-c.pos[0],p.z-c.pos[2])>.9,'clear rail');
    assert.ok(Math.sin(p.yaw)>0,'greeting faces the entering camera');
  }
});

test('reshoot leaves all four approved school shots and every city shot unchanged',()=>{
  const before=JSON.parse(execFileSync('git',['show','18a48c2b144a56279a6c2ad97c7a9c1044802d62:'+file],{encoding:'utf8',timeout:10000}));
  const changed=new Set(['f01_cong_mo','f04_bang_tri_an','f06_anh_lop']);
  assert.deepEqual(doc.shots.filter(s=>!changed.has(s.id)),before.shots.filter(s=>!changed.has(s.id)));
});
