await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {execFileSync}=await import('node:child_process');
const THREE=await import('three');
const {EMOTES}=await import('../../js/shared/emotes.js');
const release='9e86c4f06';
const read=file=>execFileSync('git',['show',release+':'+file],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
const loadOld=async file=>{const origin=new URL('../../'+file,import.meta.url),source=read(file).replace(/from (['"])([^'"]+)\1/g,(_,q,p)=>'from '+q+(p.startsWith('.')?new URL(p,origin).href:p)+q);return import('data:text/javascript,'+encodeURIComponent(source));};

test('NQSYNC1 release-2 compatibility: IDs are occupied; clap 3 still renders without an unknown event or crash',async()=>{
  const {EMOTES:old}=await loadOld('js/shared/emotes.js');
  assert.equal(old.length,24);assert.deepEqual(old.map(e=>[e.id,e.key]),EMOTES.map(e=>[e.id,e.key]));
  assert.ok(!old.some(e=>/attention|salute/.test(e.key)),'do not send attention using an occupied ID');
  assert.equal(old.find(e=>e.id===3).key,'clap');
  const {createRemoteAvatars,poseOfEmote}=await loadOld('js/net/remote_avatars.js');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,100);camera.position.set(0,2,6);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  const ra=createRemoteAvatars({scene,camera,tier:3});
  try{
    const bytes=new Uint8Array([7,0,3,2,1,128,0,0]);
    ra.enter(1,{x:0,z:0,y:2,yaw:0,spd:0,state:0},bytes,1000);ra.frame(1/60,1120,camera.position);ra.emote(1,3);
    for(let f=1;f<=30;f++)ra.frame(1/60,1120+f*1000/60,camera.position);
    assert.equal(ra.debug(1).pose,poseOfEmote(3));assert.ok(ra.debug(1).pose>0);assert.equal(ra.stats().drawn,1);
    ra.emote(1,0);for(let f=31;f<=50;f++)ra.frame(1/60,1120+f*1000/60,camera.position);
    assert.equal(ra.debug(1).pose,0);
  }finally{ra.dispose();}
});
