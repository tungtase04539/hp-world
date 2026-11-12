await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {startServer}=await import('../tools/qa/gfx/golden.mjs');
const {runProbe}=await import('../tools/qa/gfx/xb10_probe.mjs');
// Stop after a real HTTP navigation; these port tests never launch a browser.
const browserURL='data:text/javascript,'+encodeURIComponent(`
  export const navigations=[];
  export function reset(){navigations.length=0;}
  export const chromium={launch:async()=>({
    version:()=> 'fixture',close:async()=>{},
    newContext:async()=>({addInitScript:async()=>{},close:async()=>{},newPage:async()=>({
      setDefaultTimeout(){},on(){},route:async()=>{},
      async goto(url){const response=await fetch(url);navigations.push({url,status:response.status,body:await response.text()});throw Error('XB10PF navigation observed');},
    })}),
  })};
`);
const fixture=await import(browserURL);
const temporary=()=>{const dir=fileURLToPath(new URL('./fixtures/gfx_xb10pf/',import.meta.url));fs.mkdirSync(dir,{recursive:true});return fs.mkdtempSync(path.join(dir,'tmp-ports-'));};
function root(dir,label){const p=path.join(dir,label);fs.mkdirSync(path.join(p,'js'),{recursive:true});fs.writeFileSync(path.join(p,'index.html'),label);fs.writeFileSync(path.join(p,'js/assets.js'),'export const ASSETS_SHA = null;');fs.writeFileSync(path.join(p,'js/cellsink.js'),'sink.settleTextures(dead);');return p;}
function observe(t){
  const requested=[],bound=[],listen=http.Server.prototype.listen;
  t.mock.method(http.Server.prototype,'listen',function(port,...args){
    requested.push(port);
    // Fail before binding a historical fixed port on a shared host.
    if(port!==0)throw new assert.AssertionError({message:'probe servers must request OS-assigned ports',actual:port,expected:0,operator:'strictEqual'});
    this.once('listening',()=>bound.push(this.address().port));return listen.call(this,port,...args);
  });
  t.mock.method(console,'log',()=>{});fixture.reset();
  const previous=process.env.PW_PATH;process.env.PW_PATH=browserURL;
  t.after(()=>{if(previous===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=previous;});
  return {requested,bound};
}
test('XB10PF startServer exposes the actual OS-assigned port',async t=>{
  const dir=temporary();t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const server=await startServer(root(dir,'page'),0);t.after(()=>server.close());
  assert.equal(server.port,server.server.address().port);assert.ok(server.port>0);
  assert.equal(await(await fetch(`http://127.0.0.1:${server.port}/`)).text(),'page');
});
for(const mode of ['parity','counts','combined'])test(`XB10PF ${mode} servers request port zero and navigation uses the bound port`,async t=>{
  const dir=temporary();t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const {requested,bound}=observe(t);
  const result=await runProbe({mode,profiles:'T1',base:root(dir,'base'),final:root(dir,'final'),out:path.join(dir,'out')});
  assert.deepEqual(requested,[0,0],'probe servers must request OS-assigned ports');assert.equal(new Set(bound).size,2);
  assert.match(result.fatal,/XB10PF navigation observed/);assert.equal(result.closed,true);assert.equal(fixture.navigations.length,1);
  const expected=mode==='parity'?0:1,url=new URL(result.sessions[0].url);
  assert.equal(Number(url.port),bound[expected]);assert.equal(fixture.navigations[0].url,result.sessions[0].url);
  assert.equal(fixture.navigations[0].status,200);assert.equal(fixture.navigations[0].body,expected?'final':'base');
});
test('XB10PF two concurrent probe server sets have four distinct bound ports and correct origins',async t=>{
  const dir=temporary();t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const {requested,bound}=observe(t);
  const results=await Promise.all(['left','right'].map(label=>runProbe({mode:'parity',base:root(dir,label+'-base'),final:root(dir,label+'-final'),out:path.join(dir,label+'-out')})));
  assert.deepEqual(requested,[0,0,0,0],'both probe sets must request OS-assigned ports');assert.equal(bound.length,4);assert.equal(new Set(bound).size,4);
  assert.equal(fixture.navigations.length,2);assert.ok(results.every(result=>result.closed&&/XB10PF navigation observed/.test(result.fatal)));
  const urls=results.map(result=>result.sessions[0].url);assert.equal(new Set(urls.map(url=>new URL(url).port)).size,2);
  for(const label of ['left','right']){const navigation=fixture.navigations.find(row=>row.body===label+'-base');assert.ok(navigation);assert.ok(urls.includes(navigation.url));assert.ok(bound.includes(Number(new URL(navigation.url).port)));}
});
