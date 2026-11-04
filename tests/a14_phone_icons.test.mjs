import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolveIconName, icon as ui3Icon, LEGACY_ICON_MAP} from '../js/ui3/icon.js';
import {icon as portIcon} from '../js/ui/port-kit.js';
import {PHONE_APPS} from '../js/phone/routes.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sprite=read('assets/ui3/icons.svg');
const symbols=new Set([...sprite.matchAll(/<symbol id="u3-([^"]+)"/g)].map(m=>m[1]));
const oldPath=['assets','uikit','icons'].join('/');
const expected=[
 ['js/phone/friends.js','friends','friends'],['js/phone/messages.js','messages','messages'],
 ['js/phone/activities.js','activities','activities'],['js/life.js','activities','activities'],
 ['js/life2.js','thu-vui','activities'],['js/home.js','home','home'],
 ['js/phone/wallet.js','wallet','wallet'],['js/phone/quan.js','quan','quan'],
 ['js/club_app.js','club','club'],['js/main.js','groups','flag'],
 ['js/coach/runtime.js','resident-guide','guide'],['js/coach/runtime.js','resident-social','friends'],
 ['js/ui/story3.js','story-messages','messages'],
];
function registered(file,id){const source=read(file),start=source.search(new RegExp(`id\\s*:\\s*['"]${id}['"]`));assert.ok(start>=0,id);const match=/\bicon\s*:\s*['"]([^'"]+)['"]/.exec(source.slice(start));assert.ok(match,`${file}: ${id} must use a sprite name`);return match[1];}
test('A14: no remaining old icon folder or sprite references outside documentation history',()=>{
 const files=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{encoding:'utf8'}).split('\0').filter(Boolean);
 const hits=[];
 for(const file of new Set(files)){
  if(file==='KNOWLEDGE.md'||file.startsWith('docs/')||!fs.existsSync(file))continue;
  const bytes=fs.readFileSync(file);if(bytes.includes(0))continue;
  const lines=bytes.toString('utf8').split('\n');
  lines.forEach((line,i)=>{if(line.includes(oldPath+'/')||line.includes(oldPath+'.svg'))hits.push(`${file}:${i+1}`);});
 }
 assert.deepEqual(hits,[],'Remaining references (including out-of-scope consumers) must be migrated before GO');
});
test('A14: obsolete icon files are deleted and not published',()=>{
 assert.equal(fs.existsSync(oldPath),false);assert.equal(fs.existsSync(oldPath+'.svg'),false);
 const pages=JSON.parse(read('tools/pages_manifest.json'));
 assert.equal(pages.include.some(e=>e.glob.startsWith(oldPath+'/')||e.glob===oldPath+'.svg'),false);
 assert.ok(pages.include.some(e=>e.glob==='assets/ui3/icons.svg'));
});
test('A14: app registrations use the intended UI3 symbols',()=>{
 for(const [file,id,name] of expected){assert.equal(registered(file,id),name,`${file}: ${id}`);assert.ok(symbols.has(resolveIconName(name)),id);}
 for(const app of PHONE_APPS)assert.ok(symbols.has(resolveIconName(app.icon)),app.id);
 const names=expected.filter(([,id])=>['friends','activities','groups','club'].includes(id)).map(([file,id])=>registered(file,id));
 assert.equal(new Set(names).size,4);
 const apps=read('js/phone/apps.js');assert.match(apps,/resolveIconName as icon/);assert.match(apps,/id:'guide'.*?icon:icon\('guide'\)/);assert.match(apps,/id:'calls'.*?icon:icon\('call'\)/);
});
test('A14: effective phone home Wallet icon remains a wallet after canonical route merge',()=>{
 assert.equal(PHONE_APPS.find(a=>a.id==='wallet').icon,'wallet');
});
test('A14: every literal registered icon resolves, including registration owners outside the allowlist',()=>{
 const files=execFileSync('git',['ls-files','js'],{encoding:'utf8'}).trim().split('\n').filter(f=>f.endsWith('.js'));
 const bad=[];
 for(const file of files)for(const line of read(file).split('\n'))if(/registerPhoneApp\(\{/.test(line)){
  const id=/\bid\s*:\s*['"]([^'"]+)/.exec(line)?.[1],name=/\bicon\s*:\s*['"]([^'"]+)/.exec(line)?.[1];
  if(name){try{assert.ok(symbols.has(resolveIconName(name)));}catch{bad.push({file,id,icon:name});}}
 }
 assert.deepEqual(bad,[]);
});
class Element{
 constructor(ns,tag){this.namespaceURI=ns;this.tagName=tag;this.attrs={};this.children=[];this.style={};this.classes=[];this.classList={add:n=>this.classes.push(n)};}
 setAttribute(k,v){this.attrs[k]=v;} append(child){this.children.push(child);}
}
test('A14: port-kit preserves labelled/decorative SVG semantics through the UI3 helper',()=>{
 const previous=globalThis.document;globalThis.document={createElementNS:(ns,tag)=>new Element(ns,tag)};
 try{for(const legacy of Object.keys(LEGACY_ICON_MAP)){
  const actual=portIcon(legacy),canonical=ui3Icon(legacy);
  assert.deepEqual(actual.attrs,canonical.attrs);assert.equal(actual.children[0].attrs.href,canonical.children[0].attrs.href);
  assert.ok(actual.classes.includes('pc-icon'));assert.equal(actual.attrs.stroke,'currentColor');assert.equal(actual.attrs['stroke-width'],'1.75');assert.equal(actual.attrs.focusable,'false');
 }
 const labelled=portIcon('friends','Bạn bè');assert.equal(labelled.attrs.role,'img');assert.equal(labelled.attrs['aria-label'],'Bạn bè');assert.equal(labelled.attrs['aria-hidden'],undefined);
 }finally{globalThis.document=previous;}
});
test('A14: static UI glyphs resolve to the shared themed sprite',()=>{
 for(const file of ['index.html','tools/qa/uikit.html','tools/qa/hud.html'])for(const match of read(file).matchAll(/<use\b[^>]*href="[^"]*assets\/ui3\/icons.svg#u3-([^"]+)"/g))assert.ok(symbols.has(match[1]),`${file}: ${match[1]}`);
 for(const name of new Set(expected.map(([, ,n])=>n))){const attributes=new RegExp(`<symbol id="u3-${name}"([^>]+)>`).exec(sprite)[1];for(const attr of ['stroke="currentColor"','stroke-width="1.75"','stroke-linecap="round"','stroke-linejoin="round"','viewBox="0 0 24 24"'])assert.ok(attributes.includes(attr),name+': '+attr);}
});
