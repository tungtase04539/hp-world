await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync,existsSync}=await import('node:fs');
const fixture=JSON.parse(readFileSync(new URL('./fixtures/ltstada/stadium_osm.json',import.meta.url)));
const way=id=>fixture.game_xz.find(w=>w.id===id).xz.slice(0,-1);
const pitch=way(242712123).reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0]);
const W=way(655573588);
const edges=W.map((a,i)=>{const b=W[(i+1)%W.length];return {a,b,length:Math.hypot(b[0]-a[0],b[1]-a[1]),mid:a.map((v,j)=>(v+b[j])/2)};}).filter(e=>e.length>100);
const rear=edges.sort((a,b)=>Math.hypot(...b.mid.map((v,i)=>v-pitch[i]))-Math.hypot(...a.mid.map((v,i)=>v-pitch[i])))[0];
const inward=pitch.map((v,i)=>v-rear.mid[i]),len=Math.hypot(...inward);
const Wtop=rear.mid.map((v,i)=>v+inward[i]/len*1.5);
const {makeDeckIndex}=await import('../js/bridges.js');
async function buildStadium(){
 const decks=makeDeckIndex([]),world={decks,lmMasses:[],facadeMats:[]};
 if(existsSync(new URL('../js/lm/svd_lachtray.js',import.meta.url))){
  const mod=(await import('../js/lm/svd_lachtray.js')).default;
  const {makeCtx,TARGETS}=await import('../js/lm/index.js');
  const {groundHeightNoDeck}=await import('../js/terrain.js');
  const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world,LAND_H:2,groundHeightNoDeck},null);
  const info=await mod.build(k);
  for(const spec of pend.terraces||[])decks.addTerrace(spec);
  return {decks,world,pend,k,mod,info};
 }
 return {decks,world};
}
test('LTSTADa player can stand on the W stand top row',async()=>{
 const {decks}=await buildStadium();
 const y=decks.yAt(Wtop[0],Wtop[1],99);
 assert.ok(y>9,'LTSTADa W stand top row not walkable: '+y);
});

if(existsSync(new URL('../js/lm/svd_lachtray.js',import.meta.url))){
const {spawnSync}=await import('node:child_process');
const {STAND_ZONES}=await import('../js/shared/stand_zones.js');
const stadium=await buildStadium();
const inside=([x,z],P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const edgeDistance=(p,P)=>Math.min(...P.map((a,i)=>{const b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],f=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-f*dx,p[1]-a[1]-f*dz);}));
const worldPoint=(t,u,d)=>{if(t.kind==='arc')[u,d]=[Math.cos(u)*d,Math.sin(u)*d];const f=t.frame,c=Math.cos(f.th),s=Math.sin(f.th);return [f.ox+u*c+d*s,f.oz-u*s+d*c];};
const coord=(t,[x,z])=>{const f=t.frame,c=Math.cos(f.th),s=Math.sin(f.th),dx=x-f.ox,dz=z-f.oz,u=dx*c-dz*s,v=dx*s+dz*c;return t.kind==='straight'?[u,v]:[t.a0+((Math.atan2(v,u)-t.a0)%(2*Math.PI)+2*Math.PI)%(2*Math.PI),Math.hypot(u,v)];};
const surface=(decks,x,z,y)=>Math.max(2,decks.yAt(x,z,y));
const move=(decks,p,x,z,r=.45)=>{
 const y=surface(decks,x,z,p.y);
 if(y<surface(decks,p.x,p.z,p.y)-1.2||decks.crossesParapet(p.x,p.z,x,z,p.y))return false;
 const q={x,z,y:p.y};decks.pushOutBelow(q,r);
 if(Math.hypot(q.x-x,q.z-z)>.001)return false;
 p.x=x;p.z=z;p.y=y;return true;
};
function follow(decks,p,points){let steps=0;for(const[x,z]of points){const ax=p.x,az=p.z,n=Math.ceil(Math.hypot(x-ax,z-az)/.35);for(let i=1;i<=n;i++){const nx=ax+(x-ax)*i/n,nz=az+(z-az)*i/n;assert.ok(move(decks,p,nx,nz),`walk blocked (${p.x},${p.z},${p.y}) -> (${nx},${nz})`);steps++;}}return steps;}

test('LTSTADa OSM footprints, fitted arcs and declared heights are shared pure data',()=>{
 assert.equal(Object.isFrozen(STAND_ZONES),true);
 assert.deepEqual(STAND_ZONES.map(z=>z.id),['W','E','NW','SE']);
 for(const[z,id]of STAND_ZONES.map((z,i)=>[z,[655573588,655573589,655573590,655573591][i]])){
  assert.deepEqual(z.ring,way(id));const t=stadium.pend.terraces.find(t=>t.id===z.id);assert.ok(Math.abs(z.yMax-Math.max(...t.rows.map(r=>r.y))-.05)<1e-7);
 }
 const source=readFileSync(new URL('../js/shared/stand_zones.js',import.meta.url),'utf8');assert.doesNotMatch(source,/\bimport\s/);
 assert.ok(stadium.info.arcFits.every(f=>f.outer-f.inner>8&&f.outer-f.inner<10));
 assert.equal(stadium.mod.zones,STAND_ZONES);
});

test('LTSTADa terrace and aisle rises, widths, coverage and step-up semantics',()=>{
 const {decks,pend}=stadium;
 for(const t of pend.terraces){
  let previous=2;for(const r of t.rows){assert.ok(r.y>=previous);assert.ok(r.y-previous<=.41||previous===2);previous=r.y;}
  assert.ok(t.rows[0].y-2>=1.6-1e-7);
  if(t.depth>15)assert.ok(t.rows.some(r=>r.aisle&&(r.d1-r.d0)>=1.2-1e-7));
  for(let i=0;i<t.stairs.length;i++){
   const s=t.stairs[i];assert.ok(t.kind==='straight'?s.u1-s.u0>=1.1:(s.a1-s.a0)*t.rows[0].r0>=1.1);
   if(i){const p=t.stairs[i-1];const gap=t.kind==='straight'?(s.u0+s.u1-p.u0-p.u1)/2:(s.a0+s.a1-p.a0-p.a1)/2*t.rows.at(-1).r1;assert.ok(gap<=25);}
   let y=2;for(const r of s.rows){assert.ok(r.y-y<=.21&&r.y>=y,t.id+' stair rise '+(r.y-y));y=r.y;}
  }
  for(const r of t.rows){
   const d=((r.d0??r.r0)+(r.d1??r.r1))/2;
   for(let i=0;i<100;i++){
    const u=(t.u0??t.a0)+((t.u1??t.a1)-(t.u0??t.a0))*(i+.5)/100,p=worldPoint(t,u,d);
    const y=decks.topAt(...p,0);if(!Number.isFinite(y))continue;
    assert.ok(inside(p,t.ring)||edgeDistance(p,t.ring)<.5);assert.ok(y<=STAND_ZONES.find(z=>z.id===t.id).yMax);
    assert.ok(decks.covers(...p));assert.equal(decks.nearestAt(...p),-Infinity);assert.equal(decks.nearestInfo(...p).y,-Infinity);
    assert.equal(decks.yAt(...p,y),y);assert.equal(decks.yAt(...p,y-1.21),-Infinity);
   }
  }
 }
});

test('LTSTADa aisle entrances have no torso-height wall across the walking surface',async()=>{
 const {k,pend,decks}=await buildStadium(),T=k.THREE,group=new T.Group(),meshes=[];
 for(const B of pend.builders)meshes.push(...B.flush(group,'qa_aisle_wall').meshes);
 for(const m of meshes){m.material=m.material.clone();m.material.side=T.DoubleSide;m.updateMatrixWorld(true);}
 try{for(const t of pend.terraces)for(const s of t.stairs){
  const u=((s.u0??s.a0)+(s.u1??s.a1))/2,o=worldPoint(t,u,0),q=worldPoint(t,u,1),dx=q[0]-o[0],dz=q[1]-o[1],hits=[];
  for(let i=0;i<t.ring.length;i++){
   const a=t.ring[i],b=t.ring[(i+1)%t.ring.length],ex=b[0]-a[0],ez=b[1]-a[1],det=dx*ez-dz*ex;
   if(Math.abs(det)<1e-9)continue;
   const d=((a[0]-o[0])*ez-(a[1]-o[1])*ex)/det,f=((a[0]-o[0])*dz-(a[1]-o[1])*dx)/det;
   if(f>=0&&f<=1)hits.push(d);
  }
  const entrance=Math.min(...hits),p=worldPoint(t,u,entrance+.02),y=decks.topAt(...p,0)+.55,from=worldPoint(t,u,entrance-1.5);
  assert.ok(Number.isFinite(y),t.id+' entrance surface');
  const ray=new T.Raycaster(new T.Vector3(from[0],y,from[1]),new T.Vector3(dx,0,dz).normalize(),0,1.505);
  const blocked=ray.intersectObjects(meshes,false);
  assert.equal(blocked.length,0,t.id+' aisle wall blocks entry at '+u+' '+JSON.stringify({y,point:p,hits:blocked.map(h=>({mesh:h.object.name,point:h.point.toArray(),triangle:[h.face.a,h.face.b,h.face.c].map(i=>new T.Vector3().fromBufferAttribute(h.object.geometry.attributes.position,i).toArray())}))}));
 }}finally{for(const m of meshes){m.geometry.dispose();m.material.dispose();}}
});

test('LTSTADa walk graph at 0.35 m connects the gate, pitch and each top row, then descends',()=>{
 const {decks,pend}=stadium,p={x:626.5,z:739.7,y:2};let steps=follow(decks,p,[[615,646],[630,626],[647,619],pitch]);
 for(const t of pend.terraces){
  const s=t.stairs[Math.floor(t.stairs.length/2)],u=((s.u0??s.a0)+(s.u1??s.a1))/2;
  const start=t.rows[0].d0??t.rows[0].r0,end=t.rows.at(-1).d1??t.rows.at(-1).r1;
  const track=worldPoint(t,u,start-2);steps+=follow(decks,p,[pitch,track]);
  const path=[];for(let d=start;d<=end-.1;d+=.2){const q=worldPoint(t,u,d);if(inside(q,t.ring))path.push(q);}
  steps+=follow(decks,p,path);
  assert.ok(p.y>=t.rows.at(-1).y-.02,t.id+' highest top row reached');
  if(t.kind==='straight'){
   const dTop=coord(t,[p.x,p.z])[1];
   const to=worldPoint(t,u+3,dTop);steps+=follow(decks,p,[to,worldPoint(t,u,dTop)]);
   const before={...p},outside=worldPoint(t,u,end+2);assert.equal(move(decks,before,...outside),false,'top drop is a railing');
  }
  steps+=follow(decks,p,path.slice().reverse());steps+=follow(decks,p,[track,pitch]);
 }
 assert.ok(steps>1000);console.log('LTSTADA_WALK '+JSON.stringify({steps,end:p}));
});

test('LTSTADa ground walkers and vehicle probes cannot remain beneath any solid stand',()=>{
 const {decks}=stadium;let probes=0;
 for(const zone of STAND_ZONES){const xs=zone.ring.map(p=>p[0]),zs=zone.ring.map(p=>p[1]);
  for(let x=Math.min(...xs)+.15;x<Math.max(...xs);x+=1.7)for(let z=Math.min(...zs)+.15;z<Math.max(...zs);z+=1.7){
   if(!inside([x,z],zone.ring))continue;const top=decks.topAt(x,z,0);assert.ok(Number.isFinite(top),zone.id+' footprint coverage');if(!(top>3.2))continue;
   for(const r of [.45,.8]){const p={x,z,y:2};assert.equal(decks.pushOutBelow(p,r),true);assert.ok(!inside([p.x,p.z],zone.ring));assert.ok(edgeDistance([p.x,p.z],zone.ring)>=r-.002);assert.ok(!(decks.topAt(p.x,p.z,0)>p.y+1.2));probes++;}
   const p={x,z,y:top};assert.equal(decks.pushOutBelow(p,.45),false);assert.deepEqual(p,{x,z,y:top});
  }
 }
 assert.ok(probes>1000);
 const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');assert.match(main,/world\.decks\?\.pushOutBelow\(p, r\)/);
 const vehicles=readFileSync(new URL('../js/vehicles.js',import.meta.url),'utf8');assert.match(vehicles,/resolveCollisions\(v\.pos,/);assert.match(vehicles,/pos: new THREE\.Vector3/);
});

test('LTSTADa every 0.5 m seat slot sits on its tread, clears edges and faces the pitch',()=>{
 const {decks,mod,pend}=stadium;const counts={};
 for(const row of mod.seats){
  const t=pend.terraces.find(t=>t.id===row.stand),dx=row.b[0]-row.a[0],dz=row.b[1]-row.a[1],len=Math.hypot(dx,dz);
  assert.equal(row.pitch,.5);const mid=row.a.map((v,i)=>(v+row.b[i])/2),toward=[pitch[0]-mid[0],pitch[1]-mid[1]];
  assert.ok((Math.sin(row.yaw)*toward[0]+Math.cos(row.yaw)*toward[1])/Math.hypot(...toward)>.99);
  for(let d=0;d<=len+1e-8;d+=row.pitch){
   const p=[row.a[0]+dx*d/len,row.a[1]+dz*d/len],[u,r]=coord(t,p),tread=t.rows.find(q=>r>=(q.d0??q.r0)&&r<=(q.d1??q.r1));
   assert.ok(tread&&!tread.aisle);assert.ok(Math.abs(decks.yAt(...p,row.y)-row.y)<=.02,row.stand+' seat y');
   assert.ok(r-(tread.d0??tread.r0)>=.35-1e-6&&(tread.d1??tread.r1)-r>=.35-1e-6,row.stand+' tread clearance');
   assert.ok(edgeDistance(p,t.ring)>=.35-1e-6);assert.ok(!t.stairs.some(s=>u>=(s.u0??s.a0)&&u<=(s.u1??s.a1)));
   counts[row.stand]=(counts[row.stand]||0)+1;
  }
 }
 assert.ok(Object.values(counts).every(n=>n>100));console.log('LTSTADA_SEATS '+JSON.stringify(counts));
});

for(const tier of [3,1])test(`LTSTADa T${tier} worker plan, IDB cache hit, rejected worker and local fallback agree`,()=>{
 const rows=[];
 for(const mode of ['fallback','worker','cache','reject','off']){
  const r=spawnSync(process.execPath,['tests/fixtures/ltstada/hook_probe.mjs',mode],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:12<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);const result=JSON.parse(r.stdout.split('\n').find(s=>s.startsWith('LTSTADA_PLAN ')).slice(13));
  if(mode==='off'){assert.equal(result.plan,null);continue;}
  assert.deepEqual(result.order,['svd_lachtray']);rows.push(result.plan);
 }
 for(const p of rows.slice(1))assert.deepEqual(p,rows[0]);
});

test('LTSTADa exact DL12 replacement recipe and site claim do not suppress neighbors',async()=>{
 const src=readFileSync(new URL('../js/world.js',import.meta.url),'utf8'),dl=src.slice(src.indexOf('// === (DL12)'),src.indexOf('// === (DL13)'));
 assert.match(dl,/const LT = \(t, off\) => \[478 \+ 0\.7586 \* t \+ 0\.6518 \* off, 624 \+ 0\.6518 \* t - 0\.7586 \* off\]/);
 const LT=(t,off)=>[478+.7586*t+.6518*off,624+.6518*t-.7586*off],th=Math.atan2(-.6518,.7586);
 const expected=[150,240].flatMap(t=>{const[x,z]=LT(t+27,26);return [-18,0,18].map(d=>[x+d*Math.cos(th),z-d*Math.sin(th),10]);});
 const[gx,gz]=LT(188,9);expected.push(...[-13,13,-19,19].map(d=>[gx+d*Math.cos(th),gz-d*Math.sin(th),Math.abs(d)===13?1.6:1.1]));
 assert.deepEqual(stadium.mod.suppress.circles.slice(0,10),expected);assert.deepEqual(stadium.mod.suppress.names,['dl_svd_khandai150','dl_svd_khandai240','dl_svd_cong']);
 const {TARGETS}=await import('../js/lm/index.js');assert.deepEqual(TARGETS.svd_lachtray.site,fixture.game_xz.find(w=>w.id===240400266).xz);
});

test('LTSTADa hard per-module budgets retain the fixed aggregate ceilings',async()=>{
 const {LM_BUDGETS,LM_TOTAL_BUDGETS,lmActiveList,LM_OPT_IN}=await import('../js/lm/registry.js');
 const tris=stadium.pend.builders.reduce((n,B)=>n+[...B.bufs.values()].reduce((s,b)=>s+b.i.length/3,0),0);
 assert.ok(tris<=LM_BUDGETS.svd_lachtray[3]);assert.ok(LM_BUDGETS.svd_lachtray[3]<=16000&&LM_BUDGETS.svd_lachtray[1]<=4500&&LM_BUDGETS.svd_lachtray.calls<=7);
 assert.deepEqual(LM_TOTAL_BUDGETS,{3:300000,1:130000});assert.ok(lmActiveList().some(([name])=>name==='svd_lachtray'));assert.ok(!LM_OPT_IN.includes('svd_lachtray'));
});


test('LTSTADa OSM site has an exact reproducible RB census with no outside removal',async t=>{
 const {rbData}=await import('../js/rbdata.js');
 const {claimPoly,claimAt,claimOverlapFrac}=await import('../js/claims.js');
 const {TARGETS}=await import('../js/lm/index.js');
 const site=TARGETS.svd_lachtray.site,claim=claimPoly(site,'landmark','ltstada-test'),D=rbData(),killed=[];
 const xs=site.map(p=>p[0]),zs=site.map(p=>p[1]),box=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
 for(let id=0;id<D.nB;id++){
  const ring=[];let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(let i=D.vStart[id];i<D.vStart[id+1];i++){const x=D.x[i],z=D.z[i];ring.push([x,z]);x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  if(x1<box[0]||x0>box[2]||z1<box[1]||z0>box[3])continue;
  let area=0,x=0,z=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i],q=a[0]*b[1]-b[0]*a[1];area+=q;x+=(a[0]+b[0])*q;z+=(a[1]+b[1])*q;}
  const center=Math.abs(area)>1e-6?[x/(3*area),z/(3*area)]:ring[0];
  if(claimAt(...center)===claim||claimOverlapFrac(ring)>.2){assert.ok(inside(center,site)||claimOverlapFrac(ring)>.2);killed.push(id);}
 }
 // Freeze the survey result, including the discrepancy that remains a report
 // contract gate until the owner resolves the five-only list versus OSM ring.
 assert.deepEqual(killed,[6782,6785,7091,7093,30025,30026]);
 t.diagnostic('RB_CENSUS exact='+killed.join(',')+'; specified five + in-outline Google 30026; contract discrepancy recorded');
});

}
