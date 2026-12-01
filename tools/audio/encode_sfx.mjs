// node tools/audio/encode_sfx.mjs --input /work/attach/A7-in/src/assets/audio/sfx
//   --out /work/evidence/out-assets --evidence /work/evidence/a7
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { audioBrowser } from './browser.mjs';
const args=process.argv.slice(2),arg=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const input=arg('--input','/work/attach/A7-in/src/assets/audio/sfx'),out=arg('--out','/work/evidence/out-assets'),evidence=arg('--evidence','/work/evidence/a7');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(evidence,{recursive:true});
const catalog=JSON.parse(fs.readFileSync(new URL('../../content/audio/manifest.json',import.meta.url)));
const records=[],table=[],measurements=[];
const save=()=>{
  fs.writeFileSync(path.join(out,'MANIFEST.json'),JSON.stringify(records,null,2)+'\n');
  fs.writeFileSync(path.join(out,'catalog-apply.json'),JSON.stringify(table,null,2)+'\n');
  fs.writeFileSync(path.join(evidence,'sfx-measurements.json'),JSON.stringify(measurements,null,2)+'\n');
};
const qa=await audioBrowser();
try {
  for(const entry of catalog.entries.filter(e=>e.kind==='sfx')){
    const source=fs.readFileSync(path.join(input,entry.id+'.ogg'));
    const result=await qa.page.evaluate(async({bytes,id,loop})=>{
      const {measure,masterSfx,wavMono}=await import('/tools/audio/measure.mjs');
      const {encodePCM}=await import('/tools/audio/encode_pcm.mjs');
      const decoder=new OfflineAudioContext(1,1,48000),buffer=await decoder.decodeAudioData(new Uint8Array(bytes).buffer);
      const mono=new Float32Array(buffer.length);
      for(let c=0;c<buffer.numberOfChannels;c++){const data=buffer.getChannelData(c);for(let i=0;i<mono.length;i++)mono[i]+=data[i]/buffer.numberOfChannels;}
      const master=masterSfx(mono,id,{loop}),results=[];
      if(typeof AudioEncoder!=='function'||!(await AudioEncoder.isConfigSupported({codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:48000})).supported)
        return {fallback:true,before:master.before,wav:Array.from(wavMono(master.samples))};
      for(const bitrate of [48000,32000]){
        let pcm=master.samples.slice(),encoded,after,channels;
        for(let attempt=0;attempt<4;attempt++){
          encoded=await encodePCM(pcm,bitrate);
          const decoded=await decoder.decodeAudioData(encoded.bytes.buffer.slice(0));channels=decoded.numberOfChannels;
          after=measure(decoded.getChannelData(0));
          if(Math.abs(after.lufs-master.before.lufs)<=.08&&after.trailingMs<=50)break;
          if(after.trailingMs>50)pcm=pcm.slice(0,Math.max(1,pcm.length-Math.round((after.trailingMs-15)*48)));
          const correction=10**((master.before.lufs-after.lufs)/20);for(let i=0;i<pcm.length;i++)pcm[i]*=correction;
        }
        results.push({bitrate,bytes:Array.from(encoded.bytes),after,channels,preSkip:encoded.preSkip,packets:encoded.packets,
          payloadKbps:encoded.payloadBytes*8/(encoded.encodedSamples/48000)/1000,containerKbps:encoded.bytes.length*8/after.duration/1000});
      }
      return {before:master.before,sourceChannels:buffer.numberOfChannels,trimStart:master.trimStart,masterGainDb:master.gainDb,results};
    },{bytes:[...source],id:entry.id,loop:entry.loop});
    if(result.fallback){
      const rel=`masters/${entry.id}.wav`,bytes=Buffer.from(result.wav);fs.mkdirSync(path.dirname(path.join(out,rel)),{recursive:true});fs.writeFileSync(path.join(out,rel),bytes);
      records.push({id:entry.id,path:rel,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),source:`original:${entry.id}.ogg`,encoder:'48 kHz mono float32 PCM master; use encode_host.sh',notes:'WebCodecs Opus unavailable'});
      measurements.push({id:entry.id,fallback:true,before:result.before});save();continue;
    }
    const row={id:entry.id,duration:Math.max(...result.results.map(r=>r.after.duration)),channels:1};
    const measurement={id:entry.id,beforeBytes:source.length,before:result.before,sourceSha256:createHash('sha256').update(source).digest('hex'),trimStart:result.trimStart,masterGainDb:result.masterGainDb,variants:[]};
    for(const [i,r] of result.results.entries()){
      if(r.channels!==1||r.after.trailingMs>50||r.after.lufs===null||Math.abs(r.after.lufs-result.before.lufs)>.5||Math.abs(r.payloadKbps-r.bitrate/1000)>1)throw Error(`Acceptance failed: ${entry.id} ${r.bitrate}`);
      if(['sfx-complete','sfx-level'].includes(entry.id)&&r.after.duration>.6)throw Error(`UI cue exceeds 600ms: ${entry.id}`);
      const bytes=Buffer.from(r.bytes),tier=i===0?'full':'lite',rel=`${i===0?'assets':'assets_lite'}/audio/sfx/${entry.id}.ogg`;
      const sha256=createHash('sha256').update(bytes).digest('hex');
      fs.mkdirSync(path.dirname(path.join(out,rel)),{recursive:true});fs.writeFileSync(path.join(out,rel+'.gz'),gzipSync(bytes,{level:9}));
      row[tier]={path:rel,bytes:bytes.length,sha256};
      records.push({id:entry.id,path:rel,bytes:bytes.length,sha256,source:`original:${entry.id}.ogg#sha256=${measurement.sourceSha256}`,encoder:`Chromium WebCodecs Opus mono 48000Hz CBR ${r.bitrate}; RFC7845 mux, pre-skip ${r.preSkip}`,notes:`${r.after.duration}s; trim at -55 dBFS; decoded LUFS ${r.after.lufs.toFixed(3)}; source LUFS ${result.before.lufs.toFixed(3)}; source credits in content/audio/sfx_provenance_cc0.jsonl`});
      measurement.variants.push({tier,bytes:bytes.length,...r,bytes:bytes.length});
    }
    table.push(row);measurements.push(measurement);save();
    console.log(`${entry.id}: full/lite OK, ${row.duration.toFixed(3)}s`);
  }
  console.log(`Saved ${records.length} files, ${table.length} paired entries; source storage/catalog untouched.`);
}finally{await qa.close();}
