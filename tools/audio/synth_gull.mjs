import { rng, envelope, biquad, onePole, reverb, fadeEdges, smoothstep } from './synth_common.mjs';
import { wavMono } from './measure.mjs';

export const SEEDS = Object.freeze({1:1201,2:1202});

// An original irregular kee-ow phrase. The throat is a harmonic FM excitation
// with slowly wandering pressure, rapid roughness and a brief breathy attack.
export function render({variant=1,seed=SEEDS[variant],sampleRate=48000}={}) {
  if(sampleRate!==48000 || ![1,2].includes(variant) || !Number.isInteger(seed))throw Error('Gull requires variant 1/2, integer seed, 48000 Hz');
  const random=rng(seed), count=variant===1?3:4, calls=[];
  const softerCall=Math.floor(random()*count);
  let next=.13;
  for(let j=0;j<count;j++){
    const duration=((variant===1?.55:.47)+random()*.10)*(j===softerCall?.80:1);
    const keePeakHz=(variant===1?1900:2300)*(1+(random()*2-1)*.08);
    const owHz=(variant===1?970:1090)+random()*150;
    calls.push({start:next,duration,keePeakHz,owHz,riseSeconds:duration*.245*(.8+random()*.4),
      fallSeconds:duration*.57*(.8+random()*.4),attackSeconds:.026+random()*.004,
      amplitude:(.80+random()*.20)*(j===softerCall?.76:1),softer:j===softerCall,
      shoulderPosition:.32+random()*.16,shoulderLevel:.48+random()*.46,
      owPosition:.66+random()*.18,owLevel:.20+random()*.36,
      vibratoHz:6.8+random()*2.3,roughnessHz:71+random()*24,
      fmIndex:.23+random()*.23,fmRoughness:.016+random()*.027,
      raspDepth:.14+random()*.16,pressureNoiseLevel:.028+random()*.035,
      onsetNoiseLevel:.05,harmonics:6});
    next+=duration+.23+random()*.28;
  }
  const tailSeconds=.38,duration=Math.max(2.65,calls.at(-1).start+calls.at(-1).duration+tailSeconds);
  const dry=new Float32Array(Math.ceil(duration*sampleRate));
  for(const call of calls){
    const length=Math.round(call.duration*sampleRate),start=Math.round(call.start*sampleRate);
    const throat=biquad('bp',variant===1?2050:2430,.75),breath=biquad('bp',2800,.8), jitter=onePole('lp',105);
    let phase=0, pressure=0;
    for(let i=0;i<length;i++){
      const t=i/sampleRate,u=t/call.duration, rise=call.riseSeconds/call.duration;
      const fallStart=1-call.fallSeconds/call.duration;
      let fundamental;
      if(u<rise)fundamental=call.keePeakHz*(.77+.23*smoothstep(u/rise));
      else if(u<fallStart)fundamental=call.keePeakHz*(1-.012*(u-rise)/(fallStart-rise));
      else fundamental=call.keePeakHz*.988+(call.owHz-call.keePeakHz*.988)*smoothstep((u-fallStart)/(1-fallStart));
      pressure+=.003*((random()*2-1)-pressure);
      const rough=jitter(random()*2-1), vibrato=.005*Math.sin(2*Math.PI*call.vibratoHz*t);
      const f0=fundamental*(1+vibrato+.045*rough+.014*pressure);
      phase+=2*Math.PI*f0/sampleRate;
      const fm=call.fmIndex*Math.sin(phase)+call.fmRoughness*Math.sin(2*Math.PI*call.roughnessHz*t);
      let harmonic=0;
      for(let h=1;h<=call.harmonics;h++)harmonic+=Math.sin(h*phase+fm)/(h===1?1:h**1.85);
      const formant=.72*harmonic+.28*throat(harmonic);
      // The attack gates both voice and breath; independently drawn shoulders
      // and ow releases keep aligned calls from sharing an amplitude template.
      const attack=.5-.5*Math.cos(Math.PI*Math.min(1,t/call.attackSeconds));
      const amplitude=attack*envelope([[0,.22],[rise*.86,1],
        [call.shoulderPosition,call.shoulderLevel],[call.owPosition,call.owLevel],[1,0]],u);
      const rasp=(call.raspDepth*Math.sin(2*Math.PI*call.roughnessHz*t+1.8*pressure)+.10*rough);
      const noise=breath(random()*2-1)*(call.onsetNoiseLevel*Math.exp(-t/.026)+call.pressureNoiseLevel*(1-u));
      dry[start+i]+=.52*call.amplitude*amplitude*((1+rasp)*formant+noise);
    }
  }
  const distanceLowpassHz=variant===1?4700:5200,lowpass=biquad('lp',distanceLowpassHz,.707),highpass=biquad('hp',650,.65);
  for(let i=0;i<dry.length;i++)dry[i]=lowpass(highpass(dry[i]));
  const reverbWetDb=-14.5;
  // Longer damping keeps a quiet, short last call's 0.3 s tail above the
  // delivery floor without raising the reverb send or flattening its envelope.
  const samples=reverb(dry,{wetDb:reverbWetDb,feedback:.90,dampingHz:4400});
  fadeEdges(samples,30,35);
  return {samples,meta:{kind:'gull',variant,seed,sampleRate,channels:1,duration:samples.length/sampleRate,
    calls,tailSeconds,distanceMetres:variant===1?42:32,distanceLowpassHz,reverbWetDb,
    reverbFeedback:.90,model:'harmonic FM kee-ow; six harmonics; seeded throat and onset noise'}};
}

// CLI (Node only)
if (typeof process !== 'undefined' && process.argv[1]?.replaceAll('\\','/').endsWith('/synth_gull.mjs')) {
  const fs=await import('node:fs'),path=await import('node:path');
  const args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
  const variant=Number(arg('--variant',1)),seed=Number(arg('--seed',SEEDS[variant])),output=arg('--wav');
  if(!output)throw Error('Specify --wav with an evidence output path');
  const rendered=render({variant,seed,sampleRate:48000});
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,wavMono(rendered.samples));
  console.log(JSON.stringify(rendered.meta));
}
