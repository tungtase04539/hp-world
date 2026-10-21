// js/shared/quickchat.js — the 44 preset chat phrases (DOT0_SPEC §2.3). Pure ESM, imports nothing: the client loads
// this file on its own (light download), the server uses the same list to recognise preset phrases.
//
// On the wire nothing changes: the client sends a normal C2S CHAT with text = the Vietnamese line. A recipient whose
// UI is English looks the line up with presetId() and shows the English text instead. Emoji rows 39–44 are text for
// now; their animations arrive in Đợt 1.

export const QUICK_PHRASES = Object.freeze([
  Object.freeze({ id: 1, vi: 'Xin chào!', en: 'Hello!' }),
  Object.freeze({ id: 2, vi: 'Chào cả nhà!', en: 'Hi everyone!' }),
  Object.freeze({ id: 3, vi: 'Rất vui được gặp bạn!', en: 'Nice to meet you!' }),
  Object.freeze({ id: 4, vi: 'Tạm biệt nhé!', en: 'Bye for now!' }),
  Object.freeze({ id: 5, vi: 'Hẹn gặp lại!', en: 'See you again!' }),
  Object.freeze({ id: 6, vi: 'Cảm ơn bạn!', en: 'Thank you!' }),
  Object.freeze({ id: 7, vi: 'Không có gì đâu!', en: "You're welcome!" }),
  Object.freeze({ id: 8, vi: 'Xin lỗi nhé!', en: 'Sorry!' }),
  Object.freeze({ id: 9, vi: 'Đi cùng không?', en: 'Want to come along?' }),
  Object.freeze({ id: 10, vi: 'Theo mình nào!', en: 'Follow me!' }),
  Object.freeze({ id: 11, vi: 'Chờ mình chút!', en: 'Wait for me!' }),
  Object.freeze({ id: 12, vi: 'Mình tới ngay!', en: 'On my way!' }),
  Object.freeze({ id: 13, vi: 'Đi thôi!', en: "Let's go!" }),
  Object.freeze({ id: 14, vi: 'Mình đi trước nhé!', en: "I'll go ahead!" }),
  Object.freeze({ id: 15, vi: 'Đi chậm thôi!', en: 'Slow down!' }),
  Object.freeze({ id: 16, vi: 'Lên xe đi!', en: 'Hop on!' }),
  Object.freeze({ id: 17, vi: 'Đói quá, đi ăn đi!', en: "So hungry, let's eat!" }),
  Object.freeze({ id: 18, vi: 'Trà đá không?', en: 'Iced tea?' }),
  Object.freeze({ id: 19, vi: 'Bánh đa cua ngon lắm!', en: 'The crab noodle soup is great!' }),
  Object.freeze({ id: 20, vi: 'Món này ngon ghê!', en: 'This is delicious!' }),
  Object.freeze({ id: 21, vi: 'Đẹp quá!', en: 'So beautiful!' }),
  Object.freeze({ id: 22, vi: 'Hay quá!', en: 'Awesome!' }),
  Object.freeze({ id: 23, vi: 'Vui ghê!', en: 'This is fun!' }),
  Object.freeze({ id: 24, vi: 'Ồ, thật à?', en: 'Oh, really?' }),
  Object.freeze({ id: 25, vi: 'Haha!', en: 'Haha!' }),
  Object.freeze({ id: 26, vi: 'Đồng ý!', en: 'Agreed!' }),
  Object.freeze({ id: 27, vi: 'Không, cảm ơn.', en: 'No, thanks.' }),
  Object.freeze({ id: 28, vi: 'Để lúc khác nhé.', en: 'Maybe later.' }),
  Object.freeze({ id: 29, vi: 'Cẩn thận xe!', en: 'Watch out for traffic!' }),
  Object.freeze({ id: 30, vi: 'Trời sắp mưa rồi!', en: "It's about to rain!" }),
  Object.freeze({ id: 31, vi: 'Đi xem Nhà hát lớn không?', en: 'Want to see the Opera House?' }),
  Object.freeze({ id: 32, vi: 'Đi dạo hồ Tam Bạc không?', en: 'A walk by Tam Bạc Lake?' }),
  Object.freeze({ id: 33, vi: 'Ra bờ sông Cấm hóng gió không?', en: 'Some fresh air by the Cấm River?' }),
  Object.freeze({ id: 34, vi: 'Đi chợ Sắt không?', en: 'Go to Sắt Market?' }),
  Object.freeze({ id: 35, vi: 'Bạn cần giúp không?', en: 'Need a hand?' }),
  Object.freeze({ id: 36, vi: 'Giúp mình với!', en: 'Help me, please!' }),
  Object.freeze({ id: 37, vi: 'Mình bị lạc rồi!', en: "I'm lost!" }),
  Object.freeze({ id: 38, vi: 'Đường này đi đâu vậy?', en: 'Where does this road go?' }),
  Object.freeze({ id: 39, vi: '👋 (vẫy tay)', en: '👋 (waves)' }),
  Object.freeze({ id: 40, vi: '🙇 (cúi chào)', en: '🙇 (bows)' }),
  Object.freeze({ id: 41, vi: '👏 (vỗ tay)', en: '👏 (claps)' }),
  Object.freeze({ id: 42, vi: '😄 (cười)', en: '😄 (laughs)' }),
  Object.freeze({ id: 43, vi: '👉 (chỉ đường)', en: '👉 (points the way)' }),
  Object.freeze({ id: 44, vi: '💃 (nhún nhảy)', en: '💃 (dances)' }),
]);

// Canonical comparison key: NFC, trimmed, single spaces. Built once at load time.
function phraseKey(text) {
  return String(text ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
}

const BY_VI = new Map(QUICK_PHRASES.map((p) => [phraseKey(p.vi), p.id]));
const BY_ID = new Map(QUICK_PHRASES.map((p) => [p.id, p]));

// ID of the preset phrase whose Vietnamese text matches (after NFC + whitespace normalisation), else 0.
// Case and punctuation are significant: a non-preset message is not a preset.
export function presetId(text) {
  return BY_VI.get(phraseKey(text)) ?? 0;
}

// Vietnamese (default) or English text of a preset phrase; '' for an unknown id.
export function phraseText(id, lang = 'vi') {
  if (typeof id === 'symbol') return '';
  const n = Number(id);
  if (!Number.isInteger(n)) return '';
  const p = BY_ID.get(n);
  if (!p) return '';
  return lang === 'en' ? p.en : p.vi;
}
