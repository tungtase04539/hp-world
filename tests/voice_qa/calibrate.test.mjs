import test from 'node:test';
import assert from 'node:assert/strict';
import {corruptionVariants} from '../../tools/voice_qa/calibrate.mjs';
import {voiced} from './helpers.mjs';
import {thresholds,sha256} from '../../tools/voice_qa/common.mjs';
import {analyzePcm} from '../../tools/voice_qa/signal.mjs';
test('deterministic calibration variants preserve every class and never pass labels/oracle to signal API',()=>{const s=voiced(1),other=voiced(.8,{frequency:240});const a=[...corruptionVariants(s,other)()],b=[...corruptionVariants(s,other)()];assert.equal(a.length,14);assert.deepEqual(a.map(v=>v.name),b.map(v=>v.name));assert.deepEqual(a.map(v=>sha256(Buffer.from(v.samples.buffer))),b.map(v=>sha256(Buffer.from(v.samples.buffer))));assert.equal(a.find(v=>v.name==='tail_cut_25').samples.length,36000);assert.equal(a.find(v=>v.name==='tail_cut_40').samples.length,28800);assert.equal(a.find(v=>v.name==='head_cut_20').samples.length,38400);assert.equal(a.find(v=>v.name==='leading_silence').samples.length,s.length+72000);for(const v of a){const result=analyzePcm(v.samples,{sampleRate:48000,line:{vi:'Xin chào bạn',estSec:1},baseline:null,thresholds});assert.ok(result.metrics);assert.equal('expected' in result.metrics,false);assert.equal('variant' in result.metrics,false);}assert.equal(a.find(v=>v.name==='swapped').samples,other);assert.equal(a.find(v=>v.name==='identical_pcm').samples,s);});
test('fresh calibration cannot count a missing or undecidable model response as clean recognition',async()=>{
  const {calibrationTextVerdict}=await import('../../tools/voice_qa/calibrate.mjs'),good={ok:true,text:'Chào bạn nhé.'};
  assert.equal(calibrationTextVerdict('Chào bạn nhé.',{primary:good}).failure,false);
  assert.equal(calibrationTextVerdict('Chào bạn nhé.',{primary:{ok:false}}).failure,true);
  assert.equal(calibrationTextVerdict('Chào bạn nhé.',{primary:good},{requireBoth:true}).failure,true);
  assert.equal(calibrationTextVerdict('Chào bạn nhé.',{primary:{ok:true,text:'Chào khách nhé.'}}).failure,true);
  assert.equal(calibrationTextVerdict('Chào bạn nhé.',{primary:good,secondary:good},{requireBoth:true}).status,'PASS');
});
test('calibration treats a near-silent hallucination as failed recognition rather than consensus text proof',async()=>{
  const {calibrationTextVerdict}=await import('../../tools/voice_qa/calibrate.mjs');
  const transcript={ok:true,text:'lời bịa',no_speech_prob:1};
  const r=calibrationTextVerdict('Câu gốc',{primary:transcript,secondary:transcript},{requireBoth:true,rms:0});
  assert.equal(r.failure,true);assert.deepEqual(r.consensus,[]);assert.equal(r.status,'NEEDS_LISTEN');
});
