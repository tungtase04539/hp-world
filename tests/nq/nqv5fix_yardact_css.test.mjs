// NQV5FIX 19/11/2026 (NQVERIFY5 L1): trên điện thoại dọc (430×932, cảm ứng) nút đứng nghiêm/vỗ tay [data-nq-yardact]
// ở top 92 px đè giữa dải nhiệm vụ #hud-objective (112–156 px). Nút phải nằm dưới mọi dải HUD trên cùng (thanh giờ,
// dải nhiệm vụ, phụ đề NQTAIL1 từ 160 px, cột điều khiển NQ + dòng giờ từ 224 px) và trên avatar; PC/màn ngang giữ nguyên.
// Kiểm bằng văn bản CSS (không trình duyệt), cùng kiểu với intnight_coach_css / nqa5_yard_acts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const raw = readFileSync(new URL('../../css/nq.css', import.meta.url), 'utf8');
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');
const px = (body, prop) => Number(new RegExp('(?:^|;|\\{)\\s*' + prop + '\\s*:\\s*calc\\((\\d+(?:\\.\\d+)?)px').exec(body)?.[1]);
// Top-level @media blocks with their inner rules (one nesting level, as in nq.css).
function mediaBlocks(text) {
  const out = [];
  for (const m of text.matchAll(/@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g))
    out.push({query: m[1].trim(), rules: [...m[2].matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(r => ({selector: r[1].trim(), body: r[2]}))});
  return out;
}
const blocks = mediaBlocks(css);
const portrait = blocks.filter(b => /orientation\s*:\s*portrait/.test(b.query) && /max-width\s*:\s*600px/.test(b.query));
const rule = (selector, list) => list.flatMap(b => b.rules).find(r => r.selector === selector);

// Measured on the release build at 430×932 (jobs-out/NQVERIFY5 caption_recheck.json): objective strip, NQ controls, avatar.
const OBJECTIVE_BOTTOM = 156, CAPTION_TOP = 160, CONTROLS_TOP = 224, CHIP = 44, CLOCK_LINES = 2, CLOCK_LINE = 12 * 1.35, AVATAR_TOP = 512, BUTTON_H = 66.5;

test('NQV5FIX touch portrait: the yard action docks below the HUD bands and above the avatar (NQVERIFY5 L1)', () => {
  const action = rule('body.touch [data-nq-yardact]', portrait);
  assert.ok(action, 'portrait touch rule for [data-nq-yardact]');
  const top = px(action.body, 'top');
  const caption = rule('body.touch [data-nq-caption]', portrait);
  assert.equal(px(caption.body, 'top'), CAPTION_TOP, 'NQTAIL1 caption position unchanged');
  const controls = /\[data-nq-controls\]:is\(\[data-compact="1"\],\[data-touch="1"\]\)\{top:calc\((\d+)px/.exec(css);
  assert.equal(Number(controls?.[1]), CONTROLS_TOP, 'touch NQ controls top unchanged');
  const controlsBottom = CONTROLS_TOP + CHIP + 4 + CLOCK_LINES * CLOCK_LINE + 10;
  assert.ok(top > OBJECTIVE_BOTTOM && top > CAPTION_TOP + 3 * 24 && top >= controlsBottom + 8, `top ${top} clears objective, a 3-line caption and the controls column (${controlsBottom.toFixed(1)})`);
  assert.ok(top + BUTTON_H + 8 <= AVATAR_TOP, `button bottom ${top + BUTTON_H} stays above the avatar`);
  assert.doesNotMatch(action.body, /!important/, 'no !important needed: body.touch scope out-ranks the base rule');
  const yields = rule('body.touch:has([data-nq-controls][data-menu-open="1"]) [data-nq-yardact]', portrait);
  assert.match(yields?.body ?? '', /visibility\s*:\s*hidden/, 'yields while the NQ menu grid is open over that band');
});

test('NQV5FIX PC and landscape keep the NQA5 positions; the change is only in the appended NQV5FIX block', () => {
  assert.match(css, /\[data-nq-yardact\]\{position:fixed;[^}]*top:calc\(92px \+ env\(safe-area-inset-top,0px\)\)/, 'base (PC) top 92 px');
  assert.match(css, /@media \(max-height:500px\)\{\[data-nq-yardact\]\{top:calc\(64px \+ env\(safe-area-inset-top,0px\)\)/, 'short landscape top 64 px');
  for (const b of blocks) if (b.rules.some(r => /\[data-nq-yardact\]/.test(r.selector) && /\btop\s*:/.test(r.body)) && !/max-height:500px/.test(b.query))
    assert.match(b.query, /orientation\s*:\s*portrait/, 'every other yard-action move is portrait-only: ' + b.query);
  const start = raw.indexOf('/* NQV5FIX:'), end = raw.indexOf('/* End NQV5FIX. */');
  assert.ok(start > raw.indexOf('/* End NQLOW1. */') && end > start, 'block appended after the NQLOW1 block');
  // NQHUD1 owner decision: append campus-scoped calm rules after existing CSS.
  const next = raw.indexOf('/* NQHUD1:', end);
  assert.equal(raw.slice(end, next < 0 ? undefined : next).trim(), '/* End NQV5FIX. */', 'NQV5FIX is unchanged before the appended NQHUD1 rules');
  assert.equal(raw.slice(0, start).match(/body\.touch \[data-nq-yardact\]/g), null, 'no earlier line touched for this fix');
});
