import test from 'node:test';
import assert from 'node:assert/strict';
import { deltaE2000, conditions, compare } from '../tools/qa/gfx/x0a_compare.mjs';
import {MATRIX_EPSILON} from '../tools/qa/gfx/x0a_capture.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {deflateSync} from 'node:zlib';

test('X0aF CIEDE2000 matches published reference pairs and identity', () => {
  const pairs = [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 2.8361, -74.0200], [50, 0, -82.7485], 3.4412],
  ];
  for (const [a, b, value] of pairs) {
    assert.ok(Math.abs(deltaE2000(a, b) - value) < 0.0001);
    assert.ok(Math.abs(deltaE2000(b, a) - value) < 0.0001);
    assert.equal(deltaE2000(a, a), 0);
  }
});

// Synthetic metadata and pixels prove this immutable CPU contract only.
const matrix = () => Array.from({length:16},(_,i)=>i%5===0?1:0);
const shot = (tier=3) => ({ stable: true, hour: 21,
  boot: { complete: true, fatal:null, compileClean: true, protocol: 'X0aFFUFUFU-1', tier, seed: 160,
    rendererMode:'synthetic-node',assetMode:'synthetic-exact',cameraPose:'fixture-locked',hideNPCs:true,
    gpu:'synthetic-adapter',glRenderer:'synthetic-renderer',toolSHA256:'synthetic-tool-identity',
    renderSetup: { canvasAntialias: false, sceneSamples: 0, width: 128, height: 96, pixelRatio: 1 } },
  snapshot: { hour: 21, exposure: 4, tone: 5, output: 'srgb', camera:matrix(),projection:matrix(),
    captureSupport:{status:'available',missing:[]},
    weather: { state: 'clear', cloud: .4, precipitation: 0, wetness: 0, wind: .1, fog: 0 } },
});

test('NX14 synthetic candidate and fresh same-tier noise metadata are valid', () => {
  for(const tier of [1,3]){
    const base=shot(tier),candidate=shot(tier),freshNoise=shot(tier);
    assert.notEqual(base,freshNoise);assert.notEqual(base.snapshot.camera,freshNoise.snapshot.camera);
    for(const other of [candidate,freshNoise])assert.deepEqual(conditions(base,other),[]);
    for(const value of [base,candidate,freshNoise])for(const key of ['camera','projection']){
      assert.equal(value.snapshot[key].length,16);assert.ok(value.snapshot[key].every(Number.isFinite));
    }
  }
});

const mutations = [
  ['tier', b=>{b.boot.tier=1;}, /tier differs/],
  ['seed', b=>{b.boot.seed++;}, /seed differs/],
  ...['protocol','rendererMode','assetMode','cameraPose','gpu','glRenderer','toolSHA256'].map(key=>[key,b=>{b.boot[key]+='-changed';},new RegExp(key+' differs')]),
  ['NPC visibility',b=>{b.boot.hideNPCs=false;},/hideNPCs differs/],
  ...['width','height','pixelRatio'].map(key=>[key,b=>{b.boot.renderSetup[key]++;},new RegExp(key+' differs')]),
  ['canvas MSAA',b=>{b.boot.renderSetup.canvasAntialias=true;},/MSAA not zero/],
  ['scene MSAA',b=>{b.boot.renderSetup.sceneSamples=4;},/MSAA not zero/],
  ['incomplete',b=>{b.boot.complete=false;},/incomplete/],
  ['fatal',b=>{b.boot.fatal='timeout';},/incomplete/],
  ['unclean',b=>{b.boot.compileClean=false;},/compile errors/],
  ['unstable',b=>{b.stable=false;},/unstable/],
  ['absent support',b=>{delete b.snapshot.captureSupport;},/capture support missing/],
  ['degraded support',b=>{b.snapshot.captureSupport={status:'degraded',missing:['surfaceY']};},/capture degraded: surfaceY/],
  ['hour',b=>{b.snapshot.hour=10;},/hour differs/],
  ['exposure',b=>{b.snapshot.exposure=1;},/exposure differs/],
  ['tone',b=>{b.snapshot.tone=4;},/tone\/output differs/],
  ['output',b=>{b.snapshot.output='linear';},/tone\/output differs/],
  ...['state','cloud','precipitation','wetness','wind','fog'].map(key=>['weather '+key,b=>{b.snapshot.weather[key]=key==='state'?'showers':.8;},new RegExp('weather '+key+' differs')]),
];
for(const [label,change,reason] of mutations)test('NX14 capture rejects '+label+' for candidate and noise',()=>{
  for(const lane of ['candidate','fresh same-tier noise']){
    const base=shot(),other=shot();change(other);assert.match(conditions(base,other).join('\n'),reason,lane);
    assert.ok(conditions(other,base).length,'reversed '+lane);
  }
});

test('NX14 capture rejects absent captures',()=>{
  assert.deepEqual(conditions(shot(),null),['other missing']);
  assert.deepEqual(conditions(null,shot()),['base missing']);
});

for(const key of ['camera','projection'])test('NX14 '+key+' finite matrices and epsilon boundaries',()=>{
  assert.equal(MATRIX_EPSILON,1e-6);
  const changes=[
    ['missing',b=>{delete b.snapshot[key];},/matrix missing/],
    ['null',b=>{b.snapshot[key]=null;},/matrix missing/],
    ['six values',b=>{b.snapshot[key]=[1,0,0,0,1,0];},/not 16 elements/],
    ['17 values',b=>{b.snapshot[key].push(0);},/not 16 elements/],
    ['NaN',b=>{b.snapshot[key][8]=NaN;},/element\[8\] is not finite/],
    ['infinity',b=>{b.snapshot[key][8]=Infinity;},/element\[8\] is not finite/],
    ['string',b=>{b.snapshot[key][8]='0';},/element\[8\] is not finite/],
    ['above epsilon',b=>{b.snapshot[key][8]=MATRIX_EPSILON*(1+Number.EPSILON);},/element\[8\]/],
  ];
  for(const [label,change,reason] of changes){
    const a=shot(),b=shot();change(b);
    assert.match(conditions(a,b).join('\n'),reason,label);
    assert.match(conditions(b,a).join('\n'),reason,'base '+label);
  }
  for(const delta of [MATRIX_EPSILON/2,MATRIX_EPSILON,-MATRIX_EPSILON]){
    const a=shot(),b=shot();b.snapshot[key][8]=delta;assert.deepEqual(conditions(a,b),[],String(delta));
  }
});

test('NX14 compatibility observation X0aFFUFUFU-1 accepts both missing projections',()=>{
  const a=shot(),b=shot();delete a.snapshot.projection;delete b.snapshot.projection;
  assert.deepEqual(conditions(a,b),[]);
});
test('NX14 capture rejects both missing cameras',()=>{
  const a=shot(),b=shot();delete a.snapshot.camera;delete b.snapshot.camera;
  assert.match(conditions(a,b).join('\n'),/camera differs: base matrix missing/);
});
test('NX14 compatibility observation available support accepts nonempty missing entries',()=>{
  const a=shot(),b=shot();b.snapshot.captureSupport.missing=['surfaceY'];
  assert.deepEqual(conditions(a,b),[]);
});

// Original solid RGB PNG fixtures, encoded using Node only. The real comparator
// decodes them and measures their pixels; no renderer or historic image is used.
function solidPNG(value){
  const width=128,height=96,header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
  const chunk=(name,data)=>{const tag=Buffer.from(name),body=Buffer.concat([tag,data]);let crc=0xffffffff;for(const byte of body){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const out=Buffer.alloc(body.length+8);out.writeUInt32BE(data.length);body.copy(out,4);out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);return out;};
  const pixels=Buffer.alloc(height*(width*3+1),value);for(let y=0;y<height;y++)pixels[y*(width*3+1)]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}

test('NX14 synthetic pixel comparisons preserve raw thresholds and independent same-tier noise',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nx14-capture-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const tiers=[1,3],dirs={base:[],candidate:[],noise:[]};
  for(const tier of tiers)for(const lane of ['base','candidate','noise']){
    const folder=path.join(dir,lane+'-'+tier);fs.mkdirSync(folder);dirs[lane].push(folder);
    const metadata=shot(tier);metadata.boot.REVISION=lane==='candidate'?'186':'160';
    fs.writeFileSync(path.join(folder,'fixture.png'),solidPNG(lane==='candidate'?101:lane==='noise'?99:100));
    fs.writeFileSync(path.join(folder,'boot.json'),JSON.stringify({...metadata.boot,synthetic:true,fixtureBoot:lane+'-'+tier,views:[{...metadata,id:'synthetic',file:'fixture.png',boot:undefined}]}));
  }
  const run=async tag=>compare({...dirs,tiers,times:[21],views:[{id:'synthetic'}],out:path.join(dir,tag+'.json'),crops:path.join(dir,tag+'-crops')});
  const ok=await run('valid');assert.equal(ok.pass,true);assert.equal(ok.measured,2);
  t.diagnostic('synthetic CPU fixtures only: '+JSON.stringify(ok.rows.map(row=>({tier:row.tier,mean:row.mean,p95:row.p95,noise:row.noise}))));
  assert.deepEqual(ok.limits,{mean:1,p95:3,noiseMeanStrictlyLessThan:1});
  for(const row of ok.rows){assert.ok(row.mean<=1&&row.p95<=3);assert.ok(row.noise.mean>0&&row.noise.mean<1);assert.deepEqual(row.masked,{mean:row.mean,p95:row.p95});}
  for(const lane of ['candidate','noise']){
    const file=path.join(dirs[lane][0],'fixture.png'),old=fs.readFileSync(file);
    fs.writeFileSync(file,solidPNG(255));
    const bad=await run(lane+'-colour');assert.equal(bad.pass,false);
    assert.ok(lane==='candidate'?bad.rows[0].mean>1&&bad.rows[0].p95>3:!bad.rows[0].noise.pass);
    fs.writeFileSync(file,old);
  }
  const metadata=path.join(dirs.noise[0],'boot.json'),original=fs.readFileSync(metadata,'utf8'),changed=JSON.parse(original);changed.seed++;
  fs.writeFileSync(metadata,JSON.stringify(changed));const bad=await run('noise-metadata');assert.equal(bad.pass,false);assert.ok(bad.rows[0].conditions.includes('noise: seed differs'));
});
