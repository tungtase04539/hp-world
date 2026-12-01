import { muxOpus } from './ogg_opus_mux.mjs';

// Browser module. WebCodecs supplies raw Opus packets, never an Ogg container.
export async function encodePCM(samples, bitrate) {
  const config={codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate,bitrateMode:'constant'};
  if(typeof AudioEncoder!=='function'||!(await AudioEncoder.isConfigSupported(config)).supported)throw Error('WebCodecs Opus unavailable');
  const packets=[];let description,failed;
  const encoder=new AudioEncoder({error:e=>{failed=e;},output:(chunk,meta)=>{
    const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
    packets.push({data,frames:Math.round(chunk.duration*48000/1e6),timestamp:chunk.timestamp});
    if(meta?.decoderConfig?.description)description=new Uint8Array(meta.decoderConfig.description);
  }});
  encoder.configure(config);
  try {
    for(let offset=0;offset<samples.length;offset+=960){
      const part=samples.subarray(offset,Math.min(offset+960,samples.length));
      const frame=new AudioData({format:'f32',sampleRate:48000,numberOfFrames:part.length,numberOfChannels:1,timestamp:Math.round(offset*1e6/48000),data:part});
      encoder.encode(frame);frame.close();
      if(encoder.encodeQueueSize>32)await new Promise(resolve=>encoder.addEventListener('dequeue',resolve,{once:true}));
    }
    await encoder.flush();if(failed)throw failed;
  } finally {encoder.close();}
  // Chromium reports the codec delay in OpusHead. Timestamp is a fallback for
  // engines that omit decoderConfig.description; never assume zero pre-skip.
  const head=description&&new TextDecoder().decode(description.slice(0,8))==='OpusHead';
  const preSkip=head?new DataView(description.buffer,description.byteOffset,description.byteLength).getUint16(10,true):Math.round(-(packets[0]?.timestamp||0)*48000/1e6);
  if(preSkip<0||!packets.length)throw Error('No valid Opus delay/packets');
  const bytes=muxOpus(packets,{preSkip,samples:samples.length});
  return {bytes,preSkip,packets:packets.length,payloadBytes:packets.reduce((n,p)=>n+p.data.length,0),encodedSamples:packets.reduce((n,p)=>n+p.frames,0),config};
}
