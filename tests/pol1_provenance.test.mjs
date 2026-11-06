import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=new URL('../',import.meta.url),directory='assets/uikit/activities/',source='Claude Design, Phố Cảng, self-made (activities3d, 2026-10-31)';
const read=p=>fs.readFileSync(new URL(p,root)),lf=(p,b)=>p.endsWith('.svg')?Buffer.from(b.toString().replaceAll('\r\n','\n')):b;
test('POL1 provenance: root kite PNGs and actual HUD URLs each have one raw-byte SHA-256 row',()=>{
 const hud=read('js/hobby/kite_hud.js').toString(),names=new Set([...hud.matchAll(/\bicon\('([^']+)'\)/g)].map(m=>m[1]));
 const stats=hud.match(/for\(const \[label,ico\] of (\[\[.*?\]\])\)/)?.[1];assert.ok(stats,'derive stats-loop icons from HUD source');for(const m of stats.matchAll(/,'([^']+)'\]/g))names.add(m[1]);
 assert.equal(names.size,6);assert.equal(names.has('cuon-day'),true);assert.equal(names.has('lai'),false);
 const files=[...fs.readdirSync(new URL(directory,root)).filter(p=>/^kite-.*\.png$/.test(p)),...[...names].map(n=>'ic-'+n+'-24.svg')].sort();assert.equal(files.length,10);
 const text=read(directory+'PROVENANCE.md').toString();
 const rows=text.split('\n').filter(l=>l.startsWith('|')).map(l=>l.split('|').slice(1,-1).map(c=>c.trim().replaceAll('`','')));
 for(const file of files){const matches=rows.filter(r=>r[0]===file||r[0]===directory+file);assert.equal(matches.length,1,`missing/duplicate provenance row ${file}`);assert.equal(matches[0][1],source);const raw=lf(file,read(directory+file)),hash=createHash('sha256').update(raw).digest('hex');assert.equal(matches[0][2],hash,file);assert.deepEqual(raw,execFileSync('git',['show','HEAD:'+directory+file],{cwd:root}),'checked-out art equals raw git blob');}
 assert.match(text,/js\/hobby\/kite_mesh\.js:4/);
});
test('POL1 provenance preserves four historic pin hashes and fish/pin attribution',()=>{
 const text=read(directory+'PROVENANCE.md').toString();assert.match(text,/Used files are unmodified 256 px fish illustrations/);assert.match(text,/J12aF/);
 for(const [file,hash]of Object.entries({'pin-cau-ca-day-24.svg':'a79d3429d6a14e480eb813cb5a9f7c10b4596454d80714ff0992a73a71007abf','pin-cau-ca-day-48.svg':'54fea03c22691eecedc0651b63b1540970c234c4f8750cb2bcbf3652379e9ce3','pin-cau-ca-night-24.svg':'a0b0b629fdc60008e391cc5de05cc35d5280669d68e882416e585cc4c9b24d79','pin-cau-ca-night-48.svg':'0ba8628f0bec7fc8e689a3988403577a82441344c7568418ce7bbeb2cf73286c'}))assert.ok(text.includes('| `'+file+'` | `'+hash+'` |'));
});
