import {audioSettings} from '../audio.js';

// Durations in seconds, transcribed from the approved procedural cue sheet.
export const HOBBY_CUES=Object.freeze({
  'sfx-reel-click':Object.freeze({length:.4,loop:true}),
  'sfx-line-tension':Object.freeze({length:1,loop:true}),
  'sfx-bite-plop':Object.freeze({length:.3,loop:false}),
  'sfx-splash-catch':Object.freeze({length:.6,loop:false}),
  'sfx-line-snap':Object.freeze({length:.3,loop:false}),
  'sfx-kite-flap':Object.freeze({length:2,loop:true}),
  'sfx-kite-flute':Object.freeze({length:4,loop:true}),
  'sfx-line-payout':Object.freeze({length:.5,loop:true}),
});
export const FLUTE_MIN_ALTITUDE=10;
export const FLUTE_KITE_IDS=Object.freeze([]);
export const TENSION_LOOP_MIN=.8;
export const KITE_WIND_MAX=15;
export function isFluteKite(id){return FLUTE_KITE_IDS.includes(id);}

const INITIAL_SEED=0x4e583232,instances=new Set();
let seed=INITIAL_SEED,context=null,buffers=null;
function random(){
  seed=(seed+0x6d2b79f5)>>>0;
  let n=seed;
  n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);
  return ((n^n>>>14)>>>0)/4294967296;
}
function ignore(){}
function closeContext(){
  const old=context;context=null;buffers=null;
  try{old?.close()?.catch(ignore);}catch{}
}
function makeBuffer(ctx,length,kind){
  const buffer=ctx.createBuffer(1,Math.round(ctx.sampleRate*length),ctx.sampleRate),data=buffer.getChannelData(0);
  let low=0;
  for(let i=0;i<data.length;i++){
    const t=i/ctx.sampleRate,n=random()*2-1;
    low+=.18*(n-low);
    if(kind==='reel'){
      const phase=t%.05;
      data[i]=(n*.65+Math.sin(phase*8200)*.35)*Math.exp(-phase*950);
    }else if(kind==='flap')data[i]=low*(.35+.65*Math.pow(Math.sin(Math.PI*t*7),2));
    else if(kind==='payout')data[i]=low*.7+Math.sin(2*Math.PI*t*140)*.15;
    else data[i]=low;
  }
  return buffer;
}
function sharedContext(Audio){
  if(!context){
    if(!Audio)return null;
    try{
      context=new Audio();
      buffers={noise:makeBuffer(context,1,'noise'),reel:makeBuffer(context,.4,'reel'),
        flap:makeBuffer(context,2,'flap'),payout:makeBuffer(context,.5,'payout')};
    }catch{closeContext();return null;}
  }
  if(context.state!=='running'){try{context.resume()?.catch(ignore);}catch{}}
  return context;
}
function nonnegative(value){return Number.isFinite(value)?Math.max(0,value):0;}
function loopState(){return {gain:0,rate:0,pitch:0,output:null,source:null,second:null};}

export function __resetHobbySfxForTests(){
  for(const instance of instances)instance.destroy();
  seed=INITIAL_SEED;
}

export function createHobbySfx({AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext,
  settings=audioSettings,doc=globalThis.document}={}){
  const reel=loopState(),tension=loopState(),flap=loopState(),flute=loopState(),payout=loopState();
  const loops={'sfx-reel-click':reel,'sfx-line-tension':tension,'sfx-kite-flap':flap,
    'sfx-kite-flute':flute,'sfx-line-payout':payout};
  const nodes=new Set(),sources=new Set(),oneShots=[];
  let dead=false,ready=false,fishActive=false,fishRate=0,fishTension=0;
  let kiteActive=false,kiteWind=0,kiteAltitude=0,kitePayout=0,kiteFlute=false;

  function volume(){
    if(dead||doc?.hidden)return 0;
    const value=settings();
    return value.muted?0:nonnegative(value.master)*nonnegative(value.sfx);
  }
  function node(kind){const n=context[kind]();nodes.add(n);return n;}
  function output(){const n=node('createGain');n.gain.setValueAtTime(0,context.currentTime);n.connect(context.destination);return n;}
  function loopBuffer(loop,buffer){
    loop.output=output();loop.source=node('createBufferSource');loop.source.buffer=buffer;
    loop.source.loop=true;loop.source.connect(loop.output);sources.add(loop.source);loop.source.start();
  }
  function loopTone(loop,second=false){
    loop.output=output();loop.source=node('createOscillator');loop.source.type='sine';
    loop.source.frequency.setValueAtTime(second?180:190,context.currentTime);
    loop.source.connect(loop.output);sources.add(loop.source);loop.source.start();
    if(second){loop.second=node('createOscillator');loop.second.type='sine';loop.second.frequency.setValueAtTime(270,context.currentTime);loop.second.connect(loop.output);sources.add(loop.second);loop.second.start();}
  }
  function ensureLoops(){
    if(!sharedContext(AudioContext))return false;
    if(ready)return true;
    // The graph and shared seeded buffers are built once, on first audible use.
    loopBuffer(reel,buffers.reel);loopTone(tension);loopBuffer(flap,buffers.flap);
    loopTone(flute,true);loopBuffer(payout,buffers.payout);ready=true;
    return true;
  }
  function steer(loop,gain,rate,pitch,speed=1){
    loop.gain=gain;loop.rate=rate;loop.pitch=pitch;
    if(!loop.output)return;
    const t=context.currentTime;
    loop.output.gain.setTargetAtTime(gain,t,.035);
    if(loop.source.buffer)loop.source.playbackRate.setTargetAtTime(speed,t,.04);
    else loop.source.frequency.setTargetAtTime(pitch,t,.06);
    if(loop.second)loop.second.frequency.setTargetAtTime(pitch*1.5,t,.06);
  }
  function silence(loop){
    loop.gain=0;loop.rate=0;
    if(loop.output){const t=context.currentTime;loop.output.gain.cancelScheduledValues(t);loop.output.gain.setValueAtTime(0,t);}
  }
  function silenceAll(){silence(reel);silence(tension);silence(flap);silence(flute);silence(payout);}
  function updateFish(){
    const level=volume();
    if(!level){silenceAll();return;}
    const rate=fishActive?nonnegative(fishRate):0;
    const pressure=fishActive?Math.max(0,Math.min(1,(fishTension-TENSION_LOOP_MIN)/(1-TENSION_LOOP_MIN))):0;
    if((rate>0||pressure>0)&&!ensureLoops())return;
    steer(reel,.045*rate/1.25*level,20*rate/1.25,0,rate/1.25);
    steer(tension,.05*pressure*level,0,190+150*pressure);
  }
  function updateKite(){
    const level=volume();
    if(!level){silenceAll();return;}
    const wind=kiteActive?Math.min(KITE_WIND_MAX,nonnegative(kiteWind)):0;
    const rate=kiteActive?nonnegative(kitePayout):0;
    const drone=kiteFlute&&kiteAltitude>=FLUTE_MIN_ALTITUDE?wind:0;
    if((wind>0||rate>0)&&!ensureLoops())return;
    steer(flap,.075*wind/KITE_WIND_MAX*level,wind/KITE_WIND_MAX,0,.45+.55*wind/KITE_WIND_MAX);
    steer(flute,.04*drone/KITE_WIND_MAX*level,0,180+16*wind);
    steer(payout,.022*rate*level,rate,0,.65+.35*rate);
  }
  // Warm control updates only change scalars and existing AudioParams.
  function setFish(active,reelRate,lineTension){if(dead)return;fishActive=active;fishRate=reelRate;fishTension=lineTension;updateFish();}
  function setKite(active,windMs,altitude,payoutRate,hasFlute){
    if(dead)return;
    kiteActive=active;kiteWind=windMs;kiteAltitude=altitude;kitePayout=payoutRate;kiteFlute=hasFlute;updateKite();
  }
  function stopLoops(){if(dead)return;fishActive=false;kiteActive=false;silenceAll();}
  function visibility(){if(doc.hidden)stopLoops();}
  function settingsChanged(){updateFish();updateKite();}

  function envelope(gain,at,length,peak){
    gain.setValueAtTime(0,at);gain.linearRampToValueAtTime(peak,at+.006);
    gain.setTargetAtTime(0,at+.006,(length-.006)/7);gain.setValueAtTime(0,at+length);
  }
  function finish(source,gain,filter,at,length){
    sources.add(source);
    source.onended=()=>{
      source.disconnect();gain.disconnect();filter?.disconnect();
      sources.delete(source);nodes.delete(source);nodes.delete(gain);if(filter)nodes.delete(filter);
    };
    source.start(at);source.stop(at+length);
  }
  function tone(at,length,frequency,peak,type='sine',drop=0){
    const oscillator=node('createOscillator'),gain=output();oscillator.type=type;
    oscillator.frequency.setValueAtTime(frequency,at);
    if(drop)oscillator.frequency.exponentialRampToValueAtTime(drop,at+length*.8);
    envelope(gain.gain,at,length,peak);oscillator.connect(gain);finish(oscillator,gain,null,at,length);
  }
  function noise(at,length,peak,frequency,buffer=buffers.noise){
    const source=node('createBufferSource'),filter=node('createBiquadFilter'),gain=output();
    source.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(frequency,at);filter.Q.setValueAtTime(.7,at);
    envelope(gain.gain,at,length,peak);source.connect(filter);filter.connect(gain);finish(source,gain,filter,at,length);
  }
  function play(id){
    if(id!=='sfx-bite-plop'&&id!=='sfx-splash-catch'&&id!=='sfx-line-snap'&&id!=='strike'&&id!=='stamp')return;
    const level=volume();if(!level||!sharedContext(AudioContext))return;
    const at=context.currentTime,variant=id==='sfx-bite-plop'||id==='sfx-splash-catch'?Math.floor(random()*2):0;
    const pitch=variant?1.045:.965;
    let length=.3,peak=.135;
    if(id==='sfx-bite-plop'){
      tone(at,.3,620*pitch,.09*level,'sine',125*pitch);noise(at,.18,.045*level,1300*pitch);
    }else if(id==='sfx-splash-catch'){
      length=.6;peak=.21;noise(at,.6,.09*level,1800*pitch);
      for(let i=0;i<3;i++)tone(at+.08+i*.17,.17,(160+i*35)*pitch,.04*level,'sine',70);
    }else if(id==='sfx-line-snap'){
      peak=.047;tone(at,.025,1250,.022*level,'triangle',450);noise(at,.3,.025*level,2200);
    }else if(id==='strike'){
      length=.12;peak=.055;noise(at,.12,.055*level,1800,buffers.reel);
    }else{
      length=.205;peak=.065;tone(at,.14,180,.065*level,'triangle');tone(at+.065,.14,90,.065*level,'triangle');
    }
    // Bounded diagnostics; no event log grows with a long play session.
    if(oneShots.length===32)oneShots.shift();
    oneShots.push({id,variant,length,peak:peak*level});
  }
  function destroy(){
    if(dead)return;stopLoops();dead=true;
    doc?.removeEventListener?.('visibilitychange',visibility);
    globalThis.removeEventListener?.('hp-audio-settings',settingsChanged);
    for(const source of sources){try{source.stop();}catch{}source.onended=null;}
    for(const n of nodes)n.disconnect();sources.clear();nodes.clear();
    instances.delete(api);if(instances.size===0)closeContext();
  }
  function stats(){
    const values={};
    for(const id in loops){const loop=loops[id];values[id]={gain:loop.gain,rate:loop.rate,pitch:loop.pitch};}
    return {contexts:context?1:0,loops:values,oneShots:oneShots.map(shot=>({...shot}))};
  }
  const api={play,setFish,setKite,stopLoops,destroy,stats};instances.add(api);
  doc?.addEventListener?.('visibilitychange',visibility);
  globalThis.addEventListener?.('hp-audio-settings',settingsChanged);
  return api;
}
