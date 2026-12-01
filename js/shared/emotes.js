// js/shared/emotes.js — the 24 emotes of Đợt 1 (DOT1_SPEC §2.3). Pure ESM, imports only ./constants.js.
// Shared by the client (plays the animation), the server (range + mode check) and tests. Labels are self-written.
//
// `icon` is a plain emoji STRING drawn at run time by the player's own font — no image / glyph file is shipped.
// `durMs` is the length of one play (800–4000 ms); a looping emote has loop: true and durMs: 0 (it runs until the
// player sends EMOTE 0, moves > 0,5 m or changes mode — and the server stops it near a non-friend, §0.1).
// `modes` lists the MODE values in which the emote makes sense (W WALK, R RUN, S SIT, M MOTO, C CYCLO, B BOAT, P PILLION).

import { MODE } from './constants.js';

export const EMOTE_RADIUS = 40;        // m — same radius as the SAY chat channel
export const EMOTE_MIN_GAP_MS = 1500;  // minimum time between two emotes from one player

const W = MODE.WALK, R = MODE.RUN, S = MODE.SIT, M = MODE.MOTO, C = MODE.CYCLO, B = MODE.BOAT, P = MODE.PILLION;

export const EMOTES = Object.freeze([
  Object.freeze({ id: 1, key: 'wave', vi: 'Vẫy tay', en: 'Wave', icon: '👋', loop: false, durMs: 2000, modes: Object.freeze([W, R, S, M, C, B, P]) }),
  Object.freeze({ id: 2, key: 'bow', vi: 'Cúi chào', en: 'Bow', icon: '🙇', loop: false, durMs: 1800, modes: Object.freeze([W]) }),
  Object.freeze({ id: 3, key: 'clap', vi: 'Vỗ tay', en: 'Clap', icon: '👏', loop: false, durMs: 2400, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 4, key: 'laugh', vi: 'Cười', en: 'Laugh', icon: '😄', loop: false, durMs: 2000, modes: Object.freeze([W, S, M, C, B, P]) }),
  Object.freeze({ id: 5, key: 'point', vi: 'Chỉ đường', en: 'Point the way', icon: '👉', loop: false, durMs: 2000, modes: Object.freeze([W, S, M, P]) }),
  Object.freeze({ id: 6, key: 'dance', vi: 'Nhún nhảy', en: 'Dance', icon: '💃', loop: true, durMs: 0, modes: Object.freeze([W]) }),
  Object.freeze({ id: 7, key: 'nod', vi: 'Gật đầu', en: 'Nod', icon: '🙂', loop: false, durMs: 1200, modes: Object.freeze([W, S, M, C, B, P]) }),
  Object.freeze({ id: 8, key: 'shake', vi: 'Lắc đầu', en: 'Shake head', icon: '🙅', loop: false, durMs: 1200, modes: Object.freeze([W, S, M, C, B, P]) }),
  Object.freeze({ id: 9, key: 'think', vi: 'Suy nghĩ', en: 'Think', icon: '🤔', loop: false, durMs: 2500, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 10, key: 'surprise', vi: 'Ngạc nhiên', en: 'Surprised', icon: '😮', loop: false, durMs: 1500, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 11, key: 'sad', vi: 'Buồn', en: 'Sad', icon: '😢', loop: false, durMs: 2500, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 12, key: 'cheer', vi: 'Vui mừng', en: 'Cheer', icon: '🙌', loop: false, durMs: 2000, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 13, key: 'thumbs', vi: 'Tuyệt vời', en: 'Great', icon: '👍', loop: false, durMs: 1500, modes: Object.freeze([W, S, M, P]) }),
  Object.freeze({ id: 14, key: 'invite', vi: 'Mời', en: 'After you', icon: '🤲', loop: false, durMs: 1800, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 15, key: 'photo', vi: 'Chụp ảnh', en: 'Take a photo', icon: '📷', loop: false, durMs: 2500, modes: Object.freeze([W]) }),
  Object.freeze({ id: 16, key: 'fan', vi: 'Quạt mát', en: 'Fan yourself', icon: '🌬️', loop: true, durMs: 0, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 17, key: 'stretch', vi: 'Vươn vai', en: 'Stretch', icon: '🙆', loop: false, durMs: 2500, modes: Object.freeze([W]) }),
  Object.freeze({ id: 18, key: 'exercise', vi: 'Tập thể dục', en: 'Morning exercise', icon: '🤸', loop: true, durMs: 0, modes: Object.freeze([W]) }),
  Object.freeze({ id: 19, key: 'shuttle', vi: 'Đá cầu', en: 'Kick a shuttlecock', icon: '🦶', loop: true, durMs: 0, modes: Object.freeze([W]) }),
  Object.freeze({ id: 20, key: 'squat', vi: 'Ngồi xổm', en: 'Squat', icon: '⬇️', loop: true, durMs: 0, modes: Object.freeze([W]) }),
  Object.freeze({ id: 21, key: 'sing', vi: 'Hát', en: 'Sing', icon: '🎵', loop: true, durMs: 0, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 22, key: 'tea', vi: 'Cụng ly trà đá', en: 'Cheers with iced tea', icon: '🍵', loop: false, durMs: 2000, modes: Object.freeze([W, S]) }),
  Object.freeze({ id: 23, key: 'doze', vi: 'Ngủ gật', en: 'Doze off', icon: '😴', loop: true, durMs: 0, modes: Object.freeze([S]) }),
  Object.freeze({ id: 24, key: 'thanks', vi: 'Chắp tay cảm ơn', en: 'Thank you', icon: '🙏', loop: false, durMs: 1800, modes: Object.freeze([W, S]) }),
]);

// Đợt 0 preset phrases 39–44 (the emoji rows) also play the matching emote 1–6 on the new client (§0.1 "Cử chỉ").
export const PHRASE_EMOTE = Object.freeze({ 39: 1, 40: 2, 41: 3, 42: 4, 43: 5, 44: 6 });

const BY_ID = new Map(EMOTES.map((e) => [e.id, e]));

// The emote with this id, or null. Only an integer NUMBER 1..24 is accepted ('3', '1', 1.5 → null).
export function emoteById(id) {
  if (typeof id !== 'number' || !Number.isInteger(id)) return null;
  return BY_ID.get(id) ?? null;
}

// True when the id is a known emote AND it is allowed in this MODE (unknown ids / modes fail closed).
export function emoteAllowed(id, mode) {
  const e = emoteById(id);
  return !!e && e.modes.includes(mode);
}
