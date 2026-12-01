await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');

const root=fileURLToPath(new URL('../',import.meta.url));
const subject=new URL('./fixtures/gfx2fixb/native.mjs',import.meta.url).href;
const lease=new URL('../tools/qa/gpulock.mjs',import.meta.url).href;
const pw=new URL('../tools/qa/pw.mjs',import.meta.url).href;

// Run the real listener/browser orchestration, replacing only the GPU/browser
// boundary. The Linux launch contract is observable on this Mac without a GPU.
function probe({platform='linux',renderer='ANGLE (Google, SwiftShader driver)',native=false,omitNative=false,visit=false,launchError=false}={}) {
  const source=`
    import {registerHooks} from 'node:module';
    const record={launches:[],acquired:0,released:0,closed:0,runs:0,visited:0};
    globalThis.__cifix95=record;
    const identity={renderer:${JSON.stringify(renderer)},floatColor:true};
    const page={on(){},async goto(url){
      const response=await fetch(url);record.pageStatus=response.status;
      record.pageHtml=await response.text();record.origin=new URL(url).origin;
    },async waitForFunction(){},async evaluate(fn){
      if(fn.toString().includes('identity'))return identity;
      record.runs++;return {sentinel:'real shader entry requested'};
    }};
    const browser={version(){return 'cifix95 chromium';},async newContext(options){record.context=options;return {
      async newPage(){return page;},async route(pattern){record.route=pattern;}
    };},async close(){record.closed++;}};
    globalThis.__cifix95Chromium={executablePath(){return '/cifix95/chromium';},async launch(options){
      record.launches.push(options);
      if(${launchError})throw Error('controlled launch failure');return browser;
    }};
    registerHooks({resolve(specifier,context,next){
      if(specifier===${JSON.stringify(lease)})return {url:'cifix95:lease',shortCircuit:true};
      if(specifier===${JSON.stringify(pw)})return {url:'cifix95:pw',shortCircuit:true};
      if(specifier==='cifix95:chromium')return {url:specifier,shortCircuit:true};
      return next(specifier,context);
    },load(url,context,next){
      const modules={
        'cifix95:lease':"export async function acquireGpu(){globalThis.__cifix95.acquired++;return ()=>{globalThis.__cifix95.released++;};} export function gpuChromeArgs(){return ['--hpw-cifix95-slot'];}",
        'cifix95:pw':"export const PW_URL='cifix95:chromium';",
        'cifix95:chromium':"export const chromium=globalThis.__cifix95Chromium;"
      };
      if(url in modules)return {format:'module',source:modules[url],shortCircuit:true};
      return next(url,context);
    }});
    Object.defineProperty(process,'platform',{value:${JSON.stringify(platform)}});
    delete process.env.CHROME_PATH;
    const {nativeProbe}=await import(${JSON.stringify(subject)});
    const options=${omitNative?'{}':`{native:${native}}`};
    if(${visit})options.visit=async({identity})=>{record.visited++;return {visitedRenderer:identity.renderer};};
    try{record.result=await nativeProbe(options);}catch(error){record.error=error.message;}
    if(record.origin){try{await fetch(record.origin);record.listenerClosed=false;}catch{record.listenerClosed=true;}}
    console.log('CIFIX95_PROBE '+JSON.stringify(record));
  `;
  const run=spawnSync(process.execPath,['--input-type=module','-e',source],{
    cwd:root,encoding:'utf8',timeout:15000,maxBuffer:1<<20,
  });
  assert.equal(run.status,0,run.stdout+'\n'+run.stderr);
  const line=run.stdout.split('\n').find(line=>line.startsWith('CIFIX95_PROBE '));
  assert.ok(line,'probe completes without a skip or hanging listener');
  return JSON.parse(line.slice('CIFIX95_PROBE '.length));
}

for(const platform of ['linux','darwin'])test(`CIFIX95 ${platform}: functional CI executes production GLSL on explicit SwiftShader`,()=>{
  const p=probe({platform});
  assert.equal(p.error,undefined);
  assert.equal(p.launches.length,1);
  const launch=p.launches[0];
  assert.ok(launch.args.includes('--use-angle=swiftshader'),'container CI must explicitly select its available WebGL renderer');
  assert.ok(launch.args.includes('--enable-unsafe-swiftshader'));
  assert.doesNotMatch(launch.args.join(' '),/--use-angle=(?:metal|d3d11)|--hpw-cifix95-slot/);
  assert.equal(launch.executablePath,platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium','use the system browser provided by CI without a Playwright download');assert.equal(launch.headless,true);
  assert.equal(p.acquired,0,'CPU shader checks must not wait for a hardware lease');assert.equal(p.released,0);
  assert.equal(p.pageStatus,200);assert.match(p.pageHtml,/src="\.\/probe\.js"/);
  assert.equal(p.context.serviceWorkers,'block');assert.equal(p.route,'**/*');
  assert.equal(p.runs,1,'render the production fixture instead of manufacturing a pass');
  assert.equal(p.result.backend,'swiftshader');assert.equal(p.result.identity.renderer,'ANGLE (Google, SwiftShader driver)');
  assert.deepEqual(p.result.result,{sentinel:'real shader entry requested'});
  assert.equal(p.closed,1);assert.equal(p.listenerClosed,true);
});

test('CIFIX95 default native capture retains the hardware lease, renderer identity and visit callback',()=>{
  const p=probe({omitNative:true,platform:'darwin',renderer:'ANGLE (Apple, Metal)',visit:true});
  assert.equal(p.error,undefined);assert.equal(p.launches.length,1);
  assert.ok(p.launches[0].args.includes('--hpw-cifix95-slot'));
  assert.doesNotMatch(p.launches[0].args.join(' '),/swiftshader/i);
  assert.equal(p.launches[0].executablePath,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  assert.equal(p.acquired,1);assert.equal(p.released,1);assert.equal(p.closed,1);
  assert.equal(p.result.backend,'native');assert.equal(p.result.result.visitedRenderer,'ANGLE (Apple, Metal)');
  assert.equal(p.runs,0);assert.equal(p.visited,1);assert.equal(p.listenerClosed,true);
});

for(const renderer of ['ANGLE (Google, SwiftShader driver)','llvmpipe (LLVM)',''])test(`CIFIX95 native probe rejects ${renderer||'missing identity'} without software fallback`,()=>{
  const p=probe({native:true,renderer});
  assert.match(p.error||'',/GPU|renderer|identity/i);
  assert.equal(p.launches.length,1);assert.equal(p.runs,0);assert.equal(p.visited,0);
  assert.equal(p.acquired,1);assert.equal(p.released,1);assert.equal(p.closed,1);
  assert.equal(p.listenerClosed,true);
});

test('CIFIX95 software probe refuses a hardware renderer instead of mislabelling the backend',()=>{
  const p=probe({renderer:'ANGLE (Apple, Metal)'});
  assert.match(p.error||'',/SwiftShader/i);assert.equal(p.runs,0);
  assert.equal(p.acquired,0);assert.equal(p.closed,1);assert.equal(p.listenerClosed,true);
});

test('CIFIX95 failed native launch releases its lease',()=>{
  const p=probe({native:true,launchError:true});
  assert.equal(p.error,'controlled launch failure');assert.equal(p.launches.length,1);
  assert.equal(p.acquired,1);assert.equal(p.released,1);assert.equal(p.closed,0);assert.equal(p.runs,0);
});
