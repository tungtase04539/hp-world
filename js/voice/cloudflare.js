// Cloudflare sessions and credentials stay on the game server. Only scoped SDP operations cross the socket.
export function createCloudflareVoice({ send, iceServers, stream, lowDelay, onFailure = () => {} }) {
  const pending = new Map(), receivers = new Map(); let serial = 1, publisher = null, publishing = null, stopped = false;
  function request(operation, slot, fields = {}) {
    if (stopped) return Promise.reject(new Error('closed'));
    const reqId = String(serial++);
    return new Promise((resolve,reject) => { const timer=setTimeout(()=>{pending.delete(reqId);reject(new Error('sfu_timeout'));},12000); pending.set(reqId,{resolve,reject,timer}); send({type:'voice.sfu',reqId,operation,slot,...fields}); });
  }
  function receive(m) { const p=pending.get(m.reqId); if(!p)return; pending.delete(m.reqId); clearTimeout(p.timer); if(m.error)p.reject(new Error('sfu_denied')); else p.resolve(m.result || {}); }
  const peer = () => new RTCPeerConnection({iceServers:iceServers||[],bundlePolicy:'max-bundle'});
  function opus(pc) { if(typeof RTCRtpSender==='undefined')return; const codecs=RTCRtpSender.getCapabilities('audio')?.codecs.filter(c=>c.mimeType.toLowerCase()==='audio/opus'); if(codecs?.length)for(const t of pc.getTransceivers())t.setCodecPreferences(codecs); }
  async function gather(pc) {
    if(pc.iceGatheringState==='complete')return;
    await new Promise(resolve=>{const timer=setTimeout(done,2000);function done(){clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();}function check(){if(pc.iceGatheringState==='complete')done();}pc.addEventListener('icegatheringstatechange',check);});
  }
  async function connected(pc) {
    if (pc.connectionState === 'connected') return;
    await new Promise((resolve,reject)=>{ const timer=setTimeout(()=>done(new Error('sfu_connect_timeout')),10000); function done(error){clearTimeout(timer);pc.removeEventListener('connectionstatechange',check);error?reject(error):resolve();} function check(){if(pc.connectionState==='connected')done();else if(['failed','closed'].includes(pc.connectionState))done(new Error('sfu_disconnected'));} pc.addEventListener('connectionstatechange',check);check(); });
  }
  const health = new Map();
  const watchdog = setInterval(async()=>{
    if(stopped)return;
    try { for(const pc of [publisher,...receivers.values()]) {
      if(!pc || !pc.getStats)continue;
      if(['failed','closed'].includes(pc.connectionState))throw new Error('sfu_disconnected');
      if(pc.connectionState!=='connected')continue;
      const report=await pc.getStats(); let packets=0; for(const stat of report.values()) if(stat.type==='outbound-rtp'||stat.type==='inbound-rtp')packets+=(stat.packetsSent||0)+(stat.packetsReceived||0);
      const old=health.get(pc);const now=performance.now();if(!old||old.packets!==packets)health.set(pc,{packets,at:now});else if(now-old.at>20000)throw new Error('sfu_media_idle');
    }} catch { if(!stopped){stop();onFailure();} }
  },5000);
  watchdog.unref?.();
  function publish() {
    if(publishing)return publishing;
    publishing=(async()=>{
      const pc=peer();publisher=pc;for(const track of stream.getTracks())pc.addTransceiver(track,{direction:'sendonly',streams:[stream]});
      await request('create','publish'); opus(pc); const offer=await pc.createOffer(); offer.sdp=lowDelay(offer.sdp);await pc.setLocalDescription(offer);await gather(pc);
      const result=await request('publish','publish',{mid:pc.getTransceivers()[0].mid,description:pc.localDescription.toJSON()});
      if(!result.sessionDescription)throw new Error('sfu_missing_answer');await pc.setRemoteDescription(result.sessionDescription);await connected(pc);
    })().catch(error=>{publisher?.close();publisher=null;publishing=null;request('close','publish').catch(()=>{});throw error;});
    return publishing;
  }
  async function subscribe(id,ontrack) {
    await publish();if(stopped)throw new Error('closed');
    const pc=peer(); receivers.set(id,pc);pc.ontrack=ontrack;
    try {
      await request('create',id);const result=await request('subscribe',id);
      if(!result.sessionDescription)throw new Error('sfu_missing_offer');await pc.setRemoteDescription(result.sessionDescription);
      if(result.sessionDescription.type==='offer') { opus(pc); const answer=await pc.createAnswer();answer.sdp=lowDelay(answer.sdp);await pc.setLocalDescription(answer);await gather(pc);await request('answer',id,{description:pc.localDescription.toJSON()}); }
      await connected(pc);return pc;
    } catch(error) {pc.close();receivers.delete(id);request('close',id).catch(()=>{});throw error;}
  }
  function close(id) {receivers.get(id)?.close();receivers.delete(id);request('close',id).catch(()=>{});}
  function stop() {if(stopped)return;clearInterval(watchdog); for(const id of receivers.keys())close(id);publisher?.close();request('close','publish').catch(()=>{});stopped=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error('closed'));}pending.clear();}
  return {receive,subscribe,close,stop,async publisherStats(){return publisher ? [...(await publisher.getStats()).values()] : [];}};
}
