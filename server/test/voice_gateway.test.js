import test from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, connectPlayer } from './core_util.mjs';

for (const enabled of ['0','1']) test(`authenticated game socket carries disabled voice policy (flag=${enabled}, no SFU)`,async()=>{
  const server=await bootCore({HP_VOICE_ENABLED:enabled,HP_VOICE_CREDENTIALS:'missing-test-voice-credentials.json'});
  try {
    const player=await connectPlayer(server,'VoiceGuest');
    // The legacy test client only understands game binary frames; inspect voice directly.
    player.c.ws.removeAllListeners('message');
    const response=new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('voice policy timeout')),3000);
      player.c.ws.on('message',bytes=>{
        if(bytes[0]!==123)return;
        const m=JSON.parse(bytes.toString());
        if(m.type==='voice.policy'){clearTimeout(timeout);resolve(m);}
      });
    });
    player.c.ws.send(JSON.stringify({type:'voice.config',proximity:true}));
    const policy=await response;
    assert.equal(policy.enabled,false);assert.equal(policy.calls,false);assert.equal(policy.proximity,false);
    assert.equal(policy.provider,'local-direct');assert.deepEqual(policy.iceServers,[]);
    assert.equal(policy.available,false); // Missing SFU must advertise coming-soon, never direct fallback.
    assert.equal(player.c.closed,null);
  } finally {await server.app.stop();}
});
