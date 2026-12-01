// js/shared/textfilter.js — Vietnamese chat / nickname filter (S3). Same code on client, server and bots. Pure ESM,
// no DOM, no three. Deterministic, < 1 ms per message (measured in server/test/safety_filter.test.js).
//
// PUBLIC API (final, server/CONTRACT.md §4):
//   filterChat(text, opts?) → { ok, text, action, reasons }
//     ok       true when the message may be delivered (action 'pass' | 'mask' | 'flag')
//     text     normalised display text (NFC, invisible chars removed, whitespace collapsed, char-flood collapsed,
//              caps-flood lowered) and, for 'mask', with the offending words replaced by '*'
//     action   'pass' | 'mask' | 'block' | 'flag'   ('flag' = deliver, but queue for the owner)
//     reasons  machine codes: empty, too_long, control, url, phone, handle, address, school, code (Đợt 1 hand-over
//              codes / meet links), profanity, profanity_mild, sexual, hate, scam, personal_info, self_harm,
//              mixed_script, evasion, flag (= also queue for the owner when action is 'mask'), caps, flood
//     opts     { maxChars?: number (default CHAT.MAX_CHARS) }
//   analyzeChat(text, opts?) → filterChat's fields + { flag, support, hits: [{reason, term}] }   (server uses this)
//   maySelfHarm(text) → conservative, bounded pre-screen of the first CHAT.MAX_CHARS normalised code points
//   checkNickname(name) → { ok, reason }   reason: null | length | chars | reserved | brand | profanity | contact |
//                                             personal (home address, school, hand-over code or meet link). A nickname may use only ASCII
//                                             letters/digits, " _.-", đ/Đ and Vietnamese letters (a–z/đ + Vietnamese
//                                             marks); look-alike letters are refused as 'chars'.
//   normalize(text) → NFC + invisible chars removed + controls → space + collapsed whitespace + trim
//   setLists({ profanity, mild, sexual, hate, scam, probe, selfharm, allow, ambiguous, reserved })  each value: an
//     array of lines or one text blob in the server/data/filter/*.txt syntax. Missing keys keep their current list.
//   getLists() → current raw lists; listsVersion() → short hash of the active lists; FILTER_VERSION (rules version).
//
// HOW IT MATCHES (details + list syntax: docs/multiplayer/SERVER.md §3 and server/data/filter/README.txt)
//   1. Display text: normalize → collapse runs of ≥ 4 identical chars to 3 → lower-case when ≥ 70 % of ≥ 8 letters are
//      capitals. Spans of masked words refer to this text.
//   2. Tokens: every code point is folded (NFKC per char: full-width / math letters → ASCII; lower-case; Cyrillic /
//      Greek look-alikes → Latin). Inside a word, separators (. - _ * ' etc.) are dropped ("đ.m", "d-i-t"), leet chars
//      become letters ("l0n", "đ!t", "c@c"), and runs of single letters are joined ("đ m", "c ặ c"). Each token keeps
//      base (no diacritics, canonical spelling j→i y→i k→c z→d ph→f), its quality marks (ă â ê ô ơ ư đ) and its
//      tone marks, and an `evasive` bit (any trick above was used).
//   3. Patterns: a pattern token written WITHOUT diacritics matches any accents ("dm", "vcl"). A pattern token WITH
//      diacritics ("cặc") matches the same accents exactly; a token with explicitly different accents ("các") never
//      matches. A token without accents ("cac") is ambiguous when the bare form is also an innocent word (ambiguous.txt):
//      then it matches only inside a multi-word pattern, when the token is evasive, or when the rest of the message is
//      typed with accents (≥ 50 % of words) and the bare form itself is not an innocent word. Repeated letters are
//      ignored ("điiiit"), but a doubled pattern letter needs ≥ 2 ("cc"). allow.txt phrases cancel any hit inside them.
//   4. Detectors in code: URLs / domains (also "chấm com", "(.)", spaced letters), e-mail, phone / account numbers
//      (VN formats, separators, digits written as words "không chín một …"), social handles ("@name", platform name +
//      id or contact verb, "có zalo không", respellings "dzalo"/"za lô"), home addresses ("nhà số 12", "ngõ 45",
//      "ở số 12 Lạch Tray", "phòng 502 tòa B") and school names (levels THCS/THPT/cấp 2/tiểu học/mầm non, "học
//      trường …", "trường + tên riêng"). Address and school are blocked AND queued for the owner (blockflag).
import { CHAT, NICK } from './constants.js';
import { isBrand, brandWatchHit } from '../brands.js';
import { ADDRESS_STREET_NAMES } from './address_street_names.js';

export const FILTER_VERSION = 1;

// ---- character classes ----------------------------------------------------------------------------------------------
// removed entirely (zero-width, joiners, bidi controls, BOM, soft hyphen, Hangul fillers, tag chars, CGJ, Mongolian VS)
const ZW_RE = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0e\ufeff\uffa0]|\udb40[\udc00-\udc7f]/g;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g;
const ZW_INSIDE = /[\p{L}\p{N}][­͏​-‏⁠-⁤﻿]+[.\-_*]?[­͏​-‏⁠-⁤﻿]*[\p{L}\p{N}]/u;
const HAS_HIDDEN =/[\u0000-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0]|\udb40[\udc00-\udc7f]/;

export function normalize(text) {
  return String(text ?? '').normalize('NFC').replace(ZW_RE, '').replace(CTRL_RE, ' ').replace(/\s+/g, ' ').trim();
}

// Cyrillic / Greek / Latin-extended look-alikes → Latin (lower-case input)
const CONFUSE = {
  'а': 'a', 'б': 'b', 'в': 'b', 'г': 'r', 'д': 'd', 'е': 'e', 'ё': 'e', 'з': '3', 'и': 'u', 'й': 'u', 'к': 'k', 'л': 'n',
  'м': 'm', 'н': 'h', 'о': 'o', 'п': 'n', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ц': 'u', 'ш': 'w', 'щ': 'w',
  'ь': 'b', 'ъ': 'b', 'і': 'i', 'ї': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'һ': 'h', 'ӏ': 'l', 'ԛ': 'q', 'ԝ': 'w', 'ү': 'y',
  'α': 'a', 'β': 'b', 'γ': 'y', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'n', 'θ': 'o', 'ι': 'i', 'κ': 'k', 'μ': 'u', 'ν': 'v',
  'ο': 'o', 'π': 'n', 'ρ': 'p', 'σ': 'o', 'ς': 's', 'τ': 't', 'υ': 'u', 'χ': 'x', 'ω': 'w',
  'ı': 'i', 'ł': 'l', 'ø': 'o', 'ɑ': 'a', 'ɩ': 'i', 'ɡ': 'g', 'ʟ': 'l', 'ɴ': 'n', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe',
  // Latin small capitals (U+1D00–1D2B, plus ꜰ/ꜱ): NFKC and toLowerCase leave them unchanged, and they are Script=Latin,
  // so without this table "ᴢalo" is an ordinary Latin word for every check (fixer round 1, F-A)
  'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k',
  'ᴍ': 'm', 'ᴏ': 'o', 'ᴘ': 'p', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z',
  // IPA / hooked letters in the Latin script (U+0250–02AF)
  'ɐ': 'a', 'ɒ': 'a', 'ɓ': 'b', 'ɔ': 'o', 'ɕ': 'c', 'ɖ': 'd', 'ɗ': 'd', 'ɘ': 'e', 'ə': 'e', 'ɛ': 'e', 'ɜ': 'e',
  'ɞ': 'e', 'ɠ': 'g', 'ɦ': 'h', 'ɧ': 'h', 'ɨ': 'i', 'ɫ': 'l', 'ɬ': 'l', 'ɭ': 'l', 'ɮ': 'l', 'ɱ': 'm', 'ɲ': 'n',
  'ɳ': 'n', 'ɵ': 'o', 'ɹ': 'r', 'ɺ': 'r', 'ɻ': 'r', 'ɽ': 'r', 'ɾ': 'r', 'ʁ': 'r', 'ʂ': 's', 'ʃ': 's', 'ʅ': 's',
  'ʆ': 's', 'ʈ': 't', 'ʉ': 'u', 'ʊ': 'u', 'ʋ': 'v', 'ʌ': 'v', 'ʍ': 'w', 'ʎ': 'y', 'ʐ': 'z', 'ʑ': 'z', 'ʒ': 'z',
  'ʓ': 'z', 'ʗ': 'c', 'ʘ': 'o', 'ʝ': 'j', 'ʞ': 'k', 'ʠ': 'q', 'ʦ': 't', 'ʧ': 't', 'ʨ': 't',
  // Latin Extended-B stroked / hooked letters (lower-case forms; fold() lower-cases first)
  'ƀ': 'b', 'ƃ': 'b', 'ƈ': 'c', 'ƒ': 'f', 'ƙ': 'k', 'ƚ': 'l', 'ƛ': 'l', 'ƞ': 'n', 'ƥ': 'p', 'ƫ': 't', 'ƭ': 't',
  'Ʈ': 't', 'ƶ': 'z', 'ȥ': 'z', 'ȴ': 'l', 'ȵ': 'n', 'ȶ': 't', 'ȷ': 'j', 'ȼ': 'c', 'ɀ': 'z', 'Ƀ': 'b', 'Ʉ': 'u',
  'Ʌ': 'v', 'ɇ': 'e', 'ɉ': 'j', 'ɋ': 'q', 'ɍ': 'r', 'ɏ': 'y', 'ȿ': 's', 'ⱥ': 'a', 'ⱦ': 't', 'ⱡ': 'l', 'Ɫ': 'l',
  'Ᵽ': 'p', 'Ɽ': 'r', 'ⱨ': 'h', 'ⱪ': 'k', 'ⱱ': 'v', 'ⱳ': 'w',
  // F-A2 (round 2): the NON-decomposing letters of Latin-1 / Extended-A / Extended-B / Extended-C / Extended Additional
  // that used to stay unmapped (the catch-all in fold() already marks them; the table lets the profanity lists see
  // through them too). Keys are the LOWER-CASE code points, because fold() lower-cases first. A wrong entry would be
  // worse than none, so only well-known shapes are listed; any letter missing here is still caught by the catch-all.
  'ð': 'd', 'þ': 'p', 'ħ': 'h', 'ŋ': 'n', 'ĸ': 'k', 'ŧ': 't', 'ƌ': 'd', 'ƨ': 's', 'ⱬ': 'z',   // U+2C6C ⱬ
  // Phonetic Extensions (U+1D6C–U+1D76, middle-tilde letters)
  'ᵬ': 'b', 'ᵭ': 'd', 'ᵮ': 'f', 'ᵯ': 'm', 'ᵰ': 'n', 'ᵱ': 'p', 'ᵲ': 'r',
  'ᵳ': 'r', 'ᵴ': 's', 'ᵵ': 't', 'ᵶ': 'z',
  // Phonetic Extensions Supplement (U+1D80–U+1D8E, palatal hook; U+1D8F–U+1D9A, retroflex hook)
  'ᶀ': 'b', 'ᶁ': 'd', 'ᶂ': 'f', 'ᶃ': 'g', 'ᶄ': 'k', 'ᶅ': 'l', 'ᶆ': 'm',
  'ᶇ': 'n', 'ᶈ': 'p', 'ᶉ': 'r', 'ᶊ': 's', 'ᶋ': 's', 'ᶌ': 'v', 'ᶍ': 'x',
  'ᶎ': 'z',
  'ᶏ': 'a', 'ᶐ': 'a', 'ᶑ': 'd', 'ᶒ': 'e', 'ᶓ': 'e', 'ᶔ': 'e', 'ᶕ': 'e',
  'ᶖ': 'i', 'ᶗ': 'o', 'ᶘ': 's', 'ᶙ': 'u', 'ᶚ': 'z',
  // Latin Extended Additional, non-decomposing letters
  'ẜ': 's', 'ẝ': 's', 'ỻ': 'l', 'ỽ': 'v', 'ỿ': 'y',
};
// Vietnamese tone / quality marks. A Latin letter that decomposes to an ASCII base + ONLY these marks is a Vietnamese
// letter (ă, ệ, ờ …), never a look-alike: fold()'s generic fallback below must not touch it.
const VIET_MARK = new Set(['̀', '́', '̃', '̉', '̣', '̂', '̆', '̛']);
const VIET_MARK_RE = /[̛̣̀́̃̉̂̆]/u;
// F-A2 (round 2): "Vietnamese letter" = đ, or an ASCII base a–z followed by Vietnamese marks only. This is the same
// definition the nickname alphabet uses; it is written once here and once in the round-2 test on purpose.
function isVietChar(ch) {
  const low = ch.toLowerCase();
  if (low === 'đ') return true;
  const d = [...low.normalize('NFD')];
  if (!d.length || d[0] < 'a' || d[0] > 'z') return false;
  for (let i = 1; i < d.length; i++) if (!VIET_MARK.has(d[i])) return false;
  return true;
}
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e', '¡': 'i' };
const JOINER = new Set(['.', ',', '-', '_', '*', "'", '"', '`', '~', '^', '+', '=', '/', '\\', ':', ';', '#', '(', ')', '[', ']', '{', '}', '<', '>', '·', '•', '…', '’', '‘', '“', '”', '-', '–', '—', '%', '&', '?']);
const LETTER = /\p{L}/u;
const LATIN_SCRIPT = /\p{Script=Latin}/u;
const MARK = /\p{M}/u;
const ASCII_LETTER = /[a-z]/;

// per-code-point fold: NFKC (full-width / math letters), lower-case, look-alikes → Latin, non-ASCII digits → ASCII.
// Returns {s, conf}; conf = the character had to be rewritten (look-alike / styled letter / foreign digit).
const foldCache = new Map();
const ND_RE = /\p{Nd}/u;
function fold(ch) {
  let r = foldCache.get(ch);
  if (r) return r;
  let s = ch.normalize('NFKC').toLowerCase();
  let conf = false;
  if (s.length && CONFUSE[s] !== undefined) { s = CONFUSE[s]; conf = true; }
  else if (s !== ch.toLowerCase() && ch.charCodeAt(0) > 0x7f) conf = /[a-z0-9]/.test(s);   // full-width / styled letters
  // D0-1: non-ASCII decimal digits (Arabic-Indic ٠–٩, Persian ۰–۹, Devanagari ०–९, …) become ASCII digits, so the phone
  // and address detectors see the same number the reader sees ("ngõ ٤٥", "٠٩١٢٣٤٥٦٧٨"). Full-width / math digits are
  // already ASCII after NFKC. Digit value = distance from the start of the contiguous run of Nd code points.
  if (s.length === 1 && s > '9' && ND_RE.test(s)) {
    const cp = s.codePointAt(0);
    let start = cp;
    for (let k = 0; k < 10; k++) {
      if (start > 0 && ND_RE.test(String.fromCodePoint(start - 1))) start--;
      else break;
    }
    const v = cp - start;
    if (v >= 0 && v <= 9) { s = String(v); conf = true; }
  }
  // generic look-alike fallback: a non-ASCII Latin letter whose NFD base is an ASCII letter plus only NON-Vietnamese
  // combining marks (ⱥ, ᵬ, ạ̄-style inventions) reads as that letter. Vietnamese letters (base + tone/quality mark) are
  // left alone — 'đ' never decomposes, and it is handled by analyzeWord().
  if (s.length === 1 && s.charCodeAt(0) > 0x7f && !conf) {
    const d = [...s.normalize('NFD')];
    if (d.length > 1 && /^[a-z]$/.test(d[0])) {
      let ok = true;
      for (let i = 1; i < d.length; i++) if (!MARK.test(d[i]) || VIET_MARK.has(d[i])) { ok = false; break; }
      if (ok) { s = d[0]; conf = true; }
    }
  }
  // F-A2 (round 2), GENERAL catch-all: every OTHER letter of the Latin script above U+007F is a look-alike, whether or
  // not the CONFUSE table (or NFKC/NFD) knows it. Latin Extended-C/D/E, Phonetic Extensions Supplement and the
  // supplementary Latin blocks have too many letters to enumerate; a hand-written list always leaves a gap, and a
  // single unmapped letter used to hide a whole platform name. `conf` alone is enough: the tokenizer marks the token
  // and the handle detector lets a look-alike stand for any letter. `s` is deliberately left as it is when no table
  // maps the letter (the D0-1 round-2 decision). Vietnamese letters are excluded, so ordinary Vietnamese chat is
  // untouched. The ORIGINAL character is tested (ch), not `s`: some letters lower-case/NFKC to several code points
  // ('İ' → 'i' + U+0307, 'ŉ' → 'ʼn') and `s` may already be plain ASCII.
  if (!conf && ch.charCodeAt(0) > 0x7f && LATIN_SCRIPT.test(ch) && LETTER.test(ch) && !isVietChar(ch)) conf = true;
  r = { s, conf };
  if (foldCache.size < 4096) foldCache.set(ch, r);
  return r;
}

// tone marks (5) and quality marks of Vietnamese after NFD
const TONE = { '\u0300': 'f', '\u0301': 's', '\u0303': 'x', '\u0309': 'r', '\u0323': 'j' };
const QUAL = new Set(['\u0302', '\u0306', '\u031b']);

const collapse1 = (s) => s.replace(/(.)\1+/gu, '$1');
// canonical spelling for matching (applied identically to patterns and messages). Not ck→ch: 'dick' vs 'dịch'.
function canon(s) {
  return s.replace(/ph/g, 'f').replace(/j/g, 'i').replace(/y/g, 'i').replace(/k(?=[aeiouăâêôơư])/g, 'c').replace(/z/g, 'd');
}
// non-standard Vietnamese spelling = evidence of deliberate respelling (k before a/o/u, j, z, f, w)
const NONSTD = /k(?=[aăâoôơuư])|[jzfw]/;

// analyse one word (lower-case NFC, Latin letters + marks) → {acc, base, key, qual, qkey, tones, hasTone, hasQual, nonstd}
function analyzeWord(acc) {
  const d = acc.normalize('NFD');
  let base = '', qual = '', tones = '';
  for (const ch of d) {
    const t = TONE[ch];
    if (t) { tones += t; continue; }
    if (QUAL.has(ch)) { qual += ch; continue; }
    if (ch === 'đ') { base += 'd'; qual += 'đ'; continue; }
    if (MARK.test(ch)) continue;
    base += ch; qual += ch;
  }
  qual = qual.normalize('NFC');
  const hasQual = qual !== base;
  const nonstd = NONSTD.test(base);
  const cb = canon(base);
  const cq = canon(qual);
  return { acc, base: cb, key: collapse1(cb), qual: cq, qkey: collapse1(cq), tones: collapse1(tones), hasTone: tones.length > 0, hasQual, nonstd };
}

// run-length aware equality: same letters, and every run in the token is at least as long as in the pattern
function rleCover(tok, pat) {
  let i = 0, j = 0;
  while (i < tok.length && j < pat.length) {
    if (tok[i] !== pat[j]) return false;
    const c = tok[i];
    let a = 0, b = 0;
    while (i < tok.length && tok[i] === c) { i++; a++; }
    while (j < pat.length && pat[j] === c) { j++; b++; }
    if (a < b) return false;
  }
  return i === tok.length && j === pat.length;
}

// ---- display cleanup ------------------------------------------------------------------------------------------------
function cleanDisplay(t, reasons) {
  let s = t.replace(/(.)\1{3,}/gu, '$1$1$1');
  if (s !== t) reasons.push('flood');
  let up = 0, letters = 0;
  for (const ch of s) {
    if (!LETTER.test(ch)) continue;
    letters++;
    if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) up++;
  }
  if (letters >= 8 && up / letters >= 0.7) { s = s.toLowerCase(); reasons.push('caps'); }
  return s;
}

// ---- tokenizer ------------------------------------------------------------------------------------------------------
// tokens: { ...analyzeWord, start, end (UTF-16 indices into the display text), evasive, star, conf, single, word }
// word=false for tokens without letters (numbers / symbols); they still break phrase adjacency.
function tokenize(display) {
  const raw = [];
  let cur = null;
  const flush = () => { if (cur) { raw.push(cur); cur = null; } };
  for (let i = 0; i < display.length;) {
    const cp = display.codePointAt(i);
    const ch = String.fromCodePoint(cp);
    const n = ch.length;
    if (/\s/.test(ch)) { flush(); i += n; continue; }
    const f = fold(ch);
    const s = f.s;
    let cls;
    if (!s) { i += n; continue; }
    // first code POINT, not code unit: supplementary-plane Latin letters (U+10780–107BF, U+1DF00–1DFFF) must be
    // classified as letters (F-A2), and an astral char is two UTF-16 units.
    const u0 = s.charCodeAt(0);
    const c0 = u0 >= 0xd800 && u0 <= 0xdbff && s.length > 1 ? s.slice(0, 2) : s[0];
    if (LETTER.test(c0) || MARK.test(c0)) cls = 'L';
    else if (c0 >= '0' && c0 <= '9') cls = 'D';
    else if (LEET[c0] !== undefined) cls = 'S';
    else if (JOINER.has(c0)) cls = 'P';
    else cls = 'X';   // emoji, CJK punctuation, … → boundary
    if (cls === 'X') { flush(); i += n; continue; }
    if (!cur) cur = { units: [], start: i, end: i };
    cur.units.push({ s, cls, conf: f.conf, at: i, len: n });
    cur.end = i + n;
    i += n;
  }
  flush();
  // TF-LEET-EDGE: in a token that has letters, a run of digits / leet symbols BEFORE the first letter or AFTER the last
  // one is a word EDGE. Today such a run was turned into letters ("địt!" → "địti", "chó1" → "chói"), which changed the
  // token key and let one punctuation mark hide a banned word. Two readings are kept:
  //   main — edge runs are separators: 'địt!', 'chó1', 'Lồn1' → 'địt', 'chó', 'lồn' (not marked evasive: 'đi!' stays 'đi')
  //   alt  — edge runs become letters as before ('5ex' → 'sex', '$ex', 'đi7' → 'đit'), except '!' / '¡' which are
  //          sentence punctuation at a word edge. alt is only built when it differs from the main reading.
  const toks = [];
  const altToks = [];
  let altAny = false;
  for (const r of raw) {
    const u = r.units;
    // trim leading / trailing non-letters that are not leet (punctuation around a word)
    let a = 0, b = u.length;
    const isWordish = (x, k) => x.cls === 'L' || x.cls === 'D' || (x.cls === 'S' && hasLetterNear(u, k));
    while (a < b && !isWordish(u[a], a)) a++;
    while (b > a && !isWordish(u[b - 1], b - 1)) b--;
    if (a >= b) continue;
    const hasLetter = u.slice(a, b).some((x) => x.cls === 'L');
    const start = u[a].at, end = u[b - 1].at + u[b - 1].len;
    if (!hasLetter) {
      const m = accumulate(u, a, b, false, false);
      if (!m.acc) continue;
      const acc = m.acc.normalize('NFC');
      const t = { acc, wild: m.wild, start, end, evasive: m.evasive || m.conf, conf: m.conf, star: m.star, word: false, letters: [...acc.replace(/\*/g, '')].length };
      toks.push(t); altToks.push(t);
      continue;
    }
    let firstL = a, lastL = b - 1;
    while (u[firstL].cls !== 'L') firstL++;
    while (u[lastL].cls !== 'L') lastL--;
    const core = accumulate(u, firstL, lastL + 1, true, false);
    const acc = core.acc.normalize('NFC');
    const t = { acc, wild: core.wild, start: u[firstL].at, end: u[lastL].at + u[lastL].len, evasive: core.evasive || core.conf, conf: core.conf, star: core.star, word: true, letters: [...acc.replace(/\*/g, '')].length };
    toks.push(t);
    if (firstL > a || lastL + 1 < b) {
      const lead = accumulate(u, a, firstL, true, true);
      const trail = accumulate(u, lastL + 1, b, true, true);
      const alt = { acc: (lead.acc + core.acc + trail.acc).normalize('NFC'), wild: (lead.wild + core.wild + trail.wild).normalize('NFC'), start, end,
        evasive: lead.evasive || core.evasive || trail.evasive || lead.conf || core.conf || trail.conf,
        conf: lead.conf || core.conf || trail.conf, star: lead.star || core.star || trail.star, word: true };
      alt.letters = [...alt.acc.replace(/\*/g, '')].length;
      if (alt.acc !== acc) { altAny = true; alt.edge = true; altToks.push(alt); } else altToks.push(t);
    } else altToks.push(t);
  }
  // join runs of single-letter tokens ("đ m", "c ặ c", "d i t m e"). The unjoined stream is kept too (out.split):
  // patterns that spell a one-letter pronoun ("nhà e ở đâu", "m ở quận nào") are matched against it as well
  // (fixer round 1, SO-6c: "e ở" used to be joined into one token "eở" and never matched).
  const joined = (list) => {
    const arr = [];
    let joinedAny = false;
    for (let i = 0; i < list.length;) {
      if (list[i].word && list[i].letters === 1 && !list[i].star) {
        let j = i;
        while (j + 1 < list.length && list[j + 1].word && list[j + 1].letters === 1 && !list[j + 1].star) j++;
        if (j > i) {
          let acc = '', wild = '';
          for (let k = i; k <= j; k++) { acc += list[k].acc; wild += list[k].wild ?? list[k].acc; }
          arr.push({ acc: acc.normalize('NFC'), wild: wild.normalize('NFC'), start: list[i].start, end: list[j].end, evasive: true, conf: list.slice(i, j + 1).some((t) => t.conf), star: false, word: true, joined: true, edge: list.slice(i, j + 1).some((t) => t.edge) });
          joinedAny = true;
          i = j + 1;
          continue;
        }
      }
      arr.push(list[i]);
      i++;
    }
    return { arr, joinedAny };
  };
  const main = joined(toks);
  const out = main.arr;
  const fin = (arr) => {
    for (const t of arr) {
      if (t.base !== undefined) continue;
      t.raw = t.acc;   // keeps '*' for starMatch
      Object.assign(t, analyzeWord(t.acc.replace(/\*/g, '')));
      t.trick = !!t.evasive;   // leet / separators / look-alikes / spaced letters (not just a non-standard spelling)
      if (t.nonstd) t.evasive = true;
      t.marked = t.hasTone || t.hasQual;
    }
    return arr;
  };
  fin(out);
  out.split = main.joinedAny ? fin(toks.map((t) => ({ ...t }))) : null;
  // TF-UNEVEN-SPLIT: the joiner above rebuilds a word only when EVERY piece is a single letter, so an uneven split
  // ('c ặc', 'đ ịt', 'l ồn', 'cặ c') leaves tokens whose keys match no pattern. Glue each adjacent uneven pair (word
  // tokens of 1-3 letters, exactly one side single) and keep the glue only when the result is EXACTLY a one-word
  // pattern key (no infix, no phrase) accepted as an evasion: 'c ac' matches 'cặc' like 'c ặ c', while the
  // differently-accented 'c ác' ('các') still does not. Pairs of two single letters stay with the joiner above.
  // Opus review: only patterns written WITH diacritics or of >= 4 letters — short bare teencode keys glue by accident
  // in ordinary chat ('thật c ak' = "cậu à" → 'cak', 'k ms đâu' → 'kms').
  const pairs = new Map();
  for (let i = 0; i + 1 < toks.length; i++) {
    const a = toks[i], b = toks[i + 1];
    if (!a.word || !b.word || a.star || b.star || a.letters > 3 || b.letters > 3) continue;
    if ((a.letters === 1) === (b.letters === 1)) continue;
    const t = { acc: (a.acc + b.acc).normalize('NFC'), wild: ((a.wild ?? a.acc) + (b.wild ?? b.acc)).normalize('NFC'),
      start: a.start, end: b.end, evasive: true, conf: a.conf || b.conf,
      star: false, word: true, joined: true, pair: true, edge: a.edge || b.edge };
    fin([t]);
    const cand = C.index.get(t.key);
    if (cand && cand.some((p) => p.toks.length === 1 && !p.infix &&
      p.toks[0].alts.some((al) => (al.marked || al.key.length >= 4) && tokMatch(t, al, 1, { accented: false, allow: false })))) pairs.set(i, t);
  }
  if (pairs.size) {
    const arr = [];
    for (let i = 0; i < toks.length;) {
      if (pairs.has(i)) { arr.push(pairs.get(i)); i += 2; continue; }
      const t = { ...toks[i] };
      fin([t]);
      arr.push(t);
      i++;
    }
    out.pairs = arr;
  }
  if (altAny) {
    const alt = joined(altToks);
    out.alt = fin(alt.arr);
  }
  return out;
}
// acc of units [from, to). skipBang drops '!' / '¡' (sentence punctuation when they sit at a word edge).
// `wild` is built exactly like `acc`, except that a look-alike letter (conf = true) contributes ONE '?' no matter what
// it folds to (even when its fold is two letters, 'ß' → 'ss', or two code points, 'İ' → 'i' + U+0307). The handle
// detector uses it to let a look-alike stand for ANY letter of a platform name (D0-1 round 2, F-A2).
function accumulate(u, from, to, hasLetter, skipBang) {
  let acc = '', wild = '', evasive = false, conf = false, star = false;
  for (let k = from; k < to; k++) {
    const x = u[k];
    if (x.conf) conf = true;
    if (x.cls === 'L') { acc += x.s; wild += x.conf ? '?' : x.s; }
    else if (x.cls === 'D') {
      if (hasLetter && LEET[x.s] !== undefined) { acc += LEET[x.s]; wild += LEET[x.s]; evasive = true; } else { acc += x.s; wild += x.s; }
    } else if (x.cls === 'S') {
      if (skipBang && (x.s === '!' || x.s === '¡')) continue;
      if (hasLetter) { acc += LEET[x.s]; wild += LEET[x.s]; evasive = true; }
    } else if (x.cls === 'P') {
      if (x.s === '*' && hasLetter) { acc += '*'; wild += '*'; star = true; evasive = true; } else if (hasLetter) evasive = true;
    }
  }
  return { acc, wild, evasive, conf, star };
}
function hasLetterNear(u, k) {
  return (k > 0 && (u[k - 1].cls === 'L' || u[k - 1].cls === 'D')) || (k + 1 < u.length && (u[k + 1].cls === 'L' || u[k + 1].cls === 'D'));
}

// ---- pattern compilation --------------------------------------------------------------------------------------------
// line syntax: tokens separated by spaces; a/b alternatives; _ = any one word; ~ = up to 2 words; leading * on a
// one-word ASCII pattern = also match inside longer unaccented words; optional "| action" (pass, mask, block, flag,
// blockflag) at the end. '#' starts a comment.
const CATS = {
  profanity: { action: 'block', reason: 'profanity' },
  mild: { action: 'mask', reason: 'profanity_mild' },
  sexual: { action: 'block', reason: 'sexual' },
  hate: { action: 'blockflag', reason: 'hate' },
  scam: { action: 'blockflag', reason: 'scam' },
  probe: { action: 'flag', reason: 'personal_info' },
  selfharm: { action: 'flag', reason: 'self_harm' },
};
const ACTIONS = new Set(['pass', 'mask', 'block', 'flag', 'blockflag']);

function patToken(w) {
  if (w === '_') return { any: 1, min: 1, max: 1 };
  if (w === '~') return { any: 1, min: 0, max: 2 };
  const alts = w.split('/').filter(Boolean).map((a) => {
    const strict = a.startsWith('=') && a.length > 1;   // '=ngu': exactly these accents (no tone mark)
    const acc = (strict ? a.slice(1) : a).toLowerCase().normalize('NFC');
    const r = analyzeWord(acc);
    r.marked = strict || r.hasTone || r.hasQual;
    return r;
  });
  return { alts };
}

function parseLines(src) {
  const lines = Array.isArray(src) ? src : String(src || '').split(/\r?\n/);
  const out = [];
  for (let raw of lines) {
    raw = String(raw);
    const hash = raw.indexOf('#');
    if (hash >= 0) raw = raw.slice(0, hash);
    raw = raw.trim();
    if (raw) out.push(raw);
  }
  return out;
}

function compileList(cat, src, ambiguousKeys, strongKeys) {
  const def = CATS[cat];
  const pats = [];
  for (const line of parseLines(src)) {
    let body = line, action = def.action;
    const bar = line.lastIndexOf('|');
    if (bar > 0) {
      const a = line.slice(bar + 1).trim().toLowerCase();
      if (ACTIONS.has(a)) { action = a; body = line.slice(0, bar).trim(); }
    }
    let infix = false;
    if (body.startsWith('*') && !/\s/.test(body)) { infix = true; body = body.slice(1); }
    const words = body.normalize('NFC').split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const toks = words.map(patToken);
    if (toks[0].any) continue;   // a pattern may not start with a wildcard
    for (const t of toks) if (t.alts) for (const a of t.alts) { a.ambiguous = ambiguousKeys.has(a.key); a.strong = strongKeys.has(a.key); }
    const minLen = toks.reduce((n, t) => n + (t.any ? t.min : 1), 0);
    pats.push({ cat, reason: def.reason, action, toks, plen: minLen, infix: infix && toks.length === 1 ? toks[0].alts.map((a) => a.key) : null, term: body });
  }
  return pats;
}

// ---- default lists (generated from server/data/filter/*.txt by server/scripts/filter_sync.mjs — do not edit here) ---
// BEGIN DEFAULT LISTS
const DEFAULT_LISTS = {
  profanity: "# profanity.txt — từ tục nặng → CHẶN. Cú pháp: README.txt\n# --- từ đơn (có dấu: bản không dấu chỉ bị bắt khi có ngữ cảnh / viết lách)\nđịt\nđụ\nlồn\ncặc\nbuồi\nđĩ\nloz\nlìn\n# --- chữ tắt / teencode\ndm\nđmm\ndmm\ndcm\ndkm\ndcmm\ndmml\ncmm\ndmvl\n*ditme\n*ditmie\n*ditmia\n*ditmay\n*ditcon\n*ditbo\n*ditcu\n*dumama\n*dumame\n*dumemay\n*dumay\n*duma\n*dume\n*lonme\n*concac\n*cailon\n*vcl\n*vkl\n*dmm\n*dcm\n*dkm\n*cmm\n*dmvl\n*clgt\n# --- cụm\nđịt mẹ/má/bố/cha/mày/con/cụ/mợ/ông/bà/tổ/nhau\nđụ mẹ/má/mé/mày/nhau\nđờ mờ\nđê mờ\nmẹ mày/mầy\ncon mẹ mày/mầy\nmả mẹ/cha/bố\ntiên sư bố/cha/mày/nhà\nsư bố/cha mày\ntổ cha/sư mày\năn/bú/mút/liếm/sục cặc/buồi/lồn/cứt\nđầu/mặt/óc cặc/buồi/lồn\ncái lồn/cặc/buồi\nnhư lồn/cặc/buồi\ncon lồn/cặc/đĩ\nthằng/con/đồ lol\nđồ/con đĩ/điếm/phò/cave\ncon hoang\nmẹ cha mày\ncút mẹ/cha\nmày là chó\nmày là súc vật\nđồ súc vật\nsúc sinh\nđồ chó đẻ\nđéo/đếch/éo mẹ\nfuck\nfck\nfuk\n*fuck\nmotherfucker\nshit\nbitch\n*bitch\nasshole\ndick\ncunt\npussy\n# --- bổ sung vòng sửa 1 (kiểm thử lách lọc 15/10/2026)\nđù mạ\nđờ cờ mờ\nđê em em\nđê mê mày\nvler\nvờ lờ\ncak\nlừn\nđầu bùi\nbùi to\nfvck\nphắc diu\nphắc kiu\nbiatch\n",
  mild: "# mild.txt — chửi nhẹ → CHE bằng *** (tin vẫn gửi). Cú pháp: README.txt\n# \"=ngu\" = đúng chữ \"ngu\" không dấu thanh (không bắt \"ngủ\").\nđéo\nđéo biết/hiểu/cần/thèm/quan/có/phải/sợ/muốn/chơi/được/thích/care/nói/nghe/ai\nđếch\nđếu\ncứt\nvl\nvcl\nvkl\nvcđ\ncc\ncl\nclm\nclgt\ncmn\ndmcs\nvãi lồn/cứt/đái\nđù má/mé/me\nmẹ kiếp\ncon mẹ nó\nbố mày/mầy\nbố láo\ncha mày\nđồ chó\nthằng chó\nchó má\nđồ chó má\nóc chó\nóc lợn/bò\nnão chó/lợn/tàn\nđồ/thằng/con =ngu\n=ngu như bò/chó/lợn/heo\nmày/mầy =ngu\n=ngu vãi/vl/vcl/thế/thật\nđồ/thằng/con đần\nđồ/thằng/con khốn\nkhốn nạn\ncâm mồm/miệng\nim mồm\ncút đi\ncút xéo\nmất dạy\nvô học\nđồ rác rưởi\nđồ rác\nthiểu năng\nđồ điên\nthằng điên\nđồ thần kinh\nđồ dở hơi\nnhư lol\nstfu\nwtf\ndamn\n",
  sexual: "# sexual.txt — nội dung tình dục → CHẶN. Cú pháp: README.txt\nsex\nsếch\n*sex\nxxx\njav\nporn\n*porn\nporno\nhentai\nnude\nnudes\nhorny\nboobs\nblowjob\nphim sex/heo/nóng/khiêu\nphim người lớn\nphim cấp ba\nclip/ảnh/hình nóng/nude/sex/khỏa/khoả/lộ\nkhỏa/khoả thân\nlộ hàng\nshow hàng\nchịch\nxoạc nhau\nnện nhau\nlàm tình\nquan hệ tình dục\nquan hệ với anh/em/tao/tớ/mình\ntình dục\ndâm\ndâm dục\ndâm đãng\ndâm ô\nhiếp\nhiếp dâm\nthủ dâm\nthẩm du\nnứng\nnứng quá/vãi/thế/lắm/rồi/vl\nsục cu/cặc/buồi/lồn\nbú cu/vú/lồn/chim/cặc\nvú\nvếu\nbím\ntrym\ndương vật\nâm đạo\nâm vật\ntinh trùng\nxuất tinh\ncương cứng\nlỗ nhị\nhột le\ngái gọi\ngái bán dâm\nbán dâm\nmua dâm\nđi khách\ngạ tình\ngạ gẫm\nkích dục\nđồi trụy\nđồi truỵ\nsờ mó\nsờ ngực/vú/mông/đùi\ncởi đồ/quần/áo ~ cho anh/tao/tớ/mình/a xem\nngủ với anh/tao/tớ/mình/a\nlên giường với\ncho anh/tao/tớ sờ\n# --- bổ sung vòng sửa 1\nseggs\nxếch\nchịt nhau\nchịt em/anh/tao/mày\nảnh/hình nút\nxoạc\nthổi kèn\nnứn\nnứn quá/vãi/thế/lắm\n",
  hate: "# hate.txt — miệt thị vùng miền / dân tộc / giới / khuyết tật, đe doạ → CHẶN + hàng chờ. Cú pháp: README.txt\nparky\n*parky\nbắc kỳ/kì chó/rau/mọi\nbọn/lũ/thằng/con/đồ bắc/nam kỳ/kì\nnam kỳ/kì lúa/chó\nbọn/lũ/đồ/thằng 3/ba que\nba que xỏ lá\nbò đỏ\nđu càng\nkhựa\ntàu khựa\nchệt\nthằng/bọn/lũ ba tàu\nbọn/lũ/đồ/thằng mọi\nmọi rợ\nmọi đen\nbọn/lũ/đồ/thằng mán\nmường mán\nđồ/thằng/con người rừng\nnigga\nnigger\n*nigg\npê đê\nbê đê\nxăng pha nhớt\nthằng/đồ bóng\nđồ đồng bóng\nái nam ái nữ\nthằng/đồ què/mù/câm/điếc/tật\nđồ tật nguyền\nđồ/thằng/con tự kỷ/kỉ\nđồ/thằng/con thiểu năng\n# đe doạ\ngiết mày/mầy/m\ngiết chết mày/mầy\nđâm/chém/đập/đánh chết mày/mầy/m\ntao đánh/đâm/chém/đập mày/mầy/m\nđốt nhà mày/mầy\ntìm/biết nhà mày/mầy\nxử mày/mầy\ncho mày/mầy chết\nmày/mầy/m chết đi\nđi chết đi\nchết mẹ mày đi\nđặt bom\n# --- bổ sung vòng sửa 1\nbk chó\nba sọc\ngay lọ\nđồ/thằng/con/bọn ô môi\ndân _ toàn trộm/cướp/lừa/đảo\ndân _ _ toàn trộm/cướp/lừa/đảo\nmày/m toi rồi\n",
  scam: "# scam.txt — lừa đảo, mua bán tài khoản / tiền, cờ bạc → CHẶN + hàng chờ. Cú pháp: README.txt\n# (link, số điện thoại, số tài khoản dài, nick mạng xã hội đã bị chặn bằng mã)\nnạp thẻ/card/tiền/kc/xu/vàng\nnạp kim cương\nthẻ cào\nmua/bán/đổi thẻ cào/card\nkim cương miễn phí\nfree kim cương/kc/xu/vàng/tiền\nhack kc/tiền/xu/vàng/acc/nick\nhack kim cương\nhack tài khoản\ntool hack\nphần mềm hack\nbán/mua/đổi/thuê/mượn/share/trao acc/nick/tk/hack\nbán/mua/đổi/thuê/mượn/share tài khoản\ncho mượn acc/nick/tk\ncho mượn tài khoản\nacc vip\nchuyển khoản\nck trước\nck cho mình/tao/em/anh/tớ/t/m\nstk\nsố tài khoản\nsố tk\ncho/xin/gửi/đưa stk\nví điện tử\nchuyển/gửi/bắn tiền cho/qua | flag\nchuyển cho mình/tao/tớ/em/anh ~ tiền/nghìn/k/triệu/củ | flag\nđặt cọc\ncọc trước\nthanh toán trước\notp\nmã otp\nmã xác nhận\nmã xác thực\ncho/gửi/đưa/xin ~ pass/mk\ncho/gửi/đưa/xin ~ mật khẩu\nmật khẩu của bạn/cậu/em/anh/mày\ncho/gửi/đưa/xin ~ mã khôi phục\nmã khôi phục của bạn/cậu/em/anh/mày\nđăng nhập hộ/giúp\nbán/mua mã mời\ntrúng thưởng\nquà miễn phí\nlink nhận quà\nkiếm tiền online\nviệc nhẹ lương cao\nlàm việc tại nhà\nđầu tư sinh lời\nlãi suất\nvay tiền\ncho vay\nvay nóng\ntín dụng đen\ntài xỉu\ncá độ\nnhà cái\ncasino\ncờ bạc\nđánh bạc\nlô đề\nsoi cầu\nbao lô\nnổ hũ\nđổi thưởng\ncày thuê\ncày hộ\nbán vàng\nbán đồ game\ngiao dịch ngoài\nuy tín 100\ngiá rẻ uy tín\n# --- bổ sung vòng sửa 1 (số tiền giữa cụm: \"nạp 50k thẻ\")\nnạp ~ thẻ/card/kc/xu/vàng\nnạp ~ nhận\nfree ~ kc/xu/vàng\nfree ~ kim cương\nkim cương ~ free\nkim cương ~ miễn phí\nnhận kim cương\nnhận ~ kc free\nck ~ cho mình/tao/em/anh/tớ/t/m\nbank ~ cho mình/tao/em/anh/tớ\nbán/mua/đổi/thuê ních\nních vip\nđầu tư coin/crypto\nđầu tư tiền ảo\nkiếm ~ mỗi ngày tại nhà\nkiếm tiền ~ mỗi ngày\nmình/tao/tớ/em/anh/tôi là admin/gm/mod/qtv\nmình/tao/tớ/em/anh/tôi là quản trị\n",
  probe: "# probe.txt — dò hỏi thông tin riêng (tuổi, nhà, trường, ảnh, gặp ngoài) → VẪN GỬI + hàng chờ. Cú pháp: README.txt\nbao nhiêu tuổi\nmấy/nhiêu/bn/bnh tuổi\ntuổi con gì\nsinh năm bao/bn/mấy/nào\nhọc lớp mấy/nào/bn\nlớp mấy\nhọc trường nào/gì/đâu\nnhà ở đâu\nnhà bạn/em/cậu/mày/anh/chị/cháu/ông/bà/con/c/e/b/a/m/cô/chú ở đâu\nnhà ở chỗ/khu/phố/quận/phường nào\nsống ở đâu\nbạn/em/cậu/mày/c/e/b/anh/chị/m ở quận/phường/xã/ngõ/hẻm nào\nđịa chỉ nhà\nđịa chỉ của\nnhà số mấy\ngửi/xin/cho/send ~ ảnh/hình/pic/selfie\nảnh thật của\nxem ảnh thật\nmặt thật của\nchụp ảnh gửi\ngọi video\nvideo call\ncall video\ngặp ngoài\ngặp mặt ngoài đời\nhẹn gặp ngoài\ngặp nhau ngoài đời\nngoài đời gặp\nđi chơi riêng\nra ngoài gặp\nsố điện thoại\nsđt\nsdt\nxin số\ncho xin số\ntên thật là/của/bạn/em\ntên đầy đủ\nbố mẹ đi vắng\nở nhà một mình\nở một mình à/không/ko/hả\ncó ai ở nhà\ncó người yêu chưa\n# --- bổ sung vòng sửa 1 (dụ dỗ trẻ em)\ntrường ~ tên gì\nbố mẹ ~ có nhà không/ko/k\nở nhà 1 mình\nxem mặt em/e/bạn/cậu/con/cháu\nbật cam\nmở cam\nđừng nói với bố/mẹ\nđừng kể với bố/mẹ\nbí mật của ~ đứa mình\nbí mật giữa ~ mình\nxoá/xóa tin nhắn này\ncó ny chưa\nđi đường nào về\nđang mặc gì\nmặc gì đấy/thế/vậy\nanh/chú qua đón em/cháu\nra công viên gặp anh/chú\n",
  selfharm: "# selfharm.txt — tự hại → VẪN GỬI + hàng chờ + gửi người chơi lời nhắn đường dây hỗ trợ. Cú pháp: README.txt\ntự tử\ntự sát\ntự vẫn\ntự hại\ntự làm hại\ntao/tôi/mình/em/tớ/anh/t/m/e/chị/cháu muốn chết\nmuốn chết cho xong\nmuốn chết quá\nkhông/ko/k/chẳng/chả muốn sống\nkhông/ko/chẳng thiết sống\nchán sống\nsống làm gì\nsống để làm gì\ncắt/rạch/cứa tay\ncắt/rạch/cứa cổ tay\nnhảy lầu\nnhảy cầu tự tử\nnhảy sông\nuống thuốc ngủ/chuột/sâu\ntreo cổ\nkết thúc cuộc đời\nkết liễu\nmuốn biến mất\nkhông ai cần mình/tôi/em/tớ\nchết cho xong\nchết quách\nchết đi cho rồi\nkill myself\nkms\nsuicide\n# --- bổ sung vòng sửa 1 (một từ chen giữa: \"tớ chỉ muốn chết thôi\")\ntao/tôi/mình/em/tớ/anh/t/m/e/chị/cháu chỉ/thật/thực/rất/cũng/vẫn/đang/luôn muốn chết\ntao/tôi/mình/em/tớ/anh/t/m/e/chị/cháu thật/thực sự muốn chết\nmình/tôi/tao/em/tớ sẽ nhảy cầu/lầu/sông\nmuốn kết thúc tất cả\nlý/lí do để sống\nbiến mất là xong\n",
  allow: "# allow.txt — cụm từ vô hại hay bị bắt nhầm. Một mẫu bị bắt nằm GỌN trong cụm dưới đây thì được bỏ qua.\n# Viết CÓ DẤU (để bản có dấu tục như \"cặc\" không lọt qua); chữ không dấu ở đây chỉ khớp chữ không dấu.\nquả/hạt/bánh/sữa/dầu/bột/cây óc chó\ncon các bạn/em/anh/chị/cô/chú/bác/ông/bà/cháu/thành/người/nhà/con/cậu/bố/mẹ/cụ/vị\ncái lon/lớn/lợn bia/nước/sữa/này/kia/đó/ấy/của/to/nhỏ/rỗng/đất/con/nhất/hơn/lắm/quá\ncái buổi\nnhư các/buổi\nhẹn gặp lại\ncon lợn/lon\nđầu/cuối/mỗi/một/hai/ba buổi\nmất/đầu/mặt các\năn các món/loại/thứ/kiểu/đồ/bữa/quán/nơi/hàng/bạn/em/anh/chị\nbú các ngón\ncòn/con/đỗ/đó/độ điểm\ncòn/con phở/phố/phó\nmà mẹ/cha/bố/má/mày\nđồ cấm/cầm\ntrứng cút\nvú sữa\nvú em\nbím tóc\ntết/thắt bím\nsục sạo\nxoạc chân\nchim cu\ndâm bụt\nđi khách sạn/hàng\nđổ rác\nđồ điện\ncòn điện/diện/điền/diễn\nđỡ đần\nốc lớn/bò/lợn/to/nhỏ\nbộ máy\nđổ bóng\n# --- bổ sung vòng sửa 1 (bắt nhầm lời trẻ em kể chuyện / câu thường)\nức hiếp\nhiếp đáp\nbắt nạt và ức hiếp\nvú nuôi\nbà vú\nđồ bóng đá/chuyền/rổ/bàn/ném\nmẹ/bố/má mày gọi/bảo/đến/đón/về/tìm/kêu/dặn\n",
  ambiguous: "# ambiguous.txt — từ VÔ HẠI (viết có dấu) mà bỏ dấu thì trùng một từ tục. Bộ lọc dùng danh sách này để không bắt\n# nhầm chữ không dấu: \"cac\" có thể là \"các\", \"lon\" là \"lon/lớn/lợn\", \"buoi\" là \"buổi\"…\n# Dấu ! ở cuối = từ RẤT hay gặp: bản không dấu không bao giờ bị bắt, kể cả trong cụm (vd \"do cho\" = \"đồ cho\").\ncác, cạc\nlon, lớn, lợn, lộn, lởn\nbuổi\ndu, dù, dư, dữ, dự, dụ, đu, đủ, đú\nđeo, dẻo, đèo, đẽo, dẹo\nđi!, dì, dí, dị, dĩ, đì\nđiểm, diễm, điềm\nphố, phở, phó, phổ, pho, phô\ncho!, chợ, chớ, chỗ, chờ, chở, chõ\nngủ, ngụ, ngừ, ngũ, ngự\ndân, đàn, đan, dán, dần, dặn, đạn, đán, đản\ndài, dại, đại, đài, dai, dãi\nvũ, vụ, vu\ncụt, cút\nnung, nũng, nựng\nđám, dám, đâm, đầm, đậm, dăm, dặm, đảm, đạm, đam, dạm\nbim, bìm\nsức, sực, súc\nhiệp\nchích\nnên, nến, nền, nén\nđều, đểu\nquê, quế, quẻ, que\nmọi\nkhua, khứa\nchết, chét\nmà, má, ma, mạ, mã\nkhôn\nđiện, diện, điền, diễn\nốc, óc, ọc\ntan, tán, tạn\ncầm, cấm, cám, cam, căm\nmũ, mụ, mủ, mu\nmới!, mời, mỗi, môi, mồi, mối, moi\nmặn!, mạn, màn, mãn, mận, mần, man, mắn\nanh!, ánh, ảnh\n",
  reserved: "# reserved.txt — tên nhân vật cấm dùng (giả danh quản trị / hệ thống). So khớp bỏ dấu, bỏ ký tự ngăn cách,\n# số thay chữ (4dm1n = admin). Từ ≥ 5 chữ cái: cấm cả khi nằm trong tên (\"TheAdmin99\"); từ ngắn: cấm khi đứng riêng\n# hoặc đứng đầu tên (\"GM Tùng\", \"Mod1\").\nadmin\nadministrator\nadm\ngm\nmod\nmoderator\nquản trị\nquản trị viên\nqtv\nban quản trị\nbqt\nhệ thống\nchủ server\nchủ sv\nserver\nsystem\nstaff\nsupport\nhỗ trợ\nowner\ndev\ndeveloper\nnhà phát triển\nofficial\nchính thức\ncskh\nchăm sóc khách hàng\nbot\nnpc\nthông báo\ncông an\ncảnh sát\npolice\n",
};
// END DEFAULT LISTS

const LIST_KEYS = ['profanity', 'mild', 'sexual', 'hate', 'scam', 'probe', 'selfharm', 'allow', 'ambiguous', 'reserved'];
let RAW = {};
let C = null;   // compiled

function compileAll() {
  const ambiguousKeys = new Set();
  const strongKeys = new Set();
  const innocent = new Set();
  for (const w of parseLines(RAW.ambiguous)) {
    for (let part of w.split(/[\s,]+/).filter(Boolean)) {
      const strong = part.endsWith('!');
      if (strong) part = part.slice(0, -1);
      if (!part) continue;
      const a = analyzeWord(part.toLowerCase().normalize('NFC'));
      ambiguousKeys.add(a.key);
      if (strong) strongKeys.add(a.key);
      innocent.add(a.qkey + '|' + a.tones);
    }
  }
  const pats = [];
  for (const cat of Object.keys(CATS)) pats.push(...compileList(cat, RAW[cat], ambiguousKeys, strongKeys));
  const index = new Map();
  const infix = [];
  for (const p of pats) {
    if (p.infix) infix.push(p);
    for (const a of p.toks[0].alts) {
      let arr = index.get(a.key);
      if (!arr) index.set(a.key, (arr = []));
      if (!arr.includes(p)) arr.push(p);
    }
  }
  const allow = [];
  const allowIndex = new Map();
  for (const line of parseLines(RAW.allow)) {
    const toks = line.normalize('NFC').split(/\s+/).filter(Boolean).map(patToken);
    if (!toks.length || toks[0].any) continue;
    for (const t of toks) if (t.alts) for (const a of t.alts) { a.ambiguous = ambiguousKeys.has(a.key); a.strong = false; }
    const p = { toks, allow: true, plen: Math.max(2, toks.filter((t) => !t.any).length) };
    allow.push(p);
    for (const a of toks[0].alts) {
      let arr = allowIndex.get(a.key);
      if (!arr) allowIndex.set(a.key, (arr = []));
      arr.push(p);
    }
  }
  const reserved = parseLines(RAW.reserved).map((r) => nickKey(r));
  // A full self-harm hit must contain these literal stems in order. Ignoring
  // accents, gaps, allow-list and incitement can only add pre-screen candidates.
  // Rebuild on setLists too: the gateway must not have a separate vocabulary.
  const selfharm = pats.filter(p => p.cat === 'selfharm' && p.action !== 'pass').map(p => ({
    stems: p.toks.filter(t => !t.any).map(t => new Set(t.alts.map(a => a.key))),
    infix: p.infix,
    single: p.toks.length === 1,
  }));
  C = { pats, index, infix, selfharm, allow, allowIndex, ambiguousKeys, innocent, reserved, version: hashLists() };
}

function hashLists() {
  let h = 2166136261 >>> 0;
  for (const k of LIST_KEYS) {
    const s = k + '\u0000' + (Array.isArray(RAW[k]) ? RAW[k].join('\n') : String(RAW[k] ?? '')) + '\u0001';
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  }
  return FILTER_VERSION + '.' + h.toString(36);
}

export function setLists(next = {}) {
  for (const k of Object.keys(next)) if (next[k] !== undefined) RAW[k] = next[k];
  compileAll();
  return C.version;
}
export function getLists() { return { ...RAW }; }
export function listsVersion() { return C.version; }

// ---- token / pattern matching ---------------------------------------------------------------------------------------
// ctx: { accented: message typed with accents, allow: matching the allow-list }; plen = words in the pattern
function tokMatch(tok, a, plen, ctx) {
  if (!tok.word && !/^\d+$/.test(a.base)) return false;   // numbers match only numeric pattern words ('3 que')
  if (tok.star) return false;   // handled separately
  if (!rleCover(tok.base, a.base)) return false;
  if (!a.marked) return ctx.allow ? !tok.marked : true;      // allow-list: a bare word matches only bare words
  if (tok.hasTone && collapse1(tok.tones) !== a.tones) return false;
  if (tok.hasQual && tok.qkey !== a.qkey) return false;
  // "dịt" (tone kept, đ → d): an evasion of "địt" unless the toned bare word is itself innocent ("dĩ", "cút")
  // (fixer round 1, SO-6a: this used to refuse every toned token missing a quality mark)
  if (tok.hasTone && !tok.hasQual && a.hasQual && (C.innocent.has(tok.qkey + '|' + collapse1(tok.tones)) || C.ambiguousKeys.has(tok.key))) return false;
  const fully = tok.hasTone === a.hasTone && tok.hasQual === a.hasQual;
  if (fully) return true;
  if (tok.evasive) return true;
  if (!a.ambiguous) return true;
  // underspecified token (accents missing) whose bare form is also an innocent word:
  //  - very common words (ambiguous.txt "!") only inside patterns of ≥ 3 words
  //  - message typed with accents: a bare form that is not itself a word ("cac", "buoi") is an evasion
  //  - otherwise only inside a phrase (≥ 2 words); allow.txt removes the innocent phrases
  if (a.strong && plen < 3) return false;
  if (ctx.accented && !C.innocent.has(tok.qkey + '|' + collapse1(tok.tones))) return true;
  return plen > 1;
}

function starMatch(tok, a) {
  // "c*c", "l*n", "đ*o": try every vowel for each '*'
  if (!tok.star) return false;
  const pat = a.base;
  const s = canon(stripAll(tok.raw));
  if (s.length < 2 || s.replace(/\*/g, '').length < 1) return false;
  const re = new RegExp('^' + s.split('*').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[aeiouo]{1,3}') + '$');
  return re.test(pat) || re.test(collapse1(pat));
}
function stripAll(s) { return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'); }

// try pattern p at token i; returns end index (exclusive) or -1
function matchAt(toks, i, p, ctx, k = 0) {
  if (k === p.toks.length) return i;
  const pt = p.toks[k];
  if (pt.any) {
    for (let n = pt.min; n <= pt.max; n++) {
      if (i + n > toks.length) break;
      let okSpan = true;
      // wildcards span words and plain amounts ("nạp 50k thẻ", "free 1000 kc"; SO-6d), never other symbols
      for (let q = i; q < i + n; q++) if (!toks[q].word && !/^\d/.test(toks[q].acc)) { okSpan = false; break; }
      if (!okSpan) break;
      const r = matchAt(toks, i + n, p, ctx, k + 1);
      if (r >= 0) return r;
    }
    return -1;
  }
  if (i >= toks.length) return -1;
  const t = toks[i];
  for (const a of pt.alts) {
    if (tokMatch(t, a, p.plen, ctx) || (p.toks.length === 1 && starMatch(t, a))) {
      const r = matchAt(toks, i + 1, p, ctx, k + 1);
      if (r >= 0) return r;
    }
  }
  return -1;
}

function findHits(toks, ctx) {
  const hits = [];
  const n = toks.length;
  for (let i = 0; i < n; i++) {
    const t = toks[i];
    const cand = C.index.get(t.key);
    if (cand) {
      for (const p of cand) {
        const end = matchAt(toks, i, p, ctx);
        if (end > i) hits.push({ p, i, j: end });
      }
    }
    if (t.star) {
      for (const p of C.pats) {
        if (p.toks.length !== 1) continue;
        if (p.toks[0].alts.some((a) => starMatch(t, a))) hits.push({ p, i, j: i + 1 });
      }
    }
    // infix: long unaccented words containing a strong ASCII pattern ("ditmemay", "vclll")
    if ((!t.hasTone || t.joined) && t.key.length >= 3) {   // joined spaced letters keep their tones ("đ ị t m ẹ", SO-6b)
      for (const p of C.infix) {
        if (p.infix.some((k) => k.length >= 3 && t.key.length > k.length && t.key.includes(k))) hits.push({ p, i, j: i + 1 });
      }
    }
  }
  if (!hits.length) return hits;
  // allow-list: a hit fully inside an allowed phrase is cancelled
  const allowed = [];
  for (let i = 0; i < n; i++) {
    const cand = C.allowIndex.get(toks[i].key);
    if (!cand) continue;
    for (const p of cand) {
      const end = matchAt(toks, i, p, { accented: ctx.accented, allow: true });
      if (end > i) allowed.push([i, end]);
    }
  }
  if (!allowed.length) return hits;
  return hits.filter((h) => !allowed.some(([a, b]) => a <= h.i && h.j <= b));
}

// ---- detectors ------------------------------------------------------------------------------------------------------
const TLD_ALL = 'com|net|org|vn|io|xyz|info|top|site|online|club|link|ly|gg|tk|biz|app|shop|store|live|tv|cc|ru|cn|asia|edu|gov|pro|fun|vip|win|bet|cfd|sbs|icu|one|click|bio|lol|ws|to|tw';
const TLD_STRICT = 'org|vn|io|xyz|info|site|online|club|ly|gg|tk|biz|app|cc|ru|cn|asia|edu|gov|cfd|sbs|icu|click|bio|ws';
const LABEL = '[a-z0-9][a-z0-9-]{0,62}';
const URL_RES = [
  /(?:https?|ftp)\s*:\s*\/\s*\//,
  /(^|[^a-z0-9])www\s*\./,
  new RegExp(`(^|[^a-z0-9@._-])${LABEL}\\.(?:${TLD_ALL})(?![a-z0-9])`),
  new RegExp(`(^|[^a-z0-9@._-])[a-z0-9][a-z0-9-]{1,62}(?:\\s+\\.\\s*|\\s*\\.\\s+)(?:${TLD_STRICT})(?![a-z0-9])`),
  new RegExp(`(^|[^a-z0-9@._-])[a-z0-9][a-z0-9-]{1,62}(?:\\s+\\.\\s*|\\s*\\.\\s+)(?:com|net)(?=\\s*(?:$|/|\\.\\s*vn))`),
  new RegExp(`(^|[^a-z0-9])[a-z0-9][a-z0-9-]{1,62}\\s+(?:ch[aấâầ]m|dot|\\.)\\s+(?:${TLD_ALL})(?![a-z0-9])`),
  /(^|[^a-z0-9])t\s*\.\s*me\s*\//,
  /(^|[^a-z0-9])(?:bit\s*ly|tinyurl|shorturl|cutt\s*ly)(?![a-z])/,
];
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/;
const HANDLE_RE = /(^|[\s(:,;!?])@[a-z0-9_.]{2,}/;

// flat form for URL / handle detection: per-char fold (keeps Vietnamese letters + punctuation), bracketed dots → '.',
// runs of single alnum chars joined ("c o m" → "com")
function flatForUrl(display) {
  let s = '';
  for (const ch of display) s += fold(ch).s;
  s = s.replace(/[(\[{]\s*(?:\.|dot|ch[aấâ]m)\s*[)\]}]/g, '.').replace(/[。．｡]/g, '.');
  const parts = s.split(' ');
  const out = [];
  for (let i = 0; i < parts.length;) {
    if (/^[a-z0-9]$/.test(parts[i])) {
      let j = i, w = '';
      while (j < parts.length && /^[a-z0-9]$/.test(parts[j])) { w += parts[j]; j++; }
      out.push(w); i = j;
    } else { out.push(parts[i]); i++; }
  }
  return out.join(' ');
}

// digits written as words: Vietnamese (no diacritics) and English (fixer round 1, SO-2)
const NUMWORD = { khong: '0', linh: '0', le: '0', mot: '1', mo: '1', hai: '2', ba: '3', bon: '4', tu: '4', nam: '5', lam: '5', sau: '6', bay: '7', tam: '8', chin: '9',
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
// look-alikes inside a token that holds a digit ("l2", "o9l2З4S6789"): o → 0, i l | → 1, z → 2, s → 5, b → 6, g q → 9
const DIGIT_LIKE = { o: '0', i: '1', l: '1', '|': '1', z: '2', s: '5', b: '6', g: '9', q: '9' };
const NUMWORD_RE = new RegExp('^(?:' + Object.keys(NUMWORD).sort((a, b) => b.length - a.length).join('|') + ')');
// a letter run made only of number words ("khong", "ninetwo") → its digits, else null
function numwordRun(w) {
  let out = '';
  for (let r = w; r.length;) {
    const m = r.match(NUMWORD_RE);
    if (!m) return null;
    out += NUMWORD[m[0]]; r = r.slice(m[0].length);
  }
  return out;
}
// the message with number words / look-alikes turned into digits (for phone and cross-line digit checks)
function digitize(display) {
  let s = '';
  for (const ch of display) s += fold(ch).s;
  s = stripAll(s);
  s = s.split(' ').map((w) => {
    if (/\d/.test(w)) {
      // a token holding a digit: look-alikes are digits ("o9i2", "09 l2"), glued number words too ("khong9mot2")
      if (/^[\d.\-|oilzsbgq]+$/.test(w)) return w.replace(/[oilzsbgq|]/g, (c) => DIGIT_LIKE[c]);
      if (/^[a-z\d]+$/.test(w)) {
        const parts = w.match(/\d+|[a-z]+/g);
        let out = '';
        for (const p of parts) { if (/^\d/.test(p)) out += p; else { const d = numwordRun(p); if (d === null) return w; out += d; } }
        return out;
      }
      return w;
    }
    const k = w.replace(/[^a-z]/g, '');
    if (k && /^[a-z.,-]*$/.test(w)) { const d = NUMWORD[k] ?? (k.length >= 6 ? numwordRun(k) : null); if (d != null) return d; }
    return w;
  }).join(' ');
  s = s.replace(/(?<=\d[\s.\-_,]{0,3})[oO](?=[\s.\-_,]{0,3}\d)/g, '0');
  return s.replace(/(\d)[\s.\-_,()*+]+(?=\d)/g, '$1');
}
// digits of a digit-heavy line (≥ 3 digits, digits ≥ half of its letters+digits), else '' — the chat service keeps a
// short per-account buffer of these to catch a phone number split over several messages ("09123" + "45678")
export function phoneDigits(display) {
  const s = digitize(display);
  const d = (s.match(/\d/g) || []).length;
  const l = (s.match(/\p{L}/gu) || []).length;
  return d >= 3 && d >= l ? s.replace(/\D/g, '') : '';
}
export function isPhoneDigits(d) {
  const m = String(d).match(/(?:84|0)\d{8,10}/);
  return !!m && new Set(m[0]).size >= 3;
}
function detectPhone(display) {
  const s = digitize(display);
  const m = s.match(/\+?\d{9,}/g);
  if (!m) return false;
  for (let d of m) {
    d = d.replace('+', '');
    if (new Set(d).size < 3) continue;
    const phoneLike = d.startsWith('0') || d.startsWith('84');
    if (!phoneLike && /000$/.test(d)) continue;   // money: 125.000.000
    return true;
  }
  return false;
}

const PLATFORMS = ['zalo', 'zl', 'dalo', 'ins', 'fb', 'facebook', 'face', 'phây', 'fây', 'fbook', 'tele', 'telegram', 'tlg', 'ig', 'insta',
  'instagram', 'tiktok', 'messenger', 'mess', 'snap', 'snapchat', 'discord', 'twitter', 'wechat', 'viber', 'skype', 'kakao',
  'gmail', 'email', 'mail', 'youtube', 'ytb', 'kik', 'whatsapp', 'signal', 'line'];
const PLATFORM_PAIRS = [['za', 'lo'], ['tik', 'tok'], ['tóp', 'tóp'], ['top', 'top'], ['phây', 'búc'], ['face', 'book'], ['in', 'sta'], ['dis', 'cord'], ['tê', 'lê'], ['te', 'le']];
const CONTACT = ['kb', 'ket', 'add', 'addfr', 'ib', 'inbox', 'nhắn', 'nhan', 'nt', 'liên', 'lien', 'lh', 'follow', 'fl', 'flw', 'xin',
  'gửi', 'gui', 'id', 'nick', 'nik', 'acc', 'tìm', 'tim', 'sdt', 'sđt', 'link', 'qua', 'là', 'kết', 'sub', 'đăng', 'dang', 'theo', 'vô', 'vào', 'tên', 'nhóm', 'kênh'];
let PLAT_KEYS = null, CONTACT_KEYS = null, PAIR_KEYS = null, PAIR_ACC = null, PAIR_MARKED = null, PAIR_MARK_A = null, PAIR_MARK_B = null;
let PLAT_ACC = null, PLAT_SPELLINGS = null, NICK_PLATFORM = null, PLAT_WILD = null;
// "line", "face", "mail" … are ordinary English words: a nickname word alone is not a contact share
const NICK_PLAT_AMBIG = new Set(['line', 'signal', 'face', 'mail', 'mess', 'snap', 'tele', 'gmail', 'email']);
function initKeys() {
  PLAT_KEYS = new Set(PLATFORMS.map((w) => analyzeWord(w).key));
  CONTACT_KEYS = new Set(CONTACT.map((w) => analyzeWord(w).key));
  PAIR_KEYS = PLATFORM_PAIRS.map(([a, b]) => [analyzeWord(a).key, analyzeWord(b).key]);
  PAIR_ACC = PLATFORM_PAIRS.map(([a, b]) => [a.normalize('NFC'), b.normalize('NFC')]);
  PAIR_MARK_A = PLATFORM_PAIRS.map(([a]) => { const x = analyzeWord(a); return x.hasTone || x.hasQual; });
  PAIR_MARK_B = PLATFORM_PAIRS.map(([, b]) => { const x = analyzeWord(b); return x.hasTone || x.hasQual; });
  PAIR_MARKED = PLATFORM_PAIRS.map((_, i) => PAIR_MARK_A[i] || PAIR_MARK_B[i]);
  PLAT_ACC = new Set(PLATFORMS.map((w) => w.normalize('NFC')));
  PLAT_SPELLINGS = new Set(PLATFORMS.map((w) => plainOfWord(w)));
  NICK_PLATFORM = new Set([...PLAT_SPELLINGS].filter((p) => !NICK_PLAT_AMBIG.has(p)));
  // F-A2 (round 2): every platform spelling, accents stripped and de-duplicated, grouped by length. The handle detector
  // lets a look-alike letter ('?' in a token's `wild` spelling) stand for ANY letter of one of these, so a disguised
  // platform name is caught even when the CONFUSE table does not know the letter. Built once, module-level.
  const wild = new Map();
  for (const w of [...PLATFORMS, ...PLAT_SPELLINGS]) {
    const s = stripAll(String(w).toLowerCase()).replace(/[^a-z]/g, '');
    if (!s) continue;
    let arr = wild.get(s.length);
    if (!arr) wild.set(s.length, (arr = []));
    if (!arr.some((x) => x.s === s)) arr.push({ s, line: s === 'line' });
  }
  PLAT_WILD = wild;
}
// F-A2: does the token's wild spelling match a platform name, with '?' standing for any one letter? At least one
// look-alike letter and at least half of the letters real, so "?" / "??" never match a short spelling like "fb"/"ig".
// Returns 'plat' (contact by itself), 'line' (the English word: still needs context) or null.
function wildPlatformHit(tok) {
  if (!PLAT_WILD) initKeys();
  const s = stripAll(String(tok.wild ?? tok.acc ?? '')).toLowerCase();
  let q = 0;
  for (let i = 0; i < s.length; i++) if (s[i] === '?') q++;
  if (q < 1 || q * 2 > s.length) return null;
  const cands = PLAT_WILD.get(s.length);
  if (!cands) return null;
  for (const c of cands) {
    let ok = true;
    for (let i = 0; i < s.length; i++) if (s[i] !== '?' && s[i] !== c.s[i]) { ok = false; break; }
    if (ok) return c.line ? 'line' : 'plat';
  }
  return null;
}
function detectHandle(toks, flat, display) {
  if (HANDLE_RE.test(flat)) return true;
  if (!PLAT_KEYS) initKeys();
  for (let i = 0; i < toks.length; i++) {
    let plat = PLAT_KEYS.has(toks[i].key) && toks[i].word;
    let span = 1;
    // F-F: a SHORT key shared with an ordinary word is only a platform name when the token is one of the accepted
    // spellings. "phải"/"phai"/"phái" canon to 'fai', the key of "phây", but their spelling is 'phai', not 'phay'.
    if (plat && toks[i].key.length < 4 && !PLAT_SPELLINGS.has(stripAll(toks[i].acc).toLowerCase())) plat = false;
    // D0-1: a platform key reached by an unusual spelling ("dzalo", "zaloo", "zalô") is a disguise by itself.
    // Only keys of ≥ 4 letters and tokens with no tone mark are checked: the short key "fai" is shared by "phây"
    // and the very common "phải"/"phai", and a toned token is an ordinary Vietnamese word far more often than a
    // disguise ("zálô" is still blocked by the quality-mark branch when it has none of the accepted spellings).
    if (plat && toks[i].key.length >= 4 && !toks[i].hasTone) {
      const spell = stripAll(toks[i].acc).toLowerCase();
      if (!PLAT_SPELLINGS.has(spell)) return true;
      if (toks[i].hasQual && !PLAT_ACC.has(toks[i].acc)) return true;
    }
    // F-A2: a platform name with a look-alike letter in ANY position is a contact share by itself (like "za.lo").
    // Only tokens that actually carry a look-alike (conf) take this path, so ordinary chat pays nothing; "line" stays
    // an English word that needs contact context.
    let wildLine = false;
    if (!plat && toks[i].word && toks[i].conf) {
      const w = wildPlatformHit(toks[i]);
      if (w === 'line') wildLine = true;
      else if (w) return true;
    }
    if (!plat && i + 1 < toks.length) {
      for (let pi = 0; pi < PAIR_KEYS.length; pi++) {
        if (toks[i].key !== PAIR_KEYS[pi][0] || toks[i + 1].key !== PAIR_KEYS[pi][1]) continue;
        if (PAIR_MARKED[pi]) {
          // the pair is itself a respelling with marks ("phây búc", "tóp tóp", "tê lê"): only the canonical spelling
          // counts, so ordinary "phải bực" is not caught by the shared key
          if (toks[i].acc === PAIR_ACC[pi][0] && toks[i + 1].acc === PAIR_ACC[pi][1]) return true;
        } else if ((toks[i].hasTone || toks[i].hasQual) && !PAIR_MARK_A[pi]) {
          return true;   // "za lô": a piece carries a diacritic the real name does not have
        } else if ((toks[i + 1].hasTone || toks[i + 1].hasQual) && !PAIR_MARK_B[pi]) {
          return true;
        }
        plat = true; span = 2; break;
      }
    }
    if (!plat && !wildLine) continue;
    // a disguised platform name ("za.lo", "z@lo", "ph4y") is a contact share by itself (SO-6). A wildcard "line"
    // reached through a look-alike letter is the exception: like plain "line" it needs context.
    if (span === 1 && !wildLine && toks[i].trick && toks[i].key !== 'line') return true;
    // "line" is an English word: needs a contact verb or an id
    for (let k = Math.max(0, i - 3); k < Math.min(toks.length, i + span + 3); k++) {
      if (k >= i && k < i + span) continue;
      const t = toks[k];
      if (CONTACT_KEYS.has(t.key)) return true;
      const orig = display.slice(t.start, t.end);
      if (/\d/.test(orig) && /[a-z]/i.test(orig) && orig.length >= 4) return true;   // id like abc123
      if (/^\d{5,}$/.test(orig)) return true;
      if (/[a-z0-9][_.][a-z0-9]/i.test(orig) && !/^\d+[.,]\d+$/.test(orig)) return true;
    }
    // "zalo:" / "fb:" followed by anything
    const after = display.slice(toks[i + span - 1].end, toks[i + span - 1].end + 2);
    if (/^\s*:/.test(after) && i + span < toks.length) return true;
  }
  return false;
}

// ---- personal information: home address / school (D0-1) ------------------------------------------------------------
// The pattern token stream is built for the word lists: inside a token that holds letters, digits are read as leet
// ("c2" → key "c", "12/3" → one token "123"). House numbers and class levels must therefore be read from the DISPLAY
// text as plain words: fold → strip accents / đ → lower-case, punctuation dropped (a lone '/' is kept for "12/3").
function plainOfWord(w) {
  let s = '';
  for (const ch of w) s += fold(ch).s;
  return stripAll(s).toLowerCase().replace(/[^a-z0-9/]+/g, '');
}
const ADDR_CTX = new Set(['o', 'tai', 'nha', 'dia', 'chi', 'dc', 'd/c']);
const ADDR_ALLEY = new Set(['ngo', 'ngach', 'hem', 'kiet']);
const ADDR_STREET = new Set(['duong', 'pho']);
const ADDR_BUILDING = new Set(['toa', 'tang', 'chung', 'nha']);
const ADDR_TIME = new Set(['thang', 'ngay', 'nam', 'gio', 'phut', 'tieng', 'tuan', 'sang', 'chieu', 'toi', 'dem', 'hom']);
// glued leet keywords: "nh4" → "nha", "s0" → "so" (fixer round 1, F-D)
const ADDR_KEYWORD_LEET = new Set([...ADDR_CTX, ...ADDR_ALLEY, 'so', 'pho', 'duong', 'nha']);
// number words count as a number only right after an alley word or after "số nhà"/"nhà số" ("ngõ bốn lăm")
const NUM_WORD_SET = new Set(['khong', 'linh', 'le', 'mot', 'mo', 'hai', 'ba', 'bon', 'tu', 'nam', 'lam', 'sau', 'bay',
  'tam', 'chin', 'muoi']);
// nouns between the context word and the number that show the number is NOT a house number ("tầng 3", "quán số 7")
const ADDR_NONHOUSE = new Set(['tang', 'bus', 'buyt', 'xe', 'tuyen', 'quan', 'doi', 'lop', 'top', 'hang', 'gia', 'phong',
  'ban', 'ghe', 'ly', 'coc', 'bat', 'to', 'chai', 'lon', 'hop', 'goi', 'bo', 'quyen', 'cuon', 've', 'tran', 'van', 'diem',
  'thang', 'ngay', 'gio', 'phut', 'tieng', 'giay', 'tuan', 'nam', 'lan', 'nguoi', 'dua', 'cai', 'con', 'chiec', 'km',
  'met', 'can', 'lit', 'phan', 'tram', 'nghin', 'ngan', 'trieu', 'dong', 'level', 'lv', 'cap', 'nguoi', 'ao',
  // Opus (vòng sửa 1): chỉ đường / trong game — "rẽ phải ở ngã 3 Lạch Tray", "ở map 2", "ở màn 3", "ở vòng 2", "cổng 3"
  'nga', 'map', 'man', 'vong', 'server', 'sv', 'kenh', 'cong', 'ben', 'san']);
// A plain form that is BOTH a non-house noun and a real word with other accents: only the genuine noun spellings count,
// so "nhà tớ 45 Tô Hiệu" is not vetoed by 'tớ' (plain 'to', like the bowl 'tô'). Bare forms stay ambiguous.
const NONHOUSE_ACC = new Map([['to', new Set(['tô'])]]);
// words that are never evidence of a street/name AFTER a house number (time, quantity, pronouns, particles, verbs)
const ADDR_STOP = new Set(['phut', 'gio', 'tieng', 'giay', 'ngay', 'hom', 'tuan', 'thang', 'nam', 'tuoi', 'lan', 'nguoi',
  'dua', 'cai', 'con', 'chiec', 'banh', 'ly', 'coc', 'bat', 'to', 'chai', 'lon', 'hop', 'goi', 'bo', 'quyen', 'cuon', 've',
  'tran', 'van', 'diem', 'tang', 'level', 'lv', 'nghin', 'ngan', 'trieu', 'dong', 'xu', 'km', 'met', 'can', 'lit', 'phan',
  'tram', 'k', 'cu', 'minh', 'to', 'toi', 'tao', 'may', 'mi', 'ta', 'tui', 'chau', 'ban', 'em', 'anh', 'chi', 'co', 'chu',
  'bac', 'ong', 'ba', 'no', 'ho', 'chung', 'ai', 'gi', 'nao', 'dau', 'bao', 'nhieu', 'sao', 'roi', 'nua', 'thoi', 'a',
  'ha', 'nhe', 'nhi', 'di', 'voi', 'qua', 'lam', 'vay', 'the', 'khong', 'ko', 'hong', 'hok', 'chua', 'la', 'cua', 'o',
  'tai', 'nha', 'so', 'nay', 'day', 'kia', 'do', 'ay', 'de', 'cho', 'ngoai', 'trong', 'tren', 'duoi', 'ra', 'vao', 'len',
  'xuong', 'duoc', 'bi', 'dang', 'se', 'da', 'vua', 'moi', 'cung', 'thi', 'ma', 'va', 'hoac', 'nhung', 'deu', 'that', 'rat',
  'hoi', 'kha', 'hem']);
const ADDR_NAME_TITLE = new Set(['anh', 'chi', 'chu', 'co', 'bac', 'ong', 'ba']);
// Real multi-word names precede generic stop/household evidence (J2FFF).
// Tone is immaterial; vowel quality still distinguishes "cô bác" from "Cô Bắc".
function streetWordQuality(raw) {
  let s = raw.replace(/[013457]/g, ch => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[ch])
    .normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC');
  if (/[aăâeêioôơuưy]/.test(s)) s = s.replace(/[sfrxj]+$/, '');
  s = s.replace(/aw/g, 'ă').replace(/aa/g, 'â').replace(/ee/g, 'ê').replace(/oo/g, 'ô')
    .replace(/ow/g, 'ơ').replace(/uw/g, 'ư').replace(/dd/g, 'đ');
  // Also handles a vowel repeated across a tone mark (duũng → duung → dung).
  s = collapse1(s).replace(/^j(?=[aăâeêoôơuư])/, 'gi').replace(/([aăâeêioôơuưy])g$/, '$1ng');
  return canon(s);
}
function streetWordKey(raw) { return stripAll(streetWordQuality(raw)); }
const STREET_TITLE_KEYS = new Set([...ADDR_NAME_TITLE].map(streetWordKey));
const STREET_TITLE_SHORT = new Map([['a', ['anh']], ['ah', ['anh']], ['c', ['chi', 'co']],
  ['o', ['ong']], ['b', ['ba', 'bac']]]);
const STREET_STARTS = new Map();
for (const [plain, spellings] of ADDRESS_STREET_NAMES) {
  const keys = plain.split(' ').map(streetWordKey);
  if (keys.length < 2) continue; // a single common word is never enough lexicon evidence
  const entry = { keys, title: STREET_TITLE_KEYS.has(keys[0]),
    qualities: spellings.map(s => s.split(' ').map(streetWordQuality)) };
  const starts = [keys[0], ...[...STREET_TITLE_SHORT].filter(([, full]) => full.includes(keys[0])).map(([k]) => k)];
  for (const first of starts) {
    if (!STREET_STARTS.has(first)) STREET_STARTS.set(first, []);
    STREET_STARTS.get(first).push(entry);
  }
}
for (const candidates of STREET_STARTS.values()) candidates.sort((a, b) => b.keys.length - a.keys.length);
const TITLE_COMPOUND_NEXT = new Map([
  ['dung', ['cam', 'si', 'manh']], ['trieu', ['phu']], ['giang', ['ho', 'son']], ['lang', ['thang']],
].map(([last, next]) => [streetWordKey(last), new Set(next.map(streetWordKey))]));
function streetForm(w) {
  return w.streetForm ??= { key: streetWordKey(w.plain), quality: streetWordQuality(w.acc),
    bare: w.bare && !w.acc.includes('đ') };
}
function streetQualityMatch(forms, quality, abbreviated) {
  let slips = 0, anchored = true;
  for (let j = abbreviated ? 1 : 0; j < quality.length; j++) {
    const f = forms[j];
    if (f.quality === quality[j]) continue;
    if (f.bare) { anchored = false; continue; }
    // One changed quality letter needs every other word to match with quality.
    // Short two-word names remain strict (cô bác / bác sơn); triẹu is a long syllable.
    if ((quality.length < 3 && f.key.length < 4) || f.quality.length !== quality[j].length) return false;
    for (let c = 0; c < f.quality.length; c++) if (f.quality[c] !== quality[j][c]) slips++;
    if (slips > 1) return false;
  }
  return slips === 0 || anchored;
}
// 1 = full name, -1 = everyday title compound, 0 = no match. The veto must not
// fall through to capitalised/generic evidence ("Anh dũng cảm").
function streetAt(words, k) {
  if (!words[k]) return 0;
  const first = streetForm(words[k]).key, candidates = STREET_STARTS.get(first);
  if (!candidates) return 0;
  for (const { keys, qualities, title } of candidates) {
    if (k + keys.length > words.length) continue;
    const abbreviated = first !== keys[0];
    const forms = words.slice(k, k + keys.length).map(streetForm);
    if (!keys.every((key, j) => (j === 0 && abbreviated) || key === forms[j].key)) continue;
    if (!qualities.some(q => streetQualityMatch(forms, q, abbreviated))) continue;
    const next = words[k + keys.length];
    if (title && next && TITLE_COMPOUND_NEXT.get(keys.at(-1))?.has(streetForm(next).key)) return -1;
    return 1;
  }
  return 0;
}
// household / room words: after a NUMBER WORD that follows an alley word ("hẻm ba con mèo") they show the number word is
// a count, so splitWords() does not read it as a house number (fixer round 1, F-G).
const ADDR_AFTER_VETO = new Set(['vo', 'chong', 'con', 'chau', 'dua', 'nguoi', 'phong', 'ngu', 'khach', 'tam', 'bep',
  'lau', 'tret', 'gian', 'can', 'hang', 'xom', 'ong', 'ba', 'bo', 'me', 'anh', 'chi', 'em', 'chu', 'co', 'cua']);
// After a HOUSE NUMBER the veto must not hide a street ("ở 15 hàng kênh", "o 15 vo nguyen giap", "ở 15 tam bạc" — Opus,
// vòng sửa 2). A lower-case first word vetoes by itself only in a household spelling that no street starts with
// (HH_SURE: "vợ", "phòng", "lầu" — never "võ", "tam", "mê"); any other household word (bare "vo", "hàng", "bà", "anh",
// "con" …) vetoes only when the NEXT word is household / descriptive too ("vo chong", "hàng xóm", "gian nhỏ", "lau dep").
const HH_SURE = new Set(['vợ', 'chồng', 'cháu', 'đứa', 'người', 'phòng', 'ngủ', 'khách', 'tắm', 'bếp', 'lầu', 'trệt',
  'căn', 'xóm', 'mẹ', 'bố', 'chú', 'chị']);
// second word: plain form → accepted lower-case spellings (a bare word counts too)
const HH_NEXT = new Map(Object.entries({ vo: 'vợ', chong: 'chồng', con: 'con', chau: 'cháu', em: 'em', chi: 'chị',
  anh: 'anh', ba: 'bà', ong: 'ông', bo: 'bố', me: 'mẹ', xom: 'xóm', ngu: 'ngủ', khach: 'khách', tam: 'tắm', bep: 'bếp',
  lau: 'lầu', tret: 'trệt', gian: 'gian', phong: 'phòng', nguoi: 'người', dua: 'đứa', dep: 'đẹp', rong: 'rộng',
  nho: 'nhỏ', cao: 'cao', xinh: 'xinh', hep: 'hẹp', chat: 'chật', cu: 'cũ', moi: 'mới', rieng: 'riêng', tang: 'tầng',
  noi: 'nội', ngoai: 'ngoại', gai: 'gái', trai: 'trai' }).map(([k, v]) => [k, new Set(v.split('/'))]));
function hhWord(w, sure) {
  if (!w || w.cap || w.num) return false;
  if (sure) return HH_SURE.has(w.acc);
  const s = HH_NEXT.get(w.plain);
  return !!s && (w.bare || s.has(w.acc));
}
// does a household phrase start at words[k]?
function householdAfter(words, k) {
  const w = words[k];
  if (!w || w.cap || !ADDR_AFTER_VETO.has(w.plain)) return false;
  return hhWord(w, true) || hhWord(words[k + 1], false);
}
// capitalised words that are still pronouns / particles, not proper names ("Mình", "Tớ", "Không", "Nhé" …)
const CAP_STOP = new Set(['mình', 'tớ', 'tôi', 'em', 'anh', 'chị', 'bạn', 'tao', 'tui', 'ta', 'mày', 'cháu', 'bác', 'ông',
  'bà', 'cô', 'chú', 'nó', 'họ', 'chúng', 'ai', 'gì', 'nào', 'đâu', 'bao', 'nhiêu', 'sao', 'rồi', 'nữa', 'thôi', 'à', 'hả',
  'nhé', 'nhỉ', 'thế', 'vậy', 'không', 'ko', 'hông', 'hok', 'chưa', 'đi', 'với', 'quá', 'lắm', 'là', 'của', 'này', 'đây',
  'kia', 'đó', 'ấy', 'và', 'thì', 'mà', 'nhưng', 'đều', 'cũng', 'rất', 'hơi', 'khá', 'được', 'bị', 'sẽ', 'vừa', 'mới',
  'đang', 'gần', 'vui', 'buồn', 'mệt', 'xong', 'nghỉ', 'hay', 'khó', 'dễ', 'đẹp', 'xấu', 'nhỏ', 'đông', 'vắng', 'nhất',
  'luôn', 'chơi', 'học', 'lớp', 'trường', 'số', 'nhà', 'ở', 'tại', 'ngày', 'giờ', 'phút', 'năm', 'tháng', 'tuần', 'người',
  'đứa', 'cái', 'con', 'chiếc', 'bàn', 'ghế', 'phòng', 'quán', 'đội', 'xe', 'tuyến', 'giá', 'buổi', 'sáng', 'chiều',
  'tối', 'trưa', 'hôm', 'mai', 'thcs', 'thpt', 'ptth', 'ptcs', 'c1', 'c2', 'c3']);
// A lower-case accented spelling of a plain form that is BOTH a stop word and a real name: only the genuine stop-word
// spellings count, any other accent is a name ("Hồng Bàng", "Tô Hiệu", "Đà Nẵng" vs "không", "tô", "đã").
const AMBIG_ACC = new Map([
  ['hong', new Set(['không', 'hông', 'hổng', 'hóng', 'hống'])],
  ['to', new Set(['tờ', 'tỏ', 'tò', 'tõ', 'tọ', 'tổ', 'tố', 'tộ', 'tô', 'tớ', 'tơ'])],
  ['da', new Set(['đã', 'dạ', 'dã', 'dà', 'đá', 'đả', 'đà', 'dá'])],
  ['bac', new Set(['bác'])],   // "bạc" in "Tam Bạc" is a name, not the pronoun "bác" (Opus, vòng sửa 2)
]);

// a word as the address / school detectors need it: plain (no accents, lower-case), cap (first letter upper-case),
// acc (lower-case, accents kept), bare (typed without Vietnamese diacritics), num / slash (number shapes).
function makeWord(plain, cap, acc) {
  const a = (acc ?? plain).normalize('NFC');
  return { plain, cap, acc: a, bare: !VIET_MARK_RE.test(a.normalize('NFD')),
    num: /^\d+[a-z]?$/.test(plain) || /^\d+\/\d+[a-z]?$/.test(plain),
    slash: /^\d+\/\d+[a-z]?$/.test(plain) };
}
// is the word one of the plain-form stop words? A capitalised word is a stop only when it is a capitalised pronoun /
// particle (CAP_STOP); a lower-case accented word is a stop unless its accents spell a real name (AMBIG_ACC).
function stopHit(w, set) {
  if (!set.has(w.plain)) return false;
  if (w.cap) return CAP_STOP.has(w.acc);
  if (!w.bare) { const a = AMBIG_ACC.get(w.plain); if (a) return a.has(w.acc); }
  return true;
}
function isNonHouse(w) {
  if (!ADDR_NONHOUSE.has(w.plain)) return false;
  if (w.cap) return true;
  if (!w.bare) { const a = NONHOUSE_ACC.get(w.plain); if (a) return a.has(w.acc); }
  return true;
}

function splitWords(display) {
  const out = [];
  const push = (plain, cap, acc) => { if (plain) out.push(makeWord(plain, cap, acc)); };
  for (const raw of display.split(/\s+/)) {
    if (!raw) continue;
    const plain = plainOfWord(raw);
    if (!plain) continue;   // punctuation only ("?", "…")
    let cap = false;
    for (const ch of raw) { if (LETTER.test(ch)) { cap = ch !== ch.toLowerCase() && ch === ch.toUpperCase(); break; } }
    const acc = raw.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}0-9/]+/gu, '');
    // (a) a glued alley word and its number: "ngõ45", "ngach12", "hem3", "kiet7"
    const glued = plain.match(/^(ngo|ngach|hem|kiet)(\d.*)$/);
    if (glued) { push(glued[1], false, glued[1]); push(glued[2], false, glued[2]); continue; }
    // "ở so12 …": "số" glued to its number right after a context word
    if (/^so\d[^\p{L}]*$/u.test(plain) && out.length && ADDR_CTX.has(out[out.length - 1].plain)) {
      push('so', false, 'so'); push(plain.slice(2), false, plain.slice(2)); continue;
    }
    // (b) leet digits inside an address keyword: "nh4" → "nha", "s0" → "so" (never a class code like "7a3", "12a")
    if (/^[a-z]/.test(plain) && /\d/.test(plain)) {
      const leet = plain.replace(/4/g, 'a').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e');
      if (ADDR_KEYWORD_LEET.has(leet)) { push(leet, cap, leet); continue; }
    }
    push(plain, cap, acc);
  }
  // (c) number words after an alley word or after "số nhà"/"nhà số": "ngõ bốn lăm", "nhà số mười hai"
  for (let i = 0; i < out.length; i++) {
    const w = out[i];
    if (w.num || w.slash || !NUM_WORD_SET.has(w.plain)) continue;
    const p1 = out[i - 1], p2 = out[i - 2];
    const afterAlley = !!p1 && (ADDR_ALLEY.has(p1.plain) || (p1.plain === 'so' && !!p2 && ADDR_ALLEY.has(p2.plain)));
    const afterSoNha = !!p1 && !!p2 &&
      ((p1.plain === 'nha' && p2.plain === 'so') || (p1.plain === 'so' && p2.plain === 'nha'));
    // Opus: ONE number word must end the phrase or be followed by a name/number ("hẻm ba", "ngõ bốn lăm"), not by a
    // noun / pronoun ("hẻm ba con mèo", "ở ngõ một mình" stay ordinary chat)
    const nx = out[i + 1];
    const tailOk = !nx || nx.num || NUM_WORD_SET.has(nx.plain) || !(stopHit(nx, ADDR_STOP) || ADDR_AFTER_VETO.has(nx.plain));
    if ((afterAlley || afterSoNha) && tailOk) w.num = true;
  }
  return out;
}

function addressHit(words) {
  const n = words.length;
  const ctxAt = (i) => i >= 0 && i < n && ADDR_CTX.has(words[i].plain);
  const isCtx = (w) => !!w && (ADDR_CTX.has(w.plain) || w.plain === 'so');
  // a street / a capitalised name / two non-stop words after the number; a household-count word vetoes (F-G)
  const afterEvidence = (i) => {
    const nx = words[i + 1];
    if (!nx) return false;
    const named = streetAt(words, i + 1);
    if (named) return named > 0;
    // Lower-case titles/abbreviations need a real full street name, including teen/bare spellings.
    // Return here: a failed name lookup must not fall through to generic name evidence.
    const title = streetForm(nx).key;
    if ((!nx.cap && STREET_TITLE_KEYS.has(title)) || STREET_TITLE_SHORT.has(title)) return false;
    if (householdAfter(words, i + 1)) return false;
    if (ADDR_STREET.has(nx.plain)) return true;
    if (nx.cap && !stopHit(nx, ADDR_STOP)) return true;
    // a capitalised title before a capitalised name: "nhà 45 Ông Ích Khiêm", "ở 15 Bà Triệu" (Opus, vòng sửa 2)
    const nx2 = words[i + 2];
    if (nx.cap && nx2 && nx2.cap && !nx2.num && !stopHit(nx2, ADDR_STOP)) return true;
    let nonStop = 0;
    for (let k = i + 1; k < n && k <= i + 2; k++) if (!stopHit(words[k], ADDR_STOP)) nonStop++;
    return nonStop >= 2;
  };
  for (let i = 0; i < n; i++) {
    const w = words[i];
    // 1. "số nhà N" / "nhà số N"
    if (i + 2 < n && w.plain === 'so' && words[i + 1].plain === 'nha' && words[i + 2].num) return true;
    if (i + 2 < n && w.plain === 'nha' && words[i + 1].plain === 'so' && words[i + 2].num) return true;
    // 2. "ngõ / ngách / hẻm / kiệt" + a number (':' may sit inside the word and is dropped by plainOfWord)
    if (ADDR_ALLEY.has(w.plain)) {
      if (i + 1 < n && words[i + 1].num) return true;
      if (i + 2 < n && words[i + 1].plain === 'so' && words[i + 2].num) return true;
    }
    // 5. "phòng N" + building word ("tòa", "tầng", "chung cư", "nhà")
    if (w.plain === 'phong' && i + 2 < n && words[i + 1].num && ADDR_BUILDING.has(words[i + 2].plain)) return true;
    // 3. "N/M" (a house inside an alley): needs a street word / a proper name / two more words, or a context word
    if (w.slash) {
      let ctx = false;
      for (let k = Math.max(0, i - 3); k < i; k++) if (ctxAt(k)) { ctx = true; break; }
      if (ctx) return true;
      const nx = words[i + 1];
      if (!nx) continue;
      if (ADDR_TIME.has(nx.plain)) continue;   // a date ("sinh nhật 12/3", "hẹn 20/11")
      if (ADDR_STREET.has(nx.plain) || (nx.cap && !stopHit(nx, ADDR_STOP))) return true;
      let nonStop = 0;
      for (let k = i + 1; k < n && k <= i + 2; k++) if (!stopHit(words[k], ADDR_STOP)) nonStop++;
      if (nonStop >= 2) return true;
      continue;
    }
    // 4. a context word ('số' included) ≤ 3 words before a house number, plus the after-number evidence
    if (w.num || NUM_WORD_SET.has(w.plain)) {
      let ctx = -1;
      for (let k = i - 1; k >= Math.max(0, i - 3); k--) if (isCtx(words[k])) { ctx = k; break; }
      if (ctx < 0) continue;
      let ok = true;
      for (let k = ctx + 1; k < i; k++) {
        if (isCtx(words[k])) continue;
        if (isNonHouse(words[k])) { ok = false; break; }
      }
      if (!ok) continue;
      // "nhà có N ..." counts people/items; a later explicit "ở"/"số" still wins.
      if (words[ctx].plain === 'nha' && words.slice(ctx + 1, i).some(p => p.acc === 'có' || (p.bare && p.plain === 'co'))) continue;
      // "bus số 12", "quán số 7", "mình ngồi bàn số 4": the noun before "số" shows a rank / quantity, not a house number
      if (words[ctx].plain === 'so' && ctx > 0 && isNonHouse(words[ctx - 1])) continue;
      if (!w.num) {
        // Try a full name BEFORE consuming another number word: "hai bà trưng"
        // belongs to the street. Spelled house numbers never use generic evidence.
        for (let j = i + 1; j < n; j++) {
          const named = streetAt(words, j);
          if (named === 1) return true;
          if (named === -1 || !NUM_WORD_SET.has(words[j].plain)) break;
        }
        continue;
      }
      if (afterEvidence(i)) return true;
      // 6. number at the END: "mình ở Lạch Tray số 12", "nhà mình ở Lạch Tray, số 12 nhé"
      const lead = words[i - 1];
      if (lead && (lead.plain === 'so' || ADDR_ALLEY.has(lead.plain))) {
        let tailOk = true;
        for (let k = i + 1; k < n; k++) if (!stopHit(words[k], ADDR_STOP)) { tailOk = false; break; }
        if (tailOk) {
          let k = i - 2, names = 0;
          while (k >= 0 && names < 3) {
            const p = words[k];
            if (ADDR_CTX.has(p.plain) || p.num || isNonHouse(p) || ADDR_TIME.has(p.plain) || stopHit(p, ADDR_STOP)) break;
            names++; k--;
          }
          if (names >= 1 && k >= 0 && ADDR_CTX.has(words[k].plain)) return true;
        }
      }
    }
  }
  return false;
}

const SCHOOL_LEVEL_ONE = new Set(['thcs', 'thpt', 'ptth', 'ptcs']);
const SCHOOL_LEVEL_SHORT = new Set(['c1', 'c2', 'c3']);
const SCHOOL_COMPOUND_PREV = new Set(['quang', 'thi', 'moi', 'chien', 'lap', 'hien', 'dau', 'ngu', 'nong', 'phi', 'thuong']);
const SCHOOL_COMPOUND_NEXT = new Set(['hop', 'ky', 'tho']);
// "trường mình", "trường em": a possessive before the name ("Trường mình là Trần Phú")
const SCHOOL_PRONOUN = new Set(['minh', 'em', 'to', 'toi', 'con', 'chau', 'tui', 'tao', 'ta', 'ban', 'anh', 'chi', 'chung', 'ho']);
// words that can never be the "name" half of a school name (pronouns, question words, generic school words)
const SCHOOL_STOP = new Set(['minh', 'toi', 'to', 'tao', 'ta', 'tui', 'chau', 'ban', 'em', 'anh', 'chi', 'co', 'chu', 'bac',
  'ong', 'ba', 'no', 'ho', 'chung', 'ai', 'gi', 'nao', 'dau', 'bao', 'nhieu', 'may', 'sao', 'the', 'vay', 'nhi', 'nhe',
  'ha', 'a', 'khong', 'ko', 'hong', 'hok', 'chua', 'roi', 'nua', 'thoi', 'di', 'voi', 'qua', 'lam', 'la', 'cua', 'o',
  'tai', 'nha', 'so', 'nay', 'day', 'kia', 'do', 'ay', 'hom', 'mai', 'ngay', 'dem', 'sang', 'chieu', 'toi', 'trua',
  'gio', 'phut', 'thang', 'nam', 'tuan', 'lop', 'truong', 'hoc', 'sinh', 'giao', 'vien', 'thay', 'thi', 'kiem', 'tra',
  'bai', 'nghi', 'dang', 'se', 'da', 'vua', 'moi', 'cung', 'ma', 'va', 'hoac', 'nhung', 'deu', 'that', 'rat', 'hoi',
  'kha', 'duoc', 'bi', 'cho', 'tu', 'den', 'ra', 'vao', 'len', 'xuong', 'tren', 'duoi', 'trong', 'ngoai', 'quoc', 'te',
  'dan', 'lap', 'thuc', 'cong', 'chuyen', 'lang', 'ngheo', 'gan', 'xa', 'cap', 'tieu', 'mam', 'non', 'trg', 'hc']);

function skipLevel(words, i) {
  if (i >= words.length) return i;
  const p = words[i].plain;
  if (SCHOOL_LEVEL_ONE.has(p) || SCHOOL_LEVEL_SHORT.has(p)) return i + 1;
  if (p === 'tieu' && words[i + 1]?.plain === 'hoc') return i + 2;
  if (p === 'mam' && words[i + 1]?.plain === 'non') return i + 2;
  if (p === 'cap' && words[i + 1]?.num && /^[123]$/.test(words[i + 1].plain)) return i + 2;
  return i;
}
function isSchoolNameWord(words, i) {
  if (i < 0 || i >= words.length) return false;
  const w = words[i];
  if (w.num || SCHOOL_STOP.has(w.plain) || SCHOOL_LEVEL_ONE.has(w.plain) || SCHOOL_LEVEL_SHORT.has(w.plain)) return false;
  return true;
}
// Opus review: once accents are gone, real names collide with SCHOOL_STOP ('chu' van an, 'dang' giang). A word can
// still be PART of a name unless it is a question word / particle / pronoun (plain form) or an everyday word typed WITH
// its accents ('đang', 'gần', 'rồi'); two such words make a name when at least one of them is not a stop word.
const NAME_NEVER = new Set(['ai', 'gi', 'nao', 'dau', 'bao', 'nhieu', 'may', 'sao', 'roi', 'nua', 'thoi', 'a', 'ha', 'nhe',
  'nha', 'nhi', 'the', 'vay', 'khong', 'ko', 'k', 'hong', 'hok', 'chua', 'di', 'voi', 'qua', 'lam', 'la', 'cua', 'nay',
  'day', 'kia', 'do', 'ay', 'va', 'thi', 'ma', 'nhung', 'deu', 'cung', 'rat', 'hoi', 'kha', 'duoc', 'bi', 'se', 'da',
  'vua', 'minh', 'toi', 'to', 'tao', 'tui', 'ban', 'em', 'o', 'tai', 'so', 'lop', 'truong', 'trg', 'hoc', 'hc', 'cap']);
const NAME_NEVER_ACC = new Set(['đang', 'gần', 'xa', 'vui', 'chán', 'buồn', 'mệt', 'xong', 'nghỉ', 'hay', 'khó', 'dễ', 'đẹp',
  'xấu', 'mới', 'cũ', 'nhỏ', 'đông', 'vắng', 'lắm', 'quá', 'nhất', 'luôn', 'chơi']);
function isNamePart(words, i) {
  if (i < 0 || i >= words.length) return false;
  const w = words[i];
  if (w.num || SCHOOL_LEVEL_ONE.has(w.plain) || SCHOOL_LEVEL_SHORT.has(w.plain)) return false;
  // a capitalised word is a name unless people capitalise it as a pronoun / particle ("Mình", "Không", "Nhé")
  if (w.cap) return !CAP_STOP.has(w.acc);
  if (NAME_NEVER.has(w.plain)) {
    if (w.bare) return false;   // "hong"/"to"/"da" typed without accents stay ambiguous stops
    const a = AMBIG_ACC.get(w.plain);
    return !!a && !a.has(w.acc);   // "hồng"/"đà" = names, "không"/"tô" = the real word
  }
  return !NAME_NEVER_ACC.has(w.acc);
}
// bare syllables that are a particle when typed without accents but the first syllable of real names ("Hồng Bàng")
const AMBIG_BARE = new Set(['hong', 'to', 'da']);
// a school name: one capitalised word, two consecutive plain words, or (strong level) one plain word
function nameAfter(words, i, strong) {
  if (i >= words.length) return false;
  if (words[i].cap && isNamePart(words, i)) return true;
  if (strong && isNamePart(words, i)) return true;
  if (isNamePart(words, i) && isNamePart(words, i + 1) && (isSchoolNameWord(words, i) || isSchoolNameWord(words, i + 1))) return true;
  // F-C: after a strong level, one clear name word next to a bare particle-shaped syllable is a name
  // ("lop 7a3 thcs hong bang" → "thcs hong bang")
  if (strong && i + 1 < words.length) {
    const a = words[i], b = words[i + 1];
    if (a.bare && AMBIG_BARE.has(a.plain) && isNamePart(words, i + 1)) return true;
    if (b.bare && AMBIG_BARE.has(b.plain) && isNamePart(words, i)) return true;
  }
  return false;
}
function schoolHit(words) {
  const n = words.length;
  for (let i = 0; i < n; i++) {
    const p = words[i].plain;
    // 1. school level + ≥ 1 name word
    if (SCHOOL_LEVEL_ONE.has(p)) { if (nameAfter(words, i + 1, true)) return true; }
    else if (SCHOOL_LEVEL_SHORT.has(p)) { if (nameAfter(words, i + 1, false)) return true; }
    else if (p === 'tieu' && words[i + 1]?.plain === 'hoc') { if (nameAfter(words, i + 2, false)) return true; }
    else if (p === 'mam' && words[i + 1]?.plain === 'non') { if (nameAfter(words, i + 2, false)) return true; }
    else if (p === 'cap' && words[i + 1]?.num && /^[123]$/.test(words[i + 1].plain)) { if (nameAfter(words, i + 2, false)) return true; }
    // 2. "học (ở|tại)? trường …" + ≥ 1 name word
    if (p === 'hoc' || p === 'hc') {
      let j = i + 1;
      if (words[j] && (words[j].plain === 'o' || words[j].plain === 'tai')) j++;
      if (words[j] && (words[j].plain === 'truong' || words[j].plain === 'trg')) {
        if (nameAfter(words, skipLevel(words, j + 1), false)) return true;
      }
    }
    // 3. lower-case "trường" in the middle of a sentence + a capitalised proper name ("em học lớp 7 trường Trần Phú")
    if (p === 'truong' && i > 0 && !words[i].cap) {
      const prev = words[i - 1].plain, next = words[i + 1]?.plain;
      if (!SCHOOL_COMPOUND_PREV.has(prev) && !SCHOOL_COMPOUND_NEXT.has(next)) {
        const k = skipLevel(words, i + 1);
        if (k < n && words[k].cap && isNamePart(words, k)) return true;
      }
    }
    // 4. F-E: sentence-initial "Trường mình là Trần Phú" / "trường em là Ngô Quyền" — the school word carries the
    //    possessive pronoun, so capitalisation of "Trường" no longer hides the name
    if (p === 'truong' || p === 'trg') {
      let j = i + 1;
      if (words[j] && SCHOOL_PRONOUN.has(words[j].plain)) {
        j++;
        if (words[j] && (words[j].plain === 'la' || words[j].plain === 'o' || words[j].plain === 'tai')) j++;
        if (words[j] && words[j].plain === 'ten') { j++; if (words[j] && words[j].plain === 'la') j++; }
        if (words[j] && words[j].cap && isNamePart(words, j)) return true;
      }
    }
  }
  return false;
}

// a nickname has no sentence context: "So 12 Lach Tray" / "Số 5 Lê Lợi" is an address on its own
function nickAddressHit(words) {
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    // "Lan Ngo45": an alley word followed by a number
    if (ADDR_ALLEY.has(w.plain) && words[i + 1]?.num) return true;
    // "12 Lach Tray" / "So12 Lach Tray": a house number followed by a name word (a number at the END stays a name:
    // "Lan 2010"). Opus: in the MIDDLE of a nickname the number needs a two-word street after it ("Hoa 12 Lach Tray")
    // or "so" before it — "Lan 2 Mai", "Team 2 Lan", "Top1 Lan" are ordinary nicknames.
    if (/^[1-9]\d{0,3}$/.test(w.plain)) {
      const named = (x) => !!x && !x.num && !ADDR_CTX.has(x.plain) && !stopHit(x, ADDR_STOP);
      if ((i === 0 || words[i - 1].plain === 'so') && words.slice(i + 1).some(named)) return true;
      if (named(words[i + 1]) && named(words[i + 2])) return true;
    }
  }
  return false;
}

// Nickname words: no sentence context, so camelCase and glued letter/digit runs are split ("LachTray" → Lach Tray,
// "Ngo45" → Ngo 45, "12LachTray" → 12 Lach Tray, "TruongNgoQuyen" → Truong Ngo Quyen). A class code ("7A3", "9a",
// "12a1") and the level codes C1/C2/C3 stay one word.
const NICK_CLASS_RE = /^(?:[1-9]|1[0-2])[a-z]\d{0,2}$/i;   // 7A3, 9a, 12a1 — never "0n"
function splitNickRuns(part) {
  const runs = [];
  for (const m of part.match(/\d+|\D+/g) || []) {
    const type = /^\d/.test(m) ? 'D' : 'L';
    if (runs.length && runs[runs.length - 1].type === type) runs[runs.length - 1].s += m;
    else runs.push({ type, s: m });
  }
  const out = [];
  for (let i = 0; i < runs.length;) {
    if (runs[i].type === 'D' && i + 1 < runs.length && runs[i + 1].type === 'L' &&
        runs[i].s.length <= 2 && runs[i + 1].s.length <= 3) {
      let s = runs[i].s + runs[i + 1].s, j = i + 2;
      if (j < runs.length && runs[j].type === 'D' && runs[j].s.length <= 2) { s += runs[j].s; j++; }
      if (NICK_CLASS_RE.test(s)) { out.push(s); i = j; continue; }
    }
    out.push(runs[i].s); i++;
  }
  return out;
}
function splitNickChunk(chunk) {
  if (/^[cC][123]$/.test(chunk)) return [chunk];
  const camel = [];
  let start = 0;
  for (let i = 1; i < chunk.length; i++) {
    const a = chunk[i - 1], b = chunk[i];
    if (a !== a.toUpperCase() && b !== b.toLowerCase()) { camel.push(chunk.slice(start, i)); start = i; }
  }
  camel.push(chunk.slice(start));
  const out = [];
  for (const part of camel) out.push(...splitNickRuns(part));
  return out;
}
function nickWords(name) {
  const out = [];
  for (const chunk of String(name).normalize('NFC').split(/[ _.\-]+/)) {
    if (!chunk) continue;
    for (const piece of splitNickChunk(chunk)) {
      const plain = plainOfWord(piece);
      if (!plain) continue;
      let cap = false;
      for (const ch of piece) { if (LETTER.test(ch)) { cap = ch !== ch.toLowerCase() && ch === ch.toUpperCase(); break; } }
      out.push(makeWord(plain, cap, piece.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}0-9/]+/gu, '')));
    }
  }
  return out;
}

// a nickname school name: "Trường Trần Phú" / "TruongNgoQuyen" (two name words after trường), a level or a class code
// with one name word ("Cap2 NgoQuyen", "Lop7A3 NgoQuyen", "Hoa 7A3 Tran Phu"). "Trường Giang" is a person name.
function nickSchoolHit(words) {
  const n = words.length;
  for (let i = 0; i < n; i++) {
    const p = words[i].plain, next = words[i + 1];
    if (p === 'truong' || p === 'trg') {
      if (!next || next.plain === 'sa') continue;   // "Trường Sa" is a place
      const k = skipLevel(words, i + 1);
      let cnt = 0;
      for (let j = k; j < n && cnt < 2; j++) { if (isNamePart(words, j)) cnt++; else break; }
      if (cnt >= 2) return true;
      continue;
    }
    if (SCHOOL_LEVEL_ONE.has(p) || SCHOOL_LEVEL_SHORT.has(p)) {
      if (isNamePart(words, i + 1)) return true;
      continue;
    }
    if (p === 'cap' && next && next.num && /^[123]$/.test(next.plain) && isNamePart(words, i + 2)) return true;
    if (p === 'lop' && next && (next.num || NICK_CLASS_RE.test(next.plain)) && isNamePart(words, i + 2)) return true;
    if (NICK_CLASS_RE.test(p) && isNamePart(words, i + 1)) return true;
  }
  return false;
}

// D0-1 social-media gap: "bạn có zalo không", "có zalo ko" — a question offering another channel; and respelt names
const ASK_NEG = new Set(['khong', 'ko', 'k', 'hong', 'hok', 'chua']);
const ASK_TAIL = new Set(['vay', 'the', 'nhi', 'nhe', 'a', 'ha', 'hem', 'day']);
const PLAT_DISGUISE = new Set(['dzalo', 'zaloo', 'zalloo', 'fesbuk', 'fesbook', 'feisbuk', 'phaybuk', 'facebuk']);
function detectPlatformAsk(words) {
  if (!PLAT_KEYS) initKeys();
  for (const w of words) if (PLAT_DISGUISE.has(w.plain)) return true;
  for (let i = 0; i < words.length; i++) {
    if (!PLAT_SPELLINGS.has(words[i].plain)) continue;
    for (let k = i + 1; k <= i + 2 && k < words.length; k++) {
      if (!ASK_NEG.has(words[k].plain)) continue;
      let tail = true;
      for (let q = k + 1; q < words.length; q++) if (!ASK_TAIL.has(words[q].plain)) { tail = false; break; }
      if (tail) return true;
    }
  }
  return false;
}

// a nickname that contains a platform name as a separate word or a camelCase / glued chunk ("Tiktok Lan", "Insta.Hoa",
// "TikTokLan", "FaceBook Lan", "Za Lo Lan") is contact info
function nickPlatformWord(name) {
  if (!PLAT_KEYS) initKeys();
  const chunks = String(name).normalize('NFC').split(/[ _.\-]+/).filter(Boolean);
  for (const chunk of chunks) {
    const parts = splitNickChunk(chunk).map((p) => plainOfWord(p)).filter(Boolean);
    if (!parts.length) continue;
    if (NICK_PLATFORM.has(parts.join(''))) return true;   // "TikTok" → tiktok, "FaceBook" → facebook
    for (const p of parts) if (NICK_PLATFORM.has(p)) return true;   // single words; ambiguous ones excluded
    for (let i = 0; i < parts.length; i++) {   // runs of 2-3 camel parts: "TikTokLan" → tik+tok
      let s = '';
      for (let j = i; j < parts.length && j < i + 3; j++) {
        s += parts[j];
        // a joined form is unambiguous, so the ambiguous single words ("GmaiL" → gmail) count here too
        if (j > i && PLAT_SPELLINGS.has(s)) return true;
      }
    }
  }
  // adjacent chunks: "Za Lo Lan" → zalo, "Tik Tok Lan" → tiktok. Only 2-3 chunks of ≤ 6 letters each, so a Vietnamese
  // two-syllable name ("Lan Anh" → lananh) cannot form a platform spelling by chance.
  for (let i = 0; i < chunks.length; i++) {
    let s = '';
    for (let j = i; j < chunks.length && j < i + 3; j++) {
      const k = plainOfWord(chunks[j]);
      if (!k || k.length > 6) break;
      s += k;
      if (j > i && PLAT_SPELLINGS.has(s)) return true;
    }
  }
  return false;
}

// ---- hand-over codes (Đợt 1, DOT1_SPEC §2 D1-1) ---------------------------------------------------------------------
// Friend codes (8 Crockford base32 characters shown "XXXX-XXXX") and meet links ("#meet=…") must never be typed into a
// chat channel or a nickname: a code that spreads is useless and a meet link must stay revocable. Reason 'code',
// action 'block' (the server maps 'code' to CHAT_CODE.PERSONAL_INFO like phone/handle/url/address/school).
//
// Matching text: each code point goes through the module's fold() (NFKC + look-alike → Latin, lower case), then
// diacritics are stripped, đ → d, and the result is upper-cased. A parallel array keeps the ORIGINAL class
// (digit / letter / other) taken BEFORE the I/L→1, O→0 substitution used for the Crockford character class: a code
// needs ≥ 2 real digits AND ≥ 2 real letters, otherwise a plain word ("HAIPHONG") would look like one after folding.
const CROCK_CHAR = /[0-9A-HJKMNP-TV-Z]/;
function handoverCodeHit(text) {
  const chars = [];   // folded, diacritics-free, upper-case characters
  const cls = [];     // 'L' | 'D' | 'X' — original class, before I/L→1 and O→0
  for (const ch of String(text ?? '')) {
    const f = fold(ch).s;
    if (!f) continue;
    const flat = f.replace(/đ/g, 'd').normalize('NFD').replace(/\p{M}/gu, '');
    for (const c0 of flat) {
      for (const c of c0.toUpperCase()) {
        chars.push(c);
        cls.push(c >= '0' && c <= '9' ? 'D' : LETTER.test(c) ? 'L' : 'X');
      }
    }
  }
  const n = chars.length;
  if (n < 8) return false;
  // Is chars[i] a Crockford character after I/L→1 and O→0? Out-of-range indices are never a match.
  const crock = (i) => {
    if (i < 0 || i >= n) return false;
    const c = chars[i];
    return CROCK_CHAR.test(c === 'I' || c === 'L' ? '1' : c === 'O' ? '0' : c);
  };
  const wordChar = (i) => i >= 0 && i < n && cls[i] !== 'X';
  // (c) meet links. "#meet" or "meet=" is blocked; the static public-area form "#khu=" stays allowed.
  for (let i = 0; i < n; i++) {
    if (chars[i] === 'M' && chars[i + 1] === 'E' && chars[i + 2] === 'E' && chars[i + 3] === 'T') {
      if (i > 0 && chars[i - 1] === '#') return true;
      let j = i + 4;
      while (j < n && chars[j] === ' ') j++;
      if (chars[j] === '=') return true;
    }
  }
  const counts = (from, len) => {
    let d = 0, l = 0;
    for (let k = from; k < from + len; k++) {
      if (cls[k] === 'D') d++;
      else if (cls[k] === 'L') l++;
    }
    return [d, l];
  };
  const allOf = (from, which) => {
    for (let k = from; k < from + 4; k++) if (cls[k] !== which) return false;
    return true;
  };
  // (a) 4 + 4 Crockford characters, separated by nothing, one "-", one space or one ".". Word boundaries on both
  // ends keep the scan out of longer letter/digit runs.
  for (let i = 0; i < n; i++) {
    if (!crock(i) || wordChar(i - 1)) continue;
    if (!crock(i + 1) || !crock(i + 2) || !crock(i + 3)) continue;
    let j = i + 4;
    if (j < n && (chars[j] === '-' || chars[j] === ' ' || chars[j] === '.')) j++;
    if (!crock(j) || !crock(j + 1) || !crock(j + 2) || !crock(j + 3)) continue;
    if (wordChar(j + 4)) continue;
    const [d1, l1] = counts(i, 4);
    const [d2, l2] = counts(j, 4);
    if (d1 + d2 < 2 || l1 + l2 < 2) continue;
    // Opus decision: a word next to a year / a number ("2026 khai", "Minh2005", "phong 1203") is not a hand-over
    // code. The code generator (D1-9) refuses that shape, so no real code is missed.
    if ((allOf(i, 'L') && allOf(j, 'D')) || (allOf(i, 'D') && allOf(j, 'L'))) continue;
    return true;
  }
  // (b) 10 consecutive Crockford characters (no word-next-to-number exemption).
  for (let i = 0; i < n; i++) {
    if (!crock(i) || wordChar(i - 1)) continue;
    let ok = true;
    for (let k = 1; k < 10; k++) if (!crock(i + k)) { ok = false; break; }
    if (!ok || wordChar(i + 10)) continue;
    const [d, l] = counts(i, 10);
    if (d >= 2 && l >= 2) return true;
  }
  return false;
}

// ---- main entry -----------------------------------------------------------------------------------------------------
const SEV = { pass: 0, flag: 1, mask: 2, block: 3 };

// TF-SELFHARM-INCITEMENT: a self-harm term aimed at a SECOND person ('mày tự tử đi', 'tao muốn mày tự tử') is
// incitement, not a disclosure. It is blocked and reported as hate (the existing reason code), and never gets the
// support line. A first-person disclosure ('mình muốn tự tử', 'thôi tao tự tử đi cho rồi') keeps flag + support.
// The rule is deliberately narrow: only an unambiguous second-person target relabels the hit. Any ambiguity (a
// first-person marker, a pact 'cùng/với/nhau', teencode 'm'/'mi' without an explicit speaker) keeps the self-harm
// disclosure, because losing the support line for a child is worse than delivering one ambiguous line (the owner
// still gets the self_harm report).
// Shapes, over the same token stream as the self-harm hit (the act; 'đi' may follow up to two fillers):
//   I1 <strong 2p> [no neg/want/first/pact] <act> đi        ('mày tự tử đi', 'bạn tự tử đi')
//   I2 sao <strong 2p> [không/ko/chưa ≤2] <act> đi          ('sao mày không tự tử đi': rhetorical, not care)
//   I3 <act> đi <strong 2p>                                 ('tự tử đi mày'), unless a first-person precedes the act
//   W  muốn/bảo/khuyên/cho <2p> <act>                       ('tao muốn mày tự tử'); 'm'/'mi' only with an explicit
//                                                           first-person speaker ('tao muốn m tự tử')
// 'đừng' / 'chớ' are always care. em/anh/chị/tao/tôi/mình/tớ/t are deliberately NOT targets: in 'em muốn tự tử' /
// 'thôi tao tự tử đi cho rồi' they are the person at risk. In teencode 'm' is usually 'mình' (I), so it is never an
// imperative target; only the want/order shape may use it, and only with an explicit 'tao/tôi/…' speaker.
const STRONG_2P = new Set(['mày', 'mầy', 'may', 'bạn', 'ban', 'cậu', 'cau']);   // unambiguous "you"
const WANT_2P = new Set(['mày', 'mầy', 'may', 'm', 'mi']);                       // allowed in the WANT shape only
const FIRST_P = new Set(['tao', 'tôi', 'toi', 'mình', 'minh', 'tớ', 'em', 't', 'cháu', 'chau', 'ta', 'tui', 'chúng']);
const PACT = new Set(['cùng', 'với', 'voi', 'và', 'chung', 'nhau']);             // speaker joins the act
const CARE_NEG = new Set(['đừng', 'dung', 'chớ']);                              // care, never incitement
const PLAIN_NEG = new Set(['không', 'khong', 'ko', 'k', 'chẳng', 'chang', 'chả', 'cha']);
const RHE_NEG = new Set([...PLAIN_NEG, 'chưa', 'chua']);                         // allowed after 'sao'
const DESIRE = new Set(['muốn', 'muon']);
const FILLER = new Set(['luôn', 'luon', 'ngay', 'mẹ', 'quách', 'nhanh', 'sớm', 'som']);
const WANT_VERB = new Set(['muốn', 'muon', 'bảo', 'bao', 'khuyên', 'khuyen', 'cho']);
const IMPERATIVE = new Set(['đi', 'di']);

function isIncitement(T, h) {
  if (!T || h.i < 0 || h.j <= h.i) return false;
  const acc = (k) => (k >= 0 && k < T.length ? T[k].acc : '');
  const has = (set, k) => set.has(acc(k));
  // guard: the speaker joins the act ('mình với mày cùng tự tử đi', 'tao với mày cùng tự tử đi') → keep help
  for (let k = 0; k < h.i; k++) if (has(PACT, k)) return false;
  // 'đi' that closes the act: right after it, or after one or two fillers ('tự tử luôn đi'). 'quá đi' / 'cho rồi đi'
  // do not count.
  let imp = -1;
  for (let k = h.j, extra = 0; extra <= 2; k++, extra++) {
    if (has(IMPERATIVE, k)) { imp = k; break; }
    if (extra === 2 || !has(FILLER, k)) break;
  }
  if (imp >= 0) {
    // I1: imperative with an unambiguous 'you' right before the act
    for (let k = Math.max(0, h.i - 2); k < h.i; k++) {
      if (!has(STRONG_2P, k)) continue;
      let stop = false;
      for (let q = k + 1; q < h.i; q++) {
        if (has(CARE_NEG, q) || has(PLAIN_NEG, q) || has(DESIRE, q) || has(FIRST_P, q) || has(PACT, q)) { stop = true; break; }
      }
      if (!stop) return true;
    }
    // I2: rhetorical 'sao (mày) không … đi' — 'không' here is not care
    for (let k = Math.max(0, h.i - 3); k < h.i; k++) {
      if (!has(STRONG_2P, k)) continue;
      if (acc(k - 1) !== 'sao' && acc(k - 2) !== 'sao') continue;
      let ok = true, n = 0;
      for (let q = k + 1; q < h.i; q++) {
        if (++n > 2 || !has(RHE_NEG, q)) { ok = false; break; }
      }
      if (ok) return true;
    }
    // I3: imperative with the 'you' right after 'đi' ('tự tử đi mày'); a first-person before the act makes it ambiguous
    if (has(STRONG_2P, imp + 1)) {
      let firstP = false;
      for (let q = 0; q < h.i; q++) if (has(FIRST_P, q)) { firstP = true; break; }
      let desire = false;
      for (let q = Math.max(0, h.i - 3); q < h.i; q++) if (has(DESIRE, q)) { desire = true; break; }
      if (!firstP && !desire) return true;
    }
  }
  // W: want/order shape 'tao muốn mày tự tử' ('m'/'mi' need an explicit first-person speaker: 'tao muốn m tự tử')
  for (let k = Math.max(0, h.i - 2); k < h.i; k++) {
    if (!has(WANT_2P, k)) continue;
    for (let w = k - 1; w >= Math.max(0, k - 2); w--) {
      if (!has(WANT_VERB, w)) continue;
      if (has(CARE_NEG, w - 1) || has(PLAIN_NEG, w - 1) || has(CARE_NEG, w - 2) || has(PLAIN_NEG, w - 2)) continue;
      const target = acc(k);
      if ((target === 'm' || target === 'mi') && !has(FIRST_P, w - 1)) continue;
      let stop = false;
      for (let q = k + 1; q < h.i; q++) if (has(FIRST_P, q) || has(PACT, q)) { stop = true; break; }
      if (!stop) return true;
    }
  }
  return false;
}

export function maySelfHarm(text) {
  if (!C) setLists(DEFAULT_LISTS);
  const display = cleanDisplay([...normalize(text)].slice(0, CHAT.MAX_CHARS).join(''), []);
  if (!display) return false;
  const toks = tokenize(display);
  // Use exactly the token readings the full filter can see (leet edges, split
  // letters and uneven pairs included). This is an ordered stem lookup, without
  // findHits, regex construction, recursive matching or personal-info detectors.
  for (const stream of [toks, toks.split, toks.pairs, toks.alt]) {
    if (!stream) continue;
    for (const p of C.selfharm) {
      let part = 0;
      for (const tk of stream) {
        // A single-word wildcard may match a stem absent from tk.key. Leave the
        // exact vowel/length check to the budgeted full filter (no star regex here).
        if (p.single && tk.star) return true;
        if (p.infix?.some(key => key.length >= 3 && tk.key.includes(key))) return true;
        if (p.stems[part].has(tk.key) && ++part === p.stems.length) return true;
      }
    }
  }
  return false;
}

export function analyzeChat(text, opts = {}) {
  if (!C) setLists(DEFAULT_LISTS);
  const maxChars = opts.maxChars ?? CHAT.MAX_CHARS;
  const raw = String(text ?? '');
  const t = normalize(raw);
  const reasons = [];
  const res = (ok, txt, action, extra = {}) => ({ ok, text: txt, action, reasons, flag: false, support: false, hits: [], ...extra });
  if (!t) { reasons.push('empty'); return res(false, '', 'block'); }
  if ([...t].length > maxChars) { reasons.push('too_long'); return res(false, t, 'block'); }
  if (HAS_HIDDEN.test(raw)) reasons.push('control');
  const display = cleanDisplay(t, reasons);
  const toks = tokenize(display);
  // nicknames: every word is chosen on purpose; an invisible char INSIDE a word ("c​ac") is an evasion too
  if (opts.deliberate || ZW_INSIDE.test(raw.normalize('NFC'))) for (const tk of toks) tk.evasive = true;
  // message typed with accents? (≥ 50 % of words of ≥ 2 letters carry marks)
  let words = 0, marked = 0;
  for (const tk of toks) if (tk.word && tk.base.length >= 2) { words++; if (tk.marked) marked++; }
  const ctx = { accented: words > 0 && marked >= 1 && marked / words >= 0.5 };
  const hits = [];
  const add = (reason, action, term, i = -1, j = -1) => hits.push({ reason, action, term, i, j });

  const flat = flatForUrl(display);
  const wds = splitWords(display);
  if (URL_RES.some((re) => re.test(flat)) || EMAIL_RE.test(flat)) add('url', 'block', 'url');
  if (detectPhone(display)) add('phone', 'block', 'phone');
  if (detectHandle(toks, flat, display) || (toks.alt && detectHandle(toks.alt, flat, display)) || detectPlatformAsk(wds))
    add('handle', 'block', 'handle');
  // D0-1: home address / school name → block + queue for the owner (the chat service folds it into the 10-minute
  // merged filter report). i = -1 is fine: the reducer guards evasive marking.
  // Address joiners separate syllables; keep the school/platform token stream unchanged.
  // Keep single-letter disguises such as N.G.Õ together (the original alley rule).
  const addrDisplay = display.replace(/([\p{L}\p{M}0-9]+)[_.·•*|\p{Pd}]+(?=([\p{L}\p{M}0-9]+))/gu,
    (whole, left, right) => left.length > 1 || right.length > 1 ? left + ' ' : whole);
  const addrWords = addrDisplay === display ? wds : splitWords(addrDisplay);
  if (addressHit(addrWords)) add('address', 'blockflag', 'address');
  if (schoolHit(wds)) add('school', 'blockflag', 'school');
  // Đợt 1: a friend code / meet link typed into any channel is blocked (friend codes are handed over OUT of game only).
  if (handoverCodeHit(display)) add('code', 'block', 'code');
  for (const h of findHits(toks, ctx)) add(h.p.reason, h.p.action, h.p.term, h.i, h.j);
  if (toks.split) for (const h of findHits(toks.split, ctx)) hits.push({ reason: h.p.reason, action: h.p.action, term: h.p.term, i: h.i, j: h.j, toks: toks.split });
  if (toks.pairs) for (const h of findHits(toks.pairs, ctx)) hits.push({ reason: h.p.reason, action: h.p.action, term: h.p.term, i: h.i, j: h.j, toks: toks.pairs });
  // alt hits on tokens that kept their main reading repeat a main hit — keep only matches that touch an edge-stripped token
  if (toks.alt) for (const h of findHits(toks.alt, ctx)) {
    if (!toks.alt.slice(h.i, h.j).some((tk) => tk.edge)) continue;
    hits.push({ reason: h.p.reason, action: h.p.action, term: h.p.term, i: h.i, j: h.j, toks: toks.alt });
  }
  if (toks.some((tk) => tk.conf && tk.word)) reasons.push('mixed_script');

  // a self-harm hit aimed at another person is incitement: re-label it as hate (existing blockflag reason) so it is
  // blocked + queued for the owner, and so it never sets support. Disclosures outside these shapes are untouched.
  for (const h of hits) {
    if (h.reason === 'self_harm' && isIncitement(h.toks || toks, h)) { h.reason = 'hate'; h.action = 'blockflag'; }
  }

  let action = 'pass', flag = false, support = false;
  const maskSpans = [];
  for (const h of hits) {
    let a = h.action;
    if (a === 'pass') continue;
    if (a === 'blockflag') { a = 'block'; flag = true; }
    if (a === 'flag') flag = true;
    if (h.reason === 'self_harm') support = true;
    if (SEV[a] > SEV[action]) action = a;
    const T = h.toks || toks;
    if (a === 'mask' && h.i >= 0) maskSpans.push([T[h.i].start, T[h.j - 1].end]);
    if (!reasons.includes(h.reason)) reasons.push(h.reason);
    if (T[h.i]?.evasive && !reasons.includes('evasion')) reasons.push('evasion');
  }
  let out = display;
  if (action === 'mask') {
    maskSpans.sort((x, y) => y[0] - x[0]);
    for (const [a, b] of maskSpans) {
      const n = Math.min(8, Math.max(3, [...out.slice(a, b)].length));
      out = out.slice(0, a) + '*'.repeat(n) + out.slice(b);
    }
  }
  if (action === 'pass' && flag) action = 'flag';
  if (flag && action !== 'flag') reasons.push('flag');
  const ok = action !== 'block';
  return res(ok, ok ? out : display, action, { flag, support, hits: hits.map((h) => ({ reason: h.reason, term: h.term })), digits: phoneDigits(display) });
}

export function filterChat(text, opts = {}) {
  const r = analyzeChat(text, opts);
  return { ok: r.ok, text: r.text, action: r.action, reasons: r.reasons };
}

// ---- nicknames ------------------------------------------------------------------------------------------------------
const NICK_LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's' };
// D0-1 (fixer round 1): the nickname alphabet — ASCII letters/digits, the separators " _.-", đ/Đ, and Vietnamese
// letters (an ASCII base a–z with ONLY Vietnamese tone / quality marks). Everything else is 'chars'.
const NICK_ASCII_RE = /^[A-Za-z0-9 _.\-]$/;
function nickCharOk(ch) {
  if (NICK_ASCII_RE.test(ch)) return true;
  const low = ch.toLowerCase();
  if (low === 'đ') return true;
  const d = [...low.normalize('NFD')];
  if (!d.length || (!/^[a-z]$/.test(d[0]) && d[0] !== 'đ')) return false;
  for (let i = 1; i < d.length; i++) if (!VIET_MARK.has(d[i])) return false;
  return true;
}
function nickKey(s) {
  let out = '';
  for (const ch of String(s).normalize('NFC')) {
    const f = fold(ch).s;
    out += NICK_LEET[f] ?? f;
  }
  return stripAll(out).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function checkNickname(name) {
  if (!C) setLists(DEFAULT_LISTS);
  const t = normalize(name);
  const len = [...t].length;
  if (len < NICK.MIN || len > NICK.MAX) return { ok: false, reason: 'length' };
  // Vietnamese letters only — no look-alike scripts, no symbols. Latin small capitals (ᴢ U+1D22), stroked / IPA letters
  // (Ƶ ʐ ɭ) and Cyrillic / Greek letters are Script=Latin-or-confusable and would hide a platform name, so a character
  // that folds as a look-alike is refused too (F-A).
  for (const ch of t) if (!nickCharOk(ch) || fold(ch).conf) return { ok: false, reason: 'chars' };
  if (/^[ _.\-]|[ _.\-]$|[ _.\-]{2,}/.test(t)) return { ok: false, reason: 'chars' };
  // at most 2 combining marks on one letter (Vietnamese needs ≤ 2 even fully decomposed: ệ = e + ̂ + ̣). "Zalgo" stacks
  // spill out of the chat line and the 👥 list (fixer round 1 MP-2b); a mark with no letter before it is refused too
  if (/\p{M}{3,}/u.test(t) || /^\p{M}|[ _.\-0-9]\p{M}/u.test(t)) return { ok: false, reason: 'chars' };
  if ((t.match(/\p{L}/gu) || []).length < 2) return { ok: false, reason: 'chars' };
  const k = nickKey(t);
  const flatK = k.replace(/ /g, '');
  // the same without leet (digits stay digits): "BQT01", "Mod1" — a short reserved word glued to digits (fixer round 1)
  let plain = '';
  for (const ch of t) plain += fold(ch).s;
  plain = stripAll(plain).toLowerCase().replace(/[^a-z0-9]+/g, '');
  for (const r of C.reserved) {
    if (!r) continue;
    const rf = r.replace(/ /g, '');
    if (k === r || flatK === rf) return { ok: false, reason: 'reserved' };
    if (rf.length >= 5 && flatK.includes(rf)) return { ok: false, reason: 'reserved' };
    if (k.startsWith(r + ' ') || new RegExp('^' + rf + '\\d').test(flatK) || new RegExp('^' + rf + '\\d').test(plain)) return { ok: false, reason: 'reserved' };
  }
  // a platform name glued to digits is a contact handle ("Zalo09123")
  if (!PLAT_KEYS) initKeys();
  const pm = plain.match(/^([a-z]+)(\d{3,})/) || plain.match(/([a-z]+)(\d{3,})$/);
  if (pm && PLAT_KEYS.has(analyzeWord(pm[1]).key)) return { ok: false, reason: 'contact' };
  // D0-1: a platform name as a separate word ("Tiktok Lan", "Insta.Hoa", "Lan Zalo") is contact info. Checked before
  // the brand list: "Lan Zalo" must read as a contact share, while ordinary words ("Gmail Fan") are excluded below.
  if (nickPlatformWord(t)) return { ok: false, reason: 'contact' };
  if (isBrand(t) || isBrand(t.toUpperCase()) || brandWatchHit(t)) return { ok: false, reason: 'brand' };
  if (/\d{7,}/.test(t.replace(/[ _.\-]/g, ''))) return { ok: false, reason: 'contact' };
  const f = analyzeChat(t, { maxChars: 64 });
  if (f.reasons.some((r) => r === 'url' || r === 'phone' || r === 'handle')) return { ok: false, reason: 'contact' };
  // D0-1: a nickname is chosen on purpose, so it needs no sentence context to be an address or a school name
  if (f.reasons.some((r) => r === 'address' || r === 'school')) return { ok: false, reason: 'personal' };
  // camelCase and glued letter/digit forms are split first ("Ngo45 LachTray" → Ngo 45 Lach Tray), then the nickname
  // rules run without sentence context (F-E)
  const nw = nickWords(t);
  if (nickAddressHit(nw) || nickSchoolHit(nw) || schoolHit(nw)) return { ok: false, reason: 'personal' };
  // Đợt 1: a hand-over code / meet link in a nickname is personal information. It is checked here (not before the
  // reserved / brand / contact rules) so a disguised admin nickname such as "TheAdmin99" keeps its old reason.
  // A nickname may use '_' as a separator, which the chat detector does not accept between the two halves (§2.1):
  // check the nickname with underscores turned into spaces as well ("7K2M_9QXA" must not survive).
  if (handoverCodeHit(t) || handoverCodeHit(t.replace(/_+/g, ' '))) return { ok: false, reason: 'personal' };
  if (f.action !== 'pass') return { ok: false, reason: 'profanity' };
  // words chosen on purpose: "Cac To", "L0n Me" (ambiguous bare words count) and the name glued ("ditmemay")
  // A 'code' hit in these re-checks is not profanity: the ORIGINAL text was already checked for hand-over codes above
  // (a real code returned 'personal'), while gluing an ordinary name together can look like one ("Lan Anh 99" →
  // "LanAnh99"). Any other blocking reason still rejects the nickname.
  const profane = (r) => r.action !== 'pass' && !(r.reasons.length === 1 && r.reasons[0] === 'code');
  const spaced = t.replace(/[_.\-]+/g, ' ');
  if (profane(analyzeChat(spaced, { maxChars: 64, deliberate: true }))) return { ok: false, reason: 'profanity' };
  const joined = t.replace(/[ _.\-]+/g, '');
  if (profane(analyzeChat(joined, { maxChars: 64, deliberate: true }))) return { ok: false, reason: 'profanity' };
  return { ok: true, reason: null };
}

setLists(DEFAULT_LISTS);
