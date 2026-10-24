import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const tokens=JSON.parse(read('assets/uikit/tokens.json'));
const lum=hex=>{const c=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
test('semantic foreground/background pairs meet AA normal text',()=>{
 const c=tokens.color;
 for(const [fg,bg] of [['cream','deep'],['cream','panel'],['muted','panel'],['cream','red'],['deep','sun'],['success','panel'],['warning','panel'],['error','panel']])assert.ok(contrast(c[fg],c[bg])>=4.5,`${fg}/${bg}: ${contrast(c[fg],c[bg])}`);
 for(const bg of ['deep','panel'])assert.ok(contrast(c.line,c[bg])>=3);
});
test('all published icon IDs are unique, standalone and available in sprite',()=>{
 const names=JSON.parse(read('assets/uikit/icons.json')),sprite=read('assets/uikit/icons.svg');assert.equal(new Set(names).size,names.length);assert.ok(names.length>=60);
 for(const name of names){const s=read(`assets/uikit/icons/${name}.svg`);assert.match(s,/viewBox="0 0 24 24"/);assert.match(s,/stroke-width="1.8"/);assert.ok(sprite.includes(`id="pc-${name}"`));assert.doesNotMatch(s,/<script|<image|data:|https?:\/\/(?!www.w3.org)/);}
});
test('illustration registry has every size and stable relative files',()=>{
 const arts=JSON.parse(read('assets/uikit/art.json'));assert.equal(arts.filter(a=>a.id.startsWith('C_job')).length,8);
 for(const a of arts)for(const size of [64,128,256])for(const ext of ['png','webp']){const p=a.sizes[size][ext];assert.ok(p.startsWith('assets/uikit/art/'));assert.ok(fs.statSync(p).size>0);}
});
test('graphics settings and D4 use shared kit with reduced motion',()=>{
 assert.match(read('index.html'),/css\/uikit\.css/);assert.match(read('index.html'),/id="settingsDialog" class="pc-kit pc-dialog"/);assert.match(read('css/uikit.css'),/prefers-reduced-motion:reduce/);
 assert.match(read('index.html'),/<link rel="stylesheet" href="css\/uikit.css">/);
 assert.equal((read('index.html').match(/href="css\/uikit\.css"/g)||[]).length,1);
 assert.match(read('index.html'),/<link rel="stylesheet" href="css\/content4.css" data-game-css disabled>/);
 const p=JSON.parse(read('docs/uikit/provenance.json'));assert.ok(p.conservativeEstimateUsd<=p.capUsd);
});
