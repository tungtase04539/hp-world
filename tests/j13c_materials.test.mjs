import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {drawChessBoard} from '../js/act3d/textures.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';

test('J13c dark square paint gains at least 12% linear luminance without changing light squares',()=>{
  const colours=[],ctx=new Proxy({fillRect(){colours.push(this.fillStyle);}},{get:(o,k)=>k in o?o[k]:()=>{}});
  drawChessBoard(ctx,512);
  const luminance=css=>{const c=new THREE.Color(css);return c.r*.2126+c.g*.7152+c.b*.0722;};
  assert.equal(colours.filter(c=>c==='#E3C48E').length,32);
  assert.ok(luminance(colours[2])/luminance('#7A4A2A')>=1.12);
  assert.ok(luminance(colours[2])<luminance('#E3C48E')*.4,'light/dark squares remain distinct');
});
test('J13c light-square contact shadow is 40% softer, including after moving and lifting',async()=>{
  const game=await createGame(fakeHost({tier:3}).host,{}),board=createBoard3D({tier:3,table:{x:0,z:0,topY:0},now:()=>0});board.bind(game);
  try{
    board.setPieces([{id:'a',kind:'p',side:'light',cell:0},{id:'b',kind:'p',side:'dark',cell:1}]);board.step(500);
    const marks=board.boardGroup.children.find(o=>o.geometry?.attributes.markAlpha?.count===128),alpha=marks.geometry.attributes.markAlpha;
    assert.ok(Math.abs(alpha.getX(1)/alpha.getX(0)-.6)<1e-6);
    board.finishMove('a',2);board.finishMove('b',3);board.updateMarks({});board.step(600);
    assert.ok(Math.abs(alpha.getX(1)/alpha.getX(0)-.6)<1e-6);
    board.select(3);board.step(720);
    assert.ok(alpha.getX(1)<.6,'lifting still attenuates the softened shadow');
  }finally{game.dispose();board.dispose();}
});


test('J13c AO lease restores city lighting on game switch, every exit and lower tiers',async()=>{
  const {createBoardAO}=await import('../js/act3d/board-lighting.js'),{AO}=await import('../js/post.js');
  const original=AO.persp.strength;
  try{
    for(const tier of [0,1,2,3]){
      AO.persp.strength=.73;const lease=createBoardAO(tier);lease.gameChanged('chess');
      assert.equal(AO.persp.strength,tier>=2?.73*.6:.73);
      lease.gameChanged('chess');assert.equal(AO.persp.strength,tier>=2?.73*.6:.73,'do not compound');
      lease.gameChanged('xiangqi');assert.equal(AO.persp.strength,.73);
      lease.gameChanged('chess');lease.dispose();lease.dispose();assert.equal(AO.persp.strength,.73);
    }
    const lease=createBoardAO(3);lease.gameChanged('chess');AO.persp.strength=.5;lease.dispose();assert.equal(AO.persp.strength,.5,'respect a newer external setting');
  }finally{AO.persp.strength=original;}
});


test('J13c loss tint includes the added night light, after all emissive contributions',async()=>{
  const game=await createGame(fakeHost({tier:1}).host,{}),board=createBoard3D({tier:1,table:{x:0,z:0,topY:0}});board.bind(game);
  try{
    const material=game.pieceSet.object3d.children[0].material,shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);board.mute(1);
    assert.equal(shader.uniforms.boardMute.value,.65);
    const added=shader.fragmentShader.indexOf('totalEmissiveRadiance+=chessNight'),muted=shader.fragmentShader.indexOf('totalEmissiveRadiance=mix');
    assert.ok(added>=0&&muted>added,'loss tint must run after the night rim');
  }finally{game.dispose();board.dispose();}
});
