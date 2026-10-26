// Local synthetic audio/lifecycle only. No Cloudflare requests or credentials.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov5/voice');fs.mkdirSync(out,{recursive:true});
const rate=48000,seconds=3,bytes=rate*seconds*2,wav=Buffer.alloc(44+bytes);
wav.write('RIFF');wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
for(let i=0;i<rate*seconds;i++)wav.writeInt16LE(Math.round(Math.sin(2*Math.PI*440*i/rate)*8000),44+i*2);
fs.writeFileSync(path.join(out,'calibration.wav'),wav);
const file=`tools/qa/.ov5-voice-${process.pid}.mjs`;
let source=fs.readFileSync('tools/qa/voice_client_e2e.mjs','utf8').replace("path.resolve(root,'../measure')",JSON.stringify(out.replaceAll('\\','/'))).replaceAll('9873','10926');
fs.writeFileSync(file,source);
try{const code=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[file],{stdio:'inherit',windowsHide:true});p.once('error',reject);p.once('exit',resolve);});if(code!==0)throw Error(`Local voice failed: ${code}`);}
finally{fs.unlinkSync(file);}
