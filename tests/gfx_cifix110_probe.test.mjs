await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');

const root=fileURLToPath(new URL('../',import.meta.url));
const subject=new URL('./fixtures/gfx2fixc/native.mjs',import.meta.url).href;
const suite=new URL('./gfx_gfx2fixc_bloom.test.mjs',import.meta.url).href;
const lease=new URL('../tools/qa/gpulock.mjs',import.meta.url).href;
const pw=new URL('../tools/qa/pw.mjs',import.meta.url).href;

// Exercise the real listener and probe (and, when requested, the five existing
// test callbacks). Only the browser/GPU boundary is replaced here; the existing
// bloom suite separately renders the production shaders in a real browser.
function probe({platform='linux',renderer='ANGLE (Google, SwiftShader driver)',native=false,omitNative=false,throughTest=false,visit=false,launchError=false,defect}={}) {
  const source=`
    import {registerHooks} from 'node:module';
    import http from 'node:http';
    const record={launches:[],acquired:0,released:0,closed:0,runs:0,visited:0,testNames:[],diagnostics:[]};
    const callbacks=[];
    globalThis.__cifix110=record;globalThis.__cifix110Callbacks=callbacks;
    globalThis.__cifix110Server=(...args)=>{
      const server=http.createServer(...args);
      server.once('listening',()=>{record.origin='http://127.0.0.1:'+server.address().port;});
      return server;
    };
    const identity={renderer:${JSON.stringify(renderer)},floatColor:true};
    const defect=${JSON.stringify(defect)};
    const row={edge:false,dark:false,strength:.6,maxDifference:0,ratio:defect==='energy'?2:1,
      actual:{finite:true},input:{finite:true,max:.5,nonzero:12},
      targets:Array.from({length:6},()=>({width:4,height:2,viewport:[0,0,4,2]})),
      inverseSizes:Array.from({length:5},()=>[.25,.5])};
    const result={rows:[row],finals:[{actual:{finite:true},maxDifference:0}],restored:row,reinstalled:row,
      failure:{rejected:true,before:1,after:1},glError:defect==='gl'?1282:0};
    const page={on(){},async goto(url){
      const response=await fetch(url);record.pageStatus=response.status;record.pageHtml=await response.text();
      const fixture=await fetch(new URL('./probe.js',url));record.fixtureStatus=fixture.status;
      record.fixtureType=fixture.headers.get('content-type');await fixture.text();
    },async waitForFunction(){},async evaluate(fn){
      if(String(fn).includes('identity'))return identity;
      record.runs++;record.entry=String(fn);return result;
    }};
    const browser={version(){return 'cifix110 chromium';},async newContext(options){record.context=options;return {
      async newPage(){return page;},async route(pattern){record.route=pattern;}
    };},async close(){record.closed++;}};
    globalThis.__cifix110Chromium={async launch(options){
      record.launches.push(options);if(${launchError})throw Error('controlled launch failure');return browser;
    }};
    registerHooks({resolve(specifier,context,next){
      const url=specifier.startsWith('.')?new URL(specifier,context.parentURL).href:specifier;
      if(url===${JSON.stringify(lease)})return {url:'cifix110:lease',shortCircuit:true};
      if(url===${JSON.stringify(pw)})return {url:'cifix110:pw',shortCircuit:true};
      if(url==='node:http')return {url:'cifix110:http',shortCircuit:true};
      if(url==='node:test'&&${throughTest})return {url:'cifix110:test',shortCircuit:true};
      if(url==='cifix110:chromium')return {url,shortCircuit:true};
      return next(specifier,context);
    },load(url,context,next){
      const modules={
        'cifix110:lease':"export async function acquireGpu(){globalThis.__cifix110.acquired++;return ()=>{globalThis.__cifix110.released++;};} export function gpuChromeArgs(){return ['--cifix110-native-slot'];}",
        'cifix110:pw':"export const PW_URL='cifix110:chromium';",
        'cifix110:chromium':"export const chromium=globalThis.__cifix110Chromium;",
        'cifix110:http':"export default {createServer:globalThis.__cifix110Server};",
        'cifix110:test':"export function before(callback){globalThis.__cifix110Before=callback;} export default function test(name,callback){globalThis.__cifix110Callbacks.push({name,callback});}"
      };
      if(url in modules)return {format:'module',source:modules[url],shortCircuit:true};
      return next(url,context);
    }});
    Object.defineProperty(process,'platform',{value:${JSON.stringify(platform)}});
    delete process.env.CHROME_PATH;delete process.env.GFX2FIXC_NATIVE;
    if(${native})process.env.GFX2FIXC_NATIVE='1';
    try{
      if(${throughTest}){
        await import(${JSON.stringify(suite)});
        await globalThis.__cifix110Before({diagnostic(message){record.diagnostics.push(message);}});
        for(const {name,callback} of callbacks){record.testNames.push(name);await callback();}
      }else{
        const {nativeProbe}=await import(${JSON.stringify(subject)});
        const options=${omitNative?'{}':`{native:${native}}`};
        if(${visit})options.visit=async({identity})=>{record.visited++;return {renderer:identity.renderer};};
        record.result=await nativeProbe(options);
      }
    }catch(error){record.error=error.message;}
    if(record.origin){try{await fetch(record.origin);record.listenerClosed=false;}catch{record.listenerClosed=true;}}
    console.log('CIFIX110_PROBE '+JSON.stringify(record));
  `;
  const run=spawnSync(process.execPath,['--input-type=module','-e',source],{cwd:root,encoding:'utf8',timeout:15000,maxBuffer:1<<20});
  assert.equal(run.status,0,run.stdout+'\n'+run.stderr);
  const line=run.stdout.split('\n').find(line=>line.startsWith('CIFIX110_PROBE '));
  assert.ok(line,'probe completes without a skip or hanging listener');
  return JSON.parse(line.slice('CIFIX110_PROBE '.length));
}

function closed(p,native=true){
  assert.equal(p.launches.length,1,'no automatic backend fallback');
  assert.equal(p.acquired,Number(native));assert.equal(p.released,Number(native));
  assert.equal(p.closed,1);assert.equal(p.listenerClosed,true,'owned port0 listener is closed');
}

for(const platform of ['linux','darwin'])test(`CIFIX110 ${platform}: functional CI explicitly selects SwiftShader and executes the production probe`,()=>{
  const p=probe({platform});
  assert.equal(p.error,undefined,'CI must accept its software renderer');
  const launch=p.launches[0];
  assert.ok(launch.args.includes('--use-angle=swiftshader'));assert.ok(launch.args.includes('--enable-unsafe-swiftshader'));
  assert.doesNotMatch(launch.args.join(' '),/--use-angle=(?:metal|d3d11)|--cifix110-native-slot/);
  assert.equal(launch.executablePath,platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium');
  assert.equal(launch.headless,true);assert.equal(p.context.serviceWorkers,'block');assert.equal(p.route,'**/*');
  assert.equal(p.pageStatus,200);assert.match(p.pageHtml,/src="\.\/probe\.js"/);
  assert.equal(p.fixtureStatus,200);assert.equal(p.fixtureType,'text/javascript');
  assert.equal(p.runs,1);assert.match(p.entry,/gfx2fixc\.run/);
  assert.equal(p.result.backend,'swiftshader');assert.equal(p.result.identity.renderer,'ANGLE (Google, SwiftShader driver)');
  assert.match(p.result.sourceHashes['tests/fixtures/gfx2fixc/probe.js'],/^[a-f0-9]{64}$/);
  closed(p,false);
});

test('CIFIX110 default native capture retains the lease and visit callback',()=>{
  const p=probe({omitNative:true,platform:'darwin',renderer:'ANGLE (Apple, Metal)',visit:true});
  assert.equal(p.error,undefined);assert.ok(p.launches[0].args.includes('--cifix110-native-slot'));
  assert.doesNotMatch(p.launches[0].args.join(' '),/swiftshader/i);
  assert.equal(p.result.backend,'native');assert.equal(p.result.result.renderer,'ANGLE (Apple, Metal)');
  assert.equal(p.visited,1);assert.equal(p.runs,0);closed(p);
});

for(const renderer of ['ANGLE (Google, SwiftShader driver)','llvmpipe (LLVM)','software rasterizer',''])test(`CIFIX110 native rejects ${renderer||'missing identity'} without fallback`,()=>{
  const p=probe({native:true,renderer});
  assert.match(p.error||'',/Native GPU required|renderer identity required/);
  assert.equal(p.runs,0);closed(p);
});

for(const renderer of ['ANGLE (Apple, Metal)',''])test(`CIFIX110 CI rejects ${renderer||'missing identity'} instead of mislabelling evidence`,()=>{
  const p=probe({renderer});
  assert.match(p.error||'',/SwiftShader required|renderer identity required/);
  assert.equal(p.runs,0);closed(p,false);
});

for(const native of [false,true])test(`CIFIX110 ${native?'native':'CI'} launch failure closes its listener and releases its lease`,()=>{
  const p=probe({native,launchError:true});
  assert.equal(p.error,'controlled launch failure');assert.equal(p.launches.length,1);
  assert.equal(p.acquired,Number(native));assert.equal(p.released,Number(native));
  assert.equal(p.closed,0);assert.equal(p.listenerClosed,true);assert.equal(p.runs,0);
});

for(const native of [false,true])test(`CIFIX110 the existing bloom suite runs all five callbacks in ${native?'native':'CI'} mode`,()=>{
  const p=probe({throughTest:true,native,renderer:native?'ANGLE (Apple, Metal)':'ANGLE (Google, SwiftShader driver)'});
  assert.equal(p.error,undefined);assert.equal(p.testNames.length,5);assert.equal(p.runs,1);
  assert.equal(p.diagnostics.length,1);assert.match(p.diagnostics[0],native?/backend=native.*Metal/:/backend=swiftshader.*SwiftShader/);
  closed(p,native);
});

for(const [defect,message] of [['energy',/recipe boundary/],['gl',/1282/]])test(`CIFIX110 CI still rejects a ${defect} regression through the original assertions`,()=>{
  const p=probe({throughTest:true,defect});
  assert.match(p.error||'',message);assert.equal(p.runs,1);closed(p,false);
});
