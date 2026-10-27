import {BADGE_PARTS,BADGE_COLORS} from './shared/club.js';
// Original geometric parts; no uploaded images, remote URLs or SVG text input.
const paths={
 flower:'M32,32C20,24,21,10,30,10C40,8,45,22,32,32Z',
 anchor:'M32 10a5 5 0 1 0 0 10a5 5 0 1 0 0-10M32 20V53M17 29H47M10 40C11 58 53 58 54 40M10 40L8 49M54 40L56 49',
 wave:'M7,30Q20,10,32,30T57,30M7,43Q20,23,32,43T57,43',
 motorbike:'M9 44a9 9 0 1 0 18 0a9 9 0 1 0-18 0M39 44a9 9 0 1 0 18 0a9 9 0 1 0-18 0M18 44L28 28H40L48 44M23 24H33M39 21H45L48 44',
 camera:'M10 23H23L27 17H38L42 23H54V49H10ZM23 36a9 9 0 1 0 18 0a9 9 0 1 0-18 0',
 music:'M25 45V19L49 13V39M25 19V27L49 21M13 46a6 5 0 1 0 12 0a6 5 0 1 0-12 0M37 40a6 5 0 1 0 12 0a6 5 0 1 0-12 0',
};
// The gold and cream unlocks need dark ink on signs and badge glyphs.
export const badgeInk=color=>['#e2aa46','#eee3cc'].includes(color)?'#092a2e':'#fff5df';
export function badgeSVG(b={}) {
 const part=BADGE_PARTS.includes(b.part)?b.part:'flower',color=BADGE_COLORS.includes(b.color)?b.color:BADGE_COLORS[0];
 const glyph=part==='flower'?Array.from({length:5},(_,i)=>`<path d="${paths.flower}" transform="rotate(${i*72} 32 32)"/>`).join(''):`<path d="${paths[part]}"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${color}"/><g fill="none" stroke="${badgeInk(color)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${glyph}</g></svg>`;
}
export function badgeURL(b) {return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(badgeSVG(b));}
// Bounded atlas cache; callers reuse a texture for every banner of the same badge.
const canvases=new Map();
export async function clubCanvas(b) {
 const key=badgeSVG(b);if(canvases.has(key))return canvases.get(key);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const img=new Image();img.src=badgeURL(b);await img.decode();canvas.getContext('2d').drawImage(img,0,0,128,128);
 if(canvases.size>=36)canvases.delete(canvases.keys().next().value);canvases.set(key,canvas);return canvas;
}
