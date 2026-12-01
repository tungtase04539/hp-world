import test from 'node:test';
import assert from 'node:assert/strict';
import { initGfx2 } from '../js/gfx/index.js';
import { BENCH_KEY, benchCounts } from '../js/gfx/microbench.js';

test('390x844 DPR3 hardware phone selects T1, bounds/caches bench and restores resources', async t => {
  const keys=['navigator','performance','screen','innerWidth','innerHeight','devicePixelRatio','localStorage','document'];
  const saved=keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
  t.after(()=>{for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];});
  let clock=0,cost=12,renders=0,target='original',optionAdds=0;
  const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  const userAgent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36';
  const select={querySelector:()=>null,append:()=>optionAdds++};
  for(const [k,value] of Object.entries({navigator:{userAgent,webdriver:false},performance:{now:()=>clock},screen:{width:390,height:844},
    innerWidth:390,innerHeight:844,devicePixelRatio:3,localStorage:storage,
    document:{querySelector:()=>select,createElement:()=>({})}}))Object.defineProperty(globalThis,k,{value,writable:true,configurable:true});
  const device=Object.freeze({TIER:1,IS_MOBILE:/Mobile/.test(userAgent),IS_IOS:false,SOFTWARE_GL:false,GPU_NAME:'fixture hardware phone',GFX:{ao:false}});
  const info={programs:[{name:'pre-existing'}],memory:{textures:2,geometries:3}},tracked=new WeakSet();
  const track=(o,kind)=>{
    if(tracked.has(o))return;tracked.add(o);
    if(kind==='programs')info.programs.push(o);else info.memory[kind]++;
    o.addEventListener('dispose',()=>{if(kind==='programs')info.programs.splice(info.programs.indexOf(o),1);else info.memory[kind]--;});
  };
  const renderer={info,getRenderTarget:()=>target,setRenderTarget:rt=>{target=rt;if(rt?.isRenderTarget)track(rt,'textures');},
    render(scene){renders++;clock+=cost;scene.traverse(o=>{if(o.isMesh){track(o.geometry,'geometries');track(o.material,'programs');}});},
    readRenderTargetPixels(){clock++;},compileAsync:async()=>{},initTexture(){}};
  const baseline=benchCounts(renderer);
  async function boot(software=false) {
    const g=initGfx2({params:new URLSearchParams('gfx2=core'),device:{...device,SOFTWARE_GL:software},graphics:{quality:'auto',fps:'auto'}});
    assert.equal(g.profile.id,software?'T0':'T1');
    assert.equal(g.profile.source,software?'software':'phone-default');
    // No install is necessary for the bench; install also guards DOM options.
    g.install({renderer,hp:{gfx:{}}});
    assert.equal(g.canvasPixelRatio(),software?1:1.5);
    assert.equal(g.frameCap({fps:'auto'}),60);
    assert.equal(g.frameCap({fps:'auto',battery:true}),30);
    assert.equal(g.frameCap({fps:'30'}),30);
    assert.equal(g.frameCap({fps:'120'}),60);
    await g.warm(renderer,{},null);
    assert.equal(g.profile.id,software?'T0':'T1');
    assert.ok(software?g.profile.source==='software':['phone-default','phone-bench'].includes(g.profile.source));
    const b=g.profile.bench;
    assert.ok(b.elapsedMs<=400||b.aborted,'only bounded or aborted results are accepted');
    assert.equal(b.clean,true);
    assert.deepEqual(b.before,baseline);assert.deepEqual(b.after,baseline);
    assert.deepEqual(benchCounts(renderer),baseline);assert.equal(target,'original');
    assert.equal(b.screen,'390x844@3');assert.equal(optionAdds,0,'phone has no 120 option');
    return b;
  }
  const first=await boot();assert.equal(first.cached,false);assert.equal(first.aborted,undefined);assert.equal(first.elapsedMs,208);
  assert.equal(JSON.parse(values.get(BENCH_KEY)).gpu,device.GPU_NAME);
  assert.equal(renders,16);
  const cached=await boot();assert.equal(cached.cached,true);assert.equal(cached.elapsedMs,0);assert.equal(renders,16);
  values.clear();cost=100;
  const aborted=await boot();assert.equal(aborted.aborted,'time');
  assert.equal(JSON.parse(values.get(BENCH_KEY)).aborted,'time');
  values.clear();const beforeSoftware=renders;
  const software=await boot(true);assert.equal(software.aborted,'time');assert.equal(renders,beforeSoftware);
});
