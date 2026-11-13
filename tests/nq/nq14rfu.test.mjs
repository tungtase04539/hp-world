await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const {host, descend, fixtureRooms, cells} = await import('./fixtures/nq01/rooms.test.mjs');
const {createNqInterior} = await import('../../js/nq/interior/controller.js');
const {createInteriorCamera} = await import('../../js/nq/interior/camera.js');
const {createInstallation} = await import('../../js/nq/glue/install.js');
const {makeHumanoid} = await import('../../js/character.js');
const read = name => JSON.parse(fs.readFileSync(new URL('../../content/nq/'+name+'.json', import.meta.url)));
const corridor = read('rooms/hanh_lang');
const colors = read('uniform').colors;
const hasClass = (node, name) => node.className?.split(/\s+/).includes(name);

function installationHost(role = 'student', preference = true) {
  const h = host(), createElement = h.doc.createElement, canvas = globalThis.document.createElement('canvas');
  h.doc.createElement = tag => {
    const el = createElement(tag);
    if (tag === 'canvas') el.getContext = () => canvas.getContext('2d');
    return el;
  };
  h.win.location = {hostname:'localhost', search:'?qa=1&nq2011=1'};
  h.win.__hp = {};
  const values = new Map([
    ['hp3d.nq.role.v1', JSON.stringify({role, at:Date.parse('2026-11-20T07:30:00+07:00')})],
    ['hp3d.nq.uniform.v1', JSON.stringify({on:preference})]
  ]);
  h.storage = {getItem:key=>values.get(key)??null, setItem:(key,value)=>values.set(key,value)};
  h.game.scene = new THREE.Scene();
  h.game.player = makeHumanoid({shirt:0x287f78, shorts:0x34507a, backpack:0});
  h.game.pState.mounted = false;
  h.game.hooks = {on:()=>()=>{}, addInteraction:()=>()=>{}};
  h.game.net = {};
  h.now = () => Date.parse('2026-11-20T07:30:00+07:00') + h.options.now();
  return h;
}
function skinned(root) {
  const meshes = [];
  root.traverse(node=>{if(node.isSkinnedMesh) meshes.push(node);});
  assert.ok(meshes.length);
  return meshes;
}
function assertUniform(root, expected) {
  for (const mesh of skinned(root)) for (const material of [mesh.material].flat()) {
    assert.equal(material.customProgramCacheKey().includes('-nq-uniform-v1'), expected);
    if (!expected) continue;
    const shader = {uniforms:{}, vertexShader:'#include <begin_vertex>', fragmentShader:'#include <color_fragment>'};
    material.onBeforeCompile(shader, {});
    assert.equal(shader.uniforms.nqUniformShirt.value.getHexString(), new THREE.Color(colors.shirt).getHexString());
    assert.equal(shader.uniforms.nqUniformLowerColor.value.getHexString(), new THREE.Color(colors.lower).getHexString());
    assert.ok(shader.uniforms.nqUniformBadge.value.isTexture);
  }
}

test('NQ14RFU installed interior wears the live uniform in all four rooms and releases its materials', async () => {
  const h = installationHost();
  const api = await createInstallation(h.game, {doc:h.doc, win:h.win, storage:h.storage, now:h.now, AudioContext:null});
  const materialDisposals = [];
  try {
    await api.ready;
    for (const cell of ['nq_hanh_lang','nq_lop_hoc','nq_truyen_thong','nq_hoi_truong']) {
      assert.equal(await api.qa.enter(cell), true);
      h.advance(300); h.render();
      const actor = h.renders.at(-1).scene.getObjectByName('nq-player');
      assert.ok(actor, cell); assertUniform(actor, true);
      for (const mesh of skinned(actor)) {
        const receipt = {count:0}; materialDisposals.push(receipt);
        mesh.material.addEventListener('dispose', ()=>receipt.count++);
      }
      assert.equal(await api.qa.leave(), true);
    }
    assert.ok(materialDisposals.every(row=>row.count===1), 'each replaced material is disposed exactly once');
  } finally {
    await api.dispose();
    h.game.player.group.traverse(node=>{node.geometry?.dispose(); node.skeleton?.dispose();});
  }
});

for (const [role, on] of [['student',false], ['guest',true], ['alumni',true]]) {
  test(`NQ14RFU interior honours role=${role} preference=${on}`, async () => {
    const h = installationHost(role,on);
    const api = await createInstallation(h.game,{doc:h.doc,win:h.win,storage:h.storage,now:h.now,AudioContext:null});
    try {
      await api.ready; assert.equal(await api.qa.enter('nq_lop_hoc'),true);
      h.advance(300); h.render();
      assertUniform(h.renders.at(-1).scene.getObjectByName('nq-player'), role==='alumni');
    } finally {
      await api.dispose(); h.game.player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});
    }
  });
}

test('NQ14RFU corridor has one leave control while E and the permanent button both still exit', async () => {
  for (const via of ['keyboard','button']) {
    const data=structuredClone(cells);
    Object.assign(data.nq_hanh_lang.pointsOut[1],{x:1,z:4.1});
    const h=host(), {rooms}=fixtureRooms(data), c=createNqInterior(h.game,{...h.options,rooms});
    try {
      assert.equal(await c.enter('nq_hanh_lang'),true);
      c.setPosition({x:1,z:5}); h.render();
      assert.ok(c.actions().some(action=>action.act==='exit'), 'retain keyboard action');
      const buttons=descend(h.body).filter(node=>node.tagName==='BUTTON' && !node.hidden);
      assert.equal(buttons.filter(node=>node.textContent.includes(read('interior').leave.vi)).length,1);
      assert.equal(c.actions().filter(action=>action.d<=1.2).length,2,'exercise a nearby room link as well as Exit');
      const primary=descend(h.body).find(node=>hasClass(node,'nqPrimary'));
      assert.equal(primary.hidden,true,'do not label E with a link while E still exits');
      c.setPosition({x:1,z:4.15}); h.render();
      assert.equal(primary.hidden,false,'show the room link when it becomes the nearest action');
      assert.ok(primary.textContent.includes(data.nq_hanh_lang.pointsOut[1].o.label.vi));
      c.setPosition({x:1,z:5}); h.render(); assert.equal(primary.hidden,true);
      if(via==='keyboard') h.key('e');
      else buttons.find(node=>hasClass(node,'nqLeave')).dispatchEvent({type:'click'});
      await c.leave(); assert.equal(c.active,false);
      assert.equal(h.calls.filter(value=>value==='adopt(null)').length,1);
    } finally {await c.dispose();}
  }
});

for (const [width,height] of [[375,812],[390,844],[430,932]]) {
  test(`NQ14RFU portrait corridor fits its full length between HUD bounds at ${width}x${height}`, () => {
    const a=createInteriorCamera(), insets={width,height,top:98,bottom:96,left:8,right:8};
    const p={x:12,y:0,z:1.775};
    try {
      a.follow(p,corridor,{portrait:true,aspect:width/height,insets});
      const projected=[];
      for(let i=0;i<8;i++) {
        const q=new THREE.Vector3(i&1?corridor.W:0,i&2?corridor.H:0,i&4?corridor.D:0).project(a.camera);
        const x=(q.x+1)*width/2,y=(1-q.y)*height/2; projected.push({x,y});
        assert.ok(q.z>=-1 && q.z<=1,'depth');
        assert.ok(x>=insets.left-1e-5 && x<=width-insets.right+1e-5,`x=${x}`);
        assert.ok(y>=insets.top-1e-5 && y<=height-insets.bottom+1e-5,`y=${y}`);
      }
      const y0=Math.min(...projected.map(p=>p.y)), y1=Math.max(...projected.map(p=>p.y));
      assert.ok((y1-y0)/(height-insets.top-insets.bottom)>=.65, 'use portrait height for the corridor length');
    } finally {a.dispose();}
  });
}
