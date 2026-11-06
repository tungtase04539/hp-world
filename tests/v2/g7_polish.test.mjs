import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveV2Enabled,register as registerV2} from '../../server/src/game/v2/registry.js';
import {register as registerHomes} from '../../server/src/api/homes.js';
await import('../net/register.mjs');
const {createHomeScene}=await import('../../js/interior/home.js');
const {Matrix4,Vector3,Color,LinearMipmapLinearFilter,LinearFilter}=await import('three');
const furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
const noop=()=>{},paint=[];
const context=new Proxy({fillRect(){paint.push(this.fillStyle);},createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
const renderer={getSize:v=>v.set(390,844),capabilities:{getMaxAnisotropy:()=>2},setRenderTarget:noop,render:noop};
function view(t,cell='canho',tier=1,extra={}){
  const scene=createHomeScene({furniture,cell,tier,...extra});t.after(()=>scene.dispose());return scene;
}
function matrices(scene,kind){
  const out=[];
  for(const mesh of scene.scene.children[0].children.filter(m=>!kind||m.name.includes(':'+kind))){
    for(let i=0;i<mesh.count;i++){const m=new Matrix4();mesh.getMatrixAt(i,m);out.push(m.elements);}
  }
  return out;
}
const placed=(item,extra={})=>({item,x:1,z:2,rotation:0,...extra});

test('G7FFU flags: opts > config > parsed env, strict true; homes and registry agree',async t=>{
  const prior=process.env.V2_ENABLED;t.after(()=>{if(prior===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=prior;});
  for(const [env,config,override,want] of [
    [undefined,undefined,undefined,false],['on',undefined,undefined,true],[' true ',undefined,undefined,true],
    ['0',undefined,undefined,false],['1',false,undefined,false],['0',true,undefined,true],
    ['1',true,false,false],['0',false,true,true],['1','true',undefined,false],['1',true,'true',false],
  ]){
    if(env===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=env;
    const routes=[],stops=[],provided=[],app={config:{v2:{enabled:config}},db:{},
      provide:(...a)=>provided.push(a),onStop:fn=>stops.push(fn),http:{get:path=>routes.push(path),post:path=>routes.push(path)},timers:{every:noop}};
    const opts={enabled:override,features:[],send:noop};assert.equal(resolveV2Enabled(app,opts),want);
    registerHomes(app,opts);assert.equal(routes.includes('/v1/homes/v2'),want);assert.equal(routes.includes('/v1/homes/v2/act'),want);
    await registerV2(app,opts);assert.equal(provided.some(([id])=>id==='v2bus'),want);for(const stop of stops)stop();
  }
});

test('G7FFU daytime fill, lighter bunk bedding and filtered low-contrast floor textures',t=>{
  paint.length=0;const scene=view(t,'ward',0);scene.update({hour:12});
  assert.equal(scene.scene.children.find(o=>o.isAmbientLight).intensity,.7);
  assert.ok(scene.scene.children.find(o=>o.isHemisphereLight).intensity>=1.5);
  const bed=scene.scene.children[0].children.find(o=>o.name.includes(':b:fabric')),c=new Color();bed.getColorAt(0,c);
  assert.ok(c.r>new Color(furniture.materials.colours['fb.indigo']).r,'bunk bedding retains blue while gaining lightness');
  const textures=scene.resources().filter(r=>r.isTexture);assert.ok(textures.length>0);
  for(const tex of textures){assert.equal(tex.generateMipmaps,true);assert.equal(tex.minFilter,LinearMipmapLinearFilter);assert.equal(tex.magFilter,LinearFilter);assert.equal(tex.anisotropy,4);}
  assert.ok(paint.includes('rgba(240,237,230,.72)'),'floor motif is softened before upload');
  scene.render(renderer);for(const tex of textures)assert.equal(tex.anisotropy,2,'anisotropy respects device capability');
  const resources=scene.resources();scene.update({hour:21});assert.equal(scene.scene.children.find(o=>o.isAmbientLight).intensity,.08);assert.deepEqual(scene.resources(),resources);
});

test('G7FFU skylight is placed at the authored ceiling anchor',t=>{
  const scene=view(t,'nhapho_t1');const p=new Vector3();let found=false;
  for(const values of matrices(scene,'matte')){p.setFromMatrixPosition(new Matrix4().fromArray(values));if(Math.abs(p.x-12.5)<.001&&Math.abs(p.y-(furniture.cells.nhapho_t1.H-.03))<.001&&Math.abs(p.z-.6)<.001)found=true;}
  assert.ok(found);
});

test('G7FFU partitions/WC fade only between the camera and the local player and restore opacity',t=>{
  for(const cell of ['tro','canho','nhapho_t2']){
    const scene=view(t,cell),rects=furniture.cells[cell].rects.filter(r=>['partition','wc_box'].includes(r.prop));
    for(const rect of rects){
      const centre=new Vector3(rect.x+rect.w/2,1.35,rect.z+rect.d/2);
      // Collinear eye, wall and camera; another resident must not select the fade.
      scene.camera.position.copy(centre).add(new Vector3(5,0,5));scene.camera.position.y+=furniture.cells[cell].floorY??0;
      scene.update({playerId:'me',people:[{account_id:'other',x:-50,z:-50},{account_id:'me',x:centre.x-1.5,z:centre.z-1.5}]});scene.animate(0);
      const walls=scene.scene.children[0].children.filter(m=>m.name.endsWith(':cutaway:'+rect.id));assert.ok(walls.length>0);
      for(const wall of walls){assert.equal(wall.material.opacity,.25);assert.equal(wall.material.depthWrite,false);assert.equal(wall.material.forceSinglePass,true);}
      scene.update({people:[{account_id:'me',x:centre.x+9.5,z:centre.z+9.5}]});scene.animate(0);
      for(const wall of walls){assert.equal(wall.material.opacity,1);assert.equal(wall.material.depthWrite,true);}
    }
    // The WC floor and room shell share no fading material with the walls.
    for(const mesh of scene.scene.children[0].children.filter(m=>!m.name.includes(':cutaway:')))assert.equal(mesh.material.opacity,1);
  }
});

test('G7FFU fan, fish and empty swing animate in existing batches; game clock uses hour/minute pivots',t=>{
  for(const [item,cell,extra,kind] of [
    ['quat_tran','canho',{ceiling:'c1'},'wood'],['quat_dung','canho',{},'plastic'],
    ['be_ca','canho',{},'emit'],['xich_du','nhapho_roof',{cell:'nhapho_roof'},'wood'],
  ]){
    const scene=view(t,cell),layout=[placed(item,extra)];scene.update({layout,people:[],hour:9.25});scene.animate(0);
    const resources=scene.resources(),before=matrices(scene,kind);scene.animate(.21);assert.notDeepEqual(matrices(scene,kind),before,item);assert.deepEqual(scene.resources(),resources,'animation does not allocate scene resources');
    if(item==='xich_du'){scene.update({people:[{account_id:'me',x:1,z:2,cell,seat:cell+':0:0'}]});scene.animate(.21);const seated=matrices(scene,kind);scene.animate(.7);assert.deepEqual(matrices(scene,kind),seated,'occupied swing keeps actors on the authored seats');}
  }
  const scene=view(t),item=furniture.rows.find(i=>i.id==='dong_ho_treo');scene.update({layout:[{item:item.id,wall:'B',u:2,y:1}],hour:3.25});scene.animate(0);
  const hands=matrices(scene,'matte').filter(m=>Math.hypot(m[0],m[1],m[2])<.02);
  assert.equal(hands.length,2);const hours=-3.25*Math.PI/6,minutes=-Math.PI/2;
  assert.ok(Math.abs(hands[0][0]-.01*Math.cos(hours))<1e-6);assert.ok(Math.abs(hands[0][1]-.01*Math.sin(hours))<1e-6);
  assert.ok(Math.abs(hands[1][0]-.008*Math.cos(minutes))<1e-6);assert.ok(Math.abs(hands[1][1]-.008*Math.sin(minutes))<1e-6);
  const reduced=view(t,'canho',1,{reducedMotion:true});reduced.update({layout:[placed('quat_dung')]});reduced.animate(0);const still=matrices(reduced);reduced.animate(.21);assert.deepEqual(matrices(reduced),still);
});

test('G7FFU door switch controls only room lamps/pools and TIER-capped PointLights, survives phase changes',t=>{
  for(const tier of [0,1,2,3]){
    const scene=view(t,'canho',tier);scene.update({layout:[{item:'den_tha_may',ceiling:'c1'},placed('tivi_nho')],hour:21});
    assert.ok(scene.lightSwitch);assert.equal(scene.lightSwitch.act,'lights');assert.ok(scene.lightSwitch.z>1.05,'switch is on the jamb beyond the door opening');const resources=scene.resources();
    const lamps=scene.scene.children[0].children.filter(m=>m.name.endsWith(':lamp')),pools=scene.scene.children[0].children.filter(m=>m.name.endsWith(':pool'));
    const screen=scene.scene.children[0].children.find(m=>m.name.endsWith(':emit'));assert.ok(screen);const screenColour=screen.material.color.getHex();
    assert.ok(pools.length);assert.ok(scene.scene.children.filter(o=>o.isPointLight).length<=furniture.lights.points['T'+tier]);
    scene.setLights(false);assert.equal(scene.lightsOn,false);assert.ok(pools.every(m=>!m.visible));assert.ok(lamps.every(m=>m.material.color.r===.12));assert.ok(scene.scene.children.filter(o=>o.isPointLight).every(l=>!l.visible));assert.equal(screen.material.color.getHex(),screenColour);
    scene.update({hour:12});scene.update({hour:21});assert.ok(pools.every(m=>!m.visible));
    scene.setLights(true);assert.ok(pools.every(m=>m.visible));assert.ok(lamps.every(m=>m.material.color.r===1));assert.deepEqual(scene.resources(),resources);
  }
});

test('G7FFU dark interior disabled buttons override the kit opacity and keep 4.5:1 contrast',()=>{
  const css=fs.readFileSync(new URL('../../css/home.css',import.meta.url),'utf8');
  const rule=css.match(/\.homeRoom\.g7-home-room button:disabled[^{]*\{([^}]*)\}/)?.[1]??'';
  assert.match(rule,/opacity:1/);
  const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  const bg=rule.match(/background:(#[0-9a-f]{6})/)[1],fg=rule.match(/[^-]color:(#[0-9a-f]{6})/)[1];
  const [a,b]=[lum(bg),lum(fg)].sort((x,y)=>y-x);assert.ok((a+.05)/(b+.05)>=4.5);
});
