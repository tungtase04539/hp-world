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
const median = values => [...values].sort((a,b) => a-b)[Math.floor(values.length/2)];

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
