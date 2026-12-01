// Downsample actual captured PCM to 8 kHz, retaining the audio render clock.
class Capture extends AudioWorkletProcessor {
 constructor(){super();this.record=true;this.port.onmessage=e=>this.record=!!e.data;}
 process(inputs) {
  const pcm=inputs[0]?.[0];
  if(pcm&&this.record){const samples=[];for(let i=0;i<pcm.length;i+=6){let sum=0,n=0;for(let j=i;j<Math.min(i+6,pcm.length);j++){sum+=pcm[j];n++;}samples.push(sum/n);}this.port.postMessage({time:currentTime,samples});}
  return true;
 }
}
registerProcessor('capture',Capture);
