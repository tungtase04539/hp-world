// CPU-only editorial guard: compare content with the pre-edit Git revision.
// Usage: node tools/qa/writing_content.mjs --base <revision>
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const base=process.argv[process.argv.indexOf('--base')+1];
assert.ok(process.argv.includes('--base')&&base,'Provide --base <pre-edit revision>');
const old=f=>execFileSync('git',['show',`${base}:${f}`],{encoding:'utf8',maxBuffer:16*1024*1024});
const now=f=>fs.readFileSync(f,'utf8');
const changed=[];
const slots=s=>[...s.matchAll(/\{[^{}]+\}/g)].map(m=>m[0]).sort();
const check=(a,b,where)=>{
 assert.deepEqual(slots(a),slots(b),`${where}: changed variables`);
 assert.ok(b===b.normalize('NFC'),`${where}: non-NFC text`);
 assert.ok(!/\uFFFD|[\p{L}]\?[\p{L}]|\?{2,}/u.test(b),`${where}: damaged Unicode`);
 assert.ok([...b].length<=280,`${where}: over 280 characters`);
 if(a!==b)changed.push({where,before:a,after:b,characters:[...b].length});
};
for(const file of [...['main','side','daily','weekly','season','collections','dialogues','jobs'].map(name=>`content/dot3q/${name}.json`),'content/dot3q/npcs.json','content/npc4/expand.json','content/npc4/voice_manifest.json']){
 const walk=(a,b,path)=>{
  assert.equal(typeof a,typeof b,path);
  if(a&&typeof a==='object'){
   assert.deepEqual(Object.keys(a),Object.keys(b),`${path}: changed keys/order`);
   if(typeof b.vi==='string'&&typeof b.en==='string')assert.deepEqual(slots(b.vi),slots(b.en),`${path}: VI/EN variable mismatch`);
   for(const k of Object.keys(a))walk(a[k],b[k],`${path}.${k}`);
  }else if(typeof a==='string'&&/\.(?:vi|en)$/.test(path))check(a,b,path);
  else assert.deepEqual(a,b,`${path}: changed non-copy data`);
 };
 walk(JSON.parse(old(file)),JSON.parse(now(file)),file);
}
const literals=/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g;
for(const file of ['js/npc_talk_data.js','js/npcs.js','js/landmarks.js','js/i18n.js','js/life.js','js/life2.js','js/club_app.js','js/phone/apps.js','js/phone/messages.js','js/shared/quan.js','js/shared/life2.js']){
 let a=old(file),b=now(file);
 // This reminder is a template literal; validate its variables and copy separately.
 if(file==='js/club_app.js'){
  const reminder=/`\$\{a\?\.en\}: [^`]+`/;
  const before=a.match(reminder)?.[0],after=b.match(reminder)?.[0];
  assert.ok(before&&after,'Missing club reminder template');
  check(before,after,`${file}:reminder`);
  a=a.replace(reminder,'<REMINDER>');b=b.replace(reminder,'<REMINDER>');
 }
 if(file==='js/phone/apps.js'){
  const task=/`[^`]*\$\{name\(active\.title,lang\)\|\|active\.id\}[^`]*`/g;
  const before=[...a.matchAll(task)],after=[...b.matchAll(task)];
  assert.equal(before.length,2);assert.equal(after.length,2);
  for(let i=0;i<2;i++)check(before[i][0],after[i][0],`${file}:activeTask${i}`);
  a=a.replace(task,'<ACTIVE_TASK>');b=b.replace(task,'<ACTIVE_TASK>');
 }
 const at=[...a.matchAll(literals)],bt=[...b.matchAll(literals)];
 assert.equal(at.length,bt.length,`${file}: literal count changed`);
 assert.equal(a.replace(literals,'<TEXT>').replace(/\s/g,''),b.replace(literals,'<TEXT>').replace(/\s/g,''),`${file}: non-string code changed`);
 for(let i=0;i<at.length;i++){
  if(at[i][0]===bt[i][0])continue;
  // The regex matches only complete quoted literals; no arbitrary source executes.
  check(Function(`return (${at[i][0]})`)(),Function(`return (${bt[i][0]})`)(),`${file}:literal${i}`);
 }
}
for(const file of ['content/dot3q/tutorial.json','js/quest3_solo_tutorial.js','js/i18n_dot3q.js'])assert.equal(now(file).replaceAll('\r\n','\n'),old(file).replaceAll('\r\n','\n'),`${file}: introduction changed`);
const guide=s=>s.slice(s.indexOf("id: 'guide'"),s.indexOf("id: 'coba'")).replaceAll('\r\n','\n');
assert.equal(guide(now('js/npcs.js')),guide(old('js/npcs.js')),'Linh introduction changed');
const npc=JSON.parse(now('content/npc4/expand.json')),hooks=JSON.parse(now('content/npc4/voice_manifest.json'));
for(const role of npc.roles)for(const line of role.dialogue){const hook=hooks.roles.find(h=>h.clip===line.clip);assert.ok(hook,`Missing hook ${line.clip}`);assert.deepEqual([hook.vi,hook.en],[line.vi,line.en],`Stale hook ${line.clip}`);}
console.log(JSON.stringify({base,changedStrings:changed.length,maxCharacters:Math.max(...changed.map(r=>r.characters)),nonCopyData:'unchanged',runtimeSourceLogic:'unchanged',tutorial:'unchanged',checks:'NFC, Unicode, paired variables, N4 hooks, 280-character ceiling'},null,2));
if(process.argv.includes('--changes'))fs.writeFileSync(process.argv[process.argv.indexOf('--changes')+1],JSON.stringify(changed,null,2)+'\n');
