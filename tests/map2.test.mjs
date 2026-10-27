import test from 'node:test';
import assert from 'node:assert/strict';
import { route, search, canShareExact, worldToScreen, screenToWorld, zoomBy, nearestNode } from '../js/map2/core.js';

const graph = { nodes: [{ x: 0, z: 0, out: [0, 2] }, { x: 100, z: 0, out: [1, 4] }, { x: 0, z: 100, out: [3, 6] }, { x: 100, z: 100, out: [5, 7] }], edges: [
  { a: 0, b: 1, L: 100, c: 'r', xs: [0, 100], zs: [0, 0] },
  { a: 0, b: 2, L: 80, c: 'w', xs: [0, 0], zs: [0, 100] },
  { a: 1, b: 3, L: 100, c: 'r', xs: [100, 100], zs: [0, 100] },
  { a: 2, b: 3, L: 80, c: 'w', xs: [0, 100], zs: [100, 100] },
] };

test('A* cho đi bộ qua lối đi; xe chỉ theo lòng đường', () => {
  const a = route(graph, { x: 0, z: 0 }, { x: 100, z: 100 }, 'walk');
  const b = route(graph, { x: 0, z: 0 }, { x: 100, z: 100 }, 'drive');
  assert.ok(a && b); assert.equal(a.metres, 160); assert.equal(b.metres, 200);
  assert.ok(a.steps.some((s) => graph.edges[s >> 1].c === 'w'));
  assert.ok(b.steps.every((s) => graph.edges[s >> 1].c === 'r'));
  assert.equal(route(graph, { x: 0, z: 0 }, { x: 100, z: 100 }, 'boat'), null);
});
test('tìm kiếm bỏ dấu và xếp ưu tiên tên bắt đầu bằng truy vấn', () => {
  const r = search('dien bien', [{ name: 'Phố Điện Biên Phủ' }, { name: 'Điện Biên Phủ' }, { name: 'Cầu' }]);
  assert.equal(r[0].name, 'Điện Biên Phủ'); assert.equal(r.length, 2);
});
test('xe bám vào nút lòng đường dù lối đi bộ gần hơn', () => {
  assert.equal(nearestNode(graph,{x:0,z:90},'drive').id,0);
  assert.equal(nearestNode(graph,{x:0,z:90},'walk').id,2);
});
test('thuyền đi trên đồ thị nước và không đi qua đường bộ', () => {
  const g={nodes:[{x:0,z:0,out:[0]},{x:50,z:0,out:[1,2]},{x:100,z:0,out:[3]}],edges:[
    {a:0,b:1,L:50,c:'water',xs:[0,50],zs:[0,0]},
    {a:1,b:2,L:50,c:'r',xs:[50,100],zs:[0,0]},
  ]};
  assert.ok(route(g,{x:0,z:0},{x:50,z:0},'boat'));
  assert.equal(route(g,{x:0,z:0},{x:100,z:0},'boat'),null);
});
test('chia sẻ toạ độ chính xác cần hai phía từ 16 tuổi, bạn bè và không chặn', () => {
  for (const b of [null, '12-13', '14-15', 'u12']) { assert.equal(canShareExact(b, '18+', true), false); assert.equal(canShareExact('18+', b, true), false); }
  assert.equal(canShareExact('16-17', '18+', true), true);
  assert.equal(canShareExact('18+', '18+', false), false);
  assert.equal(canShareExact('18+', '18+', true, true), false);
});
test('xoay và thu phóng thuần giữ được toạ độ 1:1', () => {
  for (const yaw of [0, .7, Math.PI, 4.1]) for (const northUp of [false, true]) {
    const s = worldToScreen(125, -38, 12, 8, .9, yaw, northUp);
    const p = screenToWorld(s[0], s[1], 12, 8, .9, yaw, northUp);
    assert.ok(Math.abs(p.x - 125) < 1e-8 && Math.abs(p.z + 38) < 1e-8);
  }
  assert.equal(zoomBy(1000, 2), 500);
  assert.equal(zoomBy(1000, 100), 90);
});
test('off-road driving endpoints can use a similarly close connected street without jumping an exact road endpoint',()=>{
  const g={nodes:[{x:0,z:0,out:[0]},{x:100,z:0,out:[1]},{x:100,z:10,out:[2]},{x:110,z:10,out:[3]}],edges:[
    {a:0,b:1,L:100,c:'s',xs:[0,100],zs:[0,0]},
    {a:2,b:3,L:10,c:'r',xs:[100,110],zs:[10,10]},
  ]};
  assert.deepEqual(route(g,{x:0,z:0},{x:100,z:70},'drive').steps,[0]);
  assert.equal(route(g,{x:0,z:0},{x:100,z:10},'drive'),null);
});
test('xe không đi ngược chiều đường đôi; đi bộ được qua ngõ h', () => {
  const g = { nodes: [{ x: 0, z: 0, out: [0, 2] }, { x: 100, z: 0, out: [1, 4] }, { x: 0, z: 60, out: [3, 6] }, { x: 100, z: 60, out: [5, 7] }], edges: [
    { a: 0, b: 1, L: 100, c: 's', oneway: 2, xs: [0, 100], zs: [0, 0] },
    { a: 0, b: 2, L: 60, c: 'r', xs: [0, 0], zs: [0, 60] },
    { a: 1, b: 3, L: 60, c: 'r', xs: [100, 100], zs: [0, 60] },
    { a: 2, b: 3, L: 100, c: 'h', xs: [0, 100], zs: [60, 60] },
  ] };
  assert.equal(route(g, { x: 0, z: 0 }, { x: 100, z: 0 }, 'drive'), null);
  assert.ok(route(g, { x: 100, z: 0 }, { x: 0, z: 0 }, 'drive'));
  assert.equal(route(g, { x: 0, z: 60 }, { x: 100, z: 60 }, 'walk').metres, 100);
});
