import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {probeChecks as gbfxaChecks} from '../gbfxa/probe_checks.mjs';

export function combinedChecks(value={}){
  const library=value.library??{},patch=value.patch??{},exposure=value.exposure??{},solar=value.solar??{};
  return [
    {id:'singleLibrary',pass:library.promiseSame===true&&library.instanceSame===true&&library.kitsSame===true&&library.sceneMaterials>0&&Array.isArray(library.mismatches)&&library.mismatches.length===0,evidence:library},
    {id:'patch',pass:patch.materials>0&&patch.idempotent===true&&Number.isInteger(patch.countBefore)&&patch.countBefore===patch.countAfter&&Array.isArray(patch.ids)&&new Set(patch.ids).size===patch.ids.length,evidence:patch},
    {id:'exposure',pass:exposure.lut?.identity===false&&!!exposure.lut.selection&&exposure.sky?.exposureMul===1&&Number.isFinite(exposure.lutEvBias)&&Math.abs(exposure.lutEvBias-exposure.sky.evBias)<1e-9&&exposure.source?.lutApplications===1&&exposure.source?.skyUnityAssignments===1&&exposure.source?.skyApplications===0,evidence:exposure},
    {id:'solar',pass:[['C4',1.7],['C8',4.9]].every(([id,target])=>solar[id]?.date==='2026-06-20'&&Number.isFinite(solar[id].elevation)&&Math.abs(solar[id].elevation-target)<=.3),evidence:solar}
  ];
}

export async function probeChecks({page,profile}){
  // Keep the frozen GBFXa journal window and its result exactly as supplied.
  const base=await gbfxaChecks({page,profile});
  let evidence;
  try{evidence=await page.evaluate(async()=>{
    const h=globalThis.__hp,profile=h.gfx.profile.id??h.gfx.profile;
    const shared=await import('/js/gfx/materials/shared.js'),kits=await import('/js/gfx/kits/runtime.js');
    const a=shared.sharedMaterialLibrary({renderer:h.renderer,profile}),b=shared.sharedMaterialLibrary({renderer:h.renderer,profile});
    const [lib,again,kit]=await Promise.all([a,b,kits.kitsLibrary()]);
    const sceneMaterials=new Set();h.scene.traverse(o=>{for(const m of [o.material].flat())if(m?.userData?.gfx&&!m.userData.nx54)sceneMaterials.add(m);});
    const mismatches=[];for(const m of sceneMaterials){const x=m.userData.gfx;try{if(lib.material(x.poolKey,x.kind)!==m)mismatches.push({name:m.name,pool:x.poolKey,kind:x.kind});}catch(error){mismatches.push({name:m.name,error:String(error)});}}
    const library={promiseSame:a===b,instanceSame:lib===again,kitsSame:kit===lib,sceneMaterials:sceneMaterials.size,mismatches,info:lib.info()};
    const actor=await import('/js/gfx/actors/look.js'),actors=new Set();
    h.scene.traverse(o=>{for(const m of [o.material].flat())if(m&&actor.isActorMaterial(m))actors.add(m);});
    const countBefore=h.gfx.actors?.patched,look=actor.actorLook();let idempotent=!!look;
    for(const m of actors){const hook=m.onBeforeCompile,key=m.customProgramCacheKey();if(look?.applyKit(m)!==m||m.onBeforeCompile!==hook||m.customProgramCacheKey()!==key)idempotent=false;}
    const patch={materials:actors.size,idempotent,countBefore,countAfter:h.gfx.actors?.patched,ids:h.gfx.actors?.patches,xb4:h.gfx.xb4?.info().materialPatches};
    const tod=await import('/js/gfx/sky/tod.js'),{LUT_DATA}=await import('/js/gfx/lut_data.js'),lut=h.gfx.lut.describe();
    const selection=lut.selection,first=LUT_DATA.keys.find(x=>x.id===selection?.a),last=LUT_DATA.keys.find(x=>x.id===selection?.b);
    const exposure={lut,sky:selection?tod.lightAt(selection):null,lutEvBias:first&&last?first.grade.evBias+(last.grade.evBias-first.grade.evBias)*selection.t:null,rendererExposure:h.renderer.toneMappingExposure,pipeline:h.gfx.pipeline.describe()};
    const response=await fetch('/tools/qa/gfx/golden_scenes.json');if(!response.ok)throw Error('Golden scenes unavailable');
    const scenes=await response.json(),solar={};
    for(const id of ['C4','C8']){const condition=scenes.scenes.find(x=>x.id===id).conditions.variant,[hours,minutes]=condition.hour.split(':').map(Number),date=new Date(condition.date+'T00:00:00Z'),doy=(date-Date.UTC(date.getUTCFullYear(),0,0))/86400000;solar[id]={...condition,doy,elevation:tod.elevationAt(hours+minutes/60,doy)};}
    return {library,patch,exposure,solar,streetAtDriveEnd:h.gfx.street?.stats?.()??null,resources:h.gfx.street?.frameStats?.()?.resources??null,at:performance.now(),renderer:h.gpu};
  });}catch(error){evidence={error:String(error.stack??error)};}
  const lutSource=fs.readFileSync(new URL('../../../js/gfx/lut.js',import.meta.url),'utf8'),skySource=fs.readFileSync(new URL('../../../js/gfx/sky/tod.js',import.meta.url),'utf8');
  if(evidence.exposure)evidence.exposure.source={
    lutApplications:(lutSource.match(/Math\.pow\(2,g\.evBias\)/g)??[]).length,
    skyUnityAssignments:(skySource.match(/result\.exposureMul=1\s*;/g)??[]).length,
    skyApplications:(skySource.match(/result\.exposureMul\s*=\s*(?!1\s*;)/g)??[]).length,
    lutSha256:createHash('sha256').update(lutSource).digest('hex'),skySha256:createHash('sha256').update(skySource).digest('hex')
  };
  return {...base,checks:[...base.checks,...combinedChecks(evidence)],liveEvidence:evidence};
}
