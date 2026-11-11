import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FEATURES} from '../src/main.js';
import {register as registry,V2_FEATURE_FILE} from '../src/game/v2/registry.js';
import {i1Server} from '../src/game/v2/integration/server.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';

const dir=new URL('../src/game/v2/features/',import.meta.url);
const rows=await Promise.all(fs.readdirSync(dir).filter(name=>V2_FEATURE_FILE.test(name)).sort()
  .map(async name=>[name.slice(0,-3),await import(new URL(name,dir))]));
const repair=rows.find(([name])=>name==='svc_repair')?.[1];
const shuffled=rows.filter(([name])=>name!=='svc_repair');
let seed=93;
for(let i=shuffled.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=seed%(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
}
if(repair)shuffled.unshift(['svc_repair',repair]);

for(const [name,order]of [['sorted',null],['reversed',[...rows].reverse()],['shuffled_svc_first',shuffled]]){
  test('NX93 actual directory features boot '+name+' and stop without timers',async t=>{
    assert.ok(repair,'discovery must include the production repair feature');
    assert.equal(repair.SERVICE_KIND,'repair');
    if(order&&name!=='sorted'){
      assert.ok(order.findIndex(([n])=>n==='svc_repair')<order.findIndex(([n])=>n==='service_tour'));
      assert.ok(order.findIndex(([n])=>n==='svc_repair')<order.findIndex(([n])=>n==='services'));
    }
    const registered=[];
    let beforeListen,seenApp;
    const inspect={register(app){
      seenApp=app;
      const provide=app.provide;
      app.provide=(key,value)=>{
        if(key==='v2services'){
          const original=value;
          value={...original,registerProvider(kind,provider){registered.push({kind,provider});return original.registerProvider(kind,provider);}};
        }
        return provide(key,value);
      };
    }};
    const features=[['nx93_inspect',inspect],...FEATURES.map(([key,mod])=>key==='game/v2'?[key,{register:async app=>{
      await registry(app,order?{features:order}:{});
      beforeListen={linked:i1Server(app).linked,kinds:registered.map(row=>row.kind).sort()};
    }}]:[key,mod])];
    try{
      const run=await bootTestServer({}, {features,config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}}});
      const expected=['eat','fleet_rental','ride',...rows.filter(([n])=>n.startsWith('svc_')).map(([,mod])=>mod.SERVICE_KIND)].sort();
      assert.deepEqual(beforeListen,{linked:true,kinds:expected});
      const installed=registered.filter(row=>row.kind==='repair');assert.equal(installed.length,1);
      assert.equal(installed[0].provider.jobId(),'sua_xe');
      for(const key of ['quote','verify','deliver'])assert.equal(typeof installed[0].provider[key],'function');
      const route='POST /v1/services/repair/work';assert.equal(run.app.http.routes.filter(value=>value===route).length,1);
      assert.equal((await fetch(run.game+'/v1/services/repair/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401);
      await i1Server(run.app).ready('jobs4');assert.equal(registered.length,expected.length);
      t.diagnostic('NX93_BOOT '+JSON.stringify({order:name,discovered:(order??rows).map(([n])=>n),beforeListen}));
    }finally{if(typeof seenApp?.stop==='function')await seenApp.stop('nx93-'+name);}
    assert.equal(seenApp.timers.count,0);
  });
}

test('NX93 disabled feature and registry touch no host services, routes, DB or timers',async()=>{
  assert.ok(repair);
  const app=new Proxy({}, {get(_object,key){assert.fail('disabled host access: '+String(key));}});
  await repair.register(app,{enabled:false});
  await registry(app,{enabled:false,featuresDir:dir});
});

test('NX93 normal V2-disabled boot has no repair provider or route and stops cleanly',async()=>{
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:false}}});
  try{
    assert.equal(run.app.has('v2services'),false);
    assert.equal(run.app.http.routes.includes('POST /v1/services/repair/work'),false);
    assert.equal((await fetch(run.game+'/v1/services/repair/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404);
  }finally{await run.app.stop('nx93-off');}
  assert.equal(run.app.timers.count,0);
});
