// Validate the owner's file only inside a read-only, network-disabled container.
import {spawnSync} from 'node:child_process';
const code=`const {loadRealtimeCredentials}=await import('./src/game/voice.js');if(!loadRealtimeCredentials('/run/secrets/hp_voice_realtime.json'))process.exit(1);console.log(JSON.stringify({readable:true,valid:true,network:'none',readOnly:true}));`;
const result=spawnSync('docker',['run','--rm','--name','hp-ov5-voice-mount','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--mount','type=bind,src=C:/Users/Admin/.cloudflare/realtime.json,dst=/run/secrets/hp_voice_realtime.json,readonly',process.env.ONLINE_VERIFY_IMAGE||'hp-ov5:local','node','--input-type=module','-e',code],{stdio:'inherit',windowsHide:true});
process.exitCode=result.status??1;
