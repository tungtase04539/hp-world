await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {validateCell} = await import('../../js/nq/contract.js');
const {measure} = await import('../../js/nq/kit.js');
const {ROOM_BUDGETS} = await import('../../js/shared/interior.js');
const THREE = await import('three');
const {userText, contentTable, contentText} = await import('../../js/shared/ui_text.js');

async function loadRoom(spec) {
  const url = new URL(spec, import.meta.url);
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.message.startsWith(`Cannot find module '${url.pathname}'`)) return null;
    throw error;
  }
}
const rooms = new Map([
  ['nq_hanh_lang', await loadRoom('../../js/nq/rooms/hanh_lang.js')],
  ['nq_lop_hoc', await loadRoom('../../js/nq/rooms/lop_hoc.js')]
]);
const empty = {W:0,D:0,rects:[],pointsOut:[],seats:[]};
const data = id => rooms.get(id)?.cellData() ?? empty;
const STEP = .25, RADIUS = .3;
// Same collision semantics as the shared contract; no runtime controller dependency.
function grid(cell) {
  const cols = Math.round(cell.W / STEP), rows = Math.round(cell.D / STEP);
  const solids = cell.rects.filter(r => !['zone','decor'].includes(r.o?.kind));
  const blocked = Array.from({length:cols * rows}, (_, n) => {
    const x = (n % cols + .5) * STEP, z = (Math.floor(n / cols) + .5) * STEP;
    return x < RADIUS || z < RADIUS || x > cell.W - RADIUS || z > cell.D - RADIUS ||
      solids.some(r => x > r.x - RADIUS && x < r.x + r.w + RADIUS && z > r.z - RADIUS && z < r.z + r.d + RADIUS);
  });
  const index = p => Math.floor(p.z / STEP) * cols + Math.floor(p.x / STEP);
  const canWalk = p => !!p && p.x >= 0 && p.z >= 0 && p.x < cell.W && p.z < cell.D && !blocked[index(p)];
  return {cols,rows,blocked,index,canWalk};
}
function reached(cell, entry) {
  const g = grid(cell);
  if (!g.canWalk(entry)) return {g,seen:new Set()};
  const queue = [g.index(entry)], seen = new Set(queue);
  for (let k = 0; k < queue.length; k++) {
    const n = queue[k], x = n % g.cols, z = Math.floor(n / g.cols);
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const i = x + dx, j = z + dz, m = j * g.cols + i;
      if (i < 0 || j < 0 || i >= g.cols || j >= g.rows || g.blocked[m] || seen.has(m)) continue;
      seen.add(m); queue.push(m);
    }
  }
  return {g,seen};
}
function reachableSeats(id) {
  const cell = data(id), entry = cell.pointsOut.find(p => p.act === 'cell_link' && p.o.to === 'nq_hanh_lang');
  const {g,seen} = reached(cell, entry);
  return cell.seats.filter(s => g.canWalk(s.approach) && seen.has(g.index(s.approach)));
}

test('NQ02 every classroom seat is reachable from its corridor entry', () => {
  assert.equal(reachableSeats('nq_lop_hoc').length, 40);
});

test('NQ02 corridor links target exactly the three rooms by action and destination', () => {
  assert.deepEqual(data('nq_hanh_lang').pointsOut.filter(p => p.act === 'cell_link').map(p => p.o.to).sort(),
    ['nq_hoi_truong','nq_lop_hoc','nq_truyen_thong']);
});

test('NQ02 frozen data validates, bilingual labels and reciprocal links use contract fields', () => {
  const frozen = value => {
    if (!value || typeof value !== 'object') return;
    assert.ok(Object.isFrozen(value));
    for (const child of Object.values(value)) frozen(child);
  };
  for (const [id,mod] of rooms) {
    assert.ok(mod, id); const cell = mod.cellData();
    assert.equal(mod.CELL_ID,id); assert.equal(mod.cellData(),cell); frozen(cell);
    assert.deepEqual(validateCell(cell),{ok:true,errors:[]});
    assert.deepEqual([cell.W,cell.D,cell.H],id === 'nq_lop_hoc' ? [9,7.5,4.2] : [24,3,4.2]);
    for (const p of cell.pointsOut) for (const lang of ['vi','en']) assert.ok(p.o.label[lang].trim());
    for (const time of ['day','dusk','night']) assert.ok(cell.lights[time]);
  }
  const cls = data('nq_lop_hoc'), hall = data('nq_hanh_lang');
  assert.ok(cls.pointsOut.some(p => p.act === 'cell_link' && p.o.to === hall.id));
  assert.ok(hall.pointsOut.some(p => p.act === 'cell_link' && p.o.to === cls.id));
  assert.ok(hall.pointsOut.some(p => p.id === 'exit_d1' && p.act === 'exit' && p.o.to === 'world' && p.z > hall.D/2));
});

test('NQ02 seats are row-major, double desks have 0.9m longitudinal aisles and reachable actions', () => {
  assert.ok(rooms.get('nq_lop_hoc'));
  const cls = data('nq_lop_hoc'), desks = cls.rects.filter(r => r.prop === 'desk');
  assert.equal(desks.length,20);
  const teaching = cls.rects.find(r=>r.prop==='teacher_desk');
  assert.ok(Math.min(...desks.map(r=>r.z))-teaching.z-teaching.d >= .9-1e-8);
  assert.ok(cls.D-Math.max(...cls.rects.filter(r=>r.prop==='chair').map(r=>r.z+r.d)) >= .9-1e-8);
  assert.deepEqual(cls.seats.map(s => s.id),Array.from({length:40},(_,i) => 'seat_' + String(i+1).padStart(2,'0')));
  assert.equal(new Set(cls.seats.map(s => s.id)).size,40);
  for (let row = 0; row < 5; row++) {
    const ds = desks.slice(row*4,row*4+4).sort((a,b) => a.x-b.x);
    assert.equal(new Set(ds.map(d => d.z)).size,1);
    assert.ok(ds[0].x >= .9 && cls.W - ds[3].x - ds[3].w >= .9);
    for (let i = 1; i < ds.length; i++) assert.ok(ds[i].x - ds[i-1].x - ds[i-1].w >= .9-1e-8);
    for (let col = 0; col < 4; col++) {
      const pair = cls.seats.slice(row*8+col*2,row*8+col*2+2);
      assert.equal(pair.length,2); assert.ok(pair[0].x < pair[1].x);
      for (const s of pair) { assert.ok(s.z > ds[col].z); assert.equal(s.yaw,180); assert.ok(s.y > 0); }
    }
    if (row) assert.ok(cls.seats[row*8].z > cls.seats[(row-1)*8].z);
  }
  for (const id of rooms.keys()) {
    const cell = data(id), entry = cell.pointsOut.find(p => p.act === (id === 'nq_hanh_lang' ? 'exit' : 'cell_link'));
    const {g,seen} = reached(cell,entry);
    for (const p of cell.pointsOut) assert.ok(g.canWalk(p) && seen.has(g.index(p)),id + ':' + p.id);
  }
  const duty = cls.pointsOut.find(p => p.act === 'duty');
  assert.equal(duty.id,'duty_board'); assert.equal(duty.o.task,'duty_board'); assert.deepEqual(duty.o.roles,['student']);
  const chalk = cls.rects.find(r => r.key === 'blackboard'); assert.ok(chalk);
  assert.ok(Math.hypot(duty.x - Math.max(chalk.x,Math.min(chalk.x+chalk.w,duty.x)),duty.z - chalk.z) <= 1.5);
  assert.ok(cls.pointsOut.some(p => p.act === 'write_board' && p.id === 'write_board'));
  assert.ok(cls.pointsOut.some(p => p.act === 'teacher' && p.o.teacherRole === 'homeroom'));
  const hall = data('nq_hanh_lang'), slot = hall.rects.find(r => r.id === 'nq20_wall_slot');
  assert.equal(slot.o.kind,'zone'); assert.ok(slot.w >= 5.8 && slot.d <= .35);
  assert.ok(grid(hall).canWalk({x:slot.x+slot.w/2,z:.375}));
  for (const p of hall.pointsOut.filter(p => p.act === 'cell_link')) assert.ok(p.x < slot.x-.3 || p.x > slot.x+slot.w+.3);
});

function inventory(group) {
  const resources = new Set();
  function add(resource) {
    if (!resource || resources.has(resource)) return;
    resources.add(resource);
    if (resource.isMaterial) for (const v of Object.values(resource)) if (v?.isTexture) add(v);
    if (resource.isCubeTexture) for (const face of resource.image) if (face?.isTexture) add(face);
  }
  group.traverse(o => {
    if (o.isInstancedMesh) add(o);
    if (o.geometry) add(o.geometry);
    for (const m of [].concat(o.material ?? [])) add(m);
  });
  return resources;
}

test('NQ02 exact geometry budgets at all tiers and idempotent complete resource disposal', () => {
  for (const [id,mod] of rooms) {
    assert.ok(mod,id);
    for (const tier of [0,1,2,3]) {
      const cell = mod.buildCell({tier,lang:'en'}), budget = ROOM_BUDGETS[tier];
      const usage = measure(cell.group); assert.deepEqual(cell.stats(),usage);
      assert.ok(usage.calls <= budget.calls-12,JSON.stringify({id,tier,...usage}));
      assert.ok(usage.triangles <= budget.triangles*.8,JSON.stringify({id,tier,...usage}));
      const instances = [];
      cell.group.traverse(o => {
        if (o.isInstancedMesh) instances.push(o);
        if (o.isMesh) { assert.equal(o.castShadow,false); assert.equal(o.receiveShadow,false); }
        for (const m of [].concat(o.material ?? [])) if (m.userData.nqMaterialClass) assert.equal(!!m.envMap,tier >= 2);
      });
      assert.ok(instances.length > 0);
      if (id === 'nq_lop_hoc') { assert.ok(instances.some(o => o.count === 20)); assert.ok(instances.some(o => o.count === 40)); }
      const resources = inventory(cell.group), counts = new Map();
      for (const resource of resources) resource.addEventListener('dispose',() => counts.set(resource,(counts.get(resource)??0)+1));
      cell.dispose(); cell.dispose(); assert.equal(cell.group.children.length,0);
      assert.equal(counts.size,resources.size); for (const count of counts.values()) assert.equal(count,1);
    }
    for (const tier of [-1,4,1.5,NaN,'1',null]) assert.throws(() => mod.buildCell({tier}),TypeError);
  }
});

test('NQ02 classroom forwards UiText messages and optional headers without owning external chalk', () => {
  const mod = rooms.get('nq_lop_hoc'); assert.ok(mod);
  const cell = mod.buildCell({tier:1});
  const table = contentTable(JSON.parse(readFileSync(new URL('../../content/nq/rooms/lop_hoc.json',import.meta.url))),'content/nq/rooms/lop_hoc.json');
  const message = {text:userText({ok:true,text:'A shared thank you.'}),sig:contentText(table,'signature','en')};
  cell.setMessages([message],{header:contentText(table,'header','en')});
  assert.throws(() => cell.setMessages([{text:'plain',sig:message.sig}]),TypeError);
  assert.throws(() => cell.setMessages([message],{header:'plain'}),TypeError);
  cell.dispose();
  let updates = 0, disposed = 0;
  const {CanvasTexture} = THREE;
  const external = {texture:new CanvasTexture(document.createElement('canvas')),update(){updates++;},dispose(){disposed++;}};
  const injected = mod.buildCell({tier:1,chalk:external});
  injected.setMessages([message]); injected.dispose(); injected.dispose();
  assert.equal(updates,1); assert.equal(disposed,0); external.texture.dispose();
});

test('NQ02 every allocated geometry, material and texture is freed, including intermediate kit resources', t => {
  for (const mod of rooms.values()) {
    assert.ok(mod);
    for (const tier of [0,3]) {
      const types = [THREE.BufferGeometry,THREE.Material,THREE.Texture];
      const before = types.map(Type => new Type());
      const freed = types.map(() => new Map());
      const mocks = types.map((Type,i) => {
        const original = Type.prototype.dispose;
        return t.mock.method(Type.prototype,'dispose',function(...args) {
          freed[i].set(this.id,(freed[i].get(this.id)??0)+1);
          return original.apply(this,args);
        });
      });
      const cell = mod.buildCell({tier});
      const after = types.map(Type => new Type());
      cell.dispose();cell.dispose();
      for (let i=0;i<types.length;i++) {
        assert.equal(freed[i].size,after[i].id-before[i].id-1,types[i].name+' tier '+tier);
        for (const count of freed[i].values()) assert.equal(count,1);
        mocks[i].mock.restore();before[i].dispose();after[i].dispose();
      }
    }
  }
});

test('NQ02 notice panels leave the three corridor door openings clear', () => {
  assert.ok(rooms.get('nq_hanh_lang'));
  const hall = data('nq_hanh_lang');
  for (const notice of hall.rects.filter(r=>r.prop==='notice')) {
    for (const link of hall.pointsOut.filter(p=>p.act==='cell_link')) {
      assert.ok(notice.x >= link.x+.75 || notice.x+notice.w <= link.x-.75,notice.id+':'+link.o.to);
    }
  }
});

test('NQ02 room geometry is produced through the NQ00 kit, including textured faces', () => {
  for (const [id,file] of [['nq_hanh_lang','../../js/nq/rooms/hanh_lang.js'],['nq_lop_hoc','../../js/nq/rooms/lop_hoc.js']]) {
    assert.ok(rooms.get(id),id);
    assert.doesNotMatch(readFileSync(new URL(file,import.meta.url),'utf8'),/new\s+THREE\.(?:Plane|Box|Cylinder|Buffer)Geometry\b/);
  }
});
