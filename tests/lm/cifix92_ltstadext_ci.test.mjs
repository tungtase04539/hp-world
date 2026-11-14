await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const subject=new URL('../../tools/qa/ltstadext/run.mjs',import.meta.url).href;

// Execute the actual audit orchestration with only its browser/lease boundary
// replaced. Linux launch policy is testable on a Mac without using another GPU.
function probe(operation,platform,renderer,options={}) {
  const code=`
    import {registerHooks} from 'node:module';
    const record={launches:[],acquired:0,released:0,closed:0};
    globalThis.__cifix92=record;
    const renderer=${JSON.stringify(renderer)},operation=${JSON.stringify(operation)};
    const page={on(){},async goto(){},async evaluate(fn,args){return {gpu:renderer,...args};}};
    const browser={async newPage(){return page;},async newContext(){return {async newPage(){return page;}};},async close(){record.closed++;}};
    globalThis.__cifix92Chromium={executablePath(){return '/cifix92/chromium';},async launch(options){record.launches.push(options);return browser;}};
    registerHooks({
      resolve(specifier,context,next){
        if(context.parentURL===${JSON.stringify(subject)}&&specifier==='../gpulock.mjs')return {url:'cifix92:lease',shortCircuit:true};
        if(context.parentURL===${JSON.stringify(subject)}&&specifier==='../pw.mjs')return {url:'cifix92:pw',shortCircuit:true};
        if(specifier==='cifix92:chromium')return {url:specifier,shortCircuit:true};
        return next(specifier,context);
      },
      load(url,context,next){
        const mocks={
          'cifix92:lease':"export async function acquireGpu(){globalThis.__cifix92.acquired++;return ()=>{globalThis.__cifix92.released++;};} export function gpuChromeArgs(){return ['--hpw-cifix92-slot'];}",
          'cifix92:pw':"export const PW_URL='cifix92:chromium';",
          'cifix92:chromium':"export const chromium=globalThis.__cifix92Chromium;"
        };
        if(url in mocks)return {format:'module',source:mocks[url],shortCircuit:true};
        return next(url,context);
      }
    });
    Object.defineProperty(process,'platform',{value:${JSON.stringify(platform)}});
    delete process.env.CHROME_PATH;
    const audit=await import(${JSON.stringify(subject)});
    try{record.result=await audit[operation+'Audit'](${JSON.stringify(ROOT)},${JSON.stringify(options)});}
    catch(error){record.error=error.message;}
    console.log('CIFIX92_PROBE '+JSON.stringify(record));
  `;
  const run=spawnSync(process.execPath,['--input-type=module','-e',code],{
    cwd:ROOT,encoding:'utf8',timeout:15000,maxBuffer:1<<20,
  });
  assert.equal(run.status,0,run.stdout+'\n'+run.stderr);
  const line=run.stdout.split('\n').find(line=>line.startsWith('CIFIX92_PROBE '));
  assert.ok(line,'audit probe must complete');
  return JSON.parse(line.slice('CIFIX92_PROBE '.length));
}

for(const operation of ['raster','worker']) {
  for(const platform of ['linux','darwin'])test(`CIFIX92 ${operation}: ${platform} CI uses a real browser with SwiftShader, never Metal`,()=>{
    const p=probe(operation,platform,'ANGLE (Google, Vulkan SwiftShader Device, SwiftShader driver)');
    assert.equal(p.launches.length,1);
    const launch=p.launches[0];
    assert.doesNotMatch(launch.args.join(' '),/--use-angle=(?:metal|d3d11)/,'functional CI must not request a platform-specific GPU');
    assert.ok(launch.args.includes('--use-angle=swiftshader'));
    assert.ok(launch.args.includes('--enable-unsafe-swiftshader'));
    assert.equal(launch.headless,true);
    assert.equal(launch.executablePath,'/cifix92/chromium');
    assert.equal(p.error,undefined);
    assert.equal(p.acquired,0,'functional software rendering does not reserve a hardware GPU');
    assert.equal(p.released,0);assert.equal(p.closed,1);
    const rows=operation==='raster'?[p.result]:p.result;
    assert.equal(rows.length,operation==='raster'?1:4);
    for(const row of rows){assert.equal(row.backend,'swiftshader');assert.match(row.gpu,/SwiftShader/);}
  });

  test(`CIFIX92 ${operation}: explicit Darwin audit keeps native Metal and releases its GPU lease`,()=>{
    const p=probe(operation,'darwin','ANGLE (Apple, Apple M5 Ultra, Metal)',{native:true});
    assert.equal(p.error,undefined);
    assert.equal(p.launches[0].executablePath,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    assert.ok(p.launches[0].args.includes('--use-angle=metal'));
    assert.ok(p.launches[0].args.includes('--hpw-cifix92-slot'));
    assert.doesNotMatch(p.launches[0].args.join(' '),/swiftshader/i);
    assert.equal(p.acquired,1);assert.equal(p.released,1);assert.equal(p.closed,1);
    for(const row of operation==='raster'?[p.result]:p.result)assert.equal(row.gpu,'ANGLE (Apple, Apple M5 Ultra, Metal)');
  });

  test(`CIFIX92 ${operation}: explicit Linux native audit accepts hardware without an Apple vendor pin`,()=>{
    const p=probe(operation,'linux','ANGLE (Intel, Mesa Intel UHD Graphics)',{native:true});
    assert.equal(p.error,undefined);
    assert.doesNotMatch(p.launches[0].args.join(' '),/--use-angle=(?:metal|d3d11|swiftshader)/);
    assert.equal(p.acquired,1);assert.equal(p.released,1);assert.equal(p.closed,1);
    for(const row of operation==='raster'?[p.result]:p.result)assert.equal(row.gpu,'ANGLE (Intel, Mesa Intel UHD Graphics)');
  });

  for(const renderer of ['ANGLE (Google, SwiftShader driver)',''])test(`CIFIX92 ${operation}: native audit rejects ${renderer?'software':'missing renderer'} without fallback`,()=>{
    const p=probe(operation,'darwin',renderer,{native:true});
    assert.match(p.error||'',/GPU|renderer|Metal/i);
    assert.equal(p.launches.length,1,'no silent software relaunch');
    assert.equal(p.acquired,1);assert.equal(p.released,1);assert.equal(p.closed,1);
  });
}

for(const tier of [1,3])test(`CIFIX92 T${tier}: default publication verifies stadium terraces alongside other landmarks`,()=>{
  const run=spawnSync(process.execPath,['tests/fixtures/ltstada/hook_probe.mjs','default'],{
    cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:12<<20,
  });
  assert.equal(run.status,0,run.stdout+'\n'+run.stderr);
  const line=run.stdout.split('\n').find(line=>line.startsWith('LTSTADA_PLAN '));
  assert.ok(line);
  const result=JSON.parse(line.slice('LTSTADA_PLAN '.length));
  assert.deepEqual(result.plan.terraces.map(t=>t.id),['W','E','NW','SE']);
  assert.equal(result.standMasses,4);
});
