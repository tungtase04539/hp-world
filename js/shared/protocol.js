// js/shared/protocol.js — wire protocol identifiers (ARCH §6.4). Pure ESM, shared by client worker, server and bots.
// Byte layouts live in js/shared/codec.js (the ONLY file that reads or writes the wire format).
// Bump PROTO_VERSION on any incompatible layout change; the server answers a mismatch with SYSTEM {code: RELOAD}.

export const PROTO_VERSION = 1;

// ---- client → server opcodes ----------------------------------------------------------------------------------------
export const C2S = Object.freeze(Object.defineProperties({
  HELLO: 0x01,
  READY: 0x02,
  STATE: 0x10,
  ACTION: 0x11,
  CHAT: 0x12,
  PING: 0x13,
  REPORT: 0x14,
}, { MATCH_INPUT: { value: 0x15 } }));

// ---- server → client opcodes ----------------------------------------------------------------------------------------
export const S2C = Object.freeze(Object.defineProperties({
  WELCOME: 0x81,
  SNAPSHOT: 0x82,
  NAMES: 0x83,
  EVENT: 0x84,
  STATS: 0x85,
  CHAT: 0x86,
  SYSTEM: 0x87,
  PONG: 0x88,
  CORRECT: 0x89,
  WORLD: 0x8a,
}, { MATCH_STATE: { value: 0x8b } }));

export const OP_NAMES = Object.freeze(Object.fromEntries([
  ...Object.entries(C2S).map(([k, v]) => [v, k]),
  ...Object.entries(S2C).map(([k, v]) => [v, k]),
  [C2S.MATCH_INPUT, 'MATCH_INPUT'], [S2C.MATCH_STATE, 'MATCH_STATE'],
]));

// ---- HELLO flags ----------------------------------------------------------------------------------------------------
export const HELLO_FLAG = Object.freeze({ RESUME: 1 });   // RESUME: a 16-byte resumeToken follows the ticket

// ---- SNAPSHOT flags -------------------------------------------------------------------------------------------------
export const SNAP_FLAG = Object.freeze({
  KEYFRAME: 1,      // full AOI state: every visible entity is in ENTER; the client drops its slot table first
  DELTA_P2: 2,      // P2: UPDATE theo trường, chỉ cho kết nối có CAPS.SNAP2 (§2.3); no-arg decoders reject it
  DEGRADED: 4,      // the server is on degrade level ≥ L1 (informational)
});

// ---- chat channels --------------------------------------------------------------------------------------------------
export const CHANNEL = Object.freeze({
  SAY: 0, SYSTEM: 1, PARTY: 2,   // PARTY reserved (GĐ4)
  DM: 3,        // Đợt 1: private message to the friend picked with ACTION DM_OPEN; S2C from = the fno the RECIPIENT uses
  BENCH: 4,     // Đợt 1: everyone sitting on the same bench; S2C from = netId (the sender sees their own line, like SAY)
  DM_SELF: 5,   // Đợt 1: S2C only — my own copy of a private message; from = the fno I use for the recipient
});

// ---- SYSTEM codes (S2C SYSTEM {code u8, arg u32}) -------------------------------------------------------------------
export const SYS = Object.freeze({
  KICK: 1,              // arg = KICK_REASON
  RESTART_IN: 2,        // arg = seconds until restart
  QUEUE_POS: 3,         // arg = position in queue (1-based)
  RELOAD: 4,            // proto / worldVersion mismatch → reload the page; arg = server PROTO_VERSION
  BACKOFF: 5,           // arg = ms the client should wait before reconnecting
  BANNED: 6,            // arg = seconds remaining (0xFFFFFFFF = permanent)
  MUTED: 7,             // arg = seconds remaining
  SERVER_FULL: 8,       // arg = ETA seconds
  DUPLICATE_SESSION: 9, // this account connected elsewhere
  AUTH_FAILED: 10,      // ticket invalid / expired / reused; arg = AUTH_REASON
  RESUMED: 11,          // resume accepted; arg = netId
  DEGRADE: 12,          // arg = degrade level 0..4 (informational)
  NOT_IMPLEMENTED: 13,  // stub server answered (development only)
});

export const KICK_REASON = Object.freeze({
  ADMIN: 1, CHEAT: 2, ABUSE: 3, IDLE: 4, SHUTDOWN: 5, PROTOCOL: 6, BACKPRESSURE: 7,
  PLAYTIME: 8,          // out of play time for today (see PLAYTIME_KIND.OVER)
  ACCOUNT_DELETED: 9,   // the owner erased this account on the player's request (Đợt 0 D0-15, DOT0_SPEC §3 D0-15)
});
export const AUTH_REASON = Object.freeze({ BAD_TICKET: 1, EXPIRED: 2, REUSED: 3, BAD_RESUME: 4, NO_HELLO: 5 });

// ---- CORRECT reasons ------------------------------------------------------------------------------------------------
export const CORRECT_REASON = Object.freeze({
  SPEED: 1, TIME: 2, WATER: 3, OUT_OF_BOUNDS: 4, TELEPORT: 5, MODE: 6, RESPAWN: 7, SERVER_MOVE: 8, HEIGHT: 9,
});

// ---- ACTION types (C2S ACTION {reqId u16, type u8, target u32, arg u32}) --------------------------------------------
export const ACTION = Object.freeze(Object.defineProperties({
  INTERACT: 1, BUY: 2, EAT: 3, DRINK: 4, MOUNT: 5, DISMOUNT: 6, JOB_ACCEPT: 7, JOB_PICKUP: 8, JOB_DELIVER: 9,
  EMOTE: 10, TALK: 11, CLAIM_PICKUP: 12, GIVE: 13, INVITE: 14, BLOCK_PLAYER: 15, UNBLOCK_PLAYER: 16, CALL_MOTO: 17,
  CAPS: 18,        // arg = CAPS bitmask (SOCIAL1); sent after READY and after every RESUMED — see §0.5
  TEA_INVITE: 19,  // target = netId of the person invited for iced tea
  TEA_ANSWER: 20,  // target = inviteId, arg = 1 accept / 0 later
  DM_OPEN: 21,     // target = fno (my friend number); later C2S CHAT on CHANNEL.DM goes to that friend
  SIT: 22,         // target = bench index + 1 (js/shared/benches.js), arg = seat index
  STAND: 23,
  OUTFIT: 24,      // arg = outfit id (0 = everyday clothes)
  PROP: 25,        // arg = held prop id (0 = empty hands)
  FOLLOW: 26,      // Đợt 2: target = fno (my friend number) → switch to that friend's channel
  APPEARANCE: 38, // N1: arg 0 male / 1 female; no arbitrary appearance bytes accepted
  CHANNEL_MOVE: 27, // Đợt 2: arg = destination channel; only 1 is accepted (back to the main channel)
  // XE V2 (24/10/2026): passenger seats on any vehicle. The SERVER decides seat, distance, consent, age and channel.
  RIDE_ASK: 31,    // target = netId of the driver; friends sit down at once, a stranger's request waits for the driver
  RIDE_ANSWER: 32, // driver: target = requestId, arg = 1 accept / 0 decline
  RIDE_LEAVE: 33,  // target = 0: I get off (passenger) · target = passenger netId: the driver asks them to get off
}, {
  // Non-enumerable additions keep legacy Object.entries(ACTION) snapshots byte-for-byte stable.
  QUEST_INTENT: { value: 28 }, // target = catalog handle in this connection; arg = quest opcode
  JOB_INTENT: { value: 29 },   // target = offer handle in this connection; arg = accept/finish opcode
  M4_ENTER: { value: 50 }, // D4: validated walking shortcut at the stadium main gate
  SHUTTLE_KICK: { value: 40 }, SHUTTLE_INVITE: { value: 41 },
  SHUTTLE_ANSWER: { value: 42 }, SHUTTLE_QUICK: { value: 43 },
}));

// ---- EVENT types (S2C EVENT {type u16, args i32[≤ 8]}) — codes + params, the client localises with i18n.t() --------
export const EVENT = Object.freeze(Object.defineProperties({
  ACTION_RESULT: 1,     // args: [reqId, resultCode, ...]
  CHAT_REJECTED: 2,     // args: [CHAT_CODE, retryAfterMs]
  REPORT_RESULT: 3,     // args: [REPORT_CODE]
  SUPPORT_LINE: 4,      // self-harm keyword → show the support-line message (no args)
  PLAYER_AWAY: 5,       // args: [netId, away 0|1]
  WEATHER_WARN: 6,      // args: [kind, startsInS]
  SANCTION: 7,          // args: [kind, seconds]
  PLAYTIME: 8,          // args: [PLAYTIME_KIND, usedMinToday, limitMin (0 = no limit), minutesUntilReset]
  CHAT_MODE: 9,         // args: [CHAT_MODE, CHAT_MODE_REASON, waitMin (0 = not applicable)]
  EMOTE: 10,            // args: [netId, emoteId] (emoteId 0 = stop a looping emote)
  LOOK: 11,             // args: [netId, lo, hi] — 8 appearance bytes: lo = b0|b1<<8|b2<<16|b3<<24, hi = b4|b5<<8|b6<<16|b7<<24
  TEA: 12,              // args: [TEA_KIND, netId of the other person, inviteId]
  FRIEND: 13,           // args: [FRIEND_KIND, fno, arg] — ADDED arg = 0 tea / 1 code; ONLINE/AREA arg = SPAWNS index + 1 (0 = hidden)
  BENCH: 14,            // args: [BENCH_KIND, benchIdx + 1, seat, freeHere 0|1, netId (JOINED/LEFT_OTHER) or 0]
  TRUST: 15,            // args: [level, nextLevel (−1 = none), waitS, needPlayS, needAgeS, reason, capsBits]
  CHANNEL: 16,          // Đợt 2: args: [channel (1..), openCount, CHANNEL_REASON]
  RIDE: 20,             // XE V2: args: [RIDE_KIND, otherNetId, requestId | seat, vmode of the vehicle] — only after CAPS.RIDE
}, {
  QUEST_CAPS: { value: 17 },  // args: [1, revision]; the only proof the server supports QUEST3
  QUEST_DELTA: { value: 18 }, // args: [revision]; gap requires GET /v1/quest3/state
  JOB_DELTA: { value: 19 },   // args: [contract revision]; personal only
  // Gameplay v2 invalidations, gated by CAPS.V2; args in shared/v2/push_wire.js.
  // Reserve 64..80 without changing legacy Object.entries(EVENT) snapshots.
  V2_SHIFT_DONE: { value: 64 },
  V2_SHOP_SALE: { value: 65 },
  V2_TILL_FILLED: { value: 66 },
  V2_LOT_CHANGED: { value: 67 },
  V2_QUEUE_OFFER: { value: 68 },
  V2_SO_SEEN: { value: 69 },
  V2_SO_CONFIRMED: { value: 70 },
  V2_RELATIONSHIP_GAIN: { value: 71 },
  V2_STREET_START: { value: 72 },
  V2_STREET_END: { value: 73 },
  V2_REP_UPDATED: { value: 74 },
  V2_CUP_UPDATED: { value: 75 },
  V2_NEEDS_BUFF: { value: 76 },
  V2_SERVICE_DONE: { value: 77 },
  V2_FLEET_CHANGED: { value: 78 },
  V2_HOME_CHANGED: { value: 79 },
  V2_STORY_PROGRESS: { value: 80 },
  V2_REP_CHANGED: { value: 81 },
  M4_CAPS: { value: 100 }, // [1, rulesVersion]; proof, only when HPW_LT4V4=1
  SHUTTLE_FLIGHT: { value: 90 }, SHUTTLE_POINT: { value: 91 },
  SHUTTLE_END: { value: 92 }, SHUTTLE_INVITE: { value: 93 }, SHUTTLE_QUICK: { value: 94 },
}));
// EVENT RIDE args[0]. To the passenger: SEATED [k, driver, seat, vmode] / DECLINED / EXPIRED [k, driver, reqId] /
// LEFT [k, driver, seat, RIDE_END]. To the driver: ASK [k, passenger, reqId] / JOINED [k, passenger, seat] /
// GONE [k, passenger, seat, RIDE_END].
export const RIDE_KIND = Object.freeze({ ASK: 1, SEATED: 2, DECLINED: 3, EXPIRED: 4, LEFT: 5, JOINED: 6, GONE: 7 });
export const RIDE_END = Object.freeze({ SELF: 1, DRIVER: 2, DISMOUNT: 3, FAR: 4, OFFLINE: 5, CHANNEL: 6 });

// EVENT PLAYTIME args[0]
export const PLAYTIME_KIND = Object.freeze({ REMINDER: 1, WARN: 2, OVER: 3 });
// EVENT CHAT_MODE args[0] / args[1]
export const CHAT_MODE = Object.freeze({ PRESET: 0, FREE: 1 });
export const CHAT_MODE_REASON = Object.freeze({
  NONE: 0, AGE: 1, NEW_ACCOUNT: 2, PLAY_TIME: 3, SANCTION: 4, SWITCH_OFF: 5, UNKNOWN_AGE: 6,
  BACKLOG: 7,     // Đợt 1: the moderation backlog doubles the threshold for accounts that never reached the level
  REPORTS: 8,     // Đợt 1: a confirmed report keeps level 2 away for 30 days
  OWNER_CAP: 9,   // Đợt 1: the owner's trust_cap holds the account below level 2
});

// ---- Đợt 1 (DOT1_SPEC §2.1) — capability handshake and social kinds ---------------------------------------------------
// Đợt 2 (DOT2_SPEC §2.1): SNAP2 = the connection decodes UPDATE P2 (§2.3); CHANNELS = it understands
// EVENT CHANNEL and FRIEND_KIND.CHANNEL. Both bits belong to the CONNECTION and reset on every attach/RESUME.
export const CAPS = Object.freeze(Object.defineProperties({ SOCIAL1: 1, SNAP2: 2, CHANNELS: 4, RIDE: 16 }, {
  QUEST3: { value: 8 }, V2: { value: 32 },
  M4: { value: 128 }, // 64 reserved for DACAU2B (D2)
  SHUTTLE2: { value: 64 },
}));
export const TEA_KIND = Object.freeze({ INVITE: 1, ACCEPTED: 2, DECLINED: 3, EXPIRED: 4 });
// Đợt 2: CHANNEL = a friend is on another channel — EVENT FRIEND [6, fno, channel] (0 = same channel as me / unknown).
export const FRIEND_KIND = Object.freeze({ ADDED: 1, REMOVED: 2, ONLINE: 3, OFFLINE: 4, AREA: 5, CHANNEL: 6 });
export const CHANNEL_REASON = Object.freeze({ JOIN: 0, OVERFLOW: 1, FOLLOW: 2, MOVE: 3, DRAINING: 4, MEET: 5 });
export const BENCH_KIND = Object.freeze({ SEATED: 1, LEFT: 2, JOINED: 3, LEFT_OTHER: 4 });
export const TRUST_LEVEL = Object.freeze({ NEW: 0, KNOWN: 1, LOCAL: 2 });
// One bit per grant computed by trustFor(); the EVENT TRUST capsBits field is the OR of the bits that are on.
export const TRUST_CAP_BIT = Object.freeze({ FREE_SAY: 1, FREE_BENCH: 2, READ_FREE: 4, TEA_INVITE: 8, DM: 16, FREE_DM: 32,
  EXACT_SHARE: 64, FRIEND_CODE: 128 });

// EVENT ACTION_RESULT args[1] (integration 15/10/2026: moved here from server/src/game/gateway.js)
export const ACTION_RESULT = Object.freeze({
  OK: 0, UNSUPPORTED: 1, BUSY: 2, INVALID: 3, DENIED: 4,
  RATE: 5,      // Đợt 1: too many requests of this kind (tea invite, outfit change …)
  TOO_FAR: 6,   // Đợt 1: the target/bench is out of reach
  ALREADY: 7,   // Đợt 1: already seated / already friends
});
// EVENT SANCTION args[0] (args[1] = seconds left; 0xFFFFFFFF = permanent). A shadow mute is never sent to the player.
export const SANCTION_KIND = Object.freeze({ MUTE: 1, BAN: 2, KICK: 3, WARN: 4 });

export const CHAT_CODE = Object.freeze({
  OK: 0, RATE: 1, DUPLICATE: 2, TOO_LONG: 3, EMPTY: 4, BLOCKED: 5, MUTED: 6, SLOW_MODE: 7, CHANNEL: 8,
  PRESET_ONLY: 9,       // free text sent while the account may only use preset phrases
  PERSONAL_INFO: 10,    // personal details: phone number, link, social handle, home address, school name
  NOT_FRIEND: 11,       // Đợt 1: CHANNEL.DM used without a friendship picked through DM_OPEN
  DM_DENIED: 12,        // Đợt 1: the DM gate refused this pair / this content
  OFFLINE: 13,          // Đợt 1: the friend is not online (or hides their online state)
  NOT_SEATED: 14,       // Đợt 1: CHANNEL.BENCH used without sitting on a bench
});
export const REPORT_CODE = Object.freeze({ OK: 0, RATE: 1, UNKNOWN_TARGET: 2, SELF: 3, DUPLICATE: 4 });
export const REPORT_REASON = Object.freeze({ CHAT_ABUSE: 1, HARASSMENT: 2, CHEATING: 3, SPAM: 4, BAD_NAME: 5, OTHER: 6 });

// ---- WebSocket close codes ------------------------------------------------------------------------------------------
export const CLOSE = Object.freeze({
  NORMAL: 1000,
  GOING_AWAY: 1001,
  POLICY: 1008,         // malformed / abusive traffic
  TOO_BIG: 1009,
  AUTH: 4001,
  DUPLICATE: 4002,
  BANNED: 4003,
  PROTO: 4004,
  FULL: 4005,
  RATE: 4006,
  HELLO_TIMEOUT: 4007,
  BACKPRESSURE: 4008,
  KICKED: 4009,
  SHUTDOWN: 4010,
});

// ---- STATS bits (S2C STATS mask) ------------------------------------------------------------------------------------
// v2 (G0b): STATS 0x85 is reused for Bụng no / Sức via STAT.HUNGER /
// STAT.STAMINA; no new opcode or protocol version.
export const STAT = Object.freeze({ HUNGER: 0, THIRST: 1, STAMINA: 2, HEALTH: 3, HEAT: 4, MONEY: 5 });
export const STAT_COUNT_U8 = 5;   // bits 0..4 carry {value u8, rate i8}; bit 5 carries money as unsigned LEB128

// ---- weather kinds (WELCOME weather block / WORLD) ------------------------------------------------------------------
export const WEATHER = Object.freeze({ CLEAR: 0, CLOUDY: 1, DRIZZLE: 2, RAIN: 3, THUNDER: 4, STORM: 5, FOG: 6 });

// ---- HTTP API error codes (JSON {error: <code>}) --------------------------------------------------------------------
export const API_ERR = Object.freeze({
  BAD_REQUEST: 'bad_request',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  RATE_LIMITED: 'rate_limited',
  INVITE_REQUIRED: 'invite_required',
  INVITE_INVALID: 'invite_invalid',
  NICK_INVALID: 'nickname_invalid',
  PROTO_MISMATCH: 'proto_mismatch',
  SERVER_FULL: 'server_full',
  NOT_IMPLEMENTED: 'not_implemented',
  INTERNAL: 'internal',
  PAYLOAD_TOO_LARGE: 'payload_too_large',
  ORIGIN: 'origin_not_allowed',
  AGE_BAND_REQUIRED: 'age_band_required',
  BAD_AGE_BAND: 'bad_age_band',
  AGE_BLOCKED: 'age_blocked',
  AGE_CHANGE_DENIED: 'age_change_denied',
  PLAYTIME_OVER: 'playtime_over',
  FRIEND_CODE_INVALID: 'friend_code_invalid',
  FRIEND_LIMIT: 'friend_limit',
  FRIEND_EXISTS: 'friend_exists',
  FRIEND_DENIED: 'friend_denied',
  MEET_NOT_FOUND: 'meet_not_found',
  NOT_IN_WORLD: 'not_in_world',
  BAD_PLACE: 'bad_place',
  FRIEND_CONFIRM: 'friend_confirm',
  // Đợt 2 (DOT2_SPEC §2.1): Google is opt-in and never creates an account; badges import runs once per account.
  GOOGLE_DISABLED: 'google_disabled',
  GOOGLE_BAD_TOKEN: 'google_bad_token',
  GOOGLE_CONFLICT: 'google_conflict',
  GOOGLE_ALREADY_LINKED: 'google_already_linked',
  GOOGLE_NOT_LINKED: 'google_not_linked',
  BADGES_DONE: 'badges_done',
  BAD_PROGRESS: 'bad_progress',
});
