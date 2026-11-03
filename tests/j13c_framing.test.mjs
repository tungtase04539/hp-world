import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {capturedSlot,solveFraming} from '../js/act3d/board-math.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createChessFX} from '../js/act3d/chess-fx.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';

const devices=[[390,844],[844,390],[1280,720]];
function camera(width,height,game,seat=0){
  const f=solveFraming({width,height,game}),c=new THREE.PerspectiveCamera(f.fov,width/height,.3,100);
  c.position.set(0,Math.sin(f.pitch)*f.distance,(seat?-1:1)*Math.cos(f.pitch)*f.distance);
  c.lookAt(0,0,0);c.setViewOffset(width,height,f.offsetX,f.offsetY,width,height);c.updateMatrixWorld();return c;
}
test('J13c v1 captured rows: legacy discs retain their coordinates',()=>{
  for(const side of ['red','black'])for(let n=0;n<16;n++){
    const p=capturedSlot(n,side,{});
    assert.equal(p.z,side==='red'?.44:-.44);assert.equal(p.y,Math.floor(n/8)*.022);
  }
});
for(const [width,height]of devices)test(`J13c captured chess geometry fits ${width}×${height}, both seats and all 16 slots`,async()=>{
  const game=await createGame(fakeHost().host,{}),v=new THREE.Vector3(),outside=[],bounds={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity};
  try{
    // Include a tall captured Queen, her whole rim and both stack levels. Kings
    // are never captured; a Queen is the longest legal captured silhouette.
    for(const seat of [0,1])for(const side of ['light','dark'])for(let n=0;n<16;n++)for(const lying of [false,true]){
      const p=capturedSlot(n,side,{},game.grid),c=camera(width,height,'chess',seat),sign=side==='light'?1:-1;
      const matrix=new THREE.Matrix4().compose(new THREE.Vector3(p.x,p.y+(lying?.022:0),p.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(lying?sign*Math.PI/2:0,0,0)),new THREE.Vector3(1,1,1));
      const geo=game.pieceSet.object3d.getObjectByName('q').geometry.attributes.position;
      let clipped=false;
      for(let i=0;i<geo.count;i++){
        v.fromBufferAttribute(geo,i).applyMatrix4(matrix).project(c);
        const x=(v.x+1)*width/2,y=(1-v.y)*height/2;
        bounds.minX=Math.min(bounds.minX,x);bounds.maxX=Math.max(bounds.maxX,x);bounds.minY=Math.min(bounds.minY,y);bounds.maxY=Math.max(bounds.maxY,y);
        clipped ||= Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1;
      }
      if(clipped)outside.push({seat,side,n,lying});
    }
    console.log(JSON.stringify({device:[width,height],game:'chess',bounds,outside:outside.length}));
    assert.deepEqual(outside,[]);
  }finally{game.dispose();}
});
for(const tier of [0,1,3])for(const reduce of [false,true])test(`J13c captured chess rests above and inside the stone, TIER ${tier}, reduced=${reduce}`,async()=>{
  const game=await createGame(fakeHost({tier}).host,{}),board=createBoard3D({tier,table:{x:0,z:0,topY:0},now:()=>0,reducedMotion:()=>reduce});
  board.bind(game);
  const fx=createChessFX({board,camera:new THREE.PerspectiveCamera(),tier,lang:'vi',sound:{play(){}},hud:{},reducedMotion:()=>reduce,now:()=>0});
  const matrix=new THREE.Matrix4(),v=new THREE.Vector3();
  try{
    for(const side of ['light','dark'])for(const from of [0,4,7,32,39,56,60,63]){
      const to=27;
      board.setPieces([{id:'m',kind:'r',side,cell:from},{id:'v',kind:'q',side:side==='light'?'dark':'light',cell:to}]);board.step(500);
      fx.run('capture',{pieceId:'m',from,to,capture:{pieceId:'v',cell:to}});fx.freeze(901);board.step(901);
      const mesh=game.pieceSet.object3d.getObjectByName('q'),geo=mesh.geometry.attributes.position;
      mesh.getMatrixAt(0,matrix);
      for(let i=0;i<geo.count;i++){
        v.fromBufferAttribute(geo,i).applyMatrix4(matrix);
        assert.ok(Math.abs(v.x)<=.6-.002&&Math.abs(v.z)<=.475-.002,`stone edge ${side} from=${from}: ${v.toArray()}`);
        assert.ok(v.y+board.boardGroup.position.y>=-.0001,`stone penetration ${side} from=${from}: y=${v.y}`);
      }
    }
  }finally{fx.dispose();game.dispose();board.dispose();}
});
