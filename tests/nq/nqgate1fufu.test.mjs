await import('../net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const path=await import('node:path');
const {buildTarget,summary}=await import('../../tools/qa/nqcampus/probe.mjs');
const {points}=await import('../../tools/qa/nqcampus/layout_probe.mjs');
const {measureNamePixels,assertNamePixels}=await import('../../tools/qa/nqgate/sign_pixels.mjs');

test('pixel oracle rejects the detached Windows grave even when the last gap is small',()=>{
  function fixture(detached,W){
    const H=W/4,px=new Uint8ClampedArray(W*H*4),scale=W/1024;
    function rect(x0,x1,y0,y1){
      for(let y=Math.floor(y0*scale);y<=Math.floor(y1*scale);y++)for(let x=Math.floor(x0*scale);x<=Math.floor(x1*scale);x++)px.set([122,58,76,255],(y*W+x)*4);
    }
    rect(280,310,100,180);rect(342,376,100,180);rect(380,414,100,180);
    rect(350,368,86,93);rect(detached?394:352,detached?398:359,72,79);
    return {W,...measureNamePixels(px,W,H)};
  }
  for(const W of [512,1024]){
    const good=fixture(false,W),bad=fixture(true,W);
    assert.doesNotThrow(()=>assertNamePixels(good));
    assert.ok(bad.finalGap<=Math.ceil(W*.002),'a small final gap alone cannot prove the grave is attached');
    assert.throws(()=>assertNamePixels(bad),/grave and circumflex/);
    assert.throws(()=>assertNamePixels({...good,finalGap:Math.max(5,Math.ceil(W*.005))+1}),/gap/);
    assert.throws(()=>assertNamePixels({...good,lineClearance:0}),/line above/);
    assert.throws(()=>assertNamePixels({...good,addressClearance:0}),/address line/);
    assert.throws(()=>assertNamePixels({...good,accentRuns:[],attached:false}),/grave and circumflex/);
  }
});

test('missing Playwright or Chrome exits successfully with an explicit SKIP',()=>{
  for(const missing of [{PW_PATH:pathToFileURL(path.resolve('tests/nq/nqgate1fufu-missing-playwright.mjs')).href},{CHROME_PATH:path.resolve('tests/nq/nqgate1fufu-missing-chrome')}]){
    const env={...process.env,...missing};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['tools/qa/nqgate/sign_pixels.mjs'],{env,encoding:'utf8',timeout:30000});
    assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/NQGATE1_SIGN_PIXELS SKIP: Playwright\/Chrome unavailable/);
  }
});

if(!process.env.NQGATE1FUFU_CHILD){
  for(const tier of [0,1,2,3])test('gate follow-up production T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQGATE1FUFU_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),tier=b.k.tier;
  const materials=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_campus_materials.js')));
  test('gate name uses the preloaded Vietnamese face and keeps every approved character',async()=>{
    const {paintGateName}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_detail.js')));
    for(const W of [512,1024]){
      const calls=[],base=document.createElement('canvas').getContext('2d');
      const g=new Proxy(base,{get(t,key){
        if(key==='fillText')return (...args)=>calls.push({text:args[0],font:t.font,ink:t.fillStyle});
        const value=t[key];return typeof value==='function'?value.bind(t):value;
      },set(t,key,value){t[key]=value;return true;}});
      paintGateName(g,W,W/4);
      const name=calls.filter(c=>c.ink==='#7a1a2a'); // GATESIGN1: was #7a3a4c
      assert.equal(name.map(c=>c.text).join(''),'NGÔ QUYỀN');
      assert.ok(name.every(c=>/^700 [\d.]+px "Be Vietnam Pro",/.test(c.font)),'precomposed U+1EC0 must use the already-loaded Vietnamese face');
    }
  });
  test('T1 ornament is warm bronze below day stucco luma, with thick strokes and grey rims',()=>{
    if(tier>=2)return;
    const ops=[],g=new Proxy({},{get(t,key){if(key in t)return t[key];return (...args)=>ops.push({method:key,args,ink:key==='stroke'?t.strokeStyle:t.fillStyle,width:t.lineWidth});},set(t,key,value){t[key]=value;return true;}});
    const luma=hex=>hex.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16)).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    for(const kind of ['big','small']){
      ops.length=0;materials.paintGateLeaf(g,512,kind);
      const ornament=ops.filter(o=>{
        if(o.method!=='stroke'||o.width<.018)return false;
        const [r,g,b]=o.ink.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16));return r>g&&g>b;
      });
      assert.ok(ornament.length>0,'visible warm ornament strokes');
      assert.ok(ornament.every(o=>luma(o.ink)<luma(materials.CAMPUS_COLOURS.ochre)),'ornament must stay darker than day stucco');
      assert.ok(ornament.some(o=>o.width>.03&&luma(o.ink)>140),'retain thick mid-value bronze strokes');
      assert.equal(ops.find(o=>o.method==='fill').ink,'#101419');
      assert.ok(ops.some(o=>o.method==='stroke'&&o.ink==='#858984'&&o.width>=.016),'retain the broad grey bar rim');
    }
  });
  test('both small-gate lower returns are inset and stucco keeps its world UV scale',()=>{
    const gate=b.info.campus.elements.G1,t=gate.facing_deg*Math.PI/180,U=[Math.cos(t),Math.sin(t)],V=[-U[1],U[0]];
    const f=b.info.campus.features.find(f=>f.id==='G1');
    const local=([x,y,z])=>{x-=gate.point[0];z-=gate.point[1];return [x*U[0]+z*U[1],y-2,x*V[0]+z*V[1]];};
    const P=points(b,f).map(local);
    for(const side of [-1,1])for(const [lo,hi]of [[.37,.41],[.58,.66]]){
      const outer=side*(gate.pedestrianOffset+.825),a=side<0?outer-.22:outer,bb=side<0?outer:outer+.22;
      const front=tier<2?-.501:-.5;
      const band=P.filter(([u,y,v])=>u>=a-.001&&u<=bb+.001&&y>=lo-1e-7&&y<=hi+1e-7&&Math.abs(v-front)<1e-7);
      assert.ok(band.length>=4,'real small-pier front vertices');
      assert.ok(band.every(([u])=>u>=a+(side<0?.001:0)-1e-7&&u<=bb-(side>0?.001:0)+1e-7),'wall-side end sits 1 mm inside; aperture end stays flush');
      assert.ok(!P.some(([u,y,v])=>u>=a-1e-7&&u<=bb+1e-7&&y>=lo-1e-7&&y<=hi+1e-7&&v<-.501-1e-7),'lower returns must not project in front of the wall');
      let edges=0;
      for(const r of f.ranges.filter(r=>r.key==='stucco|core')){
        const buf=b.buffers.get(r.key),indices=[...new Set(buf.i.slice(r.start,r.start+r.count))];
        const face=indices.filter(i=>{const [u,y,v]=local(buf.p.slice(i*3,i*3+3));return u>=a-1e-7&&u<=bb+1e-7&&y>=lo-1e-7&&y<=hi+1e-7&&Math.abs(v-front)<1e-7&&Math.abs(buf.n[i*3+1])<1e-7;});
        for(const i of face)for(const j of face){
          const p=buf.p.slice(i*3,i*3+3),q=buf.p.slice(j*3,j*3+3);
          if(Math.hypot(p[0]-q[0],p[2]-q[2])<1e-7&&Math.abs(p[1]-q[1])>.01&&buf.n.slice(i*3,i*3+3).every((v,k)=>Math.abs(v-buf.n[j*3+k])<1e-7)){
            assert.ok(Math.abs(Math.abs(buf.u[i*2+1]-buf.u[j*2+1])-Math.abs(p[1]-q[1])/4)<1e-7,'four metres per stucco repeat vertically');edges++;
          }
        }
      }
      assert.ok(edges>0);
    }
    // INTEG1: RIDGE1 c4d70d683 removes 4/4/36/36 floating-cap triangles; all gate geometry assertions stay exact.
    // NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): D7-J1-D6 corridor link adds +51/+51/+123/+123 (8793->8844, 8847->8898, 20097->20220, 23585->23708); calls stay 6; gate assertions untouched.
    const s=summary(b);assert.equal(s.triangles,[15666,15720,32157,35645][tier]);assert.equal(s.calls,8);
    console.log('NQGATE1FUFU_BUDGET '+JSON.stringify(s));
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
