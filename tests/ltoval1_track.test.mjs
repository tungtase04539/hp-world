await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const ROOT=process.env.LTOVAL1_ROOT||fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=p=>import(pathToFileURL(path.join(ROOT,p)));
const track=async()=>{assert.ok(fs.existsSync(path.join(ROOT,'js/shared/lachtray_track.js')),'analytic stadium source of truth required');return load('js/shared/lachtray_track.js');};
const exterior=read('js/lm/lachtray_exterior.js'),shader=read('js/landuse.js');
const inner=JSON.parse(exterior.match(/^const TRACK_INNER = (.*);$/m)[1]);
const {densify,fitOval,apronRays}=await import('../tools/qa/ltoval/geometry.mjs');

test('LTOVAL1: OSM capsule fit and unchanged FIELD/site provenance',async()=>{
  const t=await track(),literal=exterior.match(/^const FIELD = (\{x:727\.33,z:627\.805,th:Math\.atan2\(-67\.03,76\.78\)\});$/m);
  assert.ok(literal,'FIELD literal stays compatible with LT4V4A/B');assert.deepEqual(Function('return ('+literal[1]+')')(),t.FIELD);
  const osm=JSON.parse(read('tests/fixtures/ltstada/stadium_osm.json'));
  assert.deepEqual(t.STADIUM_SITE,osm.game_xz.find(e=>e.id===240400266).xz);
  const result=fitOval(densify(inner).map(p=>t.toField(...p)),t.TRACK_OVAL);
  for(const k of ['u','d','s','R'])assert.ok(Math.abs(result.oval[k]-t.TRACK_OVAL[k])<=.05,k);
  assert.ok(result.pinned.max<=2);assert.ok(result.pinned.rms<=.6);assert.ok(result.fit.max<=2.05);assert.ok(result.fit.rms<=.6);
  for(const p of [[0,0],[81,30],[-72,-25]]){const w=t.toWorld(...p),q=t.toField(w.x,w.z);assert.ok(Math.hypot(q.u-p[0],q.d-p[1])<1e-10);}
  console.log('LTOVAL1_FIT '+JSON.stringify(result));
});

test('LTOVAL1: pitch, stands, cabin and tunnel clearances; 720 apron rays',async()=>{
  const t=await track(),o=t.TRACK_OVAL,{STAND_ZONES}=await load('js/shared/stand_zones.js');
  for(const u of [-50.961,50.961])for(const d of [-33.190,33.190])assert.ok(t.sdTrack(u,d)<=-1.4);
  for(const stand of STAND_ZONES)for(const p of stand.ring){const {u,d}=t.toField(...p);if(stand.id==='W'&&t.sdCorridor(u,d)<=0)continue;assert.ok(t.sdTrack(u,d)>=8.32,stand.id);}
  const footprints=[...[-23,23].flatMap(u=>[-5,5].flatMap(a=>[44+1.1*Math.cos(Math.PI*.6),45.1].map(d=>[u+a,d]))),...[-2.8,2.8].flatMap(u=>[45.75,47.2].map(d=>[u,d]))];
  const min=Math.min(...footprints.map(p=>t.sdTrack(...p)));assert.ok(min>=7.42);
  const corridorMax=Math.max(...footprints.map(p=>t.sdCorridor(...p)));
  assert.ok(Math.abs(min-7.460081306187554)<1e-9,'cabin/tunnel track clearance stays pinned');
  assert.ok(Math.abs(corridorMax-(-.6600813061875535))<1e-9,'all cabin/tunnel footprint corners stay inside the corridor');
  for(const p of footprints){assert.ok(t.sdCorridor(...p)<0);assert.deepEqual(t.classifyStadium(...p),{cls:12,line:0,stripe:null,apron:false});}
  console.log('LTOVAL2_FOOTPRINTS '+JSON.stringify({corridor:t.W_CORRIDOR,points:footprints.length,minTrack:min,maxCorridor:corridorMax,classes:footprints.map(p=>t.classifyStadium(...p).cls)}));
  const rays=apronRays(t,STAND_ZONES);for(const [id,s]of Object.entries(rays.stands)){
    assert.ok(s.eligible>60,id);if(id==='W'||id==='E'){
      for(const side of [-1,1])assert.ok(s.failures.filter(f=>Math.sign(f.point.u)===side).length<=5,id+' grazing rays per straight stand end');
      for(const f of s.failures)assert.ok(Math.abs(f.point.u)>55,id+' failures must be at a straight stand end');
    }else assert.equal(s.failures.length,0,id+' apron must land inside stand depth');
  }
  console.log('LTOVAL1_RAYS '+JSON.stringify({...rays,cabinTunnelMin:min}));
});

test('LTOVAL1: permanent raster properties and byte-stable encoder (no Git history)',async()=>{
  const t=await track(),{stadiumPass,decodeLanduse,encodeLanduse}=await load('tools/landuse_stadium.mjs');
  const source=read('js/landuse_data.js'),{cls,meta}=decodeLanduse(source),result=stadiumPass(cls,meta);
  assert.ok(meta.stats.stadiumPass);assert.deepEqual(result.cls,cls);assert.deepEqual(result.stats,meta.stats.stadiumPass);
  // compressed bytes differ between zlib builds: compare the decoded payload, not the deflate stream
  const re=decodeLanduse(encodeLanduse(cls,meta,source));assert.deepEqual(re.cls,cls);const {clsBytes:_a,...m0}=meta,{clsBytes:_b,...m1}=re.meta;assert.deepEqual(m1,m0);
  const twice=stadiumPass(result.cls,meta);assert.deepEqual(twice,result);
  let site=0,trackCells=0;
  for(let j=1280;j<1400;j++)for(let i=1300;i<1450;i++){
    const x=meta.x0+(i+.5)*meta.res,z=meta.z0+(j+.5)*meta.res,c=cls[j*meta.n+i];if(!t.inStadiumSite(x,z)){const p=t.toField(x,z);if(t.sdTrack(p.u,p.d)-7.32<=14)assert.ok(c!==10&&c!==12);continue;}
    site++;if(c===12)trackCells++;const p=t.toField(x,z),turf=t.sdTrack(p.u,p.d)-7.32<=11.2;
    assert.equal(c===10,turf);assert.equal(c,turf?10:t.OUTER_CLS);
  }
  assert.equal(site,6082);assert.equal(trackCells,0);
  for(const u of [-40,-20,0,20,40])for(const d of [-20,0,20]){const p=t.toWorld(u,d);assert.equal(cls[Math.floor((p.z-meta.z0)/meta.res)*meta.n+Math.floor((p.x-meta.x0)/meta.res)],10);}
  // Preserve unrelated classes, including cells inside the site.
  const fixture=cls.slice(),p=t.toWorld(0,0),i=Math.floor((p.z-meta.z0)/meta.res)*meta.n+Math.floor((p.x-meta.x0)/meta.res);fixture[i]=15;assert.equal(stadiumPass(fixture,meta).cls[i],15);
  console.log('LTOVAL1_RASTER '+JSON.stringify(result.stats));
});

test('LTOVAL1: jitter at all four extrema cannot escape the overlay or bite the apron',async()=>{
  const t=await track(),{decodeLanduse}=await load('tools/landuse_stadium.mjs'),{cls,meta:m}=decodeLanduse(read('js/landuse_data.js'));
  const handled=new Set([10,12,3,t.OUTER_CLS]);let samples=0,maxTurf=-Infinity;
  // Copy the production four-texel class argmax, including duplicate-class weights.
  for(let z=530;z<=730;z+=.5)for(let x=610;x<=825;x+=.5){
    const p=t.toField(x,z),q=t.sdTrack(p.u,p.d)-7.32;if(q<8||q>18)continue;
    const gx=(x-m.x0)/m.res-.5,gz=(z-m.z0)/m.res-.5,bx=Math.floor(gx),bz=Math.floor(gz),fx=gx-bx,fz=gz-bz;
    const cs=[cls[bz*m.n+bx],cls[bz*m.n+bx+1],cls[(bz+1)*m.n+bx],cls[(bz+1)*m.n+bx+1]];
    for(const jx of [-.45,.45])for(const jz of [-.45,.45]){
      const a=Math.max(0,Math.min(1,fx+jx)),b=Math.max(0,Math.min(1,fz+jz)),wt=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];
      let c=cs[0],best=wt.reduce((s,w,i)=>s+(cs[i]===c?w:0),0);
      for(let k=1;k<4;k++){const score=wt.reduce((s,w,i)=>s+(cs[i]===cs[k]?w:0),0);if(score>best){best=score;c=cs[k];}}
      if(c===10||c===12){maxTurf=Math.max(maxTurf,q);assert.ok(q<=14,'jittered turf outside overlay');}
      if(q<=9)assert.ok(handled.has(c),'unhandled pick inside apron');samples++;
    }
  }
  console.log('LTOVAL1_JITTER '+JSON.stringify({samples,maxTurf,overlayRange:14}));
});

test('LTOVAL1: shader single calls, uniform parity, derivatives and 12 named classes',async()=>{
  const t=await track();assert.match(shader,/vec3 luClass\(float c,/);assert.match(shader,/landuse-v7-ltoval1/);
  assert.doesNotMatch(shader,/import[^\n]*lachtray_track/);
  const main=shader.split('const MAIN =')[1].split('// WebGL2')[0],branches=main.split('#ifdef LU_LITE')[2].split('#else');
  assert.equal((branches[0].match(/= luClass\(/g)||[]).length,1);assert.equal((branches[1].match(/= luClass\(/g)||[]).length,1);
  for(const b of branches)assert.match(b,/luStadiumClass\(/);
  assert.doesNotMatch(main.slice(main.indexOf('if (dry')),/fwidth\(/);assert.match(main.slice(0,main.indexOf('if (dry')),/fwidth\(ltSD\)/);
  assert.match(shader,/S\.w \* luStripeA/);assert.match(shader,/luStripeT = \(w.x \+ w.y\) \* 0.1; luStripeA = 1.0/);
  assert.match(shader,/step\(-lw - aa, sd\)/);assert.match(shader,/col \*= mix\(vec3\(1.0\), luS2L/);
  for(const [key,expected]of Object.entries(t.TRACK_UNIFORMS)){
    const literal=shader.match(new RegExp(key+': \\{ value: new THREE.Vector4\\((.*)\\) \\}'));
    assert.ok(literal,key);const actual=Function('return ['+literal[1]+']')();actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<=1e-6,key));
  }
  const o=t.TRACK_OVAL,points=[['pitch',0,0,10,0,false],['D',70,0,10,0,false],...Array.from({length:6},(_,i)=>['lane'+(i+1),0,o.d+o.R+(i+.5)*1.22,12,0,false]),['line3',0,o.d+o.R+3*1.22,12,1,false],['corridor',0,46,12,0,false],['apron',0,-o.R+o.d-10,10,0,true],['beyond apron',0,-o.R+o.d-18,5,0,false]];
  assert.equal(points.length,12);
  for(const [name,u,d,cls,line,apron]of points){const actual=t.classifyStadium(u,d);assert.equal(actual.cls,cls,name);assert.equal(actual.line,line,name);assert.equal(actual.apron,apron,name);}
  const corner=t.classifyStadium(94,25);assert.equal(corner.cls,5);assert.equal(corner.stripe,null);
  assert.equal(t.classifyStadium(0,0).stripe,Math.floor(50.961/5.662)%2);assert.equal(t.classifyStadium(70,0).stripe,null);
  assert.match(exterior,/ground:'landuse shader \(js\/shared\/lachtray_track.js\)'/);assert.doesNotMatch(exterior,/part\('track\.lanes'/);
});

test('LTOVAL2: shipped W corridor stops at both straight ends, with rounded antialiased caps',async()=>{
  const t=await track(),o=t.TRACK_OVAL,b=t.W_CORRIDOR;
  assert.ok(Math.abs(b.u0-(o.u-o.s))<1e-9,'W corridor starts at the negative straight end');
  assert.ok(Math.abs(b.u1-(o.u+o.s))<1e-9,'W corridor stops at the positive straight end');
  assert.deepEqual([b.d0,b.d1,b.r],[43,49.9,1]);
  assert.deepEqual(t.TRACK_UNIFORMS.uLtCorridor,[-46.76,44.62,43,49.9]);
  for(const [sign,end]of [[-1,o.u-o.s],[1,o.u+o.s]]){
    for(const d of [44,46.45,48.9]){
      assert.ok(Math.abs(t.sdCorridor(end,d))<1e-9,'cap lies exactly at straight end');
      assert.ok(t.sdCorridor(end-sign*.25,d)<0);
      assert.equal(t.classifyStadium(end-sign*.25,d).cls,12,'red inside cap');
      assert.ok(t.sdCorridor(end+sign*.25,d)>0);
      assert.deepEqual(t.classifyStadium(end+sign*.25,d),{cls:10,line:0,stripe:null,apron:true},'grass apron immediately beyond cap');
    }
    assert.ok(t.sdCorridor(end,43)>0,'one metre corner rounding retained');
    assert.deepEqual(t.classifyStadium(end+sign*8,46),{cls:10,line:0,stripe:null,apron:true},'old wide ear is grass apron');
  }
  const main=shader.split('const MAIN =')[1].split('// WebGL2')[0];
  assert.match(main.slice(0,main.indexOf('if (dry')),/max\(fwidth\(ltSD\), fwidth\(ltCorridor\)\) \* 0\.5/);
  assert.match(shader,/if \(abs\(corridor\) < aa && sd > uLtTrack\.x \+ aa\) col = mix\(col, corridor < 0\.0 \? apron : track,\s*corridor < 0\.0 \? smoothstep\(-aa, aa, corridor\) : 1\.0 - smoothstep\(-aa, aa, corridor\)\)/);
});
