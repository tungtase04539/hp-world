// Tests invoke only the fake Wrangler. Production no-deploy guard remains untouched.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const files=[...fs.readdirSync('tests/pages').filter(n=>n.endsWith('.test.mjs')).map(n=>`tests/pages/${n}`),...fs.readdirSync('tests').filter(n=>/^wave7.*\.test\.mjs$/.test(n)).map(n=>`tests/${n}`)];
const r=spawnSync(process.execPath,['--test',...files],{encoding:'utf8',env:{...process.env,HPW_NO_DEPLOY:'',HPW_WRANGLER:`"${process.execPath}" "${path.resolve('tests/pages/stub_wrangler.mjs')}"`,STUB_WHOAMI:'out'}});
fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/art-source/tests.log',r.stdout+r.stderr);
console.log((r.stdout+r.stderr).split('\n').slice(-12).join('\n'));process.exitCode=r.status;
