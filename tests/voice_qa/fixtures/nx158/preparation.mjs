import {sha256,jsonBytes} from '../../../../tools/voice_qa/common.mjs';

// The cache holds strings, never consumer-visible mutable Buffers or indexes.
// Every caller receives new bytes/rows; writable fixture directories stay fresh.
const waves=new Map();let calibration;
export function preparedWav(key,create){
  if(!waves.has(key)){const bytes=create();waves.set(key,Object.freeze({base64:bytes.toString('base64'),hash:sha256(bytes)}));}
  const value=waves.get(key);return {bytes:Buffer.from(value.base64,'base64'),hash:value.hash};
}
export function preparedCalibration(createWav){
  if(!calibration){
    const {bytes:wav,hash}=preparedWav('calibration',createWav),index=[];
    for(let i=0;i<150;i++)index.push({id:'clip_'+i,role:'fixture_role',vi:'Chào bạn thứ '+(i+1)+' nhé.',wav:'clip.wav',wavSha256:hash,blob:'clip.wav',blobSha256:hash,durationSec:.32});
    const data={'index.json':index,'SOURCE.json':{format:'hp.h2q.calibration_inputs/1',count:150,synthetic:true},'transcripts/released-mapped.json':index.map(r=>({id:r.id,vi:r.vi,transcript:r.vi,timestampsMatchReleasedWav:false,releasedBlobSha256:hash}))};
    const files=[['clip.wav',wav.toString('base64')]],sums=[hash+'  clip.wav'];
    for(const [name,value] of Object.entries(data)){const bytes=jsonBytes(value);files.push([name,bytes.toString('base64')]);sums.push(sha256(bytes)+'  '+name);}
    files.push(['SHA256SUMS',Buffer.from(sums.join('\n')+'\n').toString('base64')]);
    calibration=Object.freeze({index:JSON.stringify(index),files:Object.freeze(files.map(row=>Object.freeze(row)))});
  }
  return {index:JSON.parse(calibration.index),files:calibration.files.map(([name,bytes])=>[name,Buffer.from(bytes,'base64')])};
}
