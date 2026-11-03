import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../css/ui3/kite-hud.css',import.meta.url),'utf8');
function rgb(hex){return hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));}
function linear(v){v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
function luminance(c){return .2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);}
function blend(foreground,background,alpha){return foreground.map((v,i)=>v*alpha+background[i]*(1-alpha));}
function contrast(a,b){const la=luminance(a),lb=luminance(b);return (Math.max(la,lb)+.05)/(Math.min(la,lb)+.05);}

test('J12bI: idle kite stats retain 4.5:1 contrast over light and dark scenes',t=>{
  const match=css.match(/#kiteHud \.kite-strip\.kite-idle\s*\{\s*opacity:([0-9.]+);/);
  assert.ok(match,'idle strip opacity is declared');
  const opacity=Number(match[1]);
  const themes=[
    {name:'light',glass:rgb('#FFF8EE'),primary:rgb('#2A1B17'),secondary:rgb('#6B5A50'),scene:rgb('#FFF6E6')},
    {name:'dark',glass:rgb('#13263A'),primary:rgb('#F2F6FA'),secondary:rgb('#9FB3C8'),scene:rgb('#0E1B2A')},
  ];
  for(const theme of themes){
    const strip=blend(theme.glass,theme.scene,opacity);
    const primary=contrast(blend(theme.primary,theme.scene,opacity),strip);
    const secondary=contrast(blend(theme.secondary,theme.scene,opacity),strip);
    t.diagnostic(JSON.stringify({theme:theme.name,opacity,primary,secondary}));
    assert.ok(primary>=4.5,`${theme.name} primary ${primary}`);
    assert.ok(secondary>=4.5,`${theme.name} secondary ${secondary}`);
  }
});
