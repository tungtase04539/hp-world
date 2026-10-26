import {test} from 'node:test';
import assert from 'node:assert/strict';
import {badgeSVG} from '../js/club_badge.js';
import {BADGE_COLORS} from '../js/shared/club.js';
const luminance=hex=>{const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
test('every unlocked badge colour has visible glyph contrast, including cream and gold',()=>{
 for(const color of BADGE_COLORS){const svg=badgeSVG({part:'anchor',color}),ink=/stroke="(#[a-f0-9]+)"/.exec(svg)[1],a=luminance(color),b=luminance(ink);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=3,`unreadable badge on ${color}`);}
});
