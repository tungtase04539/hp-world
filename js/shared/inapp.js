// js/shared/inapp.js — Đợt 2 (DOT2_SPEC D2-1): detect in-app browsers + build Chrome's Android intent link.
// Pure ESM, imports nothing. The game stays playable inside these browsers (never block); the start screen only
// shows an advice strip. The Google button is hidden there by the UI (Google refuses sign-in in webviews).

// Order matters: Messenger before Facebook (both send FB_* tokens); Zalo first (its UA also carries Safari/Chrome).
const ZALO = /\bZalo/;
const MESSENGER = /\b(FB_IAB\/MESSENGER|MessengerForiOS|Orca-Android)\b/i;
const FACEBOOK = /\b(FBAN|FBAV|FB_IAB|FBIOS)\b/;
const INSTAGRAM = /\bInstagram\b/;
const TIKTOK = /\b(musical_ly|BytedanceWebview|TikTok|trill)\b/i;

export function inAppBrowser(ua) {
  if (typeof ua !== 'string' || ua === '') return null;
  if (ZALO.test(ua)) return 'zalo';
  if (MESSENGER.test(ua)) return 'messenger';
  if (FACEBOOK.test(ua)) return 'facebook';
  if (INSTAGRAM.test(ua)) return 'instagram';
  if (TIKTOK.test(ua)) return 'tiktok';
  return null;   // plain Chrome/Safari/Firefox, or an unknown WebView (never guess — §2.8)
}

// https URL → Android intent link that opens the SAME page in Chrome. Anything else (http, junk) → null.
export function chromeIntentUrl(href) {
  if (typeof href !== 'string' || href === '') return null;
  let u;
  try { u = new URL(href); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=https;package=com.android.chrome;end`;
}

// iPadOS 13+ reports "Macintosh" — a touch Mac (maxTouchPoints > 1) is an iPad.
export function platformOf(ua, maxTouchPoints) {
  if (typeof ua !== 'string') return 'other';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Macintosh/.test(ua) && Number(maxTouchPoints) > 1) return 'ios';
  return 'other';
}
