await import('./net/register.mjs');
location.search = '?cvh2=1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {build,buffers,budget,partTriangles,bounds,production,exists}=await import('../tools/qa/cvhkhu2/fixture.mjs');
const collisionCensus=[];
const SELF=fileURLToPath(import.meta.url),CWD=fileURLToPath(new URL('../',import.meta.url));
const TITLES=['CUNG VĂN HÓA LAO ĐỘNG HỮU NGHỊ VIỆT-TIỆP','CUNG VĂN HÓA THANH THIẾU NHI THÀNH PHỐ HẢI PHÒNG','PHỐ ĐÊM'];
const length=v=>Math.hypot(...v),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
async function probe(){
 const out={tier:+process.env.HP_TIER,modules:{}};
 const r=await production('js/lm/registry.js');out.caps=r.LM_TOTAL_BUDGETS;out.rows={viettiep:r.LM_BUDGETS.viettiep,cvhkhu:r.LM_BUDGETS.cvhkhu};
 for(const name of ['viettiep','cvhkhu']){
  const c=await build(name),parts={},problems=[];let minArea=Infinity;
  for(const b of buffers(c)){
   for(const field of ['p','n','u','c'])if(!b[field].every(Number.isFinite))problems.push('nonfinite '+field);
   for(let i=0;i<b.n.length;i+=3)if(Math.abs(length(b.n.slice(i,i+3))-1)>.002)problems.push('normal');
   for(let i=0;i<b.i.length;i+=3){const I=b.i.slice(i,i+3);
    if(I.some(i=>!Number.isInteger(i)||i<0||i>=b.p.length/3)){problems.push('index');continue;}
    const [a,d,e]=I.map(j=>b.p.slice(j*3,j*3+3)),area=length(cross(sub(d,a),sub(e,a)))/2;minArea=Math.min(minArea,area);
   }
  }
  for(const id of Object.keys(c.info.parts||{})){
   const t=partTriangles(c,id),colors=t.map(q=>q.colors[0]);
   const world=bounds(t.map(q=>({...q,p:q.world})));
   parts[id]={triangles:t.length,...bounds(t),worldCentre:world.centre,colors:[...new Set(colors.map(c=>c.map(v=>Math.round(v*1000)).join(',')))]};
  }
  const mats=c.pend.builders.flatMap(B=>[...B.custom.values()].map(q=>q.m));
  out.modules[name]={legacy:c.legacy,budget:budget(c),parts,problems,minArea,plants:c.pend.plants.length,
   signs:c.info.signs||c.info.texts||[],terraces:c.pend.terraces,
   opaque:mats.every(m=>!m.transparent&&m.depthWrite!==false&&!m.transmission),
   atlasSizes:mats.filter(m=>m.map).map(m=>[m.map.image.width,m.map.image.height]),
   emissive:mats.some(m=>!!m.emissiveMap),solidCount:c.pend.solids.length,solids:c.pend.solids,
   squareCalls:c.pend.builders[1]?[...c.pend.builders[1].bufs.values()].filter(b=>b.i.length).length:0};
 }
 console.log('CVHKHU2_GEOMETRY '+JSON.stringify(out));
}
if(process.argv.includes('--probe'))await probe();
else for(const tier of [0,1,2,3]){
 const child=spawnSync(process.execPath,['--import','./tests/net/register.mjs',SELF,'--probe'],{cwd:CWD,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:8<<20});
 assert.equal(child.status,0,'product probe must load on both roots: '+child.stdout+'\n'+child.stderr);
 const data=JSON.parse(child.stdout.split('\n').find(s=>s.startsWith('CVHKHU2_GEOMETRY ')).slice(17));
 const palace=data.modules.viettiep,youth=data.modules.cvhkhu;collisionCensus.push({tier,solids:youth.solids});
 const feature=(m,id)=>{assert.ok(m.parts[id]?.triangles>0,'photo feature absent: '+id+'; legacy='+m.legacy);return m.parts[id];};
 test(`CVHKHU2 T${tier}: exact caps, physical buffers, package/headroom and opaque surfaces`,()=>{
  assert.deepEqual(data.caps,{3:340000,1:142000});
  assert.deepEqual(data.rows.viettiep,{3:9000,1:3500,calls:6});assert.deepEqual(data.rows.cvhkhu,{3:18000,1:6500,calls:6});
  for(const [m,cap]of [[palace,tier<=1?3500:9000],[youth,tier<=1?6500:18000]]){
   assert.deepEqual(m.problems,[]);assert.ok(m.minArea>=1e-6);assert.ok(m.budget.triangles<=cap);assert.ok(m.budget.calls<=6);
   assert.ok(m.solidCount>0);assert.equal(m.opaque,true);assert.equal(m.plants,0,'installed vegetation stays with its original owner');
   assert.ok(m.atlasSizes.every(([w,h])=>w<=(tier<=1?1024:2048)&&h<=w));
  }
  assert.ok(palace.budget.triangles+youth.budget.triangles<=(tier<=1?9433:27000));
  assert.ok(palace.budget.calls+youth.budget.calls<=12);
 });
 test(`CVHKHU2 T${tier} F1: white horizontal palace, recessed bays and one right orange disc`,()=>{
  const a=feature(palace,'horizontal-bands'),grid=feature(palace,'fret-grid'),upper=feature(palace,'upper-windows'),emblem=feature(palace,'orange-emblem');
  assert.ok(a.size[0]/a.max[1]>=2);assert.ok(grid.size[0]>20&&grid.size[1]>2.5);assert.ok(upper.size[2]>=.6,'fins retain depth in lite');
  assert.ok(upper.triangles>=6*10,'at least six supported bay frames');
  assert.ok(emblem.centre[0]>=a.min[0]+.75*a.size[0]);assert.ok(Math.abs(emblem.size[0]/emblem.size[1]-1)<.03);
  assert.ok(emblem.size[0]>2.5&&emblem.size[0]<3.6,'one round fascia emblem');
  assert.ok(feature(palace,'left-wing').size[0]>=25);assert.ok(feature(palace,'palace-steps').size[0]>=25);
  assert.ok(feature(palace,'forecourt-piers').size[0]>=40);
 });
 test(`CVHKHU2 T${tier} F2: twin obelisk, flared plinth, palms, flags and globes in one draw`,()=>{
  const t=feature(youth,'twin-uprights');assert.ok(t.size[1]/t.size[0]>=2);assert.ok(t.size[2]>1,'real relief/slit depth');
  assert.ok(feature(youth,'obelisk-plinth').size[0]>=8);
  assert.ok(feature(youth,'square-palms').triangles>=6*40);assert.ok(feature(youth,'square-palms').size[1]>=8);
  assert.ok(feature(youth,'square-flags').size[1]>=14);assert.ok(feature(youth,'square-globes').size[0]>=18);
  assert.equal(youth.squareCalls,1,'paving, monument, plants and all props share the actual square draw');
 });
 test(`CVHKHU2 T${tier} F3: glazed tower, framed top, gold sun, three-colour rainbow and supported side stairs`,()=>{
  const t=feature(youth,'tower');assert.ok(t.size[1]>=30&&t.size[0]>=30);assert.ok(t.triangles>=300);
  assert.ok(feature(youth,'lower-wing').size[0]>=44);
  const sun=feature(youth,'sun-relief'),rainbow=feature(youth,'rainbow');assert.ok(sun.size[2]>=.5);assert.ok(sun.size[1]>10);
  assert.ok(rainbow.colors.length>=3);assert.ok(rainbow.size[2]>=1.0&&rainbow.size[0]>=23);
  for(const id of ['youth-side-stair-0','youth-side-stair-1'])assert.ok(feature(youth,id).size[0]>=1.2);
  assert.ok(youth.terraces.filter(t=>t.id.startsWith('cvhkhu2_youth-side-stair')).length===2);
 });
 test(`CVHKHU2 T${tier} F4: round banded drum and a distinct lobed column on its own circular plinth`,()=>{
  const hall=feature(youth,'round-hall'),column=feature(youth,'sculpted-column');
  assert.ok(Math.max(hall.size[0],hall.size[2])/Math.min(hall.size[0],hall.size[2])<=1.1);
  assert.ok(hall.colors.length>=4,'brown/gold, green, red and light base');
  assert.ok(column.size[1]>=10&&column.size[0]>=4.5);assert.ok(Math.hypot(column.worldCentre[0]-947,column.worldCentre[2]-803)>=27,'sculpture plinth leaves a 1.5m lane outside the round hall');assert.ok(column.triangles>=250,'at least four volumetric relief lobes');
  const obelisk=feature(youth,'twin-uprights');assert.ok(Math.hypot(column.worldCentre[0]-obelisk.worldCentre[0],column.worldCentre[2]-obelisk.worldCentre[2])>200,'distinct sculpture/square sites');
 });
 test(`CVHKHU2 T${tier} F5/F6: flower/leaf gateway, separate night plinth and existing-uniform emission`,()=>{
  const gate=feature(youth,'flower-gateway');assert.ok(gate.colors.length>=3);assert.ok(Math.max(gate.size[0],gate.size[2])>=16);
  const sign=feature(youth,'night-plinth');assert.ok(sign.size[1]<5,'photo89 is a low freestanding sign, not another arch');
  assert.equal(youth.emissive,true,'night accent uses the existing facade-material day/night list');
 });
 test(`CVHKHU2 T${tier} F7: surveyed wells, low planters, slim shelter and repeated blue-roof frontage`,()=>{
  assert.ok(feature(youth,'tree-wells').triangles>=4*30);assert.ok(feature(youth,'low-planters').size[1]<=.8);
  const shelter=feature(youth,'shelter');assert.ok(shelter.size[0]>=6.3&&shelter.size[0]<=6.6&&shelter.size[1]>=2.7);assert.ok(shelter.size[2]<=1.8);
  assert.ok(feature(youth,'blue-frontage').size[0]>=10);
 });
 test(`CVHKHU2 T${tier}: emitted official inventory has NFC diacritics and ink stays inside its atlas rows`,()=>{
  const inventory=[...palace.signs,...youth.signs];assert.deepEqual(inventory.map(s=>s.text).sort(),TITLES.slice().sort());
  for(const s of inventory){assert.equal(s.text,s.text.normalize('NFC'));assert.ok(s.ink.left>=s.box.x&&s.ink.right<=s.box.x+s.box.w);assert.ok(s.ink.top>=s.box.y&&s.ink.bottom<=s.box.y+s.box.h);}
 });
}

if(!process.argv.includes('--probe')) {
 test('CVHKHU2F: collision polygons are byte-identical at all four visual tiers',()=>{
  assert.equal(collisionCensus.length,4);
  for(const row of collisionCensus)assert.deepEqual(row.solids,collisionCensus[0].solids,'collision must not follow visual tessellation T'+row.tier);
 });
 test('CVHKHU2F: painted jali has one connected frame and 112 uniform square cells, with no detached glyph islands',async()=>{
  assert.ok(exists('js/lm/viettiep.js'),'BASE lacks the continuous lattice painter');
  const module=await production('js/lm/viettiep.js');assert.equal(typeof module.drawLattice,'function','BASE lacks the continuous lattice painter');
  const w=448,h=64,pixels=new Uint8Array(w*h),g={fillStyle:'',fillRect(x,y,a,b){for(let j=Math.max(0,Math.floor(y));j<Math.min(h,Math.ceil(y+b));j++)for(let i=Math.max(0,Math.floor(x));i<Math.min(w,Math.ceil(x+a));i++)pixels[j*w+i]=this.fillStyle==='#f2efe6'?1:0;}};
  module.drawLattice(g,w,h);
  const components=(value)=>{const seen=new Set(),sizes=[];for(let i=0;i<pixels.length;i++)if(pixels[i]===value&&!seen.has(i)){const todo=[i];seen.add(i);let n=0;while(todo.length){const a=todo.pop();n++;for(const b of [a%w?a-1:-1,a%w<w-1?a+1:-1,a>=w?a-w:-1,a+w<pixels.length?a+w:-1])if(b>=0&&pixels[b]===value&&!seen.has(b)){seen.add(b);todo.push(b);}}sizes.push(n);}return sizes;};
  assert.equal(components(1).length,1,'no isolated light stroke/glyph');
  const cells=components(0);assert.equal(cells.length,112,'28 columns by four regular rows');
  assert.ok(Math.max(...cells)/Math.min(...cells)<1.2,'consistent open cells');
  pixels.fill(0);pixels[10*w+10]=1;pixels[30*w+30]=1;assert.equal(components(1).length,2,'control catches detached bright blobs');
 });
}
