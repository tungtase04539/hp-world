import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as hud from '../js/hobby/kite_hud.js';
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.style={};this.textContent='';this.className='';this.classList={add(){}};}
 setAttribute(k,v){this.attributes[k]=v;}append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
}
test('G6: phone kite notices bypass a stuck global loading notice and clean up their own timer/node',t=>{
 const old=globalThis.document,body=new Element('body'),loading=new Element('div');loading.id='toast';loading.textContent='Đang tải…';body.append(loading);
 globalThis.document={documentElement:{lang:'vi'},body,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
 t.after(()=>{hud.clearKiteNotice?.();globalThis.document=old;});t.mock.timers.enable({apis:['setTimeout']});
 const routed=[],game={isTouch:()=>true,ui:{toast:(...a)=>routed.push(a)}};
 hud.kiteNotice(game,'landed');const first=body.children.find(n=>n.id==='kiteNotice');assert.ok(first);assert.equal(first.attributes.role,'status');assert.match(first.children[1].textContent,/Diều đã hạ/);assert.equal(routed.length,0);assert.equal(loading.textContent,'Đang tải…');
 hud.kiteNotice(game,'tangled');assert.equal(body.children.filter(n=>n.id==='kiteNotice').length,1);assert.ok(!body.children.includes(first));
 t.mock.timers.tick(2599);assert.equal(body.children.length,2);t.mock.timers.tick(1);assert.deepEqual(body.children,[loading]);
 hud.kiteNotice(game,'weather');hud.clearKiteNotice();assert.deepEqual(body.children,[loading]);
});
test('G5: touch steering is fixed at the left thumb, joystick hidden, landscape place stays one line',()=>{
 const css=readFileSync(new URL('../css/ui3/kite-hud.css',import.meta.url),'utf8');
 assert.match(css,/body\.kite-active #joystick\s*\{\s*display:none !important/);
 assert.match(css,/\.kite-controls \.kite-pad\s*\{[^}]*position:fixed;[^}]*left:max\(12px/);
 assert.match(css,/\.kite-place\s*\{[^}]*max-width:min\(310px[^}]*white-space:nowrap/);
 assert.match(css,/\.kite-pad kbd\s*\{[^}]*background:var\(--fill-quiet\)/);
});
