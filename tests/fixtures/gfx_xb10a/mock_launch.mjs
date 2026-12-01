// Runs the real CLI and its browser callbacks, without importing a browser.
import fs from 'node:fs';
import vm from 'node:vm';
const trace=(kind,value)=>fs.appendFileSync(process.env.XB10_TRACE,JSON.stringify({kind,value})+'\n');
const win={n:60,frameP50:2,frameP95:3,frameP99:4,frameMin:1,cpuFrameP50:1,cpuFrameP95:2,cpuRenderP95:1,gpuP50:null,gpuP95:null,callsP95:{main:10,shadow:2,post:1,other:0,total:13},trisP95:{main:100,shadow:20,post:2,other:0,total:122},programs:4,renderScale:1,renderMP:.23,hostStalls:0};
const bytes={texMiB:1,geoMiB:1,rtMiB:1,gfx2TexMiB:0,unknownTextures:0,pending:false,measuredAt:1};
export async function openGame(options) {
  trace('launch',options);
  class Vector3{constructor(){this.x=0;this.y=0;this.z=0;}set(x,y,z){Object.assign(this,{x,y,z});return this;}toArray(){return [this.x,this.y,this.z];}}
  let target=[0,0,1];
  const pos={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});},fromArray(a){this.set(...a);},toArray(){return [this.x,this.y,this.z];}};
  let date={month:10,day:4},enabled=true;
  const h={tier:1,gpu:'SwiftShader mock',dayNight:{t:.5},gfx:{profile:'T1',budget:{budgetFor(){}},stats:{start(){},bytes:()=>bytes,window:()=>({...win,...bytes}),sample:()=>({id:60}),diagnostics:()=>({sequence:60})}},
    pinQuality:()=>({pinned:true}),camOcclusion:()=>false,teleport(...v){trace('teleport',v);},setTime(v){trace('time',Number.isFinite(v)?v:'NONFINITE');this.dayNight.t=v;},
    aerial(){},aerialOff(){},THREE:{Vector3},player:{group:{visible:true}},camera:{position:pos,fov:62,aspect:1,lookAt(...a){target=a;trace('target',a);},getWorldDirection(v){const d=target.map((n,i)=>n-pos.toArray()[i]),length=Math.hypot(...d);return v.set(...d.map(n=>n/length));},updateProjectionMatrix(){},updateMatrixWorld(){}},
    world:{trees:{getDate:()=>date,setDate(m,d){date={month:m,day:d};}},shopSignAtlas:{stats:{pending:0,required:0,resident:0}}},
    weather:{rendered:{state:'clear',wetness:0},force(s){this.rendered.state=s;trace('weather',s);return true;},update(){wet.value=.25;this.rendered.wetness=.25;return this.rendered;}},
    traffic:{setEnabled(v){enabled=v;trace('traffic',v);},stats:()=>({enabled}),get enabled(){return enabled;}},npc4:{stats:()=>({enabled:true})},renderer:{info:{programs:[]},shadowMap:{needsUpdate:false}},
    hooks:{on(event,fn){if(event==='rendered')queueMicrotask(()=>{for(let i=0;i<65;i++)fn();});return ()=>{};}}};
  const wet={value:0};
  const sandbox={__hp:h,URLSearchParams,location:{search:options.extra||''},document:{querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null},getComputedStyle:()=>({display:'none'}),performance:{now:()=>10000},Date,Math,JSON,Number,Promise,Error,Set,Map,Float32Array,setInterval,clearInterval,setTimeout,clearTimeout,console,
    imports:async spec=>spec.includes('terrain')?{groundHeight:()=>2}:spec.includes('weather')?{WEATHER_WET_U:wet}:spec.includes('bench')?{resolveProfile:(_h,p)=>({profile:p||'T1',profileSource:'qaProfile'})}:spec.includes('budget')?await import('../../../js/gfx/budget.js'):spec.includes('assets')?{assetsBusy:()=>false}:{} };
  sandbox.window=sandbox;const context=vm.createContext(sandbox);
  const pg={waitForFunction:async()=>{},waitForTimeout:async()=>{},setDefaultTimeout(){},
    evaluate:async(fn,arg)=>{const source=fn.toString();if(source.includes('collectWindowInPage'))return {w:{...win,...bytes},bytes,completed:60,elapsedMs:2000,programSources:[],memoryAudit:{compressedArrayTextures:[],unknownTextures:0},profile:'T1',profileSource:'qaProfile',tier:1,gpu:h.gpu};
      const rewritten=source.replace(/import\((['"])(\/js\/[^'"]+)\1\)/g,(_,q,s)=>'imports('+JSON.stringify(s)+')');
      context.__arg=arg;const result=await vm.runInContext('('+rewritten+')(__arg)',context);trace('evaluate',result??null);return result;
    }};
  return {pg,errors:[],hpReadyMs:1,close:async()=>trace('close',null)};
}
