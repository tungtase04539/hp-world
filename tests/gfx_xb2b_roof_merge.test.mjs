import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeCoplanarRoofFaces} from '../js/gfx/kits/card_roof.js';

const face=(vertices,extra={})=>({vertices,normal:[0,1,0],surface:true,role:'roof',matRef:'roof',texRef:'roof.flat',...extra});
const area=points=>points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2;

test('XB2b roof merge joins coplanar tessellation and keeps the material identity',()=>{
 const input=[
  face([[0,0,0],[2,0,0],[2,0,1]]),
  face([[0,0,0],[2,0,1],[0,0,1]])
 ];
 const out=mergeCoplanarRoofFaces(input);
 assert.equal(out.length,1);
 assert.equal(out[0].vertices.length,4);
 assert.equal(Math.abs(area(out[0].vertices.map(v=>[v[0],v[2]]))),2);
 assert.equal(out[0].matRef,'roof');
 assert.equal(out[0].texRef,'roof.flat');
});

test('XB2b roof merge preserves a concave boundary and non-surface faces',()=>{
 const notch=face([[0,0,0],[4,0,0],[4,0,1],[2,0,1],[2,0,3],[0,0,3]]);
 const trim={vertices:[[0,0,0],[1,0,0],[1,.1,0],[0,.1,0]],normal:[0,-1,0],surface:false,role:'roof',matRef:'roof'};
 const out=mergeCoplanarRoofFaces([notch,trim]);
 assert.equal(out.length,2);
 assert.ok(out.some(f=>f===trim));
 const merged=out.find(f=>f.surface);
 assert.equal(Math.abs(area(merged.vertices.map(v=>[v[0],v[2]]))),8);
 assert.ok(merged.vertices.length<=6);
});

test('XB2b roof merge keeps separate material groups and rejects duplicate boundaries',()=>{
 const a=face([[0,0,0],[1,0,0],[1,0,1]],{matRef:'a'});
 const b=face([[0,0,0],[1,0,1],[0,0,1]],{matRef:'b'});
 assert.equal(mergeCoplanarRoofFaces([a,b]).length,2);
 const duplicate=face([[0,0,0],[1,0,0],[1,0,1]],{matRef:'a'});
 const kept=mergeCoplanarRoofFaces([a,duplicate]);
 assert.equal(kept.length,2);
});
