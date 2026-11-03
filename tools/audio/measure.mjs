// BS.1770 K weighting at 48 kHz, mono; 400 ms blocks / 100 ms hops,
// -70 LUFS absolute gate then -10 LU relative gate. Clips shorter than 400 ms
// are zero-padded to one block (explicit short-SFX convention, used both sides).
function filter(input, b, a) {
  const out = new Float64Array(input.length); let x1=0,x2=0,y1=0,y2=0;
  for (let i=0;i<input.length;i++) {
    const x=input[i], y=b[0]*x+b[1]*x1+b[2]*x2-a[1]*y1-a[2]*y2;
    out[i]=y; x2=x1;x1=x;y2=y1;y1=y;
  }
  return out;
}
export function loudness(samples) {
  const shelf=filter(samples,[1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]);
  const weighted=filter(shelf,[1,-2,1],[1,-1.99004745483398,.99007225036621]);
  const block=19200, hop=4800, energies=[];
  for(let start=0;start<=Math.max(0,weighted.length-block);start+=hop){
    let sum=0;for(let i=start;i<Math.min(start+block,weighted.length);i++)sum+=weighted[i]*weighted[i];
    energies.push(sum/block);
  }
  const toLUFS=e=>-.691+10*Math.log10(e), mean=a=>a.reduce((a,b)=>a+b,0)/a.length;
  const absolute=energies.filter(e=>toLUFS(e)>-70);
  if(!absolute.length)return null;
  const relative=toLUFS(mean(absolute))-10, gated=absolute.filter(e=>toLUFS(e)>relative);
  return toLUFS(mean(gated));
}
export function measure(samples) {
  let peak=0,last=-1,first=-1;const threshold=10**(-55/20);
  for(let i=0;i<samples.length;i++){
    const a=Math.abs(samples[i]);peak=Math.max(peak,a);
    if(a>=threshold){last=i;if(first<0)first=i;}
  }
  return { lufs:loudness(samples), duration:samples.length/48000, peakDb:20*Math.log10(peak || 1e-12),
    onsetMs:first<0?null:first/48, trailingMs:(samples.length-1-last)/48, samples:samples.length };
}
export function masterSfx(samples,id,{loop=false}={}) {
  const before=measure(samples);
  if(before.lufs===null)throw Error(`No measurable audio: ${id}`);
  let end=samples.length-Math.floor(Math.max(0,before.trailingMs-10)*48);
  let start=0;
  if(['sfx-complete','sfx-level'].includes(id)) {
    // Retain the first audible attack with 5 ms lead-in and a 60 ms soft tail.
    start=Math.max(0,Math.floor(before.onsetMs*48)-240);
    end=Math.min(end,start+Math.round(.59*48000));
  }
  const mastered=samples.slice(start,Math.max(start+1,end));
  // Loop originals already have a cyclic crossfade; retain that seam.
  const fade=loop?0:Math.min(mastered.length,Math.round((['sfx-complete','sfx-level'].includes(id)?.060:.008)*48000));
  for(let i=0;i<fade;i++)mastered[mastered.length-fade+i]*=.5+.5*Math.cos(Math.PI*i/Math.max(1,fade-1));
  const gain=10**((before.lufs-loudness(mastered))/20);
  for(let i=0;i<mastered.length;i++)mastered[i]*=gain;
  return { samples:mastered,before,trimStart:start/48000,gainDb:20*Math.log10(gain) };
}

export function wavMono(samples) {
  // PCM float32 WAV master: preserves gain without hard-clipping.
  const out=new Uint8Array(44+samples.length*4),v=new DataView(out.buffer),s=(at,t)=>out.set(new TextEncoder().encode(t),at);
  s(0,'RIFF');v.setUint32(4,out.length-8,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,3,true);
  v.setUint16(22,1,true);v.setUint32(24,48000,true);v.setUint32(28,192000,true);v.setUint16(32,4,true);v.setUint16(34,32,true);
  s(36,'data');v.setUint32(40,samples.length*4,true);for(let i=0;i<samples.length;i++)v.setFloat32(44+i*4,samples[i],true);
  return out;
}
