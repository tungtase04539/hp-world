import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {createXqPieces} from '../js/act3d/xq-pieces.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {XQ_GRID} from '../js/act3d/xq-game.js';
document.fonts={load:async()=>[],addEventListener(){}};

test('G2 Việt black yaw equals red for every kind; Hán toggle restores the opposite yaw',async()=>{
  const p=await createXqPieces();
  try{for(const mode of ['han','viet','han']){
    p.setLabels(mode);
    for(const kind of ['r','h','e','a','k','c','p'])assert.equal(p.baseYaw(kind,'black')-p.baseYaw(kind,'red'),mode==='viet'?0:Math.PI,mode+' '+kind);
  }}finally{p.dispose();}
});
test('G2 toggling labels reorients live and captured face matrices without resetting the position',async()=>{
  const pieceSet=await createXqPieces(),board=createBoard3D({tier:1,table:{x:0,z:0,topY:.76},now:()=>0});
  board.bind({grid:XQ_GRID,pieceSet});board.setPieces([{id:'red',kind:'r',side:'red',cell:81},{id:'black',kind:'r',side:'black',cell:0},{id:'captured',kind:'e',side:'black',cell:2}]);
  board.captureEnd('captured',-.28,.44);const faces=pieceSet.object3d.getObjectByName('xq-faces'),matrix=new THREE.Matrix4();
  try{for(const mode of ['han','viet','han']){
    pieceSet.setLabels(mode);board.step(0);
    for(const id of ['black','captured']){
      faces.getMatrixAt(board.slot(id),matrix);assert.ok(Math.abs(matrix.elements[0]-(mode==='viet'?1:-1))<1e-6,mode+' '+id);
    }
    assert.ok(Math.abs(matrix.elements[12]+.28)<1e-6);assert.ok(Math.abs(matrix.elements[14]-.44)<1e-6);
  }}finally{pieceSet.dispose();board.dispose();}
});
