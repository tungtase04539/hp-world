// Reuse approved clips; each classroom owns and stops its short media players.
import AUDIO from '../../../content/audio/manifest.json' with {type:'json'};
import {audioSettings} from '../../audio.js';
import {productionEnabled} from '../../audio_files.js';
const IDS=Object.freeze({fan:'sfx-fan',door:'sfx-shutter',water:'sfx-tea',shelf:'sfx-book-open',switch:'sfx-button'});
export function createClassroomAudio({doc=globalThis.document,win=globalThis.window,Audio=globalThis.Audio}={}){
  const players=new Map();let dead=false,fans=false;
  function settings(){try{return audioSettings();}catch{return {muted:true};}}
  function level(kind){const s=settings();return !dead&&!doc?.hidden&&!s.muted&&productionEnabled('sfx')?(s.master??0)*(s.sfx??0)*(kind==='fan'?.055:.20):0;}
  function player(kind){
    if(typeof Audio!=='function'||!Object.hasOwn(IDS,kind))return null;
    if(!players.has(kind)){
      const entry=AUDIO.entries.find(e=>e.id===IDS[kind]);if(!entry)return null;
      const audio=new Audio('/'+entry.full.path);audio.loop=kind==='fan';audio.preload='none';players.set(kind,audio);
    }
    return players.get(kind);
  }
  function play(kind){const volume=level(kind);if(!volume)return false;const audio=player(kind);if(!audio)return false;audio.volume=volume;try{if(kind!=='fan')audio.currentTime=0;audio.play()?.catch?.(()=>{});}catch{return false;}return true;}
  function sync(){
    for(const [kind,audio]of players){audio.volume=level(kind);if(!audio.volume||kind==='fan'&&!fans)audio.pause();}
    if(fans&&level('fan'))play('fan');
  }
  doc?.addEventListener?.('visibilitychange',sync);win?.addEventListener?.('hp-audio-settings',sync);
  return {play,setFans(on){fans=!!on;sync();},dispose(){if(dead)return;dead=true;fans=false;doc?.removeEventListener?.('visibilitychange',sync);win?.removeEventListener?.('hp-audio-settings',sync);for(const audio of players.values()){audio.pause();audio.removeAttribute?.('src');audio.load?.();}players.clear();}};
}
