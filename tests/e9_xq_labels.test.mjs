import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {drawXiangqiFace} from '../js/act3d/textures.js';
import {PIECES,GLYPHS} from '../js/shared/xiangqi.js';
const R=128;
function draw(key,night){const calls=[],ctx=new Proxy({createRadialGradient(){return {addColorStop(){}};}},{get(o,k){return k in o?o[k]:(...args)=>calls.push({op:k,args,font:o.font,width:o.lineWidth,ink:o.fillStyle,stroke:o.strokeStyle});}});drawXiangqiFace(ctx,R*2,{glyph:GLYPHS[key.toUpperCase()],vi:PIECES[key.toLowerCase()],side:key===key.toLowerCase()?'black':'red',label:'viet',night});return calls;}
const luminance=hex=>{const a=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
for(const key of ['k','a','e','r','c','h','p'])test('E9 label em and full name: '+PIECES[key],()=>{
 const calls=draw(key,false),fill=calls.find(c=>c.op==='fillText'),stroke=calls.find(c=>c.op==='strokeText'),em=parseFloat(fill.font.split(' ')[1]);
 assert.ok(em>=.96875*R,`${PIECES[key]} em ${em/R}R must be >= .96875R`);assert.ok(em<=1.05*R+1e-8);assert.equal(fill.args[0],PIECES[key]);assert.match(fill.font,/^800 /);assert.equal(fill.args[3],1.7*R);assert.equal(stroke.args[3],1.7*R);assert.equal(stroke.width,.045*R);assert.ok(Math.abs(fill.args[2]-R)<=.06*R);assert.ok(!calls.some(c=>['scale','transform'].includes(c.op)));
});
for(const side of ['red','black'])for(const night of [false,true])test(`E9 Vietnamese ink contrast ${side} ${night?'night':'day'}`,()=>{
 const key=side==='red'?'K':'k',ink=draw(key,night).find(c=>c.op==='fillText').ink,L=luminance(ink.slice(1)),contrast=(luminance('D9BC86')+.05)/(L+.05);
 assert.ok(contrast>=4.5,`contrast ${contrast} must reach 4.5`);
 const rgb=ink.slice(1).match(/../g).map(x=>parseInt(x,16));if(side==='red'){assert.ok(rgb[0]>=2.5*rgb[1]&&rgb[0]>=2.5*rgb[2]);const [r,g,b]=rgb.map(x=>x/255),max=Math.max(r,g,b),min=Math.min(r,g,b),h=((g-b)/(max-min)*60+360)%360;assert.ok(h>=350||h<=20);}else assert.ok(L<=.03);
});
test('E9 exact CJK preload remains one literal',()=>{const src=fs.readFileSync(new URL('../js/act3d/textures.js',import.meta.url),'utf8');assert.equal(src.split('帥將仕士相象俥車炮砲傌馬兵卒').length-1,1);assert.match(src,/document\.fonts\.load\('900 64px "Noto Serif TC Chess"', '帥將仕士相象俥車炮砲傌馬兵卒'\)/);});
