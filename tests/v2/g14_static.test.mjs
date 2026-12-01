import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {D1_GLYPHS,KIT_COPY} from '../../js/ui/v2kit.js';
import {brandHits,lexJavaScript} from '../../tools/ci_brand_grep.mjs';
import {signLikeLiterals,signCallLiterals} from '../../tools/build_pages.mjs';
const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const src=read('js/ui/v2kit.js'),css=read('css/v2/kit.css'),sprite=read('assets/v2/D1/icons.svg');
const files=['icons','markers'].flatMap(dir=>fs.readdirSync(new URL(`assets/v2/D1/${dir}/`,root)).map(name=>`assets/v2/D1/${dir}/${name}`));
const attributes=s=>Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
test('47 exact sprite bodies, ordered ids and preserved root presentation',()=>{
 const symbols=[...sprite.matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)];
 assert.equal(files.length,47);assert.equal(symbols.length,47);assert.deepEqual(symbols.map(s=>attributes(s[1]).id),D1_GLYPHS);assert.deepEqual([...D1_GLYPHS].sort(),D1_GLYPHS);
 for(const file of files){const body=read(file).match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/),id='d1-'+path.basename(file,'.svg'),symbol=symbols.find(s=>attributes(s[1]).id===id);assert.equal(symbol[2],body[2],id);
  const a=attributes(body[1]),b=attributes(symbol[1]);for(const key of ['viewBox','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin'])assert.equal(b[key],a[key],id+' '+key);
 }
});
test('all committed D1 SVGs contain only local vector markup',()=>{
 for(const file of [...files,'assets/v2/D1/icons.svg']){
  const svg=read(file);assert.doesNotMatch(svg,/<(?:text|tspan|image|script|foreignObject)\b/i,file);
  for(const href of svg.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)/gi))assert.match(href[1],/^#[\w-]+$/,file);
  assert.doesNotMatch(svg.replaceAll('xmlns="http://www.w3.org/2000/svg"',''),/http/i,file);assert.equal(brandHits(svg).length,0,file);
 }
});
// Tiny brace parser sufficient for this stylesheet: retain the parent at-rule stack.
function rules(input){
 const clean=input.replace(/\/\*[\s\S]*?\*\//g,''),result=[];
 function walk(start,end,parents=[]){let at=start;
  while(at<end){const open=clean.indexOf('{',at);if(open<0||open>=end)break;const head=clean.slice(at,open).trim();let depth=1,close=open+1;for(;close<end&&depth;close++){if(clean[close]==='{')depth++;if(clean[close]==='}')depth--;}
   if(head.startsWith('@'))walk(open+1,close-1,[...parents,head]);else result.push({head,body:clean.slice(open+1,close-1),parents});at=close;
  }
 }walk(0,clean.length);return result;
}
test('CSS affects only v2k rightmost compounds, uses existing tokens and gates blur',()=>{
 assert.doesNotMatch(css,/@font-face|#[\da-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\s*\(/i);
 const tokens=new Set([...read('css/ui3/tokens.css').matchAll(/(--[\w-]+)\s*:/g)].map(m=>m[1]));
 for(const m of css.matchAll(/(--v2k-[\w-]+)\s*:/g))tokens.add(m[1]);for(const m of css.matchAll(/var\((--[\w-]+)/g))assert.ok(tokens.has(m[1]),m[1]);
 for(const r of rules(css)){
  for(const selector of r.head.split(',')){const last=selector.trim().split(/[\s>+~]+/).at(-1);assert.match(last,/\.v2k-[\w-]+/,selector);}
  if(/(?:^|[;\s])(?:-webkit-)?backdrop-filter\s*:/.test(r.body))assert.ok(r.head.split(',').every(s=>s.includes('[data-glass="blur"]')),r.head);
  for(const match of r.body.matchAll(/(?:^|;)\s*(?:color|background(?:-color)?|stroke|fill|border(?:-[\w]+)?|box-shadow|outline(?:-color)?)\s*:\s*([^;]+)/g)){
   assert.doesNotMatch(match[1],/\b(?:white|black|red|blue|green|yellow|orange|grey|gray)\b(?!\))/,match[0]);
  }
 }
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/\[data-motion="reduced"\]/);assert.match(css,/font-variant-numeric:tabular-nums/);
});
test('plain Node import has no DOM side effects and shipped code passes brand/sign gates',()=>{
 const r=spawnSync(process.execPath,['--input-type=module','-e',"delete globalThis.document;delete globalThis.window;await import('./js/ui/v2kit.js');"],{cwd:new URL('../../',import.meta.url),encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 assert.doesNotMatch(src,/innerHTML|localStorage|fetch\s*\(|device\.js|<text\b|[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u);
 assert.doesNotMatch(src,/\b(195000|255000|320000|380000|1500000|3500000)\b|(?<![\d.])(0\.35|1\.25)(?!\d)/);
 assert.doesNotMatch(src,/Học việc|Thợ cả/);
 const imports=[...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m=>m[1]);assert.deepEqual(imports,['../shared/v2/clock.js','../ui3/icon.js']);
 assert.equal(lexJavaScript(src).state,'code');assert.deepEqual(signLikeLiterals(src),[]);assert.deepEqual(signCallLiterals(src),[]);
 for(const value of [src,css,sprite,...Object.values(KIT_COPY.vi),...Object.values(KIT_COPY.en)])assert.equal(brandHits(value).length,0);
});
