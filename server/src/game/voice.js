// Voice signaling lives on the authenticated game socket. No audio is recorded here.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { canFreeDm } from '../../../js/shared/trust.js';

// Never forward private/public player ICE addresses, including relay raddr fields.
export const relayCandidate = s => s.replace(/ raddr \S+/g,' raddr 0.0.0.0').replace(/ rport \d+/g,' rport 0');
export function relaySdp(s) { return s.split(/\r?\n/).filter(l=>!l.startsWith('a=candidate:') || / typ relay(?: |$)/.test(l)).map(l=>l.startsWith('a=candidate:')?relayCandidate(l):l.startsWith('c=IN ')?'c=IN IP4 0.0.0.0':l.startsWith('o=')?l.replace(/IN IP[46] \S+/, 'IN IP4 0.0.0.0'):l.startsWith('a=rtcp:')?l.replace(/IN IP[46] \S+/, 'IN IP4 0.0.0.0'):l).join('\r\n'); }

export const VOICE_MAX_BYTES = 16384;
export function voicePolicy(s) {
  const enabled = !!s && !s.inMatch4v4 && s.state === 'active' && !!s.conn && s.kind === 'full'
    && ['16-17', '18+'].includes(s.ageBand) && s.trust?.level >= 1
    && !(s.lastSanctionMs > Date.now() - 7 * 86400000)
    // ADMIN1 (19/11): "cắt đàm thoại" — an un-revoked sanction of kind 'voice' (epoch ms; Infinity = no end date).
    && !(s.voiceCutUntil > Date.now());
  // Under-16 stays closed until a verified parental-consent service exists.
  const proximity = enabled && s.trust.level >= 2;
  return { enabled, calls: enabled, proximity, defaultProximity: proximity && s.ageBand === '18+' };
}

export function createVoice({ sessions, social, friends, trust, provider, now = Date.now, enabled = true, authorizeClub = async()=>false, voiceCut = null }) {
  const states = new Map(), calls = new Map();
  const send = (s, m) => { try { s.conn?.send(new TextEncoder().encode(JSON.stringify(m))); } catch {} };
  const state = (s) => {
    let v = states.get(s);
    if (!v) { v = { proximity: false, dnd: false, ready: false, window: now(), count: 0, invites: [], iceAt: -Infinity, iceServers: [], icePending: false, slots:new Map(), queue:Promise.resolve(), queued:0 }; states.set(s, v); }
    return v;
  };
  // voiceCut(accountId) → epoch ms (the chat service's sanction cache). Read on every decision, so a cut applies to a
  // session that joins later and a revoke re-opens voice without any per-session bookkeeping. A throw closes voice.
  const policy = (s) => { try { if(!enabled)throw new Error();if(voiceCut)s.voiceCutUntil=voiceCut(s.accountId);trust?.evaluate(s); return { ...voicePolicy(s), available: true }; } catch { return { enabled: false, calls: false, proximity: false, available: !!enabled }; } };
  const live = () => [...sessions.active].filter(s => s.conn && s.state === 'active');
  const id = s => s.netId ?? s.entity?.netId;
  const blocked = (a,b) => { try { return social.blocked(a,b) !== false; } catch { return true; } };
  const friend = (a,b) => { try { return !!friends.fnoOf(a.accountId,b.accountId) && !!friends.fnoOf(b.accountId,a.accountId); } catch { return false; } };
  const eligibleCall = (a,b) => policy(a).calls && policy(b).calls && canFreeDm(a.ageBand,b.ageBand) && friend(a,b) && !blocked(a,b);
  const callFor = s => [...calls.values()].find(c => c.a === s || c.b === s);
  function end(c, action = 'ended') {
    calls.delete(c.callId);
    for (const s of [c.a,c.b]) send(s,{type:'voice.call',action,callId:c.callId,peer:id(s === c.a ? c.b : c.a)});
  }
  function nearby(s) {
    if ((s.entity?.homeUntil || 0) > Date.now()) return [];
    if (!policy(s).proximity || !state(s).proximity || callFor(s)) return [];
    const candidates=[];
    if(typeof social.sessionsNear==='function')social.sessionsNear(s.entity.x,s.entity.z,25,r=>candidates.push(r),s.entity.channel);
    else candidates.push(...live());
    return candidates.filter(r => (r.entity?.homeUntil || 0) <= Date.now() && r !== s && state(r).ready && state(r).proximity && !callFor(r)
      && policy(r).proximity && canFreeDm(s.ageBand,r.ageBand) && !blocked(s,r) && s.entity?.channel === r.entity?.channel)
      .map(r => ({s:r,d:Math.hypot(s.entity.x-r.entity.x,s.entity.z-r.entity.z,(s.entity.y||0)-(r.entity.y||0))}))
      .filter(r => r.d <= 25).sort((a,b) => a.d-b.d || id(a.s)-id(b.s)).slice(0,6).map(r=>r.s);
  }
  function peers(s) {
    const c = callFor(s);
    if (c?.accepted && eligibleCall(c.a,c.b)) return [{s:s===c.a?c.b:c.a,kind:'call',callId:c.callId}];
    const room=state(s).clubRoom;
    if(room && policy(s).enabled && state(s).ready && provider.mode==='cloudflare')
      return live().filter(r=>r!==s && state(r).clubRoom===room && state(r).ready && policy(r).enabled && !callFor(r) && canFreeDm(s.ageBand,r.ageBand) && !blocked(s,r)).sort((a,b)=>id(a)-id(b)).slice(0,6).map(r=>({s:r,kind:'club'}));
    return nearby(s).filter(r => nearby(r).includes(s)).map(r=>({s:r,kind:'proximity'}));
  }
  function roster(s) {
    send(s,{type:'voice.roster',selfId:id(s),peers:peers(s).map(p=>({id:id(p.s),kind:p.kind,callId:p.callId,relay:provider.mode==='cloudflare',x:p.s.entity.x,y:p.s.entity.y,z:p.s.entity.z}))});
  }
  const mayPublish = s => state(s).microphone===true && policy(s).enabled
    && ((state(s).proximity&&policy(s).proximity) || !!state(s).clubRoom || callFor(s)?.accepted===true);
  function closeSlot(v,key) {
    const slot=v.slots.get(key);if(!slot)return;v.slots.delete(key);slot.revoked=true;
    // A revoke can race a tracks/new response. Close only after that caller's queued
    // mutation settles, using the updated mids, so a newly created track cannot escape.
    v.queue=v.queue.then(async()=>{
      if(slot.mids.length)await provider.sfu(slot.sessionId,'tracks/close',{tracks:slot.mids.map(mid=>({mid})),force:true});
    }).catch(()=>{});
  }
  function sweep() {
    for (const c of calls.values()) if (!eligibleCall(c.a,c.b) || !c.a.conn || !c.b.conn || (!c.accepted&&state(c.b).dnd)) end(c);
    else if (!c.accepted && now()-c.at>30000) end(c,'missed');
    for (const [s,v] of states) {
      if (!s.conn || s.state !== 'active') { const c=callFor(s); if(c)end(c); for(const key of v.slots.keys())closeSlot(v,key);states.delete(s); continue; }
      for(const key of v.slots.keys())if(!policy(s).enabled || (key==='publish'?!mayPublish(s):!peers(s).some(p=>id(p.s)===key)))closeSlot(v,key);
      if (v.ready) { send(s,{type:'voice.policy',...policy(s),provider:provider.mode,selfId:id(s)}); roster(s); }
    }
  }
  async function sfu(s,m) {
    if(state(s).clubRoom && !await authorizeClub(s,state(s).clubRoom)){state(s).clubRoom=null;sweep();throw new Error('denied');}
    const v=state(s),key=m.slot==='publish'?'publish':m.slot;
    const target=()=>peers(s).find(p=>id(p.s)===key)?.s;
    const allowed=()=>policy(s).enabled && (key==='publish'?mayPublish(s):(Number.isInteger(key)&&!!target()));
    const desc=d=>d && ['offer','answer'].includes(d.type)&&typeof d.sdp==='string'&&d.sdp.length<14000?{type:d.type,sdp:d.sdp}:null;
    if(provider.mode!=='cloudflare'||!allowed())throw new Error('denied');
    let slot=v.slots.get(key),result;
    if(m.operation==='create') {
      if(slot)throw new Error('session exists');
      result=await provider.sfu(null,'sessions/new',desc(m.description)?{sessionDescription:desc(m.description)}:undefined);
      if(typeof result.sessionId!=='string'||!allowed()||states.get(s)!==v)throw new Error('denied');
      slot={sessionId:result.sessionId,mids:[],revoked:false};v.slots.set(key,slot);
    } else {
      if(!slot||slot.revoked)throw new Error('missing session');
      if(m.operation==='publish'&&key==='publish'&&desc(m.description)&&typeof m.mid==='string'&&m.mid.length<12) {
        result=await provider.sfu(slot.sessionId,'tracks/new',{sessionDescription:desc(m.description),tracks:[{location:'local',mid:m.mid,trackName:'voice'}]});
      } else if(m.operation==='subscribe'&&key!=='publish') {
        const other=target();if(state(s).clubRoom && (!other || !await authorizeClub(other,state(s).clubRoom)))throw new Error('denied');
        const pub=states.get(target())?.slots.get('publish');if(!pub||!pub.mids.length||pub.revoked)throw new Error('publisher unavailable');
        result=await provider.sfu(slot.sessionId,'tracks/new',{tracks:[{location:'remote',sessionId:pub.sessionId,trackName:'voice'}]});
      } else if(m.operation==='answer'&&desc(m.description)?.type==='answer') {
        result=await provider.sfu(slot.sessionId,'renegotiate',{sessionDescription:desc(m.description)});
      } else if(m.operation==='close') {closeSlot(v,key);return {};}
      else throw new Error('invalid operation');
    }
    const tracks=Array.isArray(result.tracks)?result.tracks:[];
    for(const t of tracks)if(typeof t.mid==='string'&&!slot.mids.includes(t.mid))slot.mids.push(t.mid);
    if(result.errorCode||tracks.some(t=>t.errorCode)||!allowed()||slot.revoked||states.get(s)!==v){closeSlot(v,key);throw new Error('Realtime operation failed');}
    // Return only protocol fields. Credentials and arbitrary provider fields never enter a client envelope.
    return {sessionDescription:result.sessionDescription,requiresImmediateRenegotiation:result.requiresImmediateRenegotiation,tracks:tracks.map(t=>({mid:t.mid,trackName:t.trackName,location:t.location}))};
  }
  async function handle(s,m) {
    if (!s || s.state !== 'active' || !s.conn || !m || typeof m.type !== 'string') return;
    const v=state(s), t=now();
    if (t-v.window>=1000) { v.window=t; v.count=0; }
    if (++v.count>40) return;
    if (m.type==='voice.config') {
      v.ready=true; v.proximity=m.proximity===true && policy(s).proximity; v.dnd=m.dnd===true; v.microphone=m.microphone===true;
      if(v.icePending)return;
      if(policy(s).enabled && now()-v.iceAt>=240000) {
        v.icePending=true;
        try { v.iceServers=await provider.ice();v.iceAt=now();v.providerError=undefined; } catch {v.iceServers=[];v.iceAt=now();v.providerError='ice-unavailable';} finally {v.icePending=false;}
      }
      send(s,{type:'voice.policy',...policy(s),provider:provider.mode,selfId:id(s),iceServers:v.iceServers,error:v.providerError}); roster(s); return;
    }
    if (!v.ready || !policy(s).enabled) return;
    if(m.type==='voice.sfu') {
      if(v.queued>=8 || typeof m.reqId!=='string' || m.reqId.length>64)return;
      v.queued++;
      v.queue=v.queue.then(async()=>{
        try{send(s,{type:'voice.sfu',reqId:m.reqId,result:await sfu(s,m)});}catch{send(s,{type:'voice.sfu',reqId:m.reqId,error:'denied'});}finally{v.queued--;}
      });
      return v.queue;
    }
    if (m.type==='voice.signal') {
      const p=peers(s).find(p=>id(p.s)===m.to); if(!p)return;
      if(provider.mode==='cloudflare' && p.kind!=='call')return;
      const out={type:'voice.signal',from:id(s)};
      if (m.description && ['offer','answer'].includes(m.description.type) && typeof m.description.sdp==='string' && m.description.sdp.length<14000) out.description={type:m.description.type,sdp:provider.mode==='cloudflare'?relaySdp(m.description.sdp):m.description.sdp};
      else if (m.candidate === null || (m.candidate && typeof m.candidate.candidate==='string' && m.candidate.candidate.length<2048)) { if(provider.mode==='cloudflare' && m.candidate && !/ typ relay(?: |$)/.test(m.candidate.candidate))return; out.candidate=m.candidate?{candidate:provider.mode==='cloudflare'?relayCandidate(m.candidate.candidate):m.candidate.candidate,sdpMid:m.candidate.sdpMid,sdpMLineIndex:m.candidate.sdpMLineIndex}:null; }
      else return;
      send(p.s,out); return;
    }
    if (m.type!=='voice.call')return;
    if (m.action==='invite') {
      v.invites=v.invites.filter(at=>t-at<60000);
      if(v.invites.length>=3) {send(s,{type:'voice.call',action:'denied'});return;} v.invites.push(t);
      const f=friends.byFno(s.accountId,m.target), r=f?social.sessionOf(f.friendId):null;
      if(!r || !state(r).ready || !eligibleCall(s,r) || state(r).dnd || friends.prefsOf(r.accountId)?.showOnline!==true) {send(s,{type:'voice.call',action:'denied'});return;}
      if(callFor(s)||callFor(r)){send(s,{type:'voice.call',action:'busy'});return;}
      const c={a:s,b:r,callId:randomUUID(),at:t,accepted:false}; calls.set(c.callId,c);
      send(s,{type:'voice.call',action:'ringing',callId:c.callId,peer:id(r)});
      send(r,{type:'voice.call',action:'incoming',callId:c.callId,peer:id(s)});return;
    }
    const c=calls.get(m.callId);if(!c || (c.a!==s&&c.b!==s))return;
    if(m.action==='accept' && c.b===s && !c.accepted && !state(s).dnd && eligibleCall(c.a,c.b)) {
      c.accepted=true; for(const r of [c.a,c.b])send(r,{type:'voice.call',action:'accepted',callId:c.callId,peer:id(r===c.a?c.b:c.a)});sweep();
    } else if(['reject','hangup'].includes(m.action)) {end(c);sweep();}
  }
  return {handle,sweep,peers,policy,
    async joinClub(s,room){if(provider.mode!=='cloudflare'||!policy(s).enabled||!await authorizeClub(s,room))throw Object.assign(new Error('voice_unavailable'),{status:503,code:'voice_unavailable'});state(s).clubRoom=room;sweep();return {ok:true,voiceRoom:room,provider:'cloudflare',sfuOnly:true,hideIp:true};},
    async refreshClubs(){for(const [s,v]of states)if(v.clubRoom){let allowed=false;try{allowed=await authorizeClub(s,v.clubRoom);}catch{}if(!allowed)v.clubRoom=null;}sweep();},
    leave(s){const c=callFor(s);if(c)end(c);const v=states.get(s);if(v)for(const key of v.slots.keys())closeSlot(v,key);states.delete(s);},size:()=>states.size};
}

export function loadRealtimeCredentials(file = process.env.HP_VOICE_CREDENTIALS || 'C:/Users/Admin/.cloudflare/realtime.json') {
  try { const c=JSON.parse(readFileSync(file,'utf8')); return ['appId','appSecret','turnKeyId','turnKeyToken'].every(k=>typeof c[k]==='string'&&c[k])?c:null; } catch{return null;}
}
export function createRealtimeProvider(credentials, fetcher = fetch) {
  const mode=credentials?'cloudflare':'local-direct';
  async function request(url,token,body,method='POST') {
    const r=await fetcher(url,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw new Error('Realtime request failed');return r.json();
  }
  return {mode,async ice(){
    if(!credentials)return [];
    const r=await request(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(credentials.turnKeyId)}/credentials/generate-ice-servers`,credentials.turnKeyToken,{ttl:300});
    return r.iceServers || [];
  },async sfu(sessionId,operation,body){
    if(!credentials)throw new Error('Realtime credentials unavailable');
    if(!['sessions/new','tracks/new','renegotiate','tracks/close'].includes(operation))throw new Error('Invalid Realtime operation');
    const suffix=operation==='sessions/new'?'sessions/new':`sessions/${encodeURIComponent(sessionId)}/${operation}`;
    return request(`https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(credentials.appId)}/${suffix}`,credentials.appSecret,body,['renegotiate','tracks/close'].includes(operation)?'PUT':'POST');
  }};
}

export function register(app) {
  const provider=createRealtimeProvider(loadRealtimeCredentials(app.config.voice?.credentialsFile));
  // Local direct is a deliberately isolated QA mode, never an automatic public fallback.
  const localTest=app.config.voice?.localTest===true && ['127.0.0.1','::1','localhost'].includes(app.config.game.host);
  const authorizeClub=async(s,room)=>{
    if(!s||!/^club:[0-9a-f-]{36}$/.test(room))return false;
    const member=await app.db.one('SELECT club_id FROM game.club_members WHERE account_id=$1',[s.accountId]);
    if(!member||room!==`club:${member.club_id}`)return false;
    return !!(app.has('clubIdentity')?await app.get('clubIdentity').key(app.db,s.accountId):(await app.db.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[s.accountId]))?.subject);
  };
  // ADMIN1: resolved per call — a chat service without voiceCutUntil (trimmed feature list) means "never cut".
  const voiceCut=id=>{const chat=app.has('chat')?app.get('chat'):null;return typeof chat?.voiceCutUntil==='function'?chat.voiceCutUntil(id):0;};
  const service=createVoice({sessions:app.get('sessions'),social:app.get('social'),friends:app.get('friends'),trust:app.get('trust'),provider,authorizeClub,voiceCut,enabled:app.config.voice?.enabled===true && (provider.mode==='cloudflare'||localTest)});
  app.provide('voice',service);
  app.provide('clubVoice',{join:({accountId,room,sfuOnly,hideIp})=>{if(!sfuOnly||!hideIp)throw new Error('voice_unavailable');return service.joinClub(app.get('sessions').byAccount.get(accountId),room);}});
  app.bus.on('start',()=>app.timers.every(5000,'club_voice_membership',()=>service.refreshClubs().catch(()=>{})));
  app.get('social').onAdmit(s=>service.leave(s));
  app.bus.on('start',()=>app.timers.every(500,'voice_roster',()=>service.sweep()));
  app.bus.on('conn:close',({conn})=>{const s=conn.data?.session;if(s&&(!s.conn||s.conn===conn))service.leave(s);});
  app.bus.on('account:age_band',()=>service.sweep());
  // A cut (or its revoke) reaches an ONLINE player at once: the chat cache is already updated when this event fires,
  // sweep() re-reads the policy, ends the call, closes every SFU slot and sends voice.policy + an empty roster.
  app.bus.on('sanction',({accountId,kind}={})=>{
    if(kind==='voice'){const s=app.get('sessions').byAccount?.get(accountId);if(s){try{s.voiceCutUntil=voiceCut(accountId);}catch{s.voiceCutUntil=Infinity;}}}
    service.sweep();
  });
}
