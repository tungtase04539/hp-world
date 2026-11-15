await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');

const root=fileURLToPath(new URL('../',import.meta.url));
const subject=new URL('./gfx_gfx2fixa_draw.test.mjs',import.meta.url).href;
const lease=new URL('../tools/qa/gpulock.mjs',import.meta.url).href;
const pw=new URL('../tools/qa/pw.mjs',import.meta.url).href;
const gate=new URL('./helpers/env_gate.mjs',import.meta.url).href;
const cases=[{profile:'T3',packed:true},{profile:'T2',packed:true},{profile:'T3',packed:false},{profile:'T1',packed:true}];

// Execute the existing test callback and its assertions, with only the browser,
// GPU lease and executable-existence boundary replaced. Real GLSL draws are
// covered by gfx_gfx2fixa_draw.test.mjs, separately from this launcher regression.
function probe({platform='linux',native,renderer='ANGLE (Google, SwiftShader driver)',launchError=false,defect}={}) {
  const source=`
    import {registerHooks} from 'node:module';
    import http from 'node:http';
    const record={launches:[],acquired:0,released:0,closed:0,contextsClosed:0,draws:[],diagnostics:[]};
    globalThis.__cifix96=record;
    globalThis.__cifix96CreateServer=(...args)=>{
      const server=http.createServer(...args);
      server.once('listening',()=>{record.origin='http://127.0.0.1:'+server.address().port;});
      return server;
    };
    const renderer=${JSON.stringify(renderer)};
    const defect=${JSON.stringify(defect)};
    const page={async goto(url){
      const response=await fetch(url);record.pageStatus=response.status;
      record.pageHtml=await response.text();record.origin=new URL(url).origin;
      const fixture=await fetch(record.origin+'/tests/fixtures/gfx2fixa/draw_probe.mjs');
      record.fixtureStatus=fixture.status;record.fixtureType=fixture.headers.get('content-type');
    },async evaluate(fn,{profile,packed}){
      record.draws.push({profile,packed,entry:String(fn)});
      const colour={depth:false,count:3,errors:defect==='gl'?[1282]:[],samplers:[{size:1,type:packed?35678:35682}]};
      const depth={depth:true,count:3,errors:[],samplers:[]};
      return {gpu:renderer,records:[{x:6068,z:6000,sp:0},{x:6080,z:6000,sp:1},{x:6092,z:6000,sp:2}],
        colourDraws:packed&&profile!=='T1'?[depth,colour]:[colour],programs:[{link:true}],
        colourPixels:256,canopyPixels:defect==='canopy'?0:128,restoredCanopyPixels:defect==='restore'?127:128,
        restoredColourPixels:256,restoreColourDraws:[{errors:[]}],restoreDraws:[{errors:[]}],
        transitions:Array.from({length:4},(_,i)=>({canopyPixels:8,near:3,far:i===3?3:0,errors:defect==='lod'?[1282]:[]})),
        caps:{fragment:16}};
    }};
    const browser={async newContext(options){record.context=options;return {
      async newPage(){return page;},async close(){record.contextsClosed++;}
    };},async close(){record.closed++;}};
    globalThis.__cifix96Chromium={async launch(options){
      record.launches.push(options);if(${launchError})throw Error('controlled launch failure');return browser;
    }};
    registerHooks({resolve(specifier,context,next){
      const url=specifier.startsWith('.')?new URL(specifier,context.parentURL).href:specifier;
      if(url===${JSON.stringify(lease)})return {url:'cifix96:lease',shortCircuit:true};
      if(url===${JSON.stringify(pw)})return {url:'cifix96:pw',shortCircuit:true};
      if(url===${JSON.stringify(gate)})return {url:'cifix96:gate',shortCircuit:true};
      if(url==='node:test')return {url:'cifix96:test',shortCircuit:true};
      if(url==='node:http')return {url:'cifix96:http',shortCircuit:true};
      if(url==='cifix96:chromium')return {url,shortCircuit:true};
      return next(specifier,context);
    },load(url,context,next){
      const modules={
        'cifix96:lease':"export async function acquireGpu(){globalThis.__cifix96.acquired++;return ()=>{globalThis.__cifix96.released++;};} export function gpuChromeArgs(){return ['--cifix96-native-slot'];}",
        'cifix96:pw':"export const PW_URL='cifix96:chromium';",
        'cifix96:chromium':"export const chromium=globalThis.__cifix96Chromium;",
        'cifix96:gate':"export function pathHas(file){globalThis.__cifix96.checkedExecutable=file;return true;}",
        'cifix96:http':"export const createServer=globalThis.__cifix96CreateServer;",
        'cifix96:test':"export default function test(name,options,callback){globalThis.__cifix96.run=callback({diagnostic(message){globalThis.__cifix96.diagnostics.push(message);}}).catch(error=>{globalThis.__cifix96.error=error.message;});}"
      };
      if(url in modules)return {format:'module',source:modules[url],shortCircuit:true};
      return next(url,context);
    }});
    Object.defineProperty(process,'platform',{value:${JSON.stringify(platform)}});
    delete process.env.CHROME_PATH;delete process.env.GFX2FIXA_EVIDENCE;
    ${native===undefined?'delete process.env.GFX2FIXA_NATIVE;':`process.env.GFX2FIXA_NATIVE=${JSON.stringify(native?'1':'0')};`}
    await import(${JSON.stringify(subject)});
    await record.run;delete record.run;
    if(record.origin){try{await fetch(record.origin);record.listenerClosed=false;}catch{record.listenerClosed=true;}}
    console.log('CIFIX96_PROBE '+JSON.stringify(record));
  `;
  const run=spawnSync(process.execPath,['--input-type=module','-e',source],{
    cwd:root,encoding:'utf8',timeout:15000,maxBuffer:1<<20,
  });
  assert.equal(run.status,0,run.stdout+'\n'+run.stderr);
  const line=run.stdout.split('\n').find(line=>line.startsWith('CIFIX96_PROBE '));
  assert.ok(line,'the real callback completes without a skip or hanging listener');
  return JSON.parse(line.slice('CIFIX96_PROBE '.length));
}

function closed(p,contexts) {
  assert.equal(p.launches.length,1,'no automatic backend fallback');
  assert.equal(p.closed,1);assert.equal(p.contextsClosed,contexts);
  assert.equal(p.listenerClosed,true,'owned port0 listener is closed');
}

for(const platform of ['linux','darwin'])test(`CIFIX96 ${platform}: default CI runs all four draw cases on explicit SwiftShader`,()=>{
  const p=probe({platform});
  assert.equal(p.error,undefined,'functional CI must accept its software renderer');
  const launch=p.launches[0];
  assert.ok(launch.args.includes('--use-angle=swiftshader'));
  assert.ok(launch.args.includes('--enable-unsafe-swiftshader'));
  assert.doesNotMatch(launch.args.join(' '),/--use-angle=(?:metal|d3d11)|--cifix96-native-slot/);
  assert.equal(launch.executablePath,platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium');
  assert.equal(p.checkedExecutable,launch.executablePath);assert.equal(launch.headless,true);
  assert.equal(p.acquired,0);assert.equal(p.released,0);
  assert.equal(p.pageStatus,200);assert.match(p.pageHtml,/importmap/);
  assert.equal(p.fixtureStatus,200);assert.equal(p.fixtureType,'text/javascript');
  assert.equal(p.context.serviceWorkers,'block');
  assert.deepEqual(p.draws.map(({profile,packed})=>({profile,packed})),cases);
  assert.ok(p.draws.every(draw=>draw.entry.includes('/tests/fixtures/gfx2fixa/draw_probe.mjs')));
  assert.equal(p.diagnostics.length,4);assert.ok(p.diagnostics.every(message=>/swiftshader/i.test(message)));
  closed(p,4);
});

for(const platform of ['linux','darwin'])test(`CIFIX96 ${platform}: explicit native mode keeps the lease and all four draw cases`,()=>{
  const p=probe({platform,native:true,renderer:'ANGLE (Apple, Metal)'});
  assert.equal(p.error,undefined);assert.equal(p.acquired,1);assert.equal(p.released,1);
  assert.ok(p.launches[0].args.includes('--cifix96-native-slot'));
  assert.doesNotMatch(p.launches[0].args.join(' '),/swiftshader/i);
  assert.deepEqual(p.draws.map(({profile,packed})=>({profile,packed})),cases);
  assert.equal(p.diagnostics.length,4);assert.ok(p.diagnostics.every(message=>/native.*Metal/.test(message)));
  closed(p,4);
});

for(const renderer of ['ANGLE (Google, SwiftShader driver)','llvmpipe (LLVM)','software rasterizer',''])test(`CIFIX96 native rejects ${renderer||'missing identity'} without fallback`,()=>{
  const p=probe({native:true,renderer});
  assert.match(p.error||'',/native GPU required|renderer identity required/i);
  assert.equal(p.acquired,1);assert.equal(p.released,1);closed(p,1);
});

for(const renderer of ['ANGLE (Apple, Metal)',''])test(`CIFIX96 CI rejects ${renderer||'missing identity'} instead of mislabelling software evidence`,()=>{
  const p=probe({renderer});
  assert.match(p.error||'',/SwiftShader required|renderer identity required/i);
  assert.equal(p.acquired,0);assert.equal(p.released,0);closed(p,1);
});

for(const native of [false,true])test(`CIFIX96 ${native?'native':'CI'} launch failure closes the listener and releases only its own lease`,()=>{
  const p=probe({native,launchError:true});
  assert.equal(p.error,'controlled launch failure');assert.equal(p.launches.length,1);
  assert.equal(p.acquired,Number(native));assert.equal(p.released,Number(native));
  assert.equal(p.closed,0);assert.equal(p.contextsClosed,0);
  assert.equal(p.listenerClosed,true,'launch failure closes the owned port0 listener');
});

for(const [defect,message] of [['gl',/GL_INVALID_OPERATION/],['canopy',/real leaf cards must rasterize/],['restore',/same real canopy coverage/],['lod',/LOD transition draws remain valid/]])test(`CIFIX96 CI still rejects ${defect} regression`,()=>{
  const p=probe({defect});
  assert.match(p.error||'',message,'software CI must execute the original draw assertions');
  assert.equal(p.acquired,0);closed(p,1);
});
