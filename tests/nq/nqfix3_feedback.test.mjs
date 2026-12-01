await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {withTestDOM,deferred}=await import('../../tools/qa/i1d_test_support.mjs');
const {Vector3,Scene}=await import('three');
const url=new URL('../../js/demo_feedback.js',import.meta.url),source=readFileSync(url,'utf8');
const imports=source.match(/^import .*;$/gm).filter(line=>!line.includes("from './gamehooks.js'"));
const deps=await import('data:text/javascript,'+encodeURIComponent(imports.join('\n').replace(/from '([^']+)'/g,(_,p)=>"from '"+new URL(p,url).href+"'")+"\nexport {"+imports.map(line=>line.match(/import \{([^}]+)\}/)?.[1]??line.match(/import (\w+)/)[1]).join(',')+"};"));
async function fixture(search,run,{fail=false}={}){
  return withTestDOM(async({doc,storage})=>{
    const oldSearch=location.search;location.search=search;let frame;const gate=deferred(),loads=[];
    const loadNq=(p,options)=>{loads.push(p);return gate.promise.then(()=>{if(fail)throw Error('offline module');return import(new URL(p,url).href,options);});};
    const init=new Function('deps','on','loadNq','const {'+Object.keys(deps).join(',')+'}=deps;'+source.replace(/^import .*;\n/gm,'').replaceAll('export ','').replace(/\bimport\(/g,'loadNq(')+';return initDemoFeedback;')(deps,(name,fn)=>{if(name==='frame')frame=fn;return()=>{};},loadNq);
    const ctx={net:{online:false},pState:{pos:new Vector3(0,2,0)},cam:{yaw:0},scene:new Scene()};
    let api;
    try{api=init(ctx);await run({api,ctx,doc,storage,loads,release:gate.resolve,step:dt=>frame(dt),panel:()=>doc.getElementById('demoFeedbackDialog')});}
    finally{gate.resolve();await api?.nqReady;location.search=oldSearch;}
  });
}

test('NQFIX3 L1 flag OFF loads no NQ helpers and keeps pre-hotfix survey behavior',()=>fixture('?nq2011=0&nq2011ceremony=flag',async({api,doc,loads,step,panel})=>{
  const marker=doc.createElement('section');marker.dataset.nqReader='1';doc.body.append(marker);
  await api.nqReady;step(1201);
  assert.deepEqual(loads,[]);assert.equal(panel().open,true,'disabled school markers cannot defer the ordinary survey');
}));

test('NQFIX3 L1 async helpers defer the survey until ready, then resume outside school',()=>fixture('?nq2011=1',async({api,loads,step,panel,release,storage})=>{
  assert.equal(loads.length,3);step(1201);assert.equal(!!panel().open,false);assert.equal(storage.getItem('hp.demo.survey'),null);
  release();await api.nqReady;step(.1);assert.equal(panel().open,true);
}));

test('NQFIX3 L1 failed lazy load never leaves the survey permanently pending',()=>fixture('?nq2011=1',async({api,step,panel,release})=>{
  step(1201);assert.equal(!!panel().open,false);release();await api.nqReady;step(.1);assert.equal(panel().open,true);
},{fail:true}));
