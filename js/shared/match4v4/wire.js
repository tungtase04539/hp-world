/* vals layouts (signed i32 throughout; low clocks are reinterpreted as unsigned):
 * LOBBY phase,mode,flags,countdownMsLeft,roomCode,queueLen,seat[8].
 * START mode,slot,seed,netId[8],npcMask,rulesVersion. Header serverMs=startAt.
 * TICK/SPECTATE mode payload (TUG: the 19 values documented in packTug).
 * EVENT event,args[]. RESULT winner,roundsR,roundsB,mySeat,won,reward,todayTotal,capped,praiseLeft,flagged,leftEarly.
 * PRAISED count; INVITE fromNetId,seat,expiresS; CALL lobbyTeam,humans; QUEUE_TURN seat,holdS;
 * REJOIN_OFFER matchRef,secondsLeft,slot; CALIB_START t0Lo32,periodMs,n.
 * Named pairs cover every M4_OUT kind. No binary wire work here: codec.js owns bytes.
 */
export const lo32 = t => Math.trunc(t) >>> 0;
export const fromLo32 = (lo, refMs) => refMs + ((lo32(lo) - lo32(refMs)) | 0);
const fixed = (names, extra = 0) => [o => names.map(k => o[k] | 0), v => {
  if (!Array.isArray(v) || v.length !== names.length + extra) throw new RangeError('match vals length');
  return Object.fromEntries(names.map((k,i)=>[k,v[i]]));
}];
export function packLobby(o) { return [o.phase,o.mode,o.flags,o.countdownMsLeft,o.roomCode,o.queueLen,...o.seats].map(v=>v|0); }
export function unpackLobby(v) { if(v.length!==14)throw new RangeError('lobby');return {phase:v[0],mode:v[1],flags:v[2],countdownMsLeft:v[3],roomCode:v[4],queueLen:v[5],seats:v.slice(6)}; }
export function packStart(o) { return [o.mode,o.slot,o.seed,...o.netIds,o.npcMask,o.rulesVersion].map(v=>v|0); }
export function unpackStart(v) { if(v.length!==13)throw new RangeError('start');return {mode:v[0],slot:v[1],seed:v[2],netIds:v.slice(3,11),npcMask:v[11],rulesVersion:v[12]}; }
export const packTick = v => { if(v.length>24)throw new RangeError('tick'); return v.map(n=>n|0); };
export const unpackTick = packTick;
export const packSpectate = packTick, unpackSpectate = packTick;
export const packEvent = o => [o.event,...(o.args||[])].map(n=>n|0);
export const unpackEvent = v => {if(!v.length||v.length>32)throw new RangeError('event');return {event:v[0],args:v.slice(1)};};
export const [packResult,unpackResult] = fixed(['winner','roundsR','roundsB','mySeat','won','reward','todayTotal','capped','praiseLeft','flagged','leftEarly']);
export const [packPraised,unpackPraised] = fixed(['count']);
export const [packInvite,unpackInvite] = fixed(['fromNetId','seat','expiresS']);
export const [packCall,unpackCall] = fixed(['lobbyTeam','humans']);
export const [packQueueTurn,unpackQueueTurn] = fixed(['seat','holdS']);
export const [packRejoinOffer,unpackRejoinOffer] = fixed(['matchRef','secondsLeft','slot']);
export const [packCalibStart,unpackCalibStart] = fixed(['t0Lo32','periodMs','n']);
export const TUG_FIELDS = Object.freeze(['round','roundsR','roundsB','markerMm','roundEndLo32','paceR','paceB','nextPaceR','nextPaceB',
  'nextAtR','nextAtB','segT0R','segT0B','segBeatR','segBeatB','staminaPacked','judgPacked','callerSeatR','callerSeatB']);
export const [packTug,unpackTug] = fixed(TUG_FIELDS);
export const seatWord = (netId,bits) => ((netId & 65535) | bits << 16) | 0;
