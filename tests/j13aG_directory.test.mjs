import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mountBoardDirectory} from '../js/ui3/board-directory.js';
import {fakeDOM} from './fixtures/j13a_dom.mjs';
const walk=(root)=>[root,...(root.children||[]).flatMap(walk)];
function setup(lang='vi'){
  const doc=fakeDOM(),host=doc.createElement('div'),calls=[],table={id:'chess-opera',vi:'Bàn đá vườn hoa Nhà hát',en:'Stone table · Opera House garden',x:2,z:3};
  mountBoardDirectory(host,{lang,openApp:id=>calls.push(id)},{document:doc,api:{states:new Map(),boards:{get:()=>null}},tables:[table],dist:()=>12,routeOrSit(){},setDestination:p=>calls.push(p)});
  const all=walk(host),row=all.find(e=>e.className.includes('a4-board-row')),copy=walk(row).find(e=>e.className==='a4-board-copy'),button=walk(row).find(e=>e.tagName==='button');
  return {host,table,calls,row,copy,button,all};
}
test('G4 row keeps its name and subline on one line, with a compact accessible direction icon',()=>{
  for(const lang of ['vi','en']){
    const f=setup(lang),label=f.copy.children[0],sub=f.copy.children[1];
    for(const text of [label,sub]){assert.match(text.style.cssText,/white-space:nowrap/);assert.match(text.style.cssText,/overflow:hidden/);assert.match(text.style.cssText,/text-overflow:ellipsis/);}
    assert.equal(f.button.attributes['aria-label'],(lang==='vi'?'Chỉ đường tới ':'Directions to ')+f.table[lang]);
    assert.equal(f.button.textContent,'');assert.equal(f.button.children[0].tagName,'svg');assert.match(f.button.style.cssText,/width:44px;height:32px;min-height:32px/);
    assert.match(f.all.find(e=>e.className==='a4-board-distance').style.cssText,/font:700 18px\/22px var\(--font-data\)/);
    f.button.onclick();assert.deepEqual(f.calls,[{x:2,z:3,label:f.table[lang]},'maps']);
  }
});
test('G4 direction icon foreground/background contrast is at least 4.5 in both themes',()=>{
  const {button}=setup(),css=fs.readFileSync(new URL('../css/ui3/tokens.css',import.meta.url),'utf8');
  const tokens=[...button.style.cssText.matchAll(/(?:background|color):var\((--[a-z-]+)\)/g)].map(m=>m[1]);assert.equal(tokens.length,2);
  const luminance=hex=>{const c=hex.match(/[\da-f]{2}/gi).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
  for(const theme of ['day','night']){
    const block=css.slice(css.indexOf(`[data-theme="${theme}"]`)).split('}')[0],values=tokens.map(key=>block.match(new RegExp(key+':\\s*(#[0-9a-fA-F]{6})'))?.[1]);assert.ok(values.every(Boolean));
    const [a,b]=values.map(luminance),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(ratio>=4.5,`${theme}: ${ratio}`);
  }
});
