// Additive protocol 1 extension. All mode identifiers live here, never in protocol.js.
export const M4_IN = Object.freeze({SEAT:1, STAND:2, READY:3, PICK_MODE:4, CAPTAIN:5, INVITE:6, ROOM:7, CALL:8,
  QUEUE:9, DEVICE:10, LEAVE_MATCH:11, REJOIN:12, PRAISE:13, CALIB:14, TAP:16, BRACE:17, PACE:18,
  ORDER:24, SHOT:25, DIVE:26, GOLD:27, GUESS:28});
export const M4_OUT = Object.freeze({LOBBY:1, START:2, TICK:3, SPECTATE:4, EVENT:5, RESULT:6, PRAISED:7,
  INVITE:8, CALL:9, QUEUE_TURN:10, REJOIN_OFFER:11, CALIB_START:12});
export const M4_EV = Object.freeze({JUDGE:1, UNITY:2, PACE_NOTICE:3, ROUND_START:4, ROUND_WIN:5, REST:6,
  HOLD:7, NEAR:8, BRACE_MAX:9, TIRED:10, CALLER:11, MATE_LOST:12, MATE_BACK:13, ABORTED:14,
  REWARD:15, REFUSED:16, AFK_WARNING:17});
export const M4_PHASE = Object.freeze({WAITING:0, READY:1, COUNTDOWN:2, LIVE:3, PAUSED:4, RESULT:5, CLOSED:6});
export const M4_MODE = Object.freeze({TUG:1, PENALTY:2});
export const M4_CODE = Object.freeze({OK:0, INVALID:1, TOO_FAR:2, ON_FOOT:3, BUSY:4, TEAM_FULL:5,
  HOST_ONLY:6, ROOM_CODE:7, NOT_FRIEND:8, OFFLINE:9, RATE:10, BLOCKED:11, AGE:12, QUEUE_FULL:13,
  NOT_SEATED:14, UNAVAILABLE:15, PLAYTIME:16, NOT_PARTY:17, HOLD:18});
export const M4_PRAISE = Object.freeze({FAIR:1, TEAMMATE:2, MOVE:3});
export const RATE_M4 = Object.freeze([6,10]);
export const RULES_VERSION = 1;
export const M4_RULES = Object.freeze({slots:2, seats:8, seatRadius:2, lobbyRadius:25, countdownMs:10000,
  newcomerMs:15000, inviteMs:90000, inviteRateMs:10000, holdsMax:3, callMs:60000, queueMax:16, queueHoldMs:20000,
  afkWarnMs:30000, afkStandMs:45000, afkInputMs:20000, afkTapRatio:.3, rejoinMs:60000, emptyAbortMs:10000,
  resultMs:30000, minHumans:2, win:2000, loss:1000, dailyCap:10000, praiseMax:3, playtimeMinS:480,
  lagMaxMs:400, claimFutureMs:30, claimDeviationMs:40, lagOutlierMs:120, calibMs:120, spectatorMax:150});
