// F4 staging only. No catalog writes; all artifacts live outside the repository.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { audioBrowser } from './browser.mjs';
import { render as renderGull } from './synth_gull.mjs';
import { render as renderScooter } from './synth_scooter.mjs';
import { normalizeTo, fadeEdges, spectralCentroid, pcmSha256Input, spectrum, truePeakDb } from './synth_common.mjs';
import { measure, wavMono } from './measure.mjs';

const args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const root=fileURLToPath(new URL('../../',import.meta.url));
const ref=path.resolve(arg('--ref','/work/attach/A21/out-assets'));
const out=path.resolve(arg('--out','/work/evidence/f4/out-assets'));
const evidence=path.resolve(arg('--evidence','/work/evidence/f4'));
const dryRun=arg('--dry-run',null),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const items=[
  {id:'ambience-gull-01',kind:'gull',variant:1,seed:1201,render:renderGull},
  {id:'ambience-gull-02',kind:'gull',variant:2,seed:1202,render:renderGull},
  {id:'ambience-scooter-pass-01',kind:'scooter',variant:1,seed:1301,render:renderScooter},
  {id:'ambience-scooter-pass-02',kind:'scooter',variant:2,seed:1302,render:renderScooter},
];
if(dryRun&&!items.some(item=>item.id===dryRun))throw Error('Unknown dry-run id');
const tools=['common','gull','scooter','build'].map(name=>`tools/audio/synth_${name}.mjs`);
const toolSha256=Object.fromEntries(tools.map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]));
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
if(!dryRun)for(const file of tools){
  const committed=execFileSync('git',['show',`${commit}:${file}`],{cwd:root,stdio:['ignore','pipe','pipe']});
  if(sha(committed)!==toolSha256[file])throw Error(`Commit final tool bytes before encoding: ${file}`);
}
for(const dir of [out,evidence]){
  fs.mkdirSync(dir,{recursive:true});
  const actual=fs.realpathSync(dir);
  if(actual===root.slice(0,-1)||actual.startsWith(root))throw Error('Artifacts must be outside the repository');
  if(actual===ref||actual.startsWith(ref+path.sep))throw Error('Reference input is read-only');
}
const manifestPath=path.join(out,'MANIFEST.json');
if(fs.existsSync(manifestPath))throw Error('Use a fresh output directory; existing stages are not overwritten');
const reference=JSON.parse(fs.readFileSync(path.join(ref,'MANIFEST.json')));
const priorIds=new Set(reference.map(row=>row.id));
for(const item of items)if(priorIds.has(item.id))throw Error(`A21 id collision: ${item.id}`);
const siblings=[
  {id:'ambience-water-01',gainDb:-12},{id:'ambience-water-02',gainDb:-12},
  {id:'ambience-horn-far',gainDb:-15},{id:'ambience-crane-01',gainDb:-17},
  {id:'ambience-crane-02',gainDb:-17},{id:'ambience-bicycle-bell',gainDb:-15},
];
const records=[],table=[],measurements=[],mixLevels=[],masterMetrics=[];
const writeJSON=(name,data)=>fs.writeFileSync(path.join(evidence,name),JSON.stringify(data,null,2)+'\n');
const save=()=>{
  if(!dryRun){
    fs.writeFileSync(manifestPath,JSON.stringify(records,null,2)+'\n');
    fs.writeFileSync(path.join(out,'catalog-apply.json'),JSON.stringify(table,null,2)+'\n');
    fs.writeFileSync(path.join(out,'provenance-pending.jsonl'),table.map(row=>JSON.stringify(row.provenance)).join('\n')+(table.length?'\n':''));
  }
  writeJSON('measurements.json',measurements);writeJSON('mix_levels.json',mixLevels);writeJSON('masters.json',masterMetrics);
};
const run={mode:dryRun?'dry-run':'final',browserSessions:0,toolCommit:`box-local:${commit}`,toolSha256,
  reference:ref,output:out,items:items.filter(item=>!dryRun||item.id===dryRun).map(item=>item.id),status:'running'};
writeJSON('build_run.json',run);
let qa;
try {
  qa=await audioBrowser(root);run.browserSessions++;writeJSON('build_run.json',run);
  const siblingLevels=[];
  for(const sibling of siblings)for(const tier of ['full','lite']){
    const rel=`${tier==='full'?'assets':'assets_lite'}/audio/ambience/${sibling.id}.ogg`;
    const record=reference.find(row=>row.id===sibling.id&&row.path===rel);
    if(!record)throw Error(`Missing reference manifest row: ${rel}`);
    const bytes=gunzipSync(fs.readFileSync(path.join(ref,rel+'.gz')));
    if(bytes.length!==record.bytes||sha(bytes)!==record.sha256)throw Error(`Reference checksum failed: ${rel}`);
    const levels=await qa.page.evaluate(async bytes=>{
      const {measure}=await import('/tools/audio/measure.mjs');
      const {truePeakDb}=await import('/tools/audio/synth_common.mjs');
      const decoder=new OfflineAudioContext(1,1,48000),audio=await decoder.decodeAudioData(Uint8Array.from(bytes).buffer);
      if(audio.numberOfChannels!==1||audio.sampleRate!==48000)throw Error('Reference is not mono 48 kHz');
      const samples=audio.getChannelData(0);
      return {...measure(samples),truePeakDb:truePeakDb(samples),channels:audio.numberOfChannels,sampleRate:audio.sampleRate};
    },Array.from(bytes));
    siblingLevels.push({id:sibling.id,tier,path:rel,sha256:record.sha256,...levels,gainDb:sibling.gainDb,recipeLufs:levels.lufs+sibling.gainDb});
    writeJSON('sibling_levels.json',siblingLevels);
  }
  const values=siblingLevels.filter(row=>row.tier==='full').map(row=>row.lufs).sort((a,b)=>a-b);
  if(values.length!==6||values.some(value=>!Number.isFinite(value)))throw Error('Invalid reference LUFS');
  const spread=values.at(-1)-values[0],mean=values.reduce((a,b)=>a+b,0)/values.length;
  const median=(values[2]+values[3])/2;
  const targets={gull:spread>3?median:mean,scooter:siblingLevels.find(row=>row.id==='ambience-bicycle-bell'&&row.tier==='full').lufs};
  writeJSON('targets.json',{...targets,gullMethod:spread>3?'median':'mean',gullSpreadLu:spread,gullMeanLufs:mean,gullMedianLufs:median,
    gullSiblings:siblings.map(row=>row.id),scooterSiblings:['ambience-bicycle-bell'],acceptanceWindowLu:1,encodeWindowLu:.3,
    excluded:'hp_voice_* and street-call-* voices are not supplied; omitted from reference and mix comparison'});
  console.log(`Reference: gull ${targets.gull.toFixed(3)} LUFS (${spread>3?'median':'mean'}; spread ${spread.toFixed(3)} LU), scooter ${targets.scooter.toFixed(3)} LUFS`);
  for(const item of items.filter(item=>!dryRun||item.id===dryRun)){
    const {samples:raw,meta}=item.render({variant:item.variant,seed:item.seed,sampleRate:48000});
    const normalized=normalizeTo(raw,targets[item.kind],-1.5);
    const master=fadeEdges(normalized.samples,25,25);
    const masterData={id:item.id,...measure(master),truePeakDb:truePeakDb(master),centroid:spectralCentroid(master),
      pcmSha256:sha(pcmSha256Input(raw)),masterPcmSha256:sha(pcmSha256Input(master)),
      limiterGainReductionDb:normalized.limiterGainReductionDb,gainDb:normalized.gainDb,meta};
    if(item.kind==='scooter'){
      const power=spectrum(master);let body=0,tick=0;
      for(let k=1;k<power.length;k++){const hz=k*48000/2048;if(hz>=150&&hz<=600)body+=power[k];if(hz>=1500&&hz<=3000)tick+=power[k];}
      masterData.tickBandRelativeDb=10*Math.log10(tick/body);
      if(masterData.tickBandRelativeDb>-15)throw Error(`Intake/valve band too loud: ${item.id}`);
    }
    fs.mkdirSync(path.join(evidence,'wav'),{recursive:true});
    fs.writeFileSync(path.join(evidence,'wav',item.id+'.wav'),wavMono(master));masterMetrics.push(masterData);save();
    const result=await qa.page.evaluate(async ({pcm,kind,targetLufs,lastCallEnd})=>{
      const {measure,loudness}=await import('/tools/audio/measure.mjs');
      const {encodePCM}=await import('/tools/audio/encode_pcm.mjs');
      const {truePeakDb,spectralCentroid,normalizeTo,fadeEdges}=await import('/tools/audio/synth_common.mjs');
      const decoder=new OfflineAudioContext(1,1,48000),results=[];
      for(const bitrate of [48000,40000]){
        let samples=Float32Array.from(pcm),encoded,after,channels,sampleRate,decodedSamples;
        let extraLimiterGainReductionDb=0;const attempts=[];
        for(let attempt=1;attempt<=4;attempt++){
          encoded=await encodePCM(samples,bitrate);
          const decoded=await decoder.decodeAudioData(encoded.bytes.buffer.slice(0));
          channels=decoded.numberOfChannels;sampleRate=decoded.sampleRate;
          const data=decoded.getChannelData(0);decodedSamples=data;
          after={...measure(data),truePeakDb:truePeakDb(data),centroid:spectralCentroid(data)};
          if(kind==='scooter'){
            const active=data.subarray(.24*48000,data.length-.28*48000);let peak=0,energy=0;
            for(const x of active){peak=Math.max(peak,Math.abs(x));energy+=x*x;}
            after.crestDb=20*Math.log10(peak/Math.sqrt(energy/active.length));
          }
          const accepted=channels===1&&sampleRate===48000&&Number.isFinite(after.lufs)&&Math.abs(after.lufs-targetLufs)<=.3&&after.truePeakDb<=-1&&after.trailingMs<=50;
          attempts.push({attempt,...after,channels,sampleRate,accepted});
          if(accepted)break;
          if(attempt===4)throw Error(`Encode acceptance failed after four attempts: ${JSON.stringify({bitrate,attempts})}`);
          if(after.trailingMs>50){
            const length=samples.length-Math.round((after.trailingMs-22)*48);
            const minimum=kind==='gull'?Math.max(2.5,lastCallEnd+.3):4;
            if(length/48000<minimum)throw Error('Trimming would violate duration or the gull reverb tail');
            samples=samples.slice(0,length);fadeEdges(samples,0,18);
          }
          // Correct the measured codec error, retaining 0.5 dB minimum headroom.
          const error=targetLufs-after.lufs,overshoot=Math.max(0,after.truePeakDb-truePeakDb(samples));
          const ceiling=Math.min(-1.5,-1.08-overshoot-Math.max(0,error));
          const corrected=normalizeTo(samples,loudness(samples)+error,ceiling);
          samples=corrected.samples;extraLimiterGainReductionDb+=corrected.limiterGainReductionDb;
        }
        const bounds=kind==='gull'?[2.5,6]:[4,8];
        if(after.duration<bounds[0]||after.duration>bounds[1])throw Error('Decoded duration out of range');
        const band=kind==='gull'?[1200,3500]:[250,1400];
        if(after.centroid<band[0]||after.centroid>band[1])throw Error(`Decoded centroid out of range: ${after.centroid} Hz`);
        if(kind==='scooter'&&after.crestDb>12)throw Error(`Decoded scooter crest too high: ${after.crestDb} dB`);
        // Repeat the accepted encoding in this same session. Container serial is
        // fixed by the existing mux, so byte equality is meaningful here only.
        const repeated=await encodePCM(samples,bitrate);
        const encodedBytesIdentical=encoded.bytes.length===repeated.bytes.length&&encoded.bytes.every((v,i)=>v===repeated.bytes[i]);
        results.push({bitrate,bytes:Array.from(encoded.bytes),decodedPcm:Array.from(decodedSamples),after,channels,sampleRate,preSkip:encoded.preSkip,
          payloadKbps:encoded.payloadBytes*8/(encoded.encodedSamples/48000)/1000,attempts,extraLimiterGainReductionDb,encodedBytesIdentical});
      }
      return results;
    },{pcm:Array.from(master),kind:item.kind,targetLufs:targets[item.kind],lastCallEnd:meta.calls?meta.calls.at(-1).start+meta.calls.at(-1).duration:0});
    const row={id:item.id,kind:'ambience',duration:Math.max(...result.map(r=>r.after.duration)),channels:1,loop:false};
    // Stage a pair only after BOTH encodings have passed, so a failed lite cannot
    // leave an orphan full record. Other completed pairs survive a later error.
    for(const [index,r] of result.entries()){
      const tier=index===0?'full':'lite',rel=`${index===0?'assets':'assets_lite'}/audio/ambience/${item.id}.ogg`;
      const bytes=Buffer.from(r.bytes),sha256=sha(bytes);
      // Keep the actual decoded PCM for Node-only F4F envelope/Doppler checks;
      // no second Chromium session is needed to inspect the delivered audio.
      fs.mkdirSync(path.join(evidence,'decoded-wav',tier),{recursive:true});
      fs.writeFileSync(path.join(evidence,'decoded-wav',tier,item.id+'.wav'),wavMono(Float32Array.from(r.decodedPcm)));
      if(!dryRun){fs.mkdirSync(path.dirname(path.join(out,rel)),{recursive:true});fs.writeFileSync(path.join(out,rel+'.gz'),gzipSync(bytes,{level:9}));}
      row[tier]={path:rel,bytes:bytes.length,sha256};
      records.push({id:item.id,path:rel,bytes:bytes.length,sha256,sources:[],
        encoder:`Chromium WebCodecs Opus mono 48000Hz CBR ${r.bitrate}; tools/audio/ogg_opus_mux.mjs; pre-skip ${r.preSkip}`,
        notes:`synthesized in-repo by tools/audio/synth_${item.kind}.mjs, variant ${item.variant}, seed ${item.seed}; no recordings`});
      measurements.push({id:item.id,tier,targetLufs:targets[item.kind],...r.after,channels:r.channels,sampleRate:r.sampleRate,
        preSkip:r.preSkip,payloadKbps:r.payloadKbps,attempts:r.attempts.length,attemptHistory:r.attempts,
        limiterGainReductionDb:normalized.limiterGainReductionDb+r.extraLimiterGainReductionDb,
        encodedBytesIdentical:r.encodedBytesIdentical,bytes:bytes.length,sha256});
      const relevant=item.kind==='gull'?siblings:siblings.filter(s=>s.id==='ambience-bicycle-bell');
      for(const sibling of relevant){
        const level=siblingLevels.find(s=>s.id===sibling.id&&s.tier===tier);
        mixLevels.push({id:item.id,tier,gainDb:-12,recipeLufs:r.after.lufs-12,siblingId:sibling.id,
          siblingGainDb:sibling.gainDb,siblingRecipeLufs:level.recipeLufs,deltaLu:r.after.lufs-12-level.recipeLufs});
      }
    }
    row.provenance={id:item.id,model:null,provider:null,rights:'owner-synthesized-in-repo-2026-11-04',status:'staged (F4; not in live catalog)',sources:[],
      transforms:{type:'synth',tool:`tools/audio/synth_${item.kind}.mjs`,variant:item.variant,seed:item.seed,toolSha256,
        toolCommit:`box-local:${commit}`,targetLufs:targets[item.kind],params:meta},
      note:'Procedurally synthesized in software by the project (owner decision OWNER_ANSWERS_E #12, 2026-11-04). No recordings, samples or outside sources.',
      encoding:'Chromium WebCodecs Opus mono 48000 Hz, CBR 48/40 kbps; A7 Ogg mux',sha256:row.full.sha256,
      authorization:{task:'F4',ownerDecision:'2026-11-04',note:'OWNER_ANSWERS_E #12: Claude/gpt synthesizes gull and scooter in software.'}};
    table.push(row);save();
    console.log(`${item.id}: ${row.duration.toFixed(4)} s; ${result.map(r=>`${r.bitrate/1000} kbps ${r.after.lufs.toFixed(3)} LUFS ${r.after.truePeakDb.toFixed(3)} dBTP (${r.attempts.length} attempts)`).join('; ')}`);
  }
  run.status='passed';run.files=dryRun?0:records.length;writeJSON('build_run.json',run);
  console.log(`F4 ${run.mode}: ${table.length} pairs passed; ${run.browserSessions} Chromium session; output ${out}`);
} catch(error) {
  run.status='failed';run.error=error.stack;writeJSON('build_run.json',run);save();throw error;
} finally { await qa?.close(); }
