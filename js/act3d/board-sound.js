// Original procedural wood, drum, bronze and plucked-air cues. No samples.
const overrides=new Map();let sharedContext=null;
export function setCue(id,playFn){if(playFn==null)overrides.delete(id);else if(typeof playFn==='function')overrides.set(id,playFn);else throw new TypeError('cue_function_required');}
export function createBoardSound(audio, {AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext,random=Math.random,schedule=setTimeout,cancel=clearTimeout}={}) {
  let ac=null,dead=false,duckTimer=null;const sources=new Set();
  function unlock(){if(dead)return;try{ac ||= sharedContext ||= AudioContext?new AudioContext():null;void ac?.resume();}catch{}return ac;}
  function stop(){for(const s of sources){try{s.stop();}catch{}}sources.clear();if(duckTimer!=null){cancel(duckTimer);duckTimer=null;audio?.setDucking?.(false,'board-gong');}}
  function play(id,opts={}) {
    if(dead)return;
    const settings=audio?.audioSettings?.()||{muted:false,master:1,sfx:1,music:1},music=id==='music-lose-soft',channel=music?settings.music:settings.sfx;
    if(settings.muted||settings.master<=0||channel<=0)return;
    const gain=(music?1:.5)*settings.master*channel;
    if(id==='sfx-gong-win'){audio?.setDucking?.(true,'board-gong');if(duckTimer!=null)cancel(duckTimer);duckTimer=schedule(()=>{duckTimer=null;audio?.setDucking?.(false,'board-gong');},2500);}
    if(overrides.has(id)){overrides.get(id)({id,gain,...opts});return;}
    if(!unlock())return;void ac.resume();
    const t=ac.currentTime,pitch=opts.pitch??1,variant=opts.variant??Math.floor(random()*3);
    const connect=(source,nodes,end)=>{
      let tail=source;for(const node of nodes){tail.connect(node);tail=node;}tail.connect(ac.destination);
      sources.add(source);source.onended=()=>{sources.delete(source);source.disconnect();for(const node of nodes)node.disconnect();};source.start(end[0]);source.stop(end[1]);
    };
    function tone(freq,dur,amp,delay=0,endFreq=freq,type='sine'){
      const o=ac.createOscillator(),g=ac.createGain(),at=t+delay;o.type=type;o.frequency.setValueAtTime(freq*pitch,at);if(endFreq!==freq)o.frequency.exponentialRampToValueAtTime(endFreq*pitch,at+dur*.8);
      g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(gain*amp,at+.006);g.gain.exponentialRampToValueAtTime(.0001,at+dur);connect(o,[g],[at,at+dur+.01]);
    }
    function noise(dur,amp,filter,freq,q=1,delay=0){
      const length=Math.max(1,Math.ceil(ac.sampleRate*dur)),buffer=ac.createBuffer(1,length,ac.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<length;i++)data[i]=(random()*2-1)*(1-i/length);
      const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),at=t+delay;s.buffer=buffer;f.type=filter;f.frequency.value=freq;f.Q.value=q;
      g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(gain*amp,at+Math.min(.004,dur/4));g.gain.exponentialRampToValueAtTime(.0001,at+dur);connect(s,[f,g],[at,at+dur+.01]);
    }
    function knock(delay=0,amp=1,low=false){const p=.96+random()*.08,base=low?580:1900+variant%3*90;noise(.006,.22*amp,'bandpass',(1800+variant%3*400)*p,6,delay);tone(base*p,.045+.01*(variant%3),.1*amp,delay);tone((low?850:3100)*p,.08,.045*amp,delay);}
    switch(id){
      case 'sfx-chess-clack':knock();break;
      case 'sfx-chess-slide':noise(.15+(variant%2)*.05,.065,'lowpass',1000+(variant%2)*200);break;
      case 'sfx-chess-topple':knock(0,.8,true);knock(.14,Math.pow(10,-8/20)*.8,true);knock(.25,Math.pow(10,-14/20)*.8,true);break;
      case 'sfx-drum-chieu':tone(70,.9,.28,0,52);noise(.12,.1,'lowpass',240);break;
      case 'sfx-gong-win':
        for(const [i,p]of [1,1.47,2.09,2.56,3.18].entries()){tone(180*p,2.5,.11/(1+i*.65));tone(180*p+1.1+i*.3,2.5,.025/(1+i));}
        break;
      case 'sfx-confetti-paper':noise(.06,.055,'highpass',1300);for(let i=0;i<8;i++)noise(.02,.018,'highpass',1700,1,.04+i*.038);break;
      case 'music-lose-soft':for(const [i,f]of [440,392,330,294,262,294].entries()){tone(f,1.1,.035,i*.98);tone(f*2, .7,.008,i*.98);}break;
      case 'draw':case 'sfx-tea':tone(392,.6,.06);tone(523.25,.7,.045,.2);break;
      case 'fold':knock(0,.3,true);noise(.12,.018,'lowpass',700);break;
    }
  }
  return {apiVersion:1,unlock,play,stop,dispose(){stop();dead=true;}};
}
// Test isolation only; production sessions share the same lazy AudioContext.
export function resetSoundContext(){sharedContext=null;}
