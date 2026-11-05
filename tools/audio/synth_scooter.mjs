import { rng, biquad, onePole, cubicAt, fadeEdges, smoothstep, clamp } from './synth_common.mjs';
import { wavMono } from './measure.mjs';

export const SEEDS = Object.freeze({1:1301,2:1302});

// One combustion each two crank revolutions: an asymmetric pressure pulse,
// damped exhaust body and quiet valve ticks, never a continuously swept saw.
export function render({variant=1,seed=SEEDS[variant],sampleRate=48000}={}) {
  if(sampleRate!==48000 || ![1,2].includes(variant) || !Number.isInteger(seed))throw Error('Scooter requires variant 1/2, integer seed, 48000 Hz');
  const random=rng(seed),duration=variant===1?6.4:7.2,closest=duration*.49,lateral=variant===1?4.3:4.8;
  const speedAt=t=>variant===1?9.7:7.7+3.5*smoothstep((t-.7)/5.7);
  const rpmAt=t=>variant===1?5010+65*Math.sin(2*Math.PI*.43*t)+25*Math.sin(2*Math.PI*1.07*t):
    3030+3970*smoothstep((t-.75)/5.05)+35*Math.sin(2*Math.PI*.6*t);
  const loadAt=t=>variant===1?.56+.025*Math.sin(2*Math.PI*.71*t):.26+.68*smoothstep((t-.65)/4.9);
  // Integrate speed along the line, then translate so x(closest) = 0.
  const length=Math.round(duration*sampleRate),travel=new Float64Array(length);
  for(let i=1;i<length;i++)travel[i]=travel[i-1]+speedAt((i-.5)/sampleRate)/sampleRate;
  const origin=travel[Math.round(closest*sampleRate)];
  const xAt=t=>{
    const i=clamp(t*sampleRate,0,length-1),lo=Math.floor(i),hi=Math.min(length-1,lo+1);
    return travel[lo]+(travel[hi]-travel[lo])*(i-lo)-origin;
  };
  // Arrival time t = emission u + distance(u)/c; solve u with four iterations.
  // This is a time-varying fractional delay. Derivative gives c/(c+radialSpeed).
  const emissionAt=t=>{
    let u=t;
    for(let j=0;j<4;j++)u=t-Math.hypot(xAt(u),lateral)/343;
    return u;
  };
  const dopplerAt=t=>{
    const u=emissionAt(t),x=xAt(u),r=Math.hypot(x,lateral);
    return 343/(343+speedAt(u)*x/r);
  };
  const padSeconds=.16,pad=Math.ceil(padSeconds*sampleRate),source=new Float32Array(length+pad+4);
  const exhaust1=biquad('peaking',variant===1?205:240,1.25,8),exhaust2=biquad('peaking',variant===1?365:430,1.6,6);
  const bodyLP=onePole('lp',850),dc=biquad('hp',110,.707);
  const loadBody=biquad('bp',variant===1?440:555,.95);
  const tickBand=biquad('bp',2220,.85),roadHP=biquad('hp',650,.7),roadLP=biquad('lp',2600,.7);
  let nextFire=0,age=1,cycleAmplitude=1,cycleJitter=1,burstNoise=0,cycleDamping=1,cycleSeconds=.024;
  const smoothNoise=onePole('lp',2400),bodyDC=biquad('hp',20,.707);
  const bodySoftClip=variant===1?.32:.20;
  for(let i=0;i<source.length;i++){
    const t=i/sampleRate-padSeconds,rpm=rpmAt(t),load=loadAt(t);
    if(i>=nextFire){
      age=0;cycleJitter=1+(random()*2-1)*.02;cycleAmplitude=.94+.12*random();
      cycleDamping=.9+.2*random();
      const cycleSamples=Math.ceil(sampleRate/(rpm/120)*cycleJitter);
      cycleSeconds=cycleSamples/sampleRate;nextFire=i+cycleSamples;
    }
    // Broader combustion and its damped exhaust ring overlap the body between
    // firings. Each burst draws its own +/-10% decay, independently of jitter.
    const pulse=(1-Math.exp(-age/.0006))*Math.exp(-age/((.006-.001*load)*cycleDamping));
    burstNoise=smoothNoise(random()*2-1);
    const combustion=cycleAmplitude*(pulse*(1+.17*burstNoise)+.18*Math.sin(2*Math.PI*180*age)*Math.exp(-age/(.009*cycleDamping)));
    const body=exhaust2(exhaust1(dc(combustion)));
    const dull=bodyLP(body),brightMix=variant===1?.30:.10+.68*load;
    const shaped=.72*dull+(body-dull)*brightMix+loadBody(body)*(variant===1?6:.8+12*load**2);
    // Firing and crank partials sit below the exhaust modes. Phase completes
    // a whole cycle at each firing, so the low body has no reset discontinuity.
    const phase=2*Math.PI*age/cycleSeconds;
    const lowBody=.06*Math.sin(phase)+.04*Math.sin(2*phase+.35);
    const roundedBody=bodySoftClip*Math.tanh((shaped+lowBody)/bodySoftClip);
    // Valve band RMS is checked independently in the build diagnostics;
    // it remains at least 15 dB below the engine body after soft clipping.
    const tick=.025*tickBand((random()*2-1)*Math.exp(-age/.0014));
    const road=roadLP(roadHP(random()*2-1))*.013*(speedAt(t)/9.7)**1.4;
    source[i]=(.29+.19*load)*bodyDC(roundedBody)+tick+road;
    age+=1/sampleRate;
  }
  const samples=new Float32Array(length);let airState=0;
  for(let i=0;i<length;i++){
    const t=i/sampleRate,u=emissionAt(t),distance=Math.hypot(xAt(u),lateral);
    const signal=cubicAt(source,(u+padSeconds)*sampleRate);
    const airHz=8500/(1+distance/24),coefficient=1-Math.exp(-2*Math.PI*airHz/sampleRate);
    airState+=coefficient*(signal-airState);
    const attenuation=Math.max(.035,lateral/Math.max(lateral,distance)); // 1/r, near cap and faint far floor
    samples[i]=.8*airState*attenuation;
  }
  fadeEdges(samples,240,280);
  const rpm=[],speed=[],load=[];
  for(let i=0;i<=72;i++){
    const time=duration*i/72,u=emissionAt(time);
    rpm.push({time,rpm:rpmAt(u)});speed.push({time,kph:3.6*speedAt(u)});load.push({time,load:loadAt(u)});
  }
  return {samples,meta:{kind:'scooter',variant,seed,sampleRate,channels:1,duration,
    rpm,speed,load,lateralDistanceMetres:lateral,closestApproachTime:closest+lateral/343,
    dopplerApproach:dopplerAt(duration*.15),dopplerRecede:dopplerAt(duration*.85),
    dopplerRatio:dopplerAt(duration*.15)/dopplerAt(duration*.85),
    speedOfSound:343,cycleJitterPercent:2,firingDivisor:120,tickGain:.025,
    burstDampingPercent:10,pressureAttackSeconds:.0006,pressureDecaySeconds:[.005,.006],
    lowBodyFiringMultiples:[1,2],lowBodyGains:[.06,.04],bodySoftClip,
    combustionHighpassHz:110,postClipHighpassHz:20,
    exhaustModesHz:variant===1?[205,365,440]:[240,430,555],
    levelFloor:.035,dryGain:.8,airLowpassHzAtDistanceZero:8500,airDistanceScaleMetres:24,
    model:'110–125 cc four-stroke; combustion pulses, load, road noise; cubic fractional propagation delay',
    rpmTimeAxis:'receiver time, rpm at retarded emission time (before Doppler)',
    sourcePadSeconds:padSeconds,passDirection:'approach then recede'}};
}

// CLI (Node only)
if (typeof process !== 'undefined' && process.argv[1]?.replaceAll('\\','/').endsWith('/synth_scooter.mjs')) {
  const fs=await import('node:fs'),path=await import('node:path');
  const args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
  const variant=Number(arg('--variant',1)),seed=Number(arg('--seed',SEEDS[variant])),output=arg('--wav');
  if(!output)throw Error('Specify --wav with an evidence output path');
  const rendered=render({variant,seed,sampleRate:48000});
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,wavMono(rendered.samples));
  console.log(JSON.stringify(rendered.meta));
}
