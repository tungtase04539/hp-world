import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
const hash=s=>createHash('sha256').update(s).digest('hex');
const harness=hash(fs.readFileSync(new URL(import.meta.url)));
const once=(s,a,b)=>{assert.ok(s.includes(a)&&s.indexOf(a)===s.lastIndexOf(a),'unique QA anchor: '+a);return s.replace(a,b);};
const final=String.raw`  const shot=await page.evaluate(async({index,condition,frames})=>{
    const h=__hp,c=__goldenClock,night=Number(condition==='night'),seed=314159+2*index+night;
    const target=10000000+1000000*(2*index+night),phase=60200+10000*index+5000*night;
    c.hold();h.golden.pause(true);const before=c.state();
    if(before.ms>=target||frames!==8)throw Error('Fixed-final clock/frame contract');
    c.resetFinal(target,phase,seed);const reset=c.state();
    const clear=()=>{const q=h.golden.state().queues;if(q.landmarks||q.assets||q.shopSigns||q.cityx||q.cityxTransitions||q.horizon||q.cityxError||q.landmarkError)throw Error('Fixed-final queue reopened');};
    clear();h.dayNight.bakeEnv();const samples=[],start=__xb2chRenderSerial;
    for(let i=0;i<8;i++){
      const previous=__xb2chRenderSerial;await c.step(1/30);
      if(__xb2chRenderSerial!==previous+1)throw Error('Fixed-final requires one completed render per step');
      clear();samples.push({calls:__xb2chScene.calls,triangles:__xb2chScene.triangles,steps:1});
    }
    c.hold();const p=h.post,rt=t=>t?{w:t.width,h:t.height,samples:t.samples,type:t.texture.type,colorSpace:t.texture.colorSpace}:null;
    const settings={exposure:h.renderer.toneMappingExposure,toneMapping:h.renderer.toneMapping,colorSpace:h.renderer.outputColorSpace,
      ao:p?.scenePass?.aoEnabled,targets:[p?.scenePass?.sceneRT,p?.scenePass?.aoRT,p?.scenePass?.blurRT,p?.composer?.readBuffer,p?.composer?.writeBuffer].map(rt),
      passes:p?.composer?.passes.map(v=>({type:v.constructor.name,enabled:v.enabled,needsSwap:v.needsSwap,clear:v.clear,renderToScreen:v.renderToScreen}))};
    return {samples,log:{before,reset,after:c.state(),rendered:__xb2chRenderSerial-start,settings}};
  },{index,condition,frames});row.samples=shot.samples;row.aa=shot.log;
`;
registerHooks({load(url,context,next){
  const r=next(url,context),file=new URL(url).pathname;
  if(!file.endsWith('/tools/qa/gfx/golden.mjs')&&!file.endsWith('/tools/qa/gfx/xb2ch_probe.mjs'))return r;
  const original=typeof r.source==='string'?r.source:Buffer.from(r.source).toString();let s=original;
  if(file.endsWith('/golden.mjs'))s=once(s,'    seed(value){rng=value>>>0;},',
    '    resetFinal(value,phase,seed){this.hold();ms=timestamp=value;visualPhase=phase;scope=null;rng=seed>>>0;budget=0;stepMs=1000/30;},\n    seed(value){rng=value>>>0;},');
  else{
    s=once(s,"execFileSync('git',['show',base+':'+rel],{maxBuffer:64*1024*1024})",'fs.readFileSync(path.join(base,rel))');
    s=once(s,'const save=()=>',`report.protocol.aa={version:'GBG1FUFU-AA/1',harness:'${harness}',epoch:1791072000000,frames:8,dt:0,step:1/30};\nconst save=()=>`);
    const start=s.indexOf('  row.samples=await page.evaluate('),end=s.indexOf('  row.state=await page.evaluate(',start);
    assert.ok(start>=0&&end>start,'sample block anchors');s=s.slice(0,start)+final+s.slice(end);
  }
  const log=process.env.GBG1_AA_HASH_FILE;assert.ok(log);
  const hashes=fs.existsSync(log)?JSON.parse(fs.readFileSync(log)):{};
  hashes[file]={original:hash(original),transformed:hash(s),harness};fs.writeFileSync(log,JSON.stringify(hashes,null,2)+'\n');
  return {...r,source:s};
}});
