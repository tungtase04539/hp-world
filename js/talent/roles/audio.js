// Three original short motifs. Only an explicit listener gesture creates audio.
export const roleMotifs=Object.freeze([
  [220,293.66,329.63,293.66],
  [261.63,329.63,392,329.63],
  [196,261.63,293.66,196],
]);
export function createRoleAudio({AudioContext=globalThis.AudioContext}={}) {
  let context=null,enabled=false;const tones=new Set();
  return {
    async enable(){if(!AudioContext) return false;context??=new AudioContext();await context.resume();enabled=true;return true;},
    beat(setIndex,beatIndex,delayMs=0){
      if(!enabled||!context||!roleMotifs[setIndex]||!Number.isInteger(beatIndex)||beatIndex<0||beatIndex>=4||!Number.isFinite(delayMs)||delayMs<0||delayMs>10000) return false;
      const oscillator=context.createOscillator(),gain=context.createGain(),at=context.currentTime+delayMs/1000;
      oscillator.frequency.value=roleMotifs[setIndex][beatIndex];gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(.05,at+.015);gain.gain.exponentialRampToValueAtTime(.0001,at+.22);
      oscillator.connect(gain).connect(context.destination);tones.add(oscillator);
      oscillator.onended=()=>{tones.delete(oscillator);oscillator.disconnect();gain.disconnect();};
      oscillator.start(at);oscillator.stop(at+.23);return true;
    },
    async disable(){enabled=false;for(const tone of tones) {try {tone.stop();} catch { /* already ended */ }}tones.clear();if(context) await context.suspend();},
    async destroy(){enabled=false;for(const tone of tones) {try {tone.stop();} catch { /* already ended */ }}tones.clear();await context?.close();context=null;},
  };
}
