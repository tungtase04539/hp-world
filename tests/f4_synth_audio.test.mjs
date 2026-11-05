import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { render as gull } from '../tools/audio/synth_gull.mjs';
import { render as scooter } from '../tools/audio/synth_scooter.mjs';
import { pcmSha256Input, truePeakDb, spectralCentroid, spectrum, normalizeTo, biquad } from '../tools/audio/synth_common.mjs';
import { loudness } from '../tools/audio/measure.mjs';

const SR = 48000;
const digest = samples => createHash('sha256').update(pcmSha256Input(samples)).digest('hex');
const cases = [
  { kind: 'gull', variant: 1, seed: 1201, render: gull },
  { kind: 'gull', variant: 2, seed: 1202, render: gull },
  { kind: 'scooter', variant: 1, seed: 1301, render: scooter },
  { kind: 'scooter', variant: 2, seed: 1302, render: scooter },
];
const results = new Map();
const rms = samples => Math.sqrt(samples.reduce((sum, x) => sum + x*x, 0) / samples.length);
const maxAbs = samples => samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const median = values => {
  const sorted=[...values].sort((a,b) => a-b),mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
};
// Measured from F4 / box base 65a696d, seeds 1301/1302, before this repair.
// Use the same contiguous active interval for both revisions: exclude only the
// authored 240/280 ms edge fades, retaining the entire approach and departure.
const F4_SCOOTER_CREST_DB = Object.freeze({1:18.578392198266883,2:19.14848876192713});
function activeCrestDb(samples) {
  const active=samples.subarray(.24*SR,samples.length-.28*SR);
  return 20*Math.log10(maxAbs(active)/rms(active));
}

function callEnvelope(samples,call) {
  // 4 ms centred RMS every millisecond; 9 ms smoothing rejects the carrier
  // and throat flutter so noise cannot masquerade as distinct phrase shapes.
  const levels=[];
  for(let ms=0;ms<=Math.floor(call.duration*1000);ms++) {
    const center=Math.round((call.start+ms/1000)*SR);
    levels.push(rms(samples.subarray(Math.max(0,center-96),center+96)));
  }
  return levels.map((_,i) => {
    const from=Math.max(0,i-4),to=Math.min(levels.length,i+5);
    return levels.slice(from,to).reduce((a,b) => a+b,0)/(to-from);
  });
}
function alignedEnvelopeCorrelation(a,b) {
  // Remove amplitude and duration differences, then search +/-5/127 of the
  // call for the best lag. Merely moving or shortening a copy must still fail.
  const resample=values => Array.from({length:128},(_,i) => {
    const at=i*(values.length-1)/127,j=Math.floor(at);
    return values[j]+((values[j+1]??values[j])-values[j])*(at-j);
  });
  const x=resample(a),y=resample(b);let best=-1;
  for(let lag=-5;lag<=5;lag++) {
    const count=128-Math.abs(lag),ix=Math.max(0,lag),iy=Math.max(0,-lag);
    const meanX=x.slice(ix,ix+count).reduce((s,v) => s+v,0)/count;
    const meanY=y.slice(iy,iy+count).reduce((s,v) => s+v,0)/count;
    let cross=0,xx=0,yy=0;
    for(let i=0;i<count;i++) {
      const u=x[ix+i]-meanX,v=y[iy+i]-meanY;
      cross+=u*v;xx+=u*u;yy+=v*v;
    }
    best=Math.max(best,cross/Math.sqrt(xx*yy));
  }
  return best;
}

// Ten-millisecond RMS with hysteresis, a 60 ms release dwell, and no metadata input.
function detectCalls(samples) {
  const hop = 480, frames = [];
  for (let i = 0; i < samples.length; i += hop) frames.push(rms(samples.subarray(i,i+hop)));
  const maximum = Math.max(...frames), on = maximum*.24, off = maximum*.14;
  const calls = []; let start = -1, below = 0;
  for (let i = 0; i < frames.length; i++) {
    if (start < 0 && frames[i] > on) { start = i; below = 0; }
    if (start >= 0) {
      below = frames[i] < off ? below+1 : 0;
      if (below >= 6) { calls.push([start*.01, (i-5)*.01]); start = -1; }
    }
  }
  if (start >= 0) calls.push([start*.01, frames.length*.01]);
  return calls;
}

// Autocorrelation uses PCM only. Downsample a 900 Hz low-pass to 6 kHz,
// compare equal-size windows for every candidate lag, refine the best lag.
function firingAt(samples, center) {
  const lp = biquad('lp', 900, .707), first = Math.max(0, Math.round((center-.19)*SR));
  const end = Math.min(samples.length, Math.round((center+.19)*SR)), data = [];
  for (let i = Math.max(0,first-960); i < end; i++) {
    const y = lp(samples[i]); if (i >= first && (i-first)%8 === 0) data.push(y);
  }
  const scores = [], min = Math.floor(6000/75), max = Math.ceil(6000/22);
  const count = data.length-max;
  for (let lag = min-1; lag <= max+1; lag++) {
    let cross = 0, a = 0, b = 0;
    for (let i = 0; i < count; i++) { cross += data[i]*data[i+lag]; a += data[i]**2; b += data[i+lag]**2; }
    scores[lag] = cross/Math.sqrt(a*b);
  }
  // Prefer the shortest clear periodicity over its octave/subharmonic aliases.
  const peaks = [];
  for (let lag = min; lag <= max; lag++) if(scores[lag] > scores[lag-1] && scores[lag] > scores[lag+1]) peaks.push(lag);
  const bestScore = Math.max(...peaks.map(l => scores[l]));
  const best = peaks.find(l => scores[l] >= bestScore-.025 && scores[l] > .35);
  assert.ok(best, `no reliable firing periodicity at ${center}s (correlation ${bestScore})`);
  const shift = .5*(scores[best-1]-scores[best+1])/(scores[best-1]-2*scores[best]+scores[best+1]);
  return 6000/(best+shift);
}
function rpmAt(meta, time) {
  const curve = meta.rpm;
  let j = 1; while (j < curve.length-1 && curve[j].time < time) j++;
  const a = curve[j-1], b = curve[j], u = (time-a.time)/(b.time-a.time);
  return a.rpm+(b.rpm-a.rpm)*u;
}
function octaveLevels(samples) {
  const power = spectrum(samples), result = [];
  for (const center of [100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000]) {
    const low = center/2**(1/6), high = center*2**(1/6); let sum = 0;
    for(let k = Math.ceil(low*2048/SR); k <= Math.floor(high*2048/SR); k++) sum += power[k] || 0;
    result.push(10*Math.log10(Math.max(sum,1e-20)));
  }
  // Remove broadband gain: this is timbral distance, independent of loudness.
  const mean = result.reduce((a,b) => a+b,0)/result.length;
  return result.map(x => x-mean);
}

test('F4 static hygiene: pure synthesis, deterministic entropy, local imports only', () => {
  for (const name of ['common','gull','scooter']) {
    const source = readFileSync(new URL(`../tools/audio/synth_${name}.mjs`, import.meta.url),'utf8');
    assert.doesNotMatch(source, /Math\.random|\bDate\b|\bperformance\b|fetch\s*\(|http|readFile|\.(?:wav|ogg)['"]/, name);
    const synthesis = source.split('// CLI (Node only)')[0];
    assert.doesNotMatch(synthesis, /node:|\bprocess\b|\bdocument\b|\bwindow\b/);
    for (const match of source.matchAll(/\bimport\s+(?:[^;]*?\s+from\s+)?['"]([^'"]+)['"]/g)) {
      assert.ok(['./synth_common.mjs','./measure.mjs'].includes(match[1]), match[1]);
    }
    const cli = source.split('// CLI (Node only)')[1] || '';
    for(const match of cli.matchAll(/import\(['"]([^'"]+)['"]\)/g)) assert.ok(['node:fs','node:path'].includes(match[1]));
    if(name !== 'common') assert.match(cli, /typeof process !== 'undefined'/);
  }
});

for (const entry of cases) test(`F4 ${entry.kind} ${entry.variant}: PCM, edges, spectrum, model, normalization`, t => {
  const {kind,variant,seed,render} = entry, options = {variant,seed,sampleRate:SR};
  const first = render(options), second = render(options), different = render({...options,seed:seed+99});
  const {samples,meta} = first; results.set(`${kind}${variant}`, first);
  assert.ok(samples instanceof Float32Array); assert.equal(meta.sampleRate,SR); assert.equal(meta.channels,1);
  assert.ok(samples.every(Number.isFinite));
  const sha256 = digest(samples);
  assert.equal(sha256,digest(second.samples)); assert.notEqual(sha256,digest(different.samples));
  const duration = samples.length/SR, bounds = kind === 'gull' ? [2.5,6] : [4,8];
  assert.ok(duration >= bounds[0] && duration <= bounds[1], `duration ${duration}`);
  for (const edge of [samples.subarray(0,240),samples.subarray(-240)]) assert.ok(maxAbs(edge) < 10**(-50/20), `edge ${maxAbs(edge)}`);
  for (const edge of [samples.subarray(0,960),samples.subarray(-960)]) {
    let step = 0; for (let i = 1; i < edge.length; i++) step = Math.max(step, Math.abs(edge[i]-edge[i-1]));
    assert.ok(step < .01, `edge step ${step}`);
  }
  const centroid = spectralCentroid(samples,.05,duration-.05), band = kind === 'gull' ? [1200,3500] : [250,1400];
  assert.ok(centroid >= band[0] && centroid <= band[1], `centroid ${centroid}`);
  const diagnostics = {kind,variant,seed,sha256,duration,centroid};
  assert.throws(() => render({...options,sampleRate:44100}));
  assert.throws(() => render({...options,variant:3}));
  if (kind === 'gull') {
    const detected = detectCalls(samples);
    assert.ok(detected.length >= 2 && detected.length <= 5, JSON.stringify(detected));
    assert.equal(detected.length,meta.calls.length,JSON.stringify(detected));
    diagnostics.calls = detected; diagnostics.kee = [];
    for (const call of meta.calls) {
      assert.ok(call.keePeakHz >= 1400 && call.keePeakHz <= 2600);
      assert.ok(call.duration >= .25 && call.duration <= .7);
      let loudest = 0, at = 0;
      for(let i = Math.ceil(call.start*SR); i+2400 < (call.start+call.duration)*SR; i += 240) {
        const level = rms(samples.subarray(i,i+2400)); if(level > loudest) { loudest=level; at=i; }
      }
      const power = spectrum(samples,at/SR,(at+2400)/SR,4096);
      let peak = 0; for(let k = Math.ceil(600*4096/SR); k <= Math.floor(3000*4096/SR); k++) if(power[k] > (power[peak] || 0)) peak=k;
      const f0 = peak*SR/4096;
      assert.ok(f0 >= 1400 && f0 <= 2600, `kee spectral peak ${f0}`);
      assert.ok(Math.abs(f0/call.keePeakHz-1) < .10, `meta ${call.keePeakHz}, PCM ${f0}`);
      diagnostics.kee.push(f0);
    }
    for(let i = 1; i < meta.calls.length; i++) {
      const gap = meta.calls[i].start-meta.calls[i-1].start-meta.calls[i-1].duration;
      assert.ok(gap >= .08 && gap <= .6, `gap ${gap}`);
    }
    assert.ok(duration-meta.calls.at(-1).start-meta.calls.at(-1).duration >= .3);
    assert.ok(meta.reverbWetDb <= -12);
  } else {
    const power=spectrum(samples);let bodyPower=0,tickPower=0;
    for(let k=1;k<power.length;k++){const hz=k*SR/2048;if(hz>=150&&hz<=600)bodyPower+=power[k];if(hz>=1500&&hz<=3000)tickPower+=power[k];}
    diagnostics.tickBandRelativeDb=10*Math.log10(tickPower/bodyPower);
    assert.ok(diagnostics.tickBandRelativeDb <= -15);
    assert.ok(meta.lateralDistanceMetres >= 3 && meta.lateralDistanceMetres <= 6);
    const times = [.10,.15,.20].map(f => f*duration), late = [.80,.85,.90].map(f => f*duration);
    const earlyHz = times.map(at => firingAt(samples,at)), lateHz = late.map(at => firingAt(samples,at));
    const rawRatio = median(earlyHz)/median(lateHz);
    const correctedRatio = median(earlyHz.map((f,i) => f/(rpmAt(meta,times[i])/120))) /
      median(lateHz.map((f,i) => f/(rpmAt(meta,late[i])/120)));
    if(variant === 1) assert.ok(rawRatio > 1.03, `raw Doppler ratio ${rawRatio}`);
    assert.ok(correctedRatio > 1.03, `rpm-corrected Doppler ratio ${correctedRatio}`);
    assert.ok(meta.dopplerApproach > 1 && meta.dopplerRecede < 1);
    let peak = 0, peakTime = 0;
    for(let i=0; i+4800 <= samples.length; i+=480) { const level=rms(samples.subarray(i,i+4800)); if(level>peak){peak=level;peakTime=(i+2400)/SR;} }
    assert.ok(Math.abs(peakTime-meta.closestApproachTime) <= .6, `level peak ${peakTime} vs ${meta.closestApproachTime}`);
    const earlyCentroid = spectralCentroid(samples,0,duration/3), lateCentroid = spectralCentroid(samples,2*duration/3,duration);
    if(variant === 2) assert.ok(lateCentroid > earlyCentroid, `acceleration centroid ${earlyCentroid} -> ${lateCentroid}`);
    diagnostics.doppler = {earlyHz,lateHz,rawRatio,correctedRatio,peakTime,earlyCentroid,lateCentroid};
  }
  // Full-tier means measured from the supplied A21 bundle, before final staging.
  // The build derives these anew and enforces the decoded-file gates.
  const target = kind === 'gull' ? -21.964180860181017 : -21.94083752373444;
  const normalized = normalizeTo(samples,target,-1.5);
  assert.ok(Math.abs(loudness(normalized.samples)-target) <= .1);
  assert.ok(truePeakDb(normalized.samples) <= -1.0);
  assert.equal(normalized.limiterGainReductionDb,0,'these targets require gain only');
  diagnostics.normalized = {target,lufs:loudness(normalized.samples),truePeakDb:truePeakDb(normalized.samples),limiterGainReductionDb:normalized.limiterGainReductionDb};
  t.diagnostic(JSON.stringify(diagnostics));
});

test('F4F gull calls vary in pitch or length and in aligned RMS envelope', t => {
  const medians=[];
  for(const variant of [1,2]) {
    const {samples,meta}=results.get(`gull${variant}`),envelopes=meta.calls.map(c => callEnvelope(samples,c));
    const peakHz=meta.calls.map(call => {
      let loudest=0,at=0;
      for(let i=Math.ceil(call.start*SR);i+2400<(call.start+call.duration)*SR;i+=240) {
        const level=rms(samples.subarray(i,i+2400));if(level>loudest){loudest=level;at=i;}
      }
      const power=spectrum(samples,at/SR,(at+2400)/SR,4096);let peak=0;
      for(let k=Math.ceil(600*4096/SR);k<=Math.floor(3000*4096/SR);k++)if(power[k]>(power[peak]||0))peak=k;
      return peak*SR/4096;
    });
    medians.push(median(peakHz));
    const spread=values => Math.max(...values)/Math.min(...values)-1;
    const peakSpread=spread(peakHz),durationSpread=spread(detectCalls(samples).map(([a,b]) => b-a));
    assert.ok(peakSpread>=.04||durationSpread>=.04,`gull ${variant}: f0 ${peakSpread}, duration ${durationSpread}`);
    const correlations=[];
    for(let i=0;i<envelopes.length;i++)for(let j=i+1;j<envelopes.length;j++) {
      const value=alignedEnvelopeCorrelation(envelopes[i],envelopes[j]);
      assert.ok(value<.98,`gull ${variant} calls ${i}/${j}: envelope correlation ${value}`);
      correlations.push({i,j,value});
    }
    t.diagnostic(JSON.stringify({variant,peakHz,peakSpread,durationSpread,correlations}));
  }
  assert.ok(Math.abs(medians[1]/medians[0]-1)>=.08,`PCM kee median gap ${medians[1]/medians[0]-1}`);
});

test('F4F every gull call has a soft attack of at least 12 ms', t => {
  // Calibrate the PCM envelope observer with two otherwise identical attacks.
  // Its smoothing must not turn a 3 ms click into a passing 12 ms rise.
  const controlRise=attack => {
    const samples=Float32Array.from({length:SR*.15},(_,i) =>
      Math.sin(2*Math.PI*2000*i/SR)*(.5-.5*Math.cos(Math.PI*Math.min(1,i/SR/attack))));
    const env=callEnvelope(samples,{start:0,duration:.12}),peak=Math.max(...env);
    return env.findIndex(x => x>=peak*.9)-env.findIndex(x => x>=peak*.1);
  };
  assert.ok(controlRise(.003)<12);assert.ok(controlRise(.028)>=12);
  for(const variant of [1,2]) {
    const {samples,meta}=results.get(`gull${variant}`),times=[];
    for(const [index,call] of meta.calls.entries()) {
      assert.ok(call.attackSeconds>=.015&&call.attackSeconds<=.030,`attack gate ${call.attackSeconds}`);
      const envelope=callEnvelope(samples,call),peak=Math.max(...envelope);
      const t10=envelope.findIndex(x => x>=peak*.1),t90=envelope.findIndex(x => x>=peak*.9);
      assert.ok(t10>=0&&t90-t10>=12,`gull ${variant} call ${index}: rise ${t90-t10} ms`);
      // Also inspect the first attack itself: a long later swell must not hide
      // a hard initial transient in the full-call 10%-90% measurement.
      const onset=envelope.slice(0,Math.ceil(call.attackSeconds*1000)+1),onsetPeak=Math.max(...onset);
      const onset10=onset.findIndex(x => x>=onsetPeak*.1),onset90=onset.findIndex(x => x>=onsetPeak*.9);
      assert.ok(onset90-onset10>=12,`gull ${variant} call ${index}: onset rise ${onset90-onset10} ms`);
      times.push({call:index,attackMs:call.attackSeconds*1000,riseMs:t90-t10,onsetRiseMs:onset90-onset10});
    }
    t.diagnostic(JSON.stringify({variant,times}));
  }
});

test('F4F scooters reduce active crest by >=4 dB and remain <=12 dB', t => {
  for(const variant of [1,2]) {
    const crestDb=activeCrestDb(results.get(`scooter${variant}`).samples),beforeDb=F4_SCOOTER_CREST_DB[variant];
    assert.ok(crestDb<=beforeDb-4,`scooter ${variant}: ${crestDb} dB vs F4 ${beforeDb} dB`);
    assert.ok(crestDb<=12,`scooter ${variant}: active crest ${crestDb} dB`);
    t.diagnostic(JSON.stringify({variant,beforeDb,crestDb,reductionDb:beforeDb-crestDb}));
  }
});

test('F4 variants have different patterns and >=1.5 dB timbral distance', t => {
  for (const kind of ['gull','scooter']) {
    const a=results.get(`${kind}1`),b=results.get(`${kind}2`);
    assert.ok(a && b); assert.notEqual(digest(a.samples),digest(b.samples));
    const x=octaveLevels(a.samples),y=octaveLevels(b.samples);
    const distance=Math.sqrt(x.reduce((s,v,i) => s+(v-y[i])**2,0)/x.length);
    assert.ok(distance >= 1.5, `${kind} log-spectral distance ${distance}`);
    if(kind === 'gull') {
      const f0Ratio=median(b.meta.calls.map(c => c.keePeakHz))/median(a.meta.calls.map(c => c.keePeakHz));
      assert.ok(Math.abs(f0Ratio-1) >= .08, `kee median ratio ${f0Ratio}`);
      assert.notEqual(a.meta.calls.length,b.meta.calls.length);
    }
    t.diagnostic(`${kind} log-spectral distance ${distance} dB RMS`);
  }
});

test('F4 true peak sees intersample overshoot and limiter handles high crest factor', () => {
  const signal=Float32Array.from({length:48000},(_,i) => .8*Math.sin(2*Math.PI*.25*i+Math.PI/4));
  const tp=truePeakDb(signal);
  const tone=Float32Array.from({length:48000},(_,i) => .2*Math.sin(2*Math.PI*2000*i/SR));
  assert.ok(Math.abs(spectralCentroid(tone)-2000) < 2,'Hann FFT calibration');
  assert.ok(tp > 20*Math.log10(maxAbs(signal))+.5, `intersample peak ${tp}`);
  const transient=Float32Array.from({length:96000},(_,i) => .08*Math.sin(2*Math.PI*440*i/SR));
  transient[48000]=1;
  const limited=normalizeTo(transient,-18,-1.5);
  assert.ok(limited.limiterGainReductionDb > 0);
  assert.ok(Math.abs(loudness(limited.samples)+18) <= .1);
  assert.ok(truePeakDb(limited.samples) <= -1.0);
});
