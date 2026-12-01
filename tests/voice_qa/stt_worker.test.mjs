import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {SttWorker,localRecognizers} from '../../tools/voice_qa/worker.mjs';
import {sha256,subprocess,readJson} from '../../tools/voice_qa/common.mjs';
import {temp,identities} from './helpers.mjs';
let python=process.env.H2Q_HOST_RUN?(await readJson(process.env.H2Q_HOST_RUN)).config.python:'python3';const probe=spawnSync(python,['--version'],{timeout:5000,encoding:'utf8'});if(process.env.H2Q_HOST_RUN&&probe.status!==0)throw Error('Configured host Python missing');
async function stub(){const dir=await temp();await fs.mkdir(path.join(dir,'faster_whisper'));const log=path.join(dir,'calls.jsonl');await fs.writeFile(path.join(dir,'faster_whisper','__init__.py'),`
import json,os,time
class Obj:
 def __init__(self,**kw): self.__dict__.update(kw)
class WhisperModel:
 def __init__(self,model,**kw):
  print('startup log must be stderr')
  assert kw['local_files_only'] is True
  self.model=model
 def transcribe(self,audio,**kw):
  print('recognition log must be stderr')
  assert 'initial_prompt' not in kw and 'hotwords' not in kw
  assert kw=={'language':'vi','beam_size':5,'vad_filter':False,'condition_on_previous_text':False,'word_timestamps':True}
  with open(os.environ['STUB_LOG'],'a') as f:f.write(json.dumps(kw)+'\\n')
  if 'slow' in audio: time.sleep(30)
  if 'failure' in audio: raise ValueError('injected failure')
  word=Obj(start=0.0,end=0.3,word=' Chào',probability=0.9)
  segment=Obj(start=0.0,end=0.3,text='Chào',avg_logprob=-0.1,no_speech_prob=0.01,words=[word])
  return iter([segment]),Obj()
`);for(const name of ['ok','slow','failure'])await fs.writeFile(path.join(dir,name+'.wav'),'stub audio '+name);return {dir,log,env:{...process.env,PYTHONPATH:dir,STUB_LOG:log},request(name,id='request'){const b=Buffer.from('stub audio '+name);return {requestId:id,lineId:'test',take:1,audioSha256:sha256(b),audioFile:path.join(dir,name+'.wav')};}};}
test('real Python persistent worker against stub: clean JSONL, malformed recovery, no prompt/hotwords', {skip:probe.status===0?false:'python3 missing (box)'},async()=>{const s=await stub();const worker=new SttWorker({python,modelDir:s.dir,identity:identities().secondary,env:s.env,deadline:Date.now()+1200000,startupMs:10000,requestMs:5000});try{await worker.start();const r=await worker.recognize(s.request('ok'));assert.equal(r.ok,true);assert.equal(r.text,'Chào');assert.equal(r.words.length,1);const n=worker.next(5000);worker.child.stdin.write('{malformed\n');const bad=await n;assert.equal(bad.ok,false);assert.equal(bad.error.code,'request');const missing=worker.next(5000);worker.child.stdin.write('{}\n');assert.equal((await missing).ok,false);assert.equal((await worker.recognize(s.request('failure','f'))).ok,false);assert.equal((await worker.recognize(s.request('ok','next'))).ok,true);const log=(await fs.readFile(s.log,'utf8')).trim().split('\n').map(JSON.parse);assert.equal(log.length,3);for(const l of log){assert.equal('initial_prompt' in l,false);assert.equal('hotwords' in l,false);}}finally{await worker.close();await fs.rm(s.dir,{recursive:true,force:true});}});
test('parent timeout kills AND waits owned worker before GPU release', {skip:probe.status===0?false:'python3 missing (box)'},async()=>{const s=await stub(),events=[];const worker=new SttWorker({python,modelDir:s.dir,identity:identities().secondary,env:s.env,deadline:Date.now()+1200000,startupMs:10000,requestMs:50,events:e=>events.push(e)});try{await worker.start();await assert.rejects(worker.recognize(s.request('slow')),/killed and waited/);assert.equal(worker.closed,true);assert.equal(events.at(-1).type,'worker-exit');assert.throws(()=>process.kill(worker.child.pid,0));}finally{await worker.close();await fs.rm(s.dir,{recursive:true,force:true});}});
test('GPU lock surrounds whole worker lifetime, released before CPU segment', {skip:probe.status===0?false:'python3 missing (box)'},async()=>{const s=await stub(),events=[],models={primary:{modelDir:s.dir,identity:identities().primary},secondary:{modelDir:s.dir,identity:identities().secondary},python,deadline:Date.now()+1200000};const local=localRecognizers(models,{env:s.env,acquireGpu:async()=>{events.push('lock');return ()=>events.push('release');},events:e=>events.push(e.type)});try{await local.start('primary');await local.recognize('primary',s.request('ok'));await local.stop('primary');await local.start('secondary');await local.stop('secondary');assert.ok(events.indexOf('lock')<events.indexOf('worker-start'));assert.ok(events.indexOf('worker-exit')<events.indexOf('release'));assert.ok(events.indexOf('release')<events.lastIndexOf('worker-start'));assert.equal(process.env.HPW_GPU,'dgpu');assert.equal(process.env.HPW_GPU_SLOTS,'1');}finally{await local.stop();await fs.rm(s.dir,{recursive:true,force:true});}});
test('deadline includes GPU waiting; a lock delivered after timeout is released without starting child',async()=>{const events=[],margin=15*60000;let resolveLock;const identity=identities(),local=localRecognizers({primary:{modelDir:'unused',identity:identity.primary},secondary:{modelDir:'unused',identity:identity.secondary},python,deadline:Date.now()+margin+40},{acquireGpu:()=>new Promise(r=>resolveLock=r),events:e=>events.push(e.type)});await assert.rejects(local.start('primary'),/deadline/);resolveLock(()=>events.push('late-release'));await new Promise(r=>setTimeout(r,0));assert.ok(events.includes('late-release'));assert.equal(events.includes('worker-start'),false);});
