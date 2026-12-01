import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
const moduleUrl = new URL('../tools/qa/gpulock.mjs', import.meta.url).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));
test('GPU slots: two holders, third waits, legacy slot, override, reentry and dead owner', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gpu2-test-'));
  const env = {...process.env, TEMP:tmp, TMP:tmp, TMPDIR:tmp, LOCALAPPDATA:tmp, HPW_GPU:'igpu', HPW_GPU_WAIT_POLL_MS:'250', HPW_GPU_SLOTS:'2', HPWORLD_GPU_LOCK:'', HPWORLD_GPU_LOCK_DGPU:''};
  const children=[];
  function holder(name, extra={}) {
    const p=spawn(process.execPath, ['--input-type=module','-e', `import fs from 'node:fs'; import {acquireGpu} from ${JSON.stringify(moduleUrl)}; const r=await acquireGpu('test',10000); fs.writeFileSync(${JSON.stringify(path.join(tmp,name))},r.lockDir); setInterval(()=>{},1000);`], {env:{...env,...extra},stdio:['ignore','ignore','pipe']});
    let err='';p.stderr.on('data',x=>err+=x);children.push(p);p.err=()=>err;return p;
  }
  async function ready(name,p) {for(let i=0;i<100;i++){if(fs.existsSync(path.join(tmp,name)))return; if(p.exitCode!==null)throw Error(p.err());await sleep(50);}throw Error('not ready '+name);}
  async function stop(p){if(p.exitCode!==null || p.signalCode!==null)return; const done=new Promise(r=>p.once('exit',r));p.kill();await done;}
  try {
    const a=holder('a');await ready('a',a);
    const b=holder('b');await ready('b',b);
    assert.equal(fs.readFileSync(path.join(tmp,'a'),'utf8'),path.join(tmp,'hpworld_gpu.lock'));
    assert.equal(fs.readFileSync(path.join(tmp,'b'),'utf8'),path.join(tmp,'hpworld_gpu.lock.2'));
    const c=holder('c');await sleep(700);assert.equal(fs.existsSync(path.join(tmp,'c')),false);
    await stop(a);await ready('c',c);await stop(c);
    // PID-only inheritance finds slot 2; two children still serialize.
    const d=holder('d',{HPWORLD_GPU_LOCK:String(b.pid)});await ready('d',d);
    const e=holder('e',{HPWORLD_GPU_LOCK:String(b.pid)});await sleep(600);assert.equal(fs.existsSync(path.join(tmp,'e')),false);
    await stop(d);await ready('e',e);await stop(e);await stop(b);
    const base=path.join(tmp,'hpworld_gpu.lock');fs.mkdirSync(base,{recursive:true});fs.writeFileSync(path.join(base,'owner.txt'),`legacy pid=${process.pid}`);
    const f=holder('f');await ready('f',f);assert.match(fs.readFileSync(path.join(tmp,'f'),'utf8'),/lock\.2$/);await stop(f);
    fs.mkdirSync(path.join(tmp,'hpworld'));fs.writeFileSync(path.join(tmp,'hpworld','gpu_slots_override'),'1');
    const g=holder('g');await sleep(700);assert.equal(fs.existsSync(path.join(tmp,'g')),false);
    fs.rmSync(base,{recursive:true});await ready('g',g);assert.equal(fs.readFileSync(path.join(tmp,'g'),'utf8'),base);await stop(g);
    for (const value of ['1','2','3','0','garbage']) {
      const p=spawn(process.execPath,['--input-type=module','-e',`import {gpuSlots} from ${JSON.stringify(moduleUrl)}; console.log(gpuSlots())`],{env:{...env,HPW_GPU_SLOTS:value}});
      let out='';p.stdout.on('data',x=>out+=x);await new Promise(r=>p.on('exit',r));assert.equal(out.trim(),'1');
    }
    fs.unlinkSync(path.join(tmp,'hpworld','gpu_slots_override'));
    for (const [value,expected] of [['1',1],['2',2],['3',1],['0',1],['garbage',1],[undefined,2]]) {
      const slotEnv={...env};if(value===undefined)delete slotEnv.HPW_GPU_SLOTS;else slotEnv.HPW_GPU_SLOTS=value;
      const p=spawn(process.execPath,['--input-type=module','-e',`import {gpuSlots} from ${JSON.stringify(moduleUrl)}; console.log(gpuSlots())`],{env:slotEnv});
      let out='';p.stdout.on('data',x=>out+=x);await new Promise(r=>p.on('exit',r));assert.equal(out.trim(),String(expected));
    }
    const h=holder('h',{HPW_GPU:'dgpu'});await ready('h',h);
    const j=holder('j',{HPW_GPU:'dgpu'});await ready('j',j);
    const k=holder('k',{HPW_GPU:'igpu'});await ready('k',k);
    assert.match(fs.readFileSync(path.join(tmp,'h'),'utf8'),/hpworld_gpu_dgpu\.lock$/);
    assert.match(fs.readFileSync(path.join(tmp,'j'),'utf8'),/hpworld_gpu_dgpu\.lock\.2$/);
    fs.writeFileSync(path.join(tmp,'hpworld','gpu_slots_override'),'1');
    const l=holder('l',{HPW_GPU:'dgpu',HPWORLD_GPU_LOCK_DGPU:String(j.pid)});
    await sleep(600);assert.equal(fs.existsSync(path.join(tmp,'l')),false);
    await stop(h);await ready('l',l);
    assert.match(fs.readFileSync(path.join(tmp,'l'),'utf8'),/lock\.2[\\/]child$/);
  } finally {for(const p of children)await stop(p);fs.rmSync(tmp,{recursive:true,force:true});}
});

