import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../css/ui3/kite-hud.css',import.meta.url),'utf8');
const tokens=readFileSync(new URL('../css/ui3/tokens.css',import.meta.url),'utf8');
function rgb(hex){return hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));}
function linear(v){v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
function luminance(c){return .2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);}
function blend(foreground,background,alpha){return foreground.map((v,i)=>v*alpha+background[i]*(1-alpha));}
function contrast(a,b){const la=luminance(a),lb=luminance(b);return (Math.max(la,lb)+.05)/(Math.min(la,lb)+.05);}

test('J12bI: idle kite stats retain 4.5:1 contrast over light and dark scenes',t=>{
  const match=css.match(/#kiteHud \.kite-strip\.kite-idle\s*\{\s*opacity:([0-9.]+);/);
  assert.ok(match,'idle strip opacity is declared');
  const opacity=Number(match[1]);
  assert.ok(opacity<1,'retain the idle fade');
  const rows=[];
  for(const name of ['day','night']){
    const block=tokens.split('[data-theme="'+name+'"] {')[1].split('}')[0];
    const value=key=>rgb(block.match(new RegExp('--'+key+':\\s*(#[0-9a-fA-F]{6})'))[1]);
    // Cross both themes with both scene extremes, including the wind direction
    // glyph: it is text in the same stats strip and fades with its labels.
    for(const sample of ['#FFFFFF','#000000','#FFF6E6','#0E1B2A']){
      const scene=rgb(sample),strip=blend(value('glass-solid'),scene,opacity);
      for(const key of ['ink','ink-2','teal']){
        const idleArrow=css.match(/\.kite-strip\.kite-idle \.kite-wind-arrow\s*\{[^}]*color:var\(--([\w-]+)\)/)?.[1];
        const ratio=contrast(blend(value(key==='teal'?(idleArrow||key):key),scene,opacity),strip);
        rows.push({theme:name,scene:sample,text:key,opacity,ratio});
        assert.ok(ratio>=4.5,`${name} ${sample} ${key}: ${ratio}`);
      }
    }
  }
  t.diagnostic(JSON.stringify(rows));
});
