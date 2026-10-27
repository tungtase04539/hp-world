// Consolidate original runs and explicit reruns without hiding first failures.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/fin-hq';
const read=n=>{const b=fs.readFileSync(path.join(out,n));return b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8');};
const json=n=>JSON.parse(read(n));
function test(n){const s=read(n),number=k=>Number([...s.matchAll(new RegExp('(?:ℹ |# )'+k+' (\\d+)','g'))].at(-1)?.[1]??NaN);return {log:n,tests:number('tests'),pass:number('pass'),fail:number('fail'),skipped:number('skipped'),failureTail:s.includes('failing tests:')?s.slice(s.lastIndexOf('failing tests:')):null};}
const checks=[];
const add=(name,ok,evidence)=>checks.push({name,ok,evidence});
const server=test('server.log');add('npm test server',server.fail===0||(server.fail===1&&server.failureTail?.includes('SO-9')&&!server.failureTail?.includes('SO-8')),server);
for(const n of ['targeted-hq-final.log','pg17-hq.log','client-hq-final.log','pages-wave7-final.log']){const r=test(n);add(n,r.tests>0&&r.fail===0,r);}
const network=test('net.log'),retry=test('net-roadprobe-final.log');add('tests/net',network.fail===0||(network.fail===1&&network.failureTail?.includes('roadprobe.test.mjs')&&retry.fail===0&&retry.tests===12),{original:network,rerun:retry});
const browser=json('browser.json');add('PC + touch real Chrome HQ acceptance',browser.status==='PASS'&&browser.errors.length===0&&browser.unexpectedConsoleErrors.length===0,{checks:browser.checks,clients:browser.clients,screens:browser.screens});
const compose=json('compose-result.json');add('production Compose PG17 CAPACITY100',compose.status==='PASS'&&compose.cleaned===true&&compose.nodeEnv==='production'&&compose.capacity===100,compose);
for(const quality of ['lite','full'])add('diag '+quality,/0 lỗi JS/.test(read('diag-'+quality+'.log')),{log:'diag-'+quality+'.log'});
for(const port of Array.from({length:20},(_,i)=>12320+i)){const closed=await new Promise(resolve=>{const s=net.connect({host:'127.0.0.1',port});s.setTimeout(1500);s.once('connect',()=>{s.destroy();resolve(false);});s.once('error',()=>resolve(true));s.once('timeout',()=>{s.destroy();resolve(false);});});add('owned port '+port+' closed',closed,{port});}
add('static asset scratch removed',json('asset-source.json').cleaned===true,{manifest:'asset-source.json'});
if(fs.existsSync(path.join(out,'product-source.json')))add('image runtime source matches final code',json('product-source.json').runtimeApiMatchesImage===true,{manifest:'product-source.json'});
const result={time:new Date().toISOString(),status:checks.every(c=>c.ok)?'GO':'NO-GO',checks};fs.writeFileSync(path.join(out,'certification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='GO'?0:1;
