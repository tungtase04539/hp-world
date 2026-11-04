// Offline optional F4 experiment: project the complete worst-case Queen at all
// 16 slots, two seats, standing and lying. Does not mutate product sources.
import fs from 'node:fs';
import * as T from '../lib/three.module.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';
import {capturedSlot} from '../js/act3d/board-math.js';
const source=fs.readFileSync(new URL('../js/act3d/board-math.js',import.meta.url),'utf8'),results=[];
const game=await createGame(fakeHost({tier:3}).host,{}),pos=game.pieceSet.object3d.getObjectByName('q').geometry.attributes.position;
for(const [depth,add]of [[.96,16],[.92,16],[.90,16],[.90,12],[.90,8],[.92,8],[.88,8]]){
 const code=source.replace(/\.82 : \.\d+/,`.82 : ${depth}`).replace("? 0 : 16",`? 0 : (portrait ? 16 : ${add})`);
 const {solveFraming}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 for(const [width,height]of [[390,844],[844,390],[1280,720]]){
  const f=solveFraming({width,height,game:'chess'}),v=new T.Vector3(),matrix=new T.Matrix4(),row={depth,add,width,height,framing:f,boardWidth:0,minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,outside:0,unsafe:0};
  for(const seat of [0,1]){
   const camera=new T.PerspectiveCamera(f.fov,width/height,.3,100);camera.position.set(0,Math.sin(f.pitch)*f.distance,(seat?-1:1)*Math.cos(f.pitch)*f.distance);camera.lookAt(0,0,0);camera.setViewOffset(width,height,f.offsetX,f.offsetY,width,height);camera.updateMatrixWorld();
   if(!seat){const xs=[];for(const x of [-.33,.33])for(const z of [-.33,.33]){v.set(x,0,z).project(camera);xs.push((v.x+1)*width/2);}row.boardWidth=Math.max(...xs)-Math.min(...xs);}
   for(const side of ['light','dark'])for(let n=0;n<16;n++)for(const lying of [false,true]){
    const p=capturedSlot(n,side,{},game.grid),sign=side==='light'?1:-1;matrix.compose(new T.Vector3(p.x,p.y+(lying?.022:0),p.z),new T.Quaternion().setFromEuler(new T.Euler(lying?sign*Math.PI/2:0,0,0)),new T.Vector3(1,1,1));
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i).applyMatrix4(matrix).project(camera);const x=(v.x+1)*width/2,y=(1-v.y)*height/2;
     row.minX=Math.min(row.minX,x);row.maxX=Math.max(row.maxX,x);row.minY=Math.min(row.minY,y);row.maxY=Math.max(row.maxY,y);
     if(x<0||x>width||y<0||y>height)row.outside++;
     if(x<0||x>width-f.rail||y<f.top||y>height-f.bottom)row.unsafe++;
    }
   }
  }results.push(row);
 }
}
game.dispose();fs.writeFileSync('/work/evidence/j13cF/f4-framing.json',JSON.stringify(results,null,2)+'\n');
for(const r of results)console.log(JSON.stringify({depth:r.depth,add:r.add,width:r.width,boardWidth:+r.boardWidth.toFixed(2),minY:+r.minY.toFixed(2),maxY:+r.maxY.toFixed(2),outside:r.outside,unsafe:r.unsafe}));
