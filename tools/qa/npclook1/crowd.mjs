import * as THREE from '../../../lib/three.module.js';

function section(source,start,end) {
  const a=source.indexOf(start),b=source.indexOf(end,a);
  if (a<0 || b<a) throw Error('NPC4 audit could not locate '+start);
  return source.slice(a,b);
}

// Exercise the same template preparation, per-instance clip setup and state
// selection as the controller, without building the city or opening WebGL.
export function crowdDispatch(s,variant,crowdStandingClips) {
  const setup=section(s,'  let idleSource;', '  // Full crowd skins').replace("'../content/npc4/idle_n1.json'",JSON.stringify(new URL('../../../content/npc4/idle_n1.json',import.meta.url).href));
  const prepare=section(s,'        if (gltf.animations.some(c => /^idle$/i.test(c.name)))','\n      }\n      catch');
  const bind=section(s,'      a.mixer = new THREE.AnimationMixer(model);','\n    }');
  const play=section(s,'function playWorkClip(', 'function disposeTemplate(');
  const work=s.slice(s.indexOf('function workPose('));
  return Function('THREE','variant','crowdStandingClips',`
    const {MALE_IDLE_VARIANT,maleNpcBase,prepareMaleIdle}=variant;
    ${setup}
    ${play}
    ${work}
    return {prepare:async(gltf,a)=>{${prepare}}, bind:(a,source,model)=>{${bind}}, playWorkClip, facePlayer, workPose};`)(THREE,variant,crowdStandingClips);
}
// Run the actual ambient kite-bystander overlay with a controlled clock.
export function kiteIdle(source) {
  const body = section(source, 'for(const actor of company){', '\n');
  const start = body.indexOf('if(actor.rig.group.visible)');
  if (start < 0) throw Error('Missing kite resident pose');
  return Function('actor','time','performance',body.slice(start,body.indexOf('}',start)));
}
