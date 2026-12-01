import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPieceSet,geometriesForTier} from '../js/act3d/chess-pieces.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';
const types=['p','n','b','r','q','k'],counts=[16,4,4,4,2,2],base=[10560,17872,37936,52688];
for(const tier of [0,1,2,3])test('ACT1 outlines follow all six live instance streams at tier '+tier,()=>{
  const set=createPieceSet({tier});
  try{
    const bodies=types.map(k=>set.object3d.getObjectByName(k)),outlines=set.object3d.children.filter(m=>m.userData.chessOutline);
    assert.equal(outlines.length,tier?6:0);
    if(!tier)return;
    for(let i=0;i<6;i++){set.setKind(i,types[i],i%2?'light':'dark');set.setPose(i,.1*i,.03,-.1,0,.4,0,1,true);}set.commit();
    for(let i=0;i<6;i++){
      const hull=outlines.find(m=>m.userData.chessOutline===types[i]),body=bodies[i];
      if(tier===3){assert.equal(hull.instanceMatrix,body.instanceMatrix);assert.equal(hull.instanceColor,body.instanceColor);assert.equal(hull.count,body.count);}
      else {assert.equal(hull.count,i%2?0:1);if(hull.count)assert.deepEqual(Array.from(hull.instanceMatrix.array.slice(0,16)),Array.from(body.instanceMatrix.array.slice(0,16)));}
      assert.equal(hull.material.side,THREE.DoubleSide);assert.ok(hull.renderOrder<body.renderOrder);assert.equal(hull.material.depthWrite,false);
      assert.equal(hull.geometry.attributes.outlineNormal.count,hull.geometry.attributes.position.count);
      assert.equal(hull.geometry.index.count,body.geometry.attributes.position.count);
      for(const [width,height,dpr]of [[390,844,3],[1280,720,1]]){
        const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader};hull.material.onBeforeCompile(shader);
        assert.ok(shader.uniforms.outlinePixels.value>=1,'at least one raster pixel (and >=1 device pixel at either viewport)');
        assert.match(shader.vertexShader,/gl_Position\.xy\s*\+=/);assert.match(shader.vertexShader,/gl_Position\.w/);
        hull.onBeforeRender({getDrawingBufferSize(out){return out.set(width*dpr,height*dpr);}});
        assert.equal(shader.uniforms.outlineViewport.value.x,width*dpr);assert.equal(shader.uniforms.outlineViewport.value.y,height*dpr);
      }
    }
    set.setPose(0,.31,.01,-.22,.2,.7,.1,1,true);set.setKind(0,'q','dark');set.commit();
    for(const hull of outlines){const body=set.object3d.getObjectByName(hull.userData.chessOutline);if(tier===3){assert.equal(hull.count,body.count);assert.equal(hull.instanceMatrix,body.instanceMatrix);}else assert.ok(hull.count<=body.count);}
    const geometry=geometriesForTier(tier),bodyTriangles=geometry.reduce((s,g,i)=>s+g.attributes.position.count/3*counts[i],0),outlineTriangles=outlines.reduce((s,g)=>s+g.geometry.index.count/3*counts[types.indexOf(g.userData.chessOutline)],0);
    assert.ok(bodyTriangles<=(tier===0?11000:70000));assert.ok(bodyTriangles+outlineTriangles<=2*base[tier]);
  }finally{set.dispose();}
});
test('ACT1 airborne capture keeps the outline on the same flying instance stream',async()=>{
  const game=await createGame(fakeHost({tier:1}).host,{}),board=createBoard3D({tier:1,table:{x:0,z:0,topY:0},now:()=>0});board.bind(game);
  try{
    board.setPieces([{id:'p',kind:'p',side:'dark',cell:0}]);board.step(500);const slot=board.slot('p');board.fly(slot,true);board.pose(slot,.12,.08,.1,.4,.2,.3,1,true);game.pieceSet.commit();
    const group=game.pieceSet.object3d,body=group.getObjectByName('board-flying-p'),outline=group.getObjectByName('board-flying-outline-p');assert.ok(outline);
    assert.equal(body.instanceMatrix,outline.instanceMatrix);assert.equal(body.instanceColor,outline.instanceColor);assert.ok(body.instanceMatrix.array[12]>.1);
  }finally{game.dispose();board.dispose();}
});
