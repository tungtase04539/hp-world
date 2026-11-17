await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {registerHooks}=await import('node:module');
const {execFileSync}=await import('node:child_process');
const root=new URL('../../',import.meta.url);
if(process.env.DACAU2BFORFU_BASE){
 const base='0dcad2433b79deeffdca3aaa7bb733bcb1004c69';
 assert.equal(process.env.DACAU2BFORFU_BASE,base);
 const files=new Set(['js/act3d/shuttle.js','js/act3d/shuttle_net.js']);
 registerHooks({load(url,context,next){
  const file=url.startsWith(root.href)?url.slice(root.href.length):'';
  return files.has(file)?{format:'module',shortCircuit:true,source:execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',timeout:10000})}:next(url,context);
 }});
}
const THREE=await import('three');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {createNetWorld}=await import('../../js/act3d/shuttle_net.js');
const {photoNameplate}=await import('../../js/npcs.js');

for(const [level,width,height]of [[9,1280,720],[10,390,844]])test(`net L${level}: court labels stay hidden through replacement and restore their prior state (${width}x${height})`,async()=>withTestDOM(async({doc})=>{
 const previous=[globalThis.innerWidth,globalThis.innerHeight];
 Object.assign(globalThis,{innerWidth:width,innerHeight:height});
 const scene=new THREE.Scene(),label=()=>photoNameplate(new THREE.Sprite(new THREE.SpriteMaterial()),doc);
 const sprite=label(),board=label(),worldLabel=label(),hidden=label();
 hidden.material.visible=false;worldLabel.userData.worldLabel=true;
 sprite.position.set(-23.49,3,102.87);sprite.scale.set(11,2.75,1);
 scene.add(sprite,board,worldLabel,hidden);
 const npc={data:{id:'toan'},sprite,board,rig:{group:new THREE.Group()}},npcs=[npc,{sprite:hidden}];
 const ctx={scene,npcs,tier:1,camera:new THREE.PerspectiveCamera(50,width/height,.1,1000),pState:{pos:new THREE.Vector3(-7,0,113)},world:{groundHeightNoDeck:()=>0},player:{stopEmote(){}}};
 let world,replacement;
 try{
  world=createNetWorld(ctx,{level,tier:1});
  for(const l of [sprite,board,worldLabel,hidden])assert.equal(l.material.visible,false,'world name ink must be hidden before the first net frame');
  assert.equal(npc.rig.group.visible,true,'NPC bodies and interaction data stay available');
  assert.equal(npc.data.id,'toan');
  sprite.material.visible=true;world.update(null,{},16);
  assert.equal(sprite.material.visible,false,'reassert suppression after an external material visibility update');
  replacement=label();scene.add(replacement);npc.sprite=replacement;
  world.setSide(1);world.update(null,{},32);
  assert.equal(replacement.material.visible,false,'a language/nameplate replacement cannot escape the court view');
  world.destroy();
  for(const l of [sprite,board,worldLabel,replacement])assert.equal(l.material.visible,true,'leaving restores the saved visibility of every material');
  assert.equal(hidden.material.visible,false,'an authored hidden label stays hidden');
  assert.equal(npc.rig.group.visible,true);
  assert.equal(scene.getObjectByName('shuttle_temporary_net'),undefined);
 }finally{
  world?.destroy();for(const l of [sprite,board,worldLabel,hidden,replacement])l?.material.dispose();
  [globalThis.innerWidth,globalThis.innerHeight]=previous;
 }
}));
