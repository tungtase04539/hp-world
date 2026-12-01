import assert from 'node:assert/strict';
import {createGame} from '../../js/act3d/chess-game.js';
const host={tier:0,now:()=>1000};
const game=await createGame(host,{});await game.start();const set=game.pieceSet;
set.setKind(0,'p','light');set.setPose(0,0,0,0,0,0,0,1,true);set.commit();
function frames(n){for(let i=0;i<n;i++)game.tick(1000);}
function poses(n){for(let i=0;i<n;i++){set.setPose(0,i*.000001,0,.01,0,.3,0,1,true);set.commit();}}
function promotions(n){for(let i=0;i<n;i++){set.setKind(0,i%2?'p':'q','light');set.commit();}}
frames(100000);poses(20000);promotions(20000);globalThis.gc();
const before=process.memoryUsage().heapUsed;frames(10000);poses(1000);globalThis.gc();const growth=process.memoryUsage().heapUsed-before;
assert.ok(growth<65536,'frame heap growth '+growth);
globalThis.gc();const promotionBefore=process.memoryUsage().heapUsed;promotions(10000);globalThis.gc();const promotionGrowth=process.memoryUsage().heapUsed-promotionBefore;
assert.ok(promotionGrowth<65536,'promotion heap growth '+promotionGrowth);
console.log(JSON.stringify({tickCalls:10000,poseCalls:1000,heapGrowth:growth,promotionCalls:10000,promotionGrowth}));game.dispose();
