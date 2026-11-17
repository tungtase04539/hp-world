import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const dir=new URL('../js/act3d/',import.meta.url);
test('frame annotations reject allocation syntax; blank river and lazy byte budget',()=>{
 let annotated=0,total=0;
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))){const source=fs.readFileSync(new URL(file,dir),'utf8');if(!['shuttle.js','shuttle_anim.js','shuttle_skin.js','shuttle_net.js','shuttle_duo.js'].includes(file))total+=Buffer.byteLength(source);assert.doesNotMatch(source,/Sở hà|Hán giới|楚河|漢界/,file);
  for(const m of source.matchAll(/\/\/ @frame\s*\n\s*(?:export )?function\s+([\w]+)\([^)]*\)\s*\{/g)){annotated++;let start=m.index+m[0].length,depth=1,end=start;for(;end<source.length&&depth;end++){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;}const body=source.slice(start,end-1);assert.doesNotMatch(body,/\bnew\s|\.clone\(|\.map\(|\.filter\(|JSON\.|`|(?:=|return|\()\s*\{|(?:=|return|\()\s*\[/,file+':'+m[1]);}
 }
 const seat=fs.readFileSync(new URL('seat.js',dir),'utf8');assert.equal((seat.match(/matchMedia\(/g)||[]).length,1);assert.match(seat,/motionQuery=matchMedia/);assert.ok(annotated>=10);assert.ok(fs.statSync(new URL('board-boot.js',dir)).size<=8192);assert.ok(total+fs.statSync(new URL('../css/ui3/board3d.css',import.meta.url)).size<220*1024);
});
test('10,000 actual board/fx frames retain less than 64 KiB',t=>{
 const script=`import * as THREE from './lib/three.module.js';import {createBoard3D} from './js/act3d/board3d.js';import {createChessFX} from './js/act3d/chess-fx.js';import {createGame} from './tests/fixtures/j13a_standing_adapter.mjs';
 document.getElementById=()=>null;let time=350;const board=createBoard3D({tier:3,table:{x:0,z:0,topY:.76},now:()=>0}),camera=new THREE.PerspectiveCamera(40,1,.3,100);let game;
 game=await createGame({THREE,setPieces:p=>board.setPieces(p)},{tableId:'x'});board.bind(game);await game.start();const fx=createChessFX({board,camera,tier:3,lang:'vi',sound:{play(){}},hud:{},reducedMotion:()=>false,now:()=>time});fx.run('capture',{pieceId:'fixture-0',from:0,to:56,capture:{pieceId:'fixture-8',cell:56},also:[]});fx.freeze(450);
 function frame(){board.step(350);fx.step();game.pieceSet.commit();}for(let i=0;i<30000;i++)frame();global.gc();const before=process.memoryUsage().heapUsed;for(let i=0;i<10000;i++)frame();global.gc();console.log(process.memoryUsage().heapUsed-before);fx.dispose();game.dispose();board.dispose();`;
 const output=execFileSync(process.execPath,['--expose-gc','--import','./tests/net/register.mjs','--input-type=module','-e',script],{encoding:'utf8'});const bytes=Number(output.trim().split('\n').at(-1));t.diagnostic('retained bytes '+bytes);assert.ok(Number.isFinite(bytes)&&bytes<65536,'retained bytes '+bytes);
});
