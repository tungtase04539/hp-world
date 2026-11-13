import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {arg,openBox,setupView,measure,viewsFor} from './gfx/diet_lib.mjs';

const fixedViews=['cam_spawn','pano_001_h270','pano_014_h180','cam_high_lake','cam_street_low','game_6'];
const union=report=>new Set(report.rows.flatMap(row=>row.programCacheKeys));
const streetMaterial=/^g15\.street\.(concrete|metal|soft)$/;
const rowKey=row=>JSON.stringify([row.subsystem,row.prefix,row.materialName??'']);
export const isStreetSurfaceRow=row=>row.subsystem==='street'&&streetMaterial.test(row.materialName??'');
export const isStreamingNoiseRow=row=>!isStreetSurfaceRow(row)&&(
  ['npc','traffic'].includes(row.subsystem)||/^v2transit-bus/.test(row.prefix??'')||row.prefix==='real_shop_signs_streamed');
function comparable(before,after){
  if(before.tier!==after.tier)throw Error('Cannot compare different tiers');
  if(!before.gpu||before.gpu!==after.gpu)throw Error('Cannot compare different GPUs');
  const views=before.rows.map(r=>r.view.id);
  if(!views.length||new Set(views).size!==views.length||JSON.stringify(views)!==JSON.stringify(after.rows.map(r=>r.view.id)))throw Error('Cannot compare different views');
}
function attributedRows(row){
  if(!Array.isArray(row.attribution))throw Error('Missing draw attribution');
  const rows=new Map();
  for(const item of row.attribution){
    if(!Number.isFinite(item.calls)||!Number.isFinite(item.tris))throw Error('Invalid draw attribution');
    const key=rowKey(item),sum=rows.get(key)??{key,subsystem:item.subsystem,prefix:item.prefix,materialName:item.materialName??'',calls:0,triangles:0};
    sum.calls+=item.calls;sum.triangles+=item.tris;rows.set(key,sum);
  }
  return rows;
}
export function attributionDeltas(before,after){
  comparable(before,after);
  return {tier:before.tier,gpu:before.gpu,rows:before.rows.map((row,i)=>{
    const a=attributedRows(row),b=attributedRows(after.rows[i]);
    return {view:row.view.id,deltas:[...new Set([...a.keys(),...b.keys()])].sort().map(key=>{
      const x=a.get(key),y=b.get(key);
      return {...(x??y),before:{calls:x?.calls??0,triangles:x?.triangles??0},after:{calls:y?.calls??0,triangles:y?.triangles??0},
        calls:(y?.calls??0)-(x?.calls??0),triangles:(y?.triangles??0)-(x?.triangles??0)};
    })};
  })};
}
// Four independent boots yield three adjacent BASE-vs-BASE comparisons. A
// streaming row's bound never becomes an allowance for an unrelated G15 row.
export function buildRowEnvelope(baselines){
  if(baselines.length<4)throw Error('Need at least three BASE-vs-BASE repeats (four boots)');
  if(baselines.some(r=>!r.startedAt||!r.root)||new Set(baselines.map(r=>r.startedAt)).size!==baselines.length)throw Error('Need independent baseline boots');
  const first=baselines[0],rows=new Map();
  for(const report of baselines){
    comparable(first,report);
    if(report.root!==first.root||report.variant!==first.variant)throw Error('Envelope requires the same BASE source and variant');
  }
  for(let i=1;i<baselines.length;i++)for(const row of attributionDeltas(baselines[i-1],baselines[i]).rows){
    const bounds=rows.get(row.view)??new Map();rows.set(row.view,bounds);
    for(const delta of row.deltas){
      const bound=bounds.get(delta.key)??{key:delta.key,subsystem:delta.subsystem,prefix:delta.prefix,materialName:delta.materialName,calls:0,triangles:0};
      bound.calls=Math.max(bound.calls,Math.abs(delta.calls));bound.triangles=Math.max(bound.triangles,Math.abs(delta.triangles));bounds.set(delta.key,bound);
    }
  }
  return {tier:first.tier,gpu:first.gpu,comparisons:baselines.length-1,boots:baselines.map(r=>r.startedAt),
    rows:[...rows].map(([view,bounds])=>({view,bounds:[...bounds.values()]}))};
}
export function checkStreetRows(before,after,envelope){
  const comparison=attributionDeltas(before,after);
  if(envelope.tier!==comparison.tier||envelope.gpu!==comparison.gpu||envelope.comparisons<3)throw Error('Invalid baseline envelope');
  if(JSON.stringify(envelope.rows.map(r=>r.view))!==JSON.stringify(comparison.rows.map(r=>r.view)))throw Error('Envelope views differ');
  const materials=new Set();
  const rows=comparison.rows.map((row,i)=>{
    const bounds=new Map(envelope.rows[i].bounds.map(b=>[b.key,b]));
    const street=row.deltas.filter(isStreetSurfaceRow).map(delta=>{
      materials.add(delta.materialName);
      const bound=bounds.get(delta.key)??{calls:0,triangles:0};
      return {...delta,bound,pass:Math.abs(delta.calls)<=bound.calls&&Math.abs(delta.triangles)<=bound.triangles};
    });
    return {view:row.view,street,streaming:row.deltas.filter(isStreamingNoiseRow),
      other:row.deltas.filter(d=>!isStreetSurfaceRow(d)&&!isStreamingNoiseRow(d)),pass:street.every(d=>d.pass)};
  });
  const coverage=['concrete','metal','soft'].every(name=>materials.has('g15.street.'+name));
  return {tier:comparison.tier,gpu:comparison.gpu,coverage,pass:coverage&&rows.every(r=>r.pass),rows};
}
export function keyDifferences(before,after){
  comparable(before,after);
  const a=union(before),b=union(after);
  return {tier:before.tier,gpu:before.gpu,before:a.size,after:b.size,
    removed:[...a].filter(key=>!b.has(key)).sort(),added:[...b].filter(key=>!a.has(key)).sort()};
}
function cachedSource(key,owners){
  const names=owners.map(o=>o.program?.name??'').join(' ');
  if(/g15-surface-/.test(key))return 'js/v2/world_meshes.js (cached/unowned)';
  if(/g5f_bus|g5f_ferry/.test(key+' '+names))return 'js/v2/vehicle_kit_transit.js (cached/unowned)';
  if(/npc4_dither/.test(key))return 'js/npc4.js (cached/unowned)';
  return 'unowned / '+(names||'unnamed');
}
export function diffPrograms(on,off){
  if(on.tier!==off.tier)throw Error('Cannot compare different tiers');
  if(JSON.stringify(on.rows.map(r=>r.view.id))!==JSON.stringify(off.rows.map(r=>r.view.id)))throw Error('Cannot compare different views');
  const offKeys=union(off),keys=[...union(on)].filter(key=>!offKeys.has(key)).sort();
  const groups=new Map(),table=[];
  for(const cacheKey of keys){
    const owners=new Map();
    for(const row of on.rows)for(const owner of row.programAttribution?.[cacheKey]??[])owners.set(JSON.stringify(owner),owner);
    const entries=[...owners.values()],sources=[...new Set(entries.map(o=>o.source))].sort();
    const source=sources.filter(s=>s!=='unowned').join(' + ')||cachedSource(cacheKey,entries);
    const group=groups.get(source)??{source,count:0,cacheKeys:[]};group.count++;group.cacheKeys.push(cacheKey);groups.set(source,group);
    table.push({cacheKey,source,owners:entries});
  }
  const programs=Math.max(...on.rows.map(r=>r.programs)),programsBase=Math.max(...off.rows.map(r=>r.programs));
  return {tier:on.tier,gpu:on.gpu,programs,programsBase,programsOverBase:Math.max(0,programs-programsBase),
    v2OnlyCount:keys.length,groups:[...groups.values()].sort((a,b)=>b.count-a.count||a.source.localeCompare(b.source)),table};
}

// Called after measure's real render. currentProgram identifies the program
// actually selected by Three, rather than inferring ownership from a key suffix.
export async function attributePrograms(pg){
  return pg.evaluate(async()=>{
    const {classifier}=await import('/tools/qa/gfx/diet_classify.mjs');
    const h=window.__hp,r=h.renderer,gl=r.getContext(),classify=classifier(h),owners=new Map();
    const sourceFor=(m,o)=>{
      const key=m.customProgramCacheKey?.()??'',name=m.name??'',mesh=o.name??'';
      if(/^g15\.street\./.test(name)||/^g15-surface-/.test(key))return 'js/v2/world_meshes.js';
      if(/v2transit-bus|v2transit-ferry/.test(mesh))return 'js/v2/transit_meshes.js + js/v2/vehicle_kit_transit.js';
      if(/v2.*candle|candle.*v2/.test(mesh+' '+name))return 'js/v2/candle_decor.js';
      if(/traffic-helmet/.test(mesh))return 'js/traffic.js';
      if(/char1|npc4_/.test(mesh))return 'js/npc4.js';
      return classify(o)+' / '+(name||mesh||m.type);
    };
    h.scene.traverseVisible(o=>{
      if(!o.isMesh)return;
      for(const m of [o.material].flat().filter(Boolean)){
        const p=r.properties.get(m).currentProgram;if(!p)continue;
        const row={program:{name:p.name},material:{type:m.type,name:m.name},customProgramCacheKey:m.customProgramCacheKey?.()??null,
          mesh:o.name,subsystem:classify(o),source:sourceFor(m,o)};
        const rows=owners.get(p.cacheKey)??new Map();rows.set(JSON.stringify(row),row);owners.set(p.cacheKey,rows);
      }
    });
    const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');
    const programs=[];
    for(const p of r.info.programs){
      const vertex=gl.getShaderSource(p.vertexShader)??'',fragment=gl.getShaderSource(p.fragmentShader)??'';
      // SHADER_NAME is unused diagnostic text emitted by Three from material.name.
      // Preserve the raw hash as well as the shader hash without that debug label.
      const normalized=s=>s.replace(/^#define SHADER_NAME .*$/gm,'#define SHADER_NAME MATERIAL');
      programs.push({cacheKey:p.cacheKey,name:p.name,vertexHash:await hash(vertex),fragmentHash:await hash(fragment),
        shaderHash:await hash(normalized(vertex)+'\n---fragment---\n'+normalized(fragment))});
      if(!owners.has(p.cacheKey))owners.set(p.cacheKey,new Map([['unowned',{program:{name:p.name},material:null,mesh:null,subsystem:'unowned',source:'unowned'}]]));
    }
    return {programAttribution:Object.fromEntries([...owners].map(([key,rows])=>[key,[...rows.values()]])),compiledPrograms:programs};
  });
}

export async function enterGameplay(pg){
  // The picker can require the returning-player confirmation; ch0 opens only
  // for a new save. Drive those existing controls and wait for the DOM to settle.
  await pg.waitForFunction(()=>{
    const click=selector=>{const button=document.querySelector(selector);if(button&&!button.disabled){button.click();return true;}return false;};
    if(document.querySelector('[data-origin-focus="accept"]'))click('[data-origin-focus="accept"]');
    else if(document.querySelector('[data-origin-focus="continue"]'))click('[data-origin-focus="continue"]');
    else if(document.querySelector('[data-origin-focus="start"]'))click('[data-origin-focus="start"]');
    for(const selector of ['#v2-story-scene','#story3-panel']){
      const story=document.querySelector(selector);
      if(story&&!story.hidden)[...story.querySelectorAll('button')].find(b=>/^(Đóng|Close)$/.test(b.textContent.trim()))?.click();
    }
    const ctx=window.__v2fix2Context;
    if(!document.querySelector('.v2-origin-layer'))for(let i=0;i<8&&ctx.ui?.closeTopModal?.();i++){}
    const covered=!!document.querySelector('.v2-origin-layer')||!!document.querySelector('#v2-story-scene:not([hidden]),#story3-panel:not([hidden])')||ctx.ui?.isAnyModalOpen?.();
    const pending=ctx.v2?.getV2Enabled?.()===true&&!ctx.v2Origin?.state?.()?.origin;
    if(covered||pending){window.__v2fix2ClearAt=null;return false;}
    window.__v2fix2ClearAt??=performance.now();
    return performance.now()-window.__v2fix2ClearAt>=2000;
  },{},{timeout:60000,polling:100});
}

// Render the actual G15 materials alone with the existing camera, lights, fog
// and environment. Layers exclude streaming actors/signs; all state is restored.
// Run this after the complete census so the diagnostic pass cannot affect it.
export async function captureStreetSurfaces(pg){
  return pg.evaluate(()=>{
    const h=window.__hp,r=h.renderer,s=h.scene,c=h._aerialCam||h.camera;
    const masks=[],shadow=r.shadowMap.enabled,target=r.getRenderTarget(),cameraMask=c.layers.mask;
    const scissor=r.getScissor(new h.THREE.Vector4()),test=r.getScissorTest(),viewport=r.getViewport(new h.THREE.Vector4());
    let meshes=0;
    try{
      s.traverse(o=>{
        if(!(o.isLight||o.isMesh||o.isLine||o.isPoints||o.isSprite))return;
        masks.push([o,o.layers.mask]);
        const selected=o.isMesh&&!Array.isArray(o.material)&&/^g15\.street\.(concrete|metal|soft)$/.test(o.material?.name??'');
        o.layers.set(o.isLight||selected?31:0);if(selected)meshes++;
      });
      c.layers.set(31);r.shadowMap.enabled=false;r.setRenderTarget(null);r.setScissorTest(false);
      r.setViewport(0,0,r.domElement.width,r.domElement.height);r.render(s,c);
      return {png:r.domElement.toDataURL('image/png').split(',')[1],meshes,calls:r.info.render.calls,triangles:r.info.render.triangles,
        method:'isolated actual G15 concrete/metal/soft; original camera/lights/fog/environment; no shadow or post pass'};
    }finally{
      for(const [o,mask]of masks)o.layers.mask=mask;
      c.layers.mask=cameraMask;r.shadowMap.enabled=shadow;r.setRenderTarget(target);r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(test);
    }
  });
}

export async function capture({root,tier,variant,out,views=fixedViews,streetOnly=false}){
  if(![0,1,2,3].includes(tier)||!['default','on','off'].includes(variant))throw Error('Expected --tier 0..3 --variant default|on|off');
  root=path.resolve(root);out=path.resolve(out);
  const available=new Map(viewsFor(root,'std').map(v=>[v.id,v]));
  const requested=views.map(view=>typeof view==='string'?available.get(view):view);
  if(!requested.length||requested.some(view=>!view?.id)||new Set(requested.map(view=>view.id)).size!==requested.length)throw Error('Unknown or duplicate view');
  const report={schema:'v2fix2/programs/1',root,requestedTier:tier,variant,startedAt:new Date().toISOString(),
    rows:[],errors:[],consoleErrors:[],failedRequests:[],buildLog:[],completed:false,
    note:'SwiftShader CPU shader census and image comparison; boot ms is not a GPU performance claim.'};
  fs.mkdirSync(path.dirname(out),{recursive:true});
  const shotDir=out.replace(/\.json$/,'')+'_shots';fs.mkdirSync(shotDir,{recursive:true});
  const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  let game;
  try{
    game=await openBox({root,tier,extra:variant==='default'?'':`&v2=${variant==='on'?1:0}`,viewport:{width:1280,height:720},report,save});
    const pg=game.pg;
    // Observe the host through its existing frame hook; do not rewrite sources
    // or hide the origin/story flow, which otherwise covers the gameplay PNGs.
    await pg.evaluate(async()=>{
      const {on}=await import('/js/gamehooks.js');
      const release=on('frame',(_dt,_time,ctx)=>{window.__v2fix2Context=ctx;});
      try{window.__dietQA.step();}finally{release();}
      const ctx=window.__v2fix2Context;
      if(!ctx)throw Error('V2FIX2 host context unavailable');
      const registry=await import('/js/v2/registry.js');
      if(registry.getV2Enabled())await registry.whenV2Ready(ctx);
    });
    await enterGameplay(pg);
    await pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.closePhone();});
    report.state=await pg.evaluate(async()=>{
      const ctx=window.__v2fix2Context,registry=await import('/js/v2/registry.js'),phone=await import('/js/phone/registry.js');
      const features=['fleet','home','jobs4','needs','npc','origin','passive','shop4','so','wallet','world'].filter(id=>registry.solo(id));
      return {getV2Enabled:registry.getV2Enabled(),features,phoneApps:phone.visiblePhoneApps().map(a=>a.id).sort(),
        materials:ctx.i1Materials?.snapshot?.()??null,originOverlay:!!document.querySelector('.v2-origin-layer'),
        storyOverlay:!!document.querySelector('#v2-story-scene:not([hidden]),#story3-panel:not([hidden])')};
    });
    if(report.state.originOverlay||report.state.storyOverlay)throw Error('Gameplay covered by origin/story overlay');
    for(const view of requested){
      const id=view.id;report.phase=id;save();
      await setupView(pg,view);
      const row={view,...await measure(pg,true),...await attributePrograms(pg)};
      row.overlay=await pg.evaluate(()=>!!document.querySelector('.v2-origin-layer,#v2-story-scene:not([hidden]),#story3-panel:not([hidden])')||window.__v2fix2Context.ui.isAnyModalOpen());
      if(row.overlay)throw Error('Gameplay covered in '+id);
      row.shot=path.join(shotDir,id+'.png');await pg.screenshot({path:row.shot,timeout:180000});
      report.rows.push(row);save();console.log(`V2FIX2 T${tier} ${variant} ${id} programs=${row.programs} calls=${row.calls} triangles=${row.triangles}`);
    }
    if(streetOnly)for(const row of report.rows){
      report.phase='G15 '+row.view.id;save();await setupView(pg,row.view);
      const {png,...counts}=await captureStreetSurfaces(pg);
      row.g15={...counts,shot:path.join(shotDir,row.view.id+'_g15.png')};
      fs.writeFileSync(row.g15.shot,Buffer.from(png,'base64'));save();
    }
    report.completed=true;
  }catch(error){
    report.fatal=String(error.stack??error);
    if(game)try{report.failureUi=await game.pg.evaluate(()=>({origin:window.__v2fix2Context?.v2Origin?.state?.(),
      originLayer:!!document.querySelector('.v2-origin-layer'),story:document.querySelector('#v2-story-scene')?.outerHTML.slice(0,2500),
      buttons:[...document.querySelectorAll('[data-origin-focus]')].map(b=>({focus:b.dataset.originFocus,disabled:b.disabled,text:b.textContent}))}));}catch{}
    throw error;
  }
  finally{if(game)await game.close();report.phase='done';report.finishedAt=new Date().toISOString();save();}
  return report;
}

async function main(){
  const argv=process.argv.slice(2);
  if(argv.includes('--diff')){
    const i=argv.indexOf('--diff'),files=argv.slice(i+1,i+3);
    if(files.length!==2)throw Error('Usage: --diff on.json off.json');
    console.log(JSON.stringify(diffPrograms(...files.map(f=>JSON.parse(fs.readFileSync(f)))),null,2));return;
  }
  const out=arg('out',null);if(!out)throw Error('Usage: --root <tree> --tier N --variant default|on|off --out F.json [--views ids]');
  const report=await capture({root:arg('root',process.cwd()),tier:Number(arg('tier','3')),variant:arg('variant','on'),out,
    views:arg('views-file',null)?JSON.parse(fs.readFileSync(arg('views-file'))):arg('views',fixedViews.join(',')).split(','),streetOnly:argv.includes('--street-only')});
  if(report.errors.length)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  await main();
  // Browser and HTTP server are explicitly awaited by capture.finally. Flush
  // CLI output before exiting even if the host's Node preload retains a handle.
  process.stdout.write('',()=>process.exit(process.exitCode??0));
}
