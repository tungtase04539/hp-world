import { loudness } from './measure.mjs';

export const SAMPLE_RATE = 48000;
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const dbGain = db => 10**(db/20);
export const smoothstep = x => { x=clamp(x,0,1); return x*x*(3-2*x); };

// Integer-only state evolution; the returned number is in [0, 1).
export function rng(seed) {
  let state=seed>>>0;
  return () => {
    state=(state+0x6d2b79f5)>>>0;
    let x=Math.imul(state^(state>>>15),1|state);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}

// Stateful sample processors; coefficients are designed for the supplied rate.
export function onePole(type, hz, sampleRate=SAMPLE_RATE) {
  let low=0;
  const a=1-Math.exp(-2*Math.PI*hz/sampleRate);
  if(!['lp','hp'].includes(type)) throw Error('onePole: lp or hp required');
  return x => { low+=a*(x-low); return type==='lp'?low:x-low; };
}
export function biquad(type, hz, q=.707, gainDb=0, sampleRate=SAMPLE_RATE) {
  const w=2*Math.PI*hz/sampleRate, c=Math.cos(w), s=Math.sin(w), alpha=s/(2*q), a=10**(gainDb/40);
  let b0,b1,b2,a0=1+alpha,a1=-2*c,a2=1-alpha;
  if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;}
  else if(type==='hp'){b0=(1+c)/2;b1=-1-c;b2=b0;}
  else if(type==='bp'){b0=alpha;b1=0;b2=-alpha;}
  else if(type==='peaking'){b0=1+alpha*a;b1=-2*c;b2=1-alpha*a;a0=1+alpha/a;a2=1-alpha/a;}
  else throw Error('biquad: unknown filter');
  b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;
  let x1=0,x2=0,y1=0,y2=0;
  return x => {const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y;};
}
export function filterSamples(samples, processor) {
  return Float32Array.from(samples, x => processor(x));
}

// Breakpoints are [time, amplitude]; cosine segments have zero slope at knots.
export function envelope(points, time) {
  if(time<=points[0][0])return points[0][1];
  for(let i=1;i<points.length;i++)if(time<=points[i][0]){
    const [ta,a]=points[i-1],[tb,b]=points[i];
    return a+(b-a)*(.5-.5*Math.cos(Math.PI*(time-ta)/(tb-ta)));
  }
  return points.at(-1)[1];
}
export function fadeEdges(samples, inMs=25, outMs=25) {
  const attack=Math.min(samples.length,Math.round(inMs*48)),release=Math.min(samples.length,Math.round(outMs*48));
  for(let i=0;i<attack;i++) samples[i]*=.5-.5*Math.cos(Math.PI*i/Math.max(1,attack-1));
  for(let i=0;i<release;i++) samples[samples.length-1-i]*=.5-.5*Math.cos(Math.PI*i/Math.max(1,release-1));
  return samples;
}

// Four damped feedback combs, then two all-pass diffusers. Delays are fixed,
// coprime sample counts, authored here; there is no stored impulse response.
export function reverb(samples, {wetDb=-18, feedback=.70, dampingHz=3400}={}) {
  const delays=[1423,1789,2081,2411], combs=delays.map(n=>new Float64Array(n));
  const positions=new Int32Array(4), damped=new Float64Array(4), alpha=1-Math.exp(-2*Math.PI*dampingHz/SAMPLE_RATE);
  const allpasses=[new Float64Array(173),new Float64Array(419)], pos=[0,0], wet=dbGain(wetDb), out=new Float32Array(samples.length);
  for(let i=0;i<samples.length;i++){
    let sum=0;
    for(let c=0;c<4;c++){
      const delayed=combs[c][positions[c]];
      damped[c]+=alpha*(delayed-damped[c]);
      combs[c][positions[c]]=samples[i]+feedback*damped[c];
      positions[c]=(positions[c]+1)%delays[c];sum+=delayed*.25;
    }
    for(let c=0;c<2;c++){
      const delayed=allpasses[c][pos[c]], y=delayed-.5*sum;
      allpasses[c][pos[c]]=sum+.5*y;pos[c]=(pos[c]+1)%allpasses[c].length;sum=y;
    }
    out[i]=samples[i]+wet*sum;
  }
  return out;
}

// 4x polyphase interpolation, 48 taps per non-integer phase, Blackman taper.
// Unity DC per phase; include original samples and zero extension at both ends.
const TRUE_PEAK_TAPS=48;
const truePeakKernels=[.25,.5,.75].map(phase=>{
  const coefficients=new Float64Array(TRUE_PEAK_TAPS);let sum=0;
  for(let j=0;j<TRUE_PEAK_TAPS;j++){
    const x=j-23-phase, u=x/24;
    const taper=Math.abs(u)<=1 ? .42+.5*Math.cos(Math.PI*u)+.08*Math.cos(2*Math.PI*u) : 0;
    coefficients[j]=(Math.abs(x)<1e-12?1:Math.sin(Math.PI*x)/(Math.PI*x))*taper;sum+=coefficients[j];
  }
  return coefficients.map(x=>x/sum);
});
export function truePeakDb(samples) {
  let peak=0;
  for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));
  for(let i=-24;i<samples.length+24;i++){
    for(const kernel of truePeakKernels){
      let value=0;
      const start=Math.max(0,23-i),end=Math.min(TRUE_PEAK_TAPS,samples.length+23-i);
      for(let j=start;j<end;j++)value+=samples[i+j-23]*kernel[j];
      peak=Math.max(peak,Math.abs(value));
    }
  }
  return 20*Math.log10(peak||1e-15);
}

// In-place radix-two complex FFT, derived from the butterfly recurrence.
export function fft(real, imag) {
  const n=real.length;
  if(n<2 || (n&(n-1)) || imag.length!==n)throw Error('FFT length must be a power of two');
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
    if(i<j){[real[i],real[j]]=[real[j],real[i]];[imag[i],imag[j]]=[imag[j],imag[i]];}
  }
  for(let size=2;size<=n;size*=2){
    const half=size/2, angle=-2*Math.PI/size, stepR=Math.cos(angle),stepI=Math.sin(angle);
    for(let start=0;start<n;start+=size){
      let wr=1,wi=0;
      for(let j=0;j<half;j++){
        const a=start+j,b=a+half,tr=wr*real[b]-wi*imag[b],ti=wr*imag[b]+wi*real[b];
        real[b]=real[a]-tr;imag[b]=imag[a]-ti;real[a]+=tr;imag[a]+=ti;
        const next=wr*stepR-wi*stepI;wi=wr*stepI+wi*stepR;wr=next;
      }
    }
  }
}

// Summed Hann-frame powers (50% overlap); centroid of this sum is exactly the
// energy-weighted mean of frame centroids. Short intervals are zero-padded.
export function spectrum(samples, from=0, to=samples.length/SAMPLE_RATE, size=2048) {
  const first=clamp(Math.floor(from*SAMPLE_RATE),0,samples.length),end=clamp(Math.floor(to*SAMPLE_RATE),first,samples.length);
  const count=Math.min(size,end-first), power=new Float64Array(size/2+1);
  if(count<2)return power;
  const taper=Float64Array.from({length:count},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(count-1)));
  const real=new Float64Array(size),imag=new Float64Array(size);
  for(let at=first;at+count<=end;at+=size/2){
    real.fill(0);imag.fill(0);
    for(let i=0;i<count;i++)real[i]=samples[at+i]*taper[i];
    fft(real,imag);
    for(let k=1;k<power.length;k++)power[k]+=real[k]**2+imag[k]**2;
  }
  return power;
}
export function spectralCentroid(samples, from=0, to=samples.length/SAMPLE_RATE) {
  const power=spectrum(samples,from,to);let weighted=0,total=0;
  for(let k=1;k<power.length;k++){weighted+=k*SAMPLE_RATE/2048*power[k];total+=power[k];}
  return total?weighted/total:0;
}

// Offline lookahead limiter: a forward/backward exponential gain envelope
// anticipates peaks with a 5 ms attack constant and a 45 ms recovery constant,
// with a 1 dB soft knee.
// The sinc/sample-peak ratio supplies conservative intersample headroom.
function limit(samples, ceilingDb) {
  let samplePeak=0;for(const x of samples)samplePeak=Math.max(samplePeak,Math.abs(x));
  const intersample=Math.max(0,truePeakDb(samples)-20*Math.log10(samplePeak||1e-15));
  const ceiling=dbGain(ceilingDb-intersample-.03), reduction=new Float64Array(samples.length);
  const knee=1;
  for(let i=0;i<samples.length;i++){
    const over=20*Math.log10(Math.max(Math.abs(samples[i])/ceiling,1e-15));
    reduction[i]=over<=-knee/2?0:over>=knee/2?over:(over+knee/2)**2/(2*knee);
  }
  const release=Math.exp(-1/(.045*SAMPLE_RATE)),attack=Math.exp(-1/(.005*SAMPLE_RATE));
  for(let i=1;i<reduction.length;i++)reduction[i]=Math.max(reduction[i],reduction[i-1]*release);
  for(let i=reduction.length-2;i>=0;i--)reduction[i]=Math.max(reduction[i],reduction[i+1]*attack);
  for(let i=0;i<samples.length;i++)samples[i]*=dbGain(-reduction[i]);
  return reduction;
}
export function normalizeTo(input, targetLufs, maxTruePeakDb=-1.5) {
  if(!Number.isFinite(targetLufs)||!Number.isFinite(maxTruePeakDb))throw Error('Finite loudness and ceiling required');
  const initial=loudness(input);if(initial===null)throw Error('Cannot normalize silence');
  const samples=input.slice(),cumulativeReduction=new Float64Array(input.length);
  let gainDb=targetLufs-initial,limiterGainReductionDb=0,limiterPasses=0;
  for(let i=0;i<samples.length;i++)samples[i]*=dbGain(gainDb);
  for(let pass=0;pass<12;pass++){
    if(truePeakDb(samples)>maxTruePeakDb){
      const reduction=limit(samples,maxTruePeakDb);limiterPasses++;
      for(let i=0;i<samples.length;i++){cumulativeReduction[i]+=reduction[i];limiterGainReductionDb=Math.max(limiterGainReductionDb,cumulativeReduction[i]);}
    }
    const error=targetLufs-loudness(samples),peak=truePeakDb(samples);
    if(Math.abs(error)<=.035 && peak<=maxTruePeakDb+.001)break;
    for(let i=0;i<samples.length;i++)samples[i]*=dbGain(error);gainDb+=error;
  }
  const achievedLufs=loudness(samples),peak=truePeakDb(samples);
  if(Math.abs(achievedLufs-targetLufs)>.1||peak>maxTruePeakDb+.01)throw Error('Target loudness and true-peak ceiling cannot be met');
  return {samples,targetLufs,lufs:achievedLufs,truePeakDb:peak,gainDb,limiterGainReductionDb,limiterPasses};
}

// Explicit endianness, independent of host architecture.
export function pcmSha256Input(samples) {
  const bytes=new Uint8Array(samples.length*4),view=new DataView(bytes.buffer);
  for(let i=0;i<samples.length;i++)view.setFloat32(i*4,samples[i],true);
  return bytes;
}

// Four-point cubic interpolation for continuously changing propagation delay.
export function cubicAt(samples, index) {
  const i=Math.floor(index),u=index-i;
  const a=samples[i-1]||0,b=samples[i]||0,c=samples[i+1]||0,d=samples[i+2]||0;
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
}
