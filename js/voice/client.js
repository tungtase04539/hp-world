import { createCloudflareVoice } from './cloudflare.js';
import { audioSettings } from '../audio.js';
// Real microphone capture is opt-in. The game server alone grants peers and calls.
export function opusLowDelay(sdp) {
  return String(sdp).replace(/a=fmtp:(\d+) ([^\r\n]*useinbandfec[^\r\n]*)/g, (_, id, v) =>
    `a=fmtp:${id} ${v.replace(/;?\s*(minptime|usedtx|ptime|maxaveragebitrate|stereo)=[^;\r\n]*/g, '').replace(/^;+/, '')};minptime=20;usedtx=1;maxaveragebitrate=24000;stereo=0`).replace(/a=ptime:\d+/g, 'a=ptime:20').replace(/(m=audio[^\r\n]*\r?\n)(?!a=ptime:)/g, '$1a=ptime:20\r\n');
}
export function createVoice({ send, changed = () => {}, nameOf = id => '#' + id, tier = 'full' }) {
  let sfu = null;
  let initialized = false, rawStream = null, outboundGain = null, focused = true, voiceUntil = 0, enabling = null, defaultsApplied = false;
  let policy = {}, roster = [], stream = null, context = null, capture = null, generation = 0;
  let lastConfig = 0;
  let proximity = false, dnd = false, held = false, automatic = false, activeCall = null, error = '', speaking = false, lastFrame = 0, ducked = false;
  const peers = new Map(), blocked = new Set(), volumes = new Map();
  const syncOutput = () => {
    const settings = audioSettings(), level = settings.muted ? 0 : settings.master * settings.voice;
    for (const p of peers.values()) if (p.gain) p.gain.gain.value = level * (volumes.get(p.id) ?? 1);
  };
  const notify = () => changed(api.snapshot());
  const allowed = () => !!(policy.available !== false && policy.enabled && (policy.proximity || policy.calls));
  const tx = m => send(m);
  const config = () => { lastConfig=performance.now(); tx({ type: 'voice.config', microphone: !!stream, proximity: proximity && !!policy.proximity && !activeCall, dnd }); };
  const closePeer = id => { const p = peers.get(id); if (!p) return; peers.delete(id); p.pc?.close(); if(p.audio){p.audio.pause();p.audio.srcObject=null;} if (p.sfu) sfu?.close(id); for (const n of [p.source,p.gain,p.pan,p.analyser,p.elementSource,p.pump]) { try { n?.disconnect(); } catch {} } };
  function silence() { held = false; speaking = false; voiceUntil = 0; if (outboundGain) outboundGain.gain.value = 0; if (ducked) { ducked = false; globalThis.dispatchEvent?.(new CustomEvent('hp:voice-speaking', { detail: false })); } }
  function stop() { const hadMicrophone = !!stream; globalThis.removeEventListener?.('hp-audio-settings', syncOutput); generation++; sfu?.stop(); sfu = null; silence(); for (const id of [...peers.keys()]) closePeer(id); for (const t of [...(stream?.getTracks() || []), ...(rawStream?.getTracks() || [])]) t.stop(); stream = rawStream = null; outboundGain = null; capture?.disconnect(); capture = null; context?.close().catch(() => {}); context = null; roster = []; activeCall = null; if (hadMicrophone) config(); notify(); }
  function syncDucking() { const active=focused&&(speaking||[...peers.values()].some(p=>p.talking));if(active!==ducked){ducked=active;globalThis.dispatchEvent?.(new CustomEvent('hp:voice-speaking',{detail:ducked}));} }
  function gate() { const enabled = allowed() && !!stream && focused && (!activeCall || activeCall.action === 'accepted') && (held || (automatic && performance.now() < voiceUntil)); if (outboundGain) outboundGain.gain.value = enabled ? 1 : 0; speaking = enabled && rms(capture?.meter) > .015; syncDucking(); notify(); }
  async function enable() {
    if(enabling)return enabling;
    enabling=enableMicrophone().finally(()=>{enabling=null;});
    return enabling;
  }
  async function enableMicrophone() {
    if (!allowed()) return false;
    if (stream) { await context?.resume(); return true; }
    const epoch = generation;
    try {
      const captured = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, sampleRate: 48000, latency: .01 }, video: false });
      if (epoch !== generation || !allowed()) { captured.getTracks().forEach(t => t.stop()); return false; }
      globalThis.addEventListener?.('hp-audio-settings', syncOutput);
      rawStream = captured; context = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 }); await context.resume();
      capture = context.createMediaStreamSource(rawStream); outboundGain = context.createGain(); outboundGain.gain.value = 0; const destination = context.createMediaStreamDestination(); capture.connect(outboundGain); outboundGain.connect(destination); stream = destination.stream; const analyser = context.createAnalyser(); analyser.fftSize = 256; capture.connect(analyser); capture.meter = analyser;
      error = ''; config(); gate(); await sync(); return true;
    } catch (e) { error = e.name || 'microphone'; notify(); return false; }
  }
  function output(p, track) {
    if (!context || blocked.has(p.id)) return;
    // Chromium needs a media element to start remote WebRTC playout; audio is mixed only by Web Audio.
    p.audio = new Audio(); p.audio.srcObject = new MediaStream([track]);
    // Muting the element or setting its volume to zero also silences Chromium's
    // remote MediaStreamSource. Redirect its direct output into a silent graph instead.
    p.elementSource = context.createMediaElementSource(p.audio); p.pump = context.createGain(); p.pump.gain.value = 0;
    p.elementSource.connect(p.pump).connect(context.destination);
    p.source = context.createMediaStreamSource(p.audio.srcObject); p.audio.play().catch(() => {}); p.gain = context.createGain(); p.pan = context.createPanner();
    p.pan.panningModel = 'HRTF'; p.pan.distanceModel = 'linear'; p.pan.refDistance = 15; p.pan.maxDistance = 25; p.pan.rolloffFactor = 1;
    p.analyser = context.createAnalyser(); p.analyser.fftSize = 256;
    p.source.connect(p.analyser); p.analyser.connect(p.gain); p.gain.connect(p.pan); p.pan.connect(context.destination);
    syncOutput();
  }
  async function add(row) {
    const id = Number(row.id); if (peers.has(id) || blocked.has(id) || !stream) return;
    if (policy.provider === 'cloudflare' && row.kind !== 'call') {
      if (!sfu) sfu = createCloudflareVoice({ send: tx, iceServers: policy.iceServers, stream, lowDelay: opusLowDelay, onFailure: () => { sfu = null; for (const [id,p] of peers) if (p.sfu) closePeer(id); error = 'connection'; notify(); } });
      const p = { id, row, pc: null, talking: false, sfu: true }; peers.set(id,p);
      try { const pc = await sfu.subscribe(id, e => { if (peers.get(id) === p) output(p,e.track); }); if (peers.get(id) !== p) pc.close(); else p.pc = pc; }
      catch { if (peers.get(id) === p) closePeer(id); error = 'connection'; notify(); }
      return;
    }
    const pc = new RTCPeerConnection({ iceServers: policy.iceServers || [], iceTransportPolicy: policy.provider === 'cloudflare' || row.relay ? 'relay' : 'all', bundlePolicy: 'max-bundle' });
    const p = { id, row, pc, candidates: [], talking: false }; peers.set(id, p);
    for (const track of stream.getTracks()) { const sender = pc.addTrack(track, stream); const param = sender.getParameters(); param.encodings ||= [{}]; param.encodings[0].maxBitrate = tier === 'lite' ? 16000 : 24000; sender.setParameters(param).catch(() => {}); }
    pc.onicecandidate = e => { if (e.candidate && peers.get(id) === p) tx({ type: 'voice.signal', to: id, candidate: e.candidate.toJSON() }); };
    pc.ontrack = e => { if (peers.get(id) === p) output(p, e.track); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { closePeer(id); notify(); } };
    if (Number(policy.selfId) < id) {
      const offer = await pc.createOffer(); offer.sdp = opusLowDelay(offer.sdp); await pc.setLocalDescription(offer);
      if (peers.get(id) === p) tx({ type: 'voice.signal', to: id, description: pc.localDescription.toJSON() });
    }
  }
  async function sync() {
    const nearLimit = tier === 'lite' || Number(tier) <= 1 ? 3 : 6;
    const selected = [...roster.filter(r => r.kind === 'call'), ...roster.filter(r => r.kind !== 'call').slice(0, nearLimit)].filter(r => !blocked.has(Number(r.id))).slice(0, nearLimit + 1), ids = new Set(selected.map(r => Number(r.id)));
    for (const id of [...peers.keys()]) if (!ids.has(id)) closePeer(id);
    for (const row of selected) { let p = peers.get(Number(row.id)); if (p && !!p.row.relay !== !!row.relay) { closePeer(p.id); p = null; } if (p) p.row = row; else await add(row); }
    gate();
  }
  async function receive(m) {
    try {
      if (m.type === 'voice.sfu') { sfu?.receive(m); return; }
      if (m.type === 'voice.policy') {
        policy = { ...policy, ...m }; if (!allowed()) stop(); else {
          if (!defaultsApplied) { proximity = !!policy.proximity && policy.defaultProximity === true; defaultsApplied = true; }
          if (!policy.proximity) proximity = false;
        } notify();
      } else if (m.type === 'voice.roster') { roster = (m.peers || []).filter(r => Number.isInteger(r.id)); policy.selfId = m.selfId ?? policy.selfId; await sync(); }
      else if (m.type === 'voice.signal') {
        const p = peers.get(Number(m.from)); if (!p || !p.pc || p.sfu || blocked.has(p.id)) return;
        if (m.description) {
          await p.pc.setRemoteDescription(m.description); for (const c of p.candidates.splice(0)) await p.pc.addIceCandidate(c);
          if (m.description.type === 'offer') { const answer = await p.pc.createAnswer(); answer.sdp = opusLowDelay(answer.sdp); await p.pc.setLocalDescription(answer); tx({ type: 'voice.signal', to: p.id, description: p.pc.localDescription.toJSON() }); }
        } else if (m.candidate) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.candidate); else p.candidates.push(m.candidate); }
      } else if (m.type === 'voice.call') {
        if (['incoming','ringing','accepted'].includes(m.action)) { silence(); for (const id of [...peers.keys()]) closePeer(id); sfu?.stop(); sfu=null; activeCall = { ...m }; }
        else { activeCall = null; silence(); if (!proximity) stop(); }
        config();
        error = ['denied','busy','missed'].includes(m.action) ? m.action : ''; notify();
      }
    } catch (e) { error = 'connection'; notify(); }
  }
  const rms = a => { if (!a) return 0; const b = new Float32Array(a.fftSize); a.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((s,x) => s + x*x,0)/b.length); };
  const api = {
    receive, enable, stop,
    connect() { if (!initialized) { initialized = true; config(); } },
    focus(on) { focused = !!on; if (!focused) silence(); gate(); },
    disable() { proximity = false; automatic = false; api.hangup(); config(); stop(); },
    disconnected() { initialized = false; defaultsApplied = false; policy = {}; proximity = false; stop(); },
    hold(on) { held = !!on; gate(); },
    automatic(on) { automatic = !!on; gate(); },
    proximity(on) { proximity = !!on && !!policy.proximity; config(); notify(); },
    dnd(on) { dnd = !!on; config(); notify(); },
    async call(target) { if (policy.calls && await enable()) tx({ type: 'voice.call', action: 'invite', target: Number(target) }); },
    async answer() { const call = activeCall; if (call && await enable() && activeCall?.callId === call.callId) tx({ type: 'voice.call', action: 'accept', callId: call.callId }); },
    async joinClub(result) { if(!result?.ok || result.provider!=='cloudflare' || !result.sfuOnly || !result.hideIp || policy.provider!=='cloudflare')throw Error('voice_unavailable');if(!await enable())throw Error('microphone'); },
    hangup() { if (activeCall) tx({ type: 'voice.call', action: activeCall.action === 'incoming' ? 'reject' : 'hangup', callId: activeCall.callId }); for (const [id,p] of peers) if (p.row.kind === 'call') closePeer(id); silence(); if (!proximity) stop(); notify(); },
    volume(id,v) { volumes.set(Number(id),Math.max(0,Math.min(1,Number(v)||0))); syncOutput(); notify(); },
    block(id) { blocked.add(Number(id)); closePeer(Number(id)); notify(); },
    frame(position = {}, yaw = 0) {
      if (!context || performance.now()-lastFrame < 80) return; lastFrame = performance.now();
      if(lastFrame-lastConfig>240000)config();
      const l = context.listener; l.setPosition(position.x||0,position.y||0,position.z||0); l.setOrientation(-Math.sin(yaw),0,-Math.cos(yaw),0,1,0);
      if (rms(capture?.meter) > .015) voiceUntil = performance.now() + 180;
      let remoteTalking = false;
      for (const p of peers.values()) { if (!p.pan) continue; const r = p.row; const call = r.kind === 'call'||r.kind === 'club'; p.pan.setPosition(call ? position.x||0 : r.x||0, call ? position.y||0 : r.y||0, call ? position.z||0 : r.z||0); p.talking = rms(p.analyser) > .015; remoteTalking ||= p.talking; }
      syncOutput(); gate();
      notify();
    },
    snapshot: () => ({ policy: { ...policy }, microphone: !!stream, proximity, dnd, automatic, held, speaking, call: activeCall && { ...activeCall }, error, peers: [...peers.values()].map(p => ({ id:p.id, name:nameOf(p.id), kind:p.row.kind, talking:p.talking, volume:volumes.get(p.id)??1, state:p.pc?.connectionState || 'connecting' })) }),
    async stats() { const rows=await Promise.all([...peers.values()].map(async p => ({ id:p.id, stats:[...(p.pc ? await p.pc.getStats() : new Map())].map(([,v]) => v) }))); if(sfu)rows.push({id:'publish',stats:await sfu.publisherStats()}); return rows; },
  };
  return api;
}
