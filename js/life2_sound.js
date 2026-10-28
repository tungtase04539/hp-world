import {audioSettings} from './audio.js';

// Small procedural cues use the game's persisted master/SFX/mute settings.
export function createHobbySound(){
 let context;
 return {play(kind){
  const settings=audioSettings();if(settings.muted||settings.master<=0||settings.sfx<=0)return;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   context||=new Audio();void context.resume();const t=context.currentTime;
   const notes={bite:[740,980],hook:[420,660],catch:[520,780,1040],stamp:[180,90]}[kind]||[440];
   notes.forEach((frequency,i)=>{const o=context.createOscillator(),gain=context.createGain(),at=t+i*.065;o.type=kind==='stamp'?'triangle':'sine';o.frequency.setValueAtTime(frequency,at);gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.065*settings.master*settings.sfx,at+.008);gain.gain.exponentialRampToValueAtTime(.0001,at+.12);o.connect(gain).connect(context.destination);o.start(at);o.stop(at+.14);o.onended=()=>{o.disconnect();gain.disconnect();};});
  }catch{}
 },destroy(){void context?.close();context=null;}};
}
