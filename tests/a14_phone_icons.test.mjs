import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolveIconName, icon as ui3Icon, LEGACY_ICON_MAP} from '../js/ui3/icon.js';
import {icon as portIcon} from '../js/ui/port-kit.js';
import {PHONE_APPS} from '../js/phone/routes.js';
import {registerPhoneApp, visiblePhoneApps} from '../js/phone/registry.js';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sprite=read('assets/ui3/icons.svg');
const symbols=new Set([...sprite.matchAll(/<symbol id="u3-([^"]+)"/g)].map(m=>m[1]));
const oldPath=['assets','uikit','icons'].join('/');
const expected=[
 ['js/phone/friends.js','friends','friends'],['js/phone/messages.js','messages','messages'],
 ['js/phone/activities.js','activities','activities'],['js/life.js','activities','activities'],
 ['js/life2.js','thu-vui','kite'],['js/home.js','home','home'],
 ['js/phone/wallet.js','wallet','wallet'],['js/phone/quan.js','quan','quan'],
 ['js/club_app.js','club','club'],['js/main.js','groups','group-route'],
 ['js/coach/runtime.js','resident-guide','lightbulb'],['js/coach/runtime.js','resident-social','friend-add'],
 ['js/ui/story3.js','story-messages','chat-smile'],['js/tour/stamps.js','tour-stamps','stamp'],
 ['js/phone/apps.js','contacts','user'],['js/phone/apps.js','community','chat-pair'],
 ['js/phone/apps.js','guide','guide'],['js/phone/apps.js','calls','call'],
 ['js/phone/apps.js','quests','quest'],['js/phone/apps.js','maps','map'],
 ['js/phone/apps.js','settings','settings'],['js/phone/apps.js','photo','camera'],
 ['js/phone/wardrobe.js','wardrobe','wardrobe'],
];
function registered(file,id){const source=read(file),start=source.search(new RegExp(`id\\s*:\\s*['"]${id}['"]`));assert.ok(start>=0,id);const match=/\bicon\s*:\s*(?:icon\()?['"]([^'"]+)['"]/.exec(source.slice(start));assert.ok(match,`${file}: ${id} must use a sprite name`);return match[1];}
test('A14: no remaining old icon folder or sprite references outside documentation history',()=>{
 const files=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{encoding:'utf8'}).split('\0').filter(Boolean);
 const hits=[];
 for(const file of new Set(files)){
  // Documentation history and captured phaseD logs are the only text exemptions.
  if(file==='KNOWLEDGE.md'||file.startsWith('docs/')||(file.startsWith('phaseD/')&&file.endsWith('.log'))||!fs.existsSync(file))continue;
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
 const names=['friends','activities','groups','club','quests'].map(id=>{const [file]=expected.find(([,key])=>key===id);return resolveIconName(registered(file,id));});
 assert.equal(new Set(names).size,5);
 const apps=read('js/phone/apps.js');assert.match(apps,/resolveIconName as icon/);assert.match(apps,/id:'guide'.*?icon:icon\('guide'\)/);assert.match(apps,/id:'calls'.*?icon:icon\('call'\)/);
});
test('A14: every launcher has distinct resolved symbols and pictures, including all registered entries',()=>{
 const entries=new Map(expected.map(([file,id])=>[id,{id,icon:registered(file,id),solo:!['groups','club','community','calls','resident-social'].includes(id),mount(){}}]));
 // Talents has an older registration adapter, overridden by the canonical route.
 entries.set('talents',{...PHONE_APPS.find(a=>a.id==='talents'),solo:true,mount(){}});
 const undo=[...entries.values()].map(registerPhoneApp);
 const unique=apps=>{
  const names=apps.map(a=>resolveIconName(a.icon));assert.equal(new Set(names).size,apps.length,JSON.stringify(apps.map(a=>[a.id,a.icon])));
  const pictures=names.map(n=>new RegExp(`<symbol id="u3-${n}"[^>]*>(.*?)<\\/symbol>`,'s').exec(sprite)[1]);
  assert.equal(new Set(pictures).size,apps.length,'Different symbol IDs must also have different geometry');
 };
 try{unique(visiblePhoneApps(true));unique(visiblePhoneApps(false));unique([...entries.values()]);}
 finally{undo.reverse().forEach(fn=>fn());}
});
test('A14: group route, clapping hands and chair are original, distinct UI3 geometry',()=>{
 const manifest=JSON.parse(read('assets/ui3/icons.json'));
 for(const [name,unrelated] of [['group-route','flag'],['clap','wave'],['chair','sofa']]){
  const body=new RegExp(`<symbol id="u3-${name}"[^>]*>(.*?)<\\/symbol>`,'s').exec(sprite)?.[1];assert.ok(body,name);
  assert.notEqual(body,new RegExp(`<symbol id="u3-${unrelated}"[^>]*>(.*?)<\\/symbol>`,'s').exec(sprite)[1]);
  assert.equal(createHash('sha256').update(body).digest('hex'),manifest.icons.find(i=>i.name===name).sha256);
 }
 assert.equal(resolveIconName('applause'),'clap');assert.equal(resolveIconName('seat'),'chair');
 assert.match(sprite,/<symbol id="u3-group-route"[^>]*>.*?<circle\b/s);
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
 for(const name of new Set([...expected.map(([, ,n])=>resolveIconName(n)),'clap','chair'])){const attributes=new RegExp(`<symbol id="u3-${name}"([^>]+)>`).exec(sprite)[1];for(const attr of ['stroke="currentColor"','stroke-width="1.75"','stroke-linecap="round"','stroke-linejoin="round"','viewBox="0 0 24 24"'])assert.ok(attributes.includes(attr),name+': '+attr);}
});
