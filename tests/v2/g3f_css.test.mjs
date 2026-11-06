import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/v2/port/ship_shift.css', import.meta.url), 'utf8');
const topOf = (re) => Number((css.match(re) || [])[1]);

test('G3f portrait: notice sits below the gauges pill', () => {
  const gauges = topOf(/\[data-layout="port"\] \.pc-port-gauges \{ top:(\d+)px/);
  const notice = topOf(/\[data-layout="port"\] \.pc-ship-notice \{ top:(\d+)px/);
  assert.ok(Number.isFinite(gauges) && Number.isFinite(notice));
  assert.ok(notice >= gauges + 40, 'notice must clear the one-row gauges pill');
});

// POL1: derive both actual cascades, including alpha backgrounds and group opacity.
const portCss=readFileSync(new URL('../../css/v2/port.css',import.meta.url),'utf8');
const tokenCss=readFileSync(new URL('../../css/ui3/tokens.css',import.meta.url),'utf8');
const declarations=s=>Object.fromEntries([...s.matchAll(/([\w-]+)\s*:\s*([^;{}]+)(?:;|$)/g)].map(m=>[m[1],m[2].trim()]));
const block=(s,re)=>declarations(s.match(re)?.[1]??'');
const rgba=s=>{if(s.startsWith('#'))return [...s.slice(1).match(/../g).map(x=>parseInt(x,16)),1];const n=s.match(/[\d.]+/g).map(Number);return [...n.slice(0,3),n[3]??1];};
const over=(fg,bg)=>fg.slice(0,3).map((v,i)=>v*fg[3]+bg[i]*(1-fg[3]));
const luminance=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const disabledRule=block(css,/\.pc-port\.pc-ship-shift\[data-ship-role\] button:disabled\s*\{([^}]+)\}/);
function shipContrast(theme,ui3,opacity=Number(disabledRule.opacity)){
 const vars={...block(portCss,/\.pc-port\s*\{([^}]+)\}/),...(theme==='night'?block(portCss,/\.pc-port\[data-theme="night"\]\s*\{([^}]+)\}/):{})};
 if(ui3)Object.assign(vars,block(tokenCss,/:root, \[data-theme="day"\]\s*\{([^}]+)\}/),...(theme==='night'?[block(tokenCss,/\[data-theme="night"\]\s*\{([^}]+)\}/)]:[]));
 const resolve=s=>{for(let i=0;i<5&&s.includes('var(');i++)s=s.replace(/var\((--[\w-]+)(?:,\s*([^()]+))?\)/g,(_,k,f)=>vars[k]??f);return s;};
 const surface=rgba(resolve('var(--pc-port-surface)')),ink=rgba(resolve('var(--pc-port-ink)')),background=over(surface,[255,255,255]),paint=over(ink,background);
 // Element group is composited over the port surface; all unchanged ancestors are opaque.
 return ratio(over([...paint,opacity],background),over([...background,opacity],background));
}
test('POL1 ship disabled: opaque ink/surface and dashed cue survive hover',()=>{
 assert.equal(Number(disabledRule.opacity),1,'opaque disabled state required; base .5 fails night fallback');
 assert.equal(disabledRule.color,'var(--pc-port-ink)');assert.equal(disabledRule.background,'var(--pc-port-surface)');assert.equal(disabledRule['border-style'],'dashed');assert.equal(disabledRule.cursor,'default');
 assert.doesNotMatch(css,/button:disabled:hover\s*\{[^}]*opacity\s*:\s*\.(?:[0-9]+)/);
});
test('POL1 ship disabled: actual day/night fallback/UI3 sRGB contrast, including hover/group opacity',()=>{
 assert.ok(Math.abs(shipContrast('night',false,.5)-4.316)<.002,'historical fallback fails');assert.ok(Math.abs(shipContrast('night',true,.5)-4.607)<.002,'historical UI3 night passes narrowly');
 for(const theme of ['night','day'])for(const ui3 of [false,true])for(const hover of [false,true])for(const corner of [1,2,3,4]){const value=shipContrast(theme,ui3);assert.ok(value>=4.5,`Chốt ${corner} ${theme} ui3=${ui3} hover=${hover}: ${value}:1`);}
 for(const [,,body]of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)){const d=declarations(body);if('opacity'in d)assert.equal(Number(d.opacity),1,'no ancestor opacity may attenuate disabled text');}
});
