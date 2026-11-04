import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import { TASKS, taskXml, generateSchedule } from '../ops/prod/schedule.mjs';
import { setup } from './fixtures/ops1/helpers.mjs';
// Small strict structural checker for the generated closed vocabulary; no external parser/network.
function parseXml(s){const stack=[],tokens=s.match(/<[^>]+>|[^<]+/g)||[];for(const token of tokens){if(token.startsWith('<?'))continue;if(token.startsWith('</')){assert.equal(stack.pop(),token.slice(2,-1));}else if(token.startsWith('<')&&!token.endsWith('/>')){assert.match(token,/^<[A-Za-z][\w:]*(?:\s+[\w:]+="[^"<>]*")*\s*>$/);stack.push(token.match(/^<([\w:]+)/)[1]);}else if(!token.startsWith('<'))assert.ok(!/&(?!(?:amp|lt|gt|quot|apos);)/.test(token));}assert.deepEqual(stack,[]);}
test('OPS1 four Task Scheduler XML files are well formed, pinned and password-free',t=>{
 const x=setup(t);x.c.opsExport='C:/Users/Admin/.hp-prod/ops/'+'a'.repeat(40);x.c.nodePath='C:/Program Files/nodejs/node.exe';const config='C:/Users/Admin/.hp-prod/ops1.json';
 const names=generateSchedule(x.c,config,path.join(x.dir,'xml'));assert.equal(names.length,4);assert.equal(new Set(names).size,4);for(const task of TASKS){const s=fs.readFileSync(path.join(x.dir,'xml',task.file),'utf8');parseXml(s);assert.match(s,/<LogonType>InteractiveToken<\/LogonType>/);assert.match(s,/<RunLevel>LeastPrivilege/);assert.ok(!/<Password|S4U|HighestAvailable/i.test(s));assert.ok(s.includes('C:\\Program Files\\nodejs\\node.exe'));assert.ok(s.includes('ops\\'+'a'.repeat(40)+'\\server\\ops\\prod\\'));assert.ok(task.name.startsWith('PhoCang OPS1 - '));}
 assert.match(taskXml(x.c,config,TASKS[0]),/02:15:00\+07:00/);assert.match(taskXml(x.c,config,TASKS[1]),/03:30:00\+07:00/);assert.match(taskXml(x.c,config,TASKS[1]),/<Sunday\/>/);assert.match(taskXml(x.c,config,TASKS[3]),/<Interval>PT10M/);
});
test('OPS1 schedule refuses mutable worktree or relative executable',t=>{const x=setup(t);assert.throws(()=>taskXml(x.c,'C:/ops1.json',TASKS[0]),/immutable/);});
