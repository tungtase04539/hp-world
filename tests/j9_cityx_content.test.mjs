import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildFacadeAtlas,MOD,SIGN_CELLS} from '../js/facade_atlas.js';
import {cityxWalkingLevels,cityxGroundAt,attachCityxGround,detachCityxGround,settleCityxProps} from '../js/cityx_surface.js';
import {groundHeightNoDeck} from '../js/terrain.js';
buildFacadeAtlas(64,{layoutOnly:true});

const dir=process.env.CITYX_DATA_DIR||fileURLToPath(new URL('../content/cityx/',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
const cells=manifest.tiles.map(t=>JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,t.file)))));
const uniqueBuildings=[...new Map(cells.flatMap(t=>t.buildings.map(b=>[JSON.stringify(b),b]))).values()];
const unpack=g=>Object.fromEntries(Object.entries(g).map(([k,a])=>[k,new globalThis[a.type](Uint8Array.from(Buffer.from(a.data,'base64')).buffer)]));
const drain=iterator=>{let step;do{step=iterator.next();}while(!step.done);return step.value;};

test('J9 lamps start at the 1600 m core boundary and keep a 32 m street rhythm',()=>{
  const lamps=cells.flatMap(t=>t.props.filter(p=>p[2]===1));
  assert.ok(lamps.every(p=>Math.hypot(p[0],p[1])>=1600),'core owns lamps inside 1600 m');
  const band=lamps.filter(p=>Math.hypot(p[0],p[1])<1840);
  assert.ok(band.length>=50,`only ${band.length} lamps in the formerly dark strip`);
  // Independent projection onto the straight Lach Tray segment; opposite
  // sidewalks are measured separately, with junction/footprint gaps allowed.
  const a=[889,996],b=[1249,1815],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length;
  const points=band.map(p=>({along:(p[0]-a[0])*ux+(p[1]-a[1])*uz,across:-(p[0]-a[0])*uz+(p[1]-a[1])*ux}));
  let pairs=0;
  for(const side of [-1,1]){
    const row=points.filter(p=>Math.abs(p.across-side*7.75)<.03).sort((a,b)=>a.along-b.along);
    assert.ok(row.length>=3,`missing street lamps on side ${side}`);
    for(let i=1;i<row.length;i++){
      const spacing=row[i].along-row[i-1].along;
      assert.ok(spacing>=31.97&&spacing<=96.03,`unsafe lamp gap ${spacing} m`);
      assert.ok(Math.abs(spacing/32-Math.round(spacing/32))<.001);
      if(spacing<32.03)pairs++;
    }
  }
  assert.ok(pairs>=4,'retain uninterrupted 32 m runs on both sidewalks');
});

test('J9 licensed footprints reach the east and south boundary cells',()=>{
  assert.equal(cells.length,104);
  for(const cell of cells.filter(t=>t.x===8||t.z===6)){
    const east=cell.buildings.filter(b=>b[0].some(p=>p[0]>=4020));
    const south=cell.buildings.filter(b=>b[0].some(p=>p[1]>=3120));
    if(cell.x===8)assert.ok(east.length>0,`${cell.key}: no footprints within 30 m of the east bound`);
    if(cell.z===6)assert.ok(south.length>0,`${cell.key}: no footprints within 30 m of the south bound`);
  }
});

test('J9 Overture provenance identifies the complete licensed CITYX extract',()=>{
  const source=JSON.parse(fs.readFileSync(path.join(dir,'OVERTURE_SOURCE.json')));
  assert.equal(source.release,'2026-09-23.0');
  assert.deepEqual(source.bbox,[106.659,20.828,106.722,20.867]);
  assert.equal(source.rows,80994);assert.equal(source.sha256,manifest.sources.csvSha256);
  assert.match(source.licenses.join(' '),/ODbL.*CDLA-Permissive-2.0/);
  if(process.env.J9_CITYX_CSV){
    const raw=fs.readFileSync(process.env.J9_CITYX_CSV);
    assert.equal(createHash('sha256').update(raw).digest('hex'),source.sha256);
    assert.equal(raw.toString('utf8').trimEnd().split(/\r?\n/).length-1,source.rows);
  }
});

test('J9 every authored footprint has at least 2.5 m width after clipping and rounding',()=>{
  // Every point-pair direction includes all hull edges. This independent
  // projection audit does not call the generator's hull/caliper helper.
  for(const [P]of uniqueBuildings){
    for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){
      const dx=P[j][0]-P[i][0],dz=P[j][1]-P[i][1],length=Math.hypot(dx,dz);if(length<1e-8)continue;
      let min=Infinity,max=-Infinity;
      for(const p of P){const v=((p[0]-P[i][0])*dz-(p[1]-P[i][1])*dx)/length;min=Math.min(min,v);max=Math.max(max,v);}
      assert.ok(max-min>=2.5-1e-7,`thin footprint at ${P[0]}: ${max-min} m`);
    }
  }
});

test('J9 visible SIGN variants obey cell and sliding neighbourhood repeat caps',()=>{
  const neighbourhoods=new Map(),uniqueSigns=new Map(),signSites=new Map(),awnings=new Set();let total=0;
  for(const cell of cells){
    const count=new Uint32Array(SIGN_CELLS*4),drawn=new Uint32Array(SIGN_CELLS*4);let awningVertices=0,expectedAwnings=0;
    for(const kind of ['buildings','mall']){
      if(!cell.meshes[kind])continue;const g=unpack(cell.meshes[kind]);
      for(let i=0;i<g.aFac.length/4;i++){
        const k=g.aFac[i*4+1]%8,mod=g.aFac[i*4+2];
        if(k<=3)assert.equal(g.aFp[i*4+2]%8,1,'uncounted shader-generated adverts must be disabled');
        if(k===0)assert.equal(Math.floor(g.aFac[i*4+1]/64),0,'side walls must not select baked XP adverts outside the SIGN caps');
        if(k===5&&mod>=MOD.SIGN0&&mod<MOD.SIGN0+SIGN_CELLS){
          const variant=(mod-MOD.SIGN0)*4+Math.floor(g.uv[i*2+1]*4);drawn[variant]++;
        }
        if(k===5&&mod===MOD.D_AWN3){
          awningVertices++;
          assert.ok(g.normal[i*3+1]>60&&g.normal[i*3+1]<125,'fallback is a sloping canopy, not a blank vertical hoarding');
        }
      }
    }
    cell.fronts.forEach((front,i)=>{
      assert.equal(front.length,5,'front records carry the audited variant (-1 means no sign)');
      const b=cell.buildings[i],P=b[0],a=P[front[0]],q=P[(front[0]+1)%P.length],length=Math.hypot(q[0]-a[0],q[1]-a[1]),id=JSON.stringify(b);
      const variant=front[4];if(variant<0){
        if([0,1,3,4].includes(b[2])&&front[3]>=0&&front[3]<=18&&length>=3){expectedAwnings++;awnings.add(id);}
        return;
      }
      assert.ok(Number.isInteger(variant)&&variant<20);count[variant]++;total++;
      uniqueSigns.set(id,variant);
      signSites.set(id,{variant,x:(a[0]+q[0])/2-(q[1]-a[1])/length*.035,z:(a[1]+q[1])/2+(q[0]-a[0])/length*.035});
      for(let dx=0;dx<2;dx++)for(let dz=0;dz<2;dz++){
        const key=`${cell.x-dx},${cell.z-dz}`;
        if(!neighbourhoods.has(key))neighbourhoods.set(key,new Map());neighbourhoods.get(key).set(id,variant);
      }
    });
    for(let v=0;v<20;v++){
      assert.ok(count[v]<=4,`${cell.key}: variant ${v} repeats ${count[v]} times`);
      assert.equal(drawn[v],count[v]*4,`${cell.key}: SIGN geometry must agree with the variant records`);
    }
    assert.equal(awningVertices,expectedAwnings*4,`${cell.key}: every suppressed shop sign needs a plain awning`);
  }
  for(const [key,signs]of neighbourhoods){
    const counts=new Uint32Array(20);for(const variant of signs.values())counts[variant]++;
    for(const n of counts)assert.ok(n<=8,`${key}: ${n} repeats in a sliding 900 m neighbourhood`);
  }
  assert.ok(total>1500,'retain a useful density of generic shops');
  assert.equal(uniqueSigns.size,manifest.signs.total);
  assert.equal(awnings.size,manifest.signs.plainAwnings);
  const sites=[...signSites.values()];
  for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){
    const a=sites[i],b=sites[j];if(a.variant!==b.variant)continue;
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=55,`variant ${a.variant} repeats within 55 m of the visible signs`);
  }
});

test('J9 empty land has gentle relief and occupied land retains its surface datum',()=>{
  const empty=cells.find(t=>t.key==='6,1'),g=unpack(empty.meshes.ground),heights=[];
  for(let i=0;i<3600;i++){
    const x=g.position[i*3],z=g.position[i*3+2];
    if(x>2830&&x<3080&&z>560&&z<850)heights.push(g.position[i*3+1]);
  }
  const mean=heights.reduce((s,h)=>s+h,0)/heights.length;
  const variance=heights.reduce((s,h)=>s+(h-mean)**2,0)/heights.length;
  assert.ok(variance>=.08,`empty-land variance ${variance} m^2 is below 0.08`);
  assert.ok(Math.max(...heights)-Math.min(...heights)<=3.2,'gentle rises, not artificial hills');
  let checked=0,grounded=0;
  for(const cell of cells){
    const ground=unpack(cell.meshes.ground),baseline=Float32Array.from(ground.position);
    for(let i=0;i<3600;i++){
      baseline[i*3+1]=groundHeightNoDeck(baseline[i*3],baseline[i*3+2])+.015;
      const rise=ground.position[i*3+1]-baseline[i*3+1];
      assert.ok(rise>=-1e-6&&rise<=3.2+1e-6,`${cell.key}: relief rise ${rise} exceeds its bound`);
      assert.ok([2,3].includes(ground.aFac[i*4+2]),'the base grid uses grass/shore soil, without a concrete halo');
      if(ground.aFac[i*4+2]===2){
        assert.ok(ground.color[i*3+1]>=ground.color[i*3]&&ground.color[i*3+1]>=ground.color[i*3+2],'slope/edge tint stays green');
      }
    }
    const mesh=position=>({position:{array:position},index:{array:ground.index.slice(0,5400)}});
    const points=[...cell.props.map(p=>p.slice(0,2)),...cell.buildings.flatMap(b=>b[0])].filter(([x,z])=>x>=cell.x*450&&x<(cell.x+1)*450&&z>=cell.z*450&&z<(cell.z+1)*450);
    const before=drain(cityxWalkingLevels({ground:mesh(baseline)},points)).levels;
    const after=drain(cityxWalkingLevels({ground:mesh(ground.position)},points)).levels;
    for(let i=0;i<points.length;i++){
      assert.ok(Math.abs(after[i]-before[i])<=.1,`relief changed occupied datum at ${points[i]}`);checked++;
      if(Math.abs(before[i]-2)<=.05){assert.ok(Math.abs(after[i]-2)<=.1);grounded++;}
    }
    for(const kind of ['roads','roadsBand','sidewalk','sidewalkBand']){
      if(!cell.meshes[kind])continue;const road=unpack(cell.meshes[kind]),pts=[];
      for(let i=0;i<road.position.length;i+=3){const x=road.position[i],z=road.position[i+2];if(x>=cell.x*450&&x<(cell.x+1)*450&&z>=cell.z*450&&z<(cell.z+1)*450)pts.push([x,z]);}
      const b=drain(cityxWalkingLevels({ground:mesh(baseline)},pts)).levels,a=drain(cityxWalkingLevels({ground:mesh(ground.position)},pts)).levels;
      for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<=.1,`relief underneath a road at ${pts[i]}`);
    }
  }
  assert.ok(checked>200000&&grounded>100000,'audit all occupied cells, including flat foundation/prop bases');
});

test('J9 broad relief has measurable height range and slope in each 100 m meadow patch',()=>{
  const cell=cells.find(t=>t.key==='6,1'),g=unpack(cell.meshes.ground);
  const mesh={position:{array:g.position},index:{array:g.index.slice(0,5400)}};
  // Six adjacent patches cover the meadow rather than selecting one summit.
  // Sample the visible triangles, not the generator's analytic height field.
  for(const x of [2850,2950])for(const z of [570,670,770]){
    const points=[];
    for(let dx=0;dx<=100;dx+=5)for(let dz=0;dz<=100;dz+=5)points.push([x+dx,z+dz]);
    const h=drain(cityxWalkingLevels({ground:mesh},points)).levels;
    const range=Math.max(...h)-Math.min(...h);let slope2=0;
    for(let ix=0;ix<20;ix++)for(let iz=0;iz<20;iz++){
      const i=ix*21+iz;slope2+=((h[i+21]-h[i])/5)**2+((h[i+1]-h[i])/5)**2;
    }
    const rms=Math.sqrt(slope2/400);
    assert.ok(range>=1.5,`${x},${z}: only ${range} m of relief per 100 m`);
    assert.ok(rms>=.025,`${x},${z}: RMS slope ${rms} is too flat`);
  }
});

test('J9 generated ground contact uses actual grid triangles and releases with the resident cell',()=>{
  const cell=cells.find(t=>t.key==='6,1'),g=unpack(cell.meshes.ground);
  assert.equal(g.aFp[3],1,'authored relief grid is marked for the runtime adapter');
  const attrs={position:{getY:i=>g.position[i*3+1]},aFp:{getW:i=>g.aFp[i*4+3]}};
  const group={name:'cityx_6,1',children:[{name:'cityx_ground',geometry:{attributes:attrs}}]},scene={children:[group]};
  const points=[[2970,720],[2917.3,685.9],[3013.6,774.2]],mesh={position:{array:g.position},index:{array:g.index.slice(0,5400)}};
  const levels=drain(cityxWalkingLevels({ground:mesh},points)).levels;
  const original=()=>-Infinity,world={decks:{yAt:original}};attachCityxGround(world,scene);
  for(let i=0;i<points.length;i++){
    assert.ok(Math.abs(cityxGroundAt(scene,...points[i])-levels[i])<1e-6);
    assert.ok(Math.abs(world.decks.yAt(...points[i],2)-levels[i])<1e-6);
  }
  assert.equal(world.decks.yAt(0,0,2),-Infinity,'core ground query is unchanged');
  scene.children.length=0;assert.equal(world.decks.yAt(...points[0],2),-Infinity,'unloaded geometry cannot leave invisible ground');
  detachCityxGround(world);assert.equal(world.decks.yAt,original);
});

test('J9 all footprint foundations meet the visible ground within 0.1 m',()=>{
  let failures=0,maxError=0;const examples=[];
  for(const cell of cells){
    const bottoms=new Map();
    for(const kind of ['buildings','mall']){
      if(!cell.meshes[kind])continue;const b=unpack(cell.meshes[kind]);
      for(let i=0;i<b.position.length;i+=3){
        if(b.aFac[i/3*4+1]%8>3)continue;
        const key=`${b.position[i]},${b.position[i+2]}`;
        bottoms.set(key,Math.min(bottoms.get(key)??Infinity,b.position[i+1]));
      }
    }
    const g=unpack(cell.meshes.ground),points=cell.buildings.flatMap(b=>b[0]).filter(([x,z])=>x>=cell.x*450&&x<(cell.x+1)*450&&z>=cell.z*450&&z<(cell.z+1)*450);
    const levels=drain(cityxWalkingLevels({ground:{position:{array:g.position},index:{array:g.index.slice(0,5400)}}},points)).levels;
    for(let i=0;i<levels.length;i++){
      const base=bottoms.get(points[i].map(Math.fround).join(','));
      assert.ok(Number.isFinite(base),'every footprint corner has an authored wall base');
      const error=Math.abs(levels[i]-base);maxError=Math.max(maxError,error);
      if(error>.1){failures++;if(examples.length<3)examples.push({cell:cell.key,point:points[i],ground:levels[i]});}
    }
  }
  assert.equal(failures,0,`${failures} floating/buried footprint corners; max ${maxError} m; ${JSON.stringify(examples)}`);
});

test('J9 trees and furniture settle on visible surfaces once without changing their scale or heading',()=>{
  const cell=cells.find(t=>t.key==='6,1'),g=unpack(cell.meshes.ground);
  const geometry={attributes:{position:{array:g.position},aFp:{getW:i=>g.aFp[i*4+3]}},index:{array:g.index}};
  const matrices=new Float32Array([.9,0,0,0,0,.9,0,0,0,0,.9,0,2970,2,720,1]);
  const original=Float32Array.from(matrices);let bounds=0;
  const props={name:'cityx_props_0',count:1,instanceMatrix:{array:matrices},computeBoundingSphere(){bounds++;}};
  const group={children:[{name:'cityx_ground',geometry},props]};
  const expected=drain(cityxWalkingLevels({ground:{position:{array:g.position},index:{array:g.index}}},[[2970,720]])).levels[0];
  settleCityxProps(group);assert.ok(Math.abs(matrices[13]-expected)<1e-6);assert.equal(props.instanceMatrix.needsUpdate,true);
  for(let i=0;i<16;i++)if(i!==13)assert.equal(matrices[i],original[i]);
  settleCityxProps(group);assert.equal(bounds,1,'settling does not repeat each frame');
});

test('J9 long wall bases remain grounded between footprint corners',()=>{
  let checked=0;
  for(const cell of cells){
    const g=unpack(cell.meshes.ground),points=[],bottoms=[];
    for(const kind of ['buildings','mall']){
      if(!cell.meshes[kind])continue;const b=unpack(cell.meshes[kind]);
      for(let i=0;i<b.position.length/3-1;i++){
        if(b.aFac[i*4+1]%8>3||b.aFac[(i+1)*4+1]%8>3||b.uv[i*2+1]>0||b.uv[(i+1)*2+1]>0)continue;
        for(const t of [.25,.5,.75]){
          const at=j=>b.position[i*3+j]*(1-t)+b.position[(i+1)*3+j]*t,x=at(0),z=at(2);
          if(x<cell.x*450||x>=(cell.x+1)*450||z<cell.z*450||z>=(cell.z+1)*450)continue;
          points.push([x,z]);bottoms.push(at(1));
        }
      }
    }
    const levels=drain(cityxWalkingLevels({ground:{position:{array:g.position},index:{array:g.index.slice(0,5400)}}},points)).levels;
    for(let i=0;i<points.length;i++){
      assert.ok(Math.abs(levels[i]-bottoms[i])<=.1,`${cell.key}: wall at ${points[i]} does not follow visible ground`);checked++;
    }
  }
  assert.ok(checked>700000);
});
