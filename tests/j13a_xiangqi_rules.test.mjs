import test from 'node:test';import assert from 'node:assert/strict';
import {initialBoard,moves,legalMove,newGame,play,other,inCheck} from '../js/shared/xiangqi.js';
function perft(b,s,depth){if(!depth)return 1;let n=0;for(const [f,t] of moves(b,s)){const c=b.slice();c[t]=c[f];c[f]=null;n+=perft(c,other(s),depth-1);}return n;}
for(const [depth,expected]of [[1,44],[2,1920],[3,79666]])test('published xiangqi perft '+depth,t=>{const measured=perft(initialBoard(),'red',depth);t.diagnostic('measured '+measured);assert.equal(measured,expected);});
const board=entries=>{const b=Array(90).fill(null);b[4]='k';b[84]='K';for(const [i,p]of entries)b[i]=p;return b;};
test('flying-general exposure',()=>{const b=board([[4,null],[3,'k'],[48,'R']]);assert.ok(!inCheck(b,'red'));assert.equal(legalMove(b,48,49,'red'),false);});
test('horse leg, elephant eye and river',()=>{let b=initialBoard();assert.ok(legalMove(b,82,65,'red'));b[73]='P';assert.ok(!legalMove(b,82,65,'red'));b=board([[83,'E']]);assert.ok(legalMove(b,83,63,'red'));b[73]='P';assert.ok(!legalMove(b,83,63,'red'));b=board([[47,'E']]);assert.ok(!legalMove(b,47,27,'red'));});
test('cannon exactly one screen',()=>{const b=board([[64,'C'],[46,'P'],[19,'r']]);assert.ok(legalMove(b,64,19,'red'));b[46]=null;assert.ok(!legalMove(b,64,19,'red'));b[46]='P';b[37]='p';assert.ok(!legalMove(b,64,19,'red'));});
test('palaces and soldier river',()=>{const b=board([[76,'A'],[36,'P'],[62,'P']]);assert.ok(legalMove(b,76,66,'red'));assert.ok(!legalMove(b,76,56,'red'));assert.ok(!legalMove(b,84,83,'red'));assert.ok(legalMove(b,36,37,'red'));assert.ok(!legalMove(b,36,45,'red'));assert.ok(!legalMove(b,62,61,'red'));});
test('double chariot checkmate',()=>{const b=board([[18,'R'],[22,'R']]),g=play({...newGame(),board:b},18,0,1);assert.equal(g.winner,'red');assert.equal(g.reason,'checkmate');});
test('stalemate mover wins',()=>{const b=board([[12,'R'],[14,'R']]),g=play({...newGame(),board:b},12,21,1);assert.equal(g.winner,'red');assert.equal(g.reason,'stalemate');});
test('base perpetual-check snapshot',()=>{let g={...newGame(),board:board([[22,'R']]),turn:'black'};const cycle=[[4,5],[22,23],[5,4],[23,22]];for(let i=0;i<12&&!g.winner;i++)g=play(g,...cycle[i%4],i);assert.deepEqual({ply:g.ply,winner:g.winner,reason:g.reason,last:g.last},{ply:9,winner:'black',reason:'perpetual_check',last:{from:4,to:5}});});
