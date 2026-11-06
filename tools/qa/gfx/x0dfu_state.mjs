// QA only. Use provider state, not a fixed delay after the Start button.
export function initCaptureClock() {
  const nativeNow=performance.now.bind(performance);let rng=0x58443044;
  Math.random=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
  Date.now=()=>1791169200000;
  // Providers use performance.now for scheduling/upload budgets. Keep that
  // clock monotonic; game time is frozen by the URL, not by a render callback.
  globalThis.__x0dVisual={nativeNow};
  try{localStorage.setItem('hp3d.coach.enabled','false');}catch{}
}

export async function waitForIdle(read,{now=()=>Date.now(),pause=ms=>new Promise(r=>setTimeout(r,ms)),timeoutMs=180000,intervalMs=500,quietSamples=3}={}) {
  const start=now();let previous='',quiet=0,last;
  while(now()-start<=timeoutMs) {
    last=await read();
    const signature=JSON.stringify(last);
    quiet=last.ready?(signature===previous?quiet+1:1):0;
    if(quiet>=quietSamples)return last;
    previous=signature;await pause(intervalMs);
  }
  throw Error(`Asset-idle deadline (${timeoutMs} ms): ${JSON.stringify(last)}`);
}

export async function gameIdleState(h=globalThis.__hp,assetsBusy) {
  assetsBusy??= (await import('/js/assets.js')).assetsBusy;
  let fading=0;h.scene.traverse(o=>{if(o.userData.lmOriginalMaterial)fading++;});
  const landmarks=h.world.lmProc,atlas=h.world.shopSignAtlas?.stats;
  const atlasComplete=atlas&&Number.isFinite(atlas.required)&&Number.isFinite(atlas.resident)?atlas.resident>=atlas.required:!(atlas?.pending??0);
  const state={warm:h.timing.warm,assetsBusy:assetsBusy(),landmarksPending:landmarks?.pending??0,
    built:Object.keys(landmarks?.built??{}).sort(),fading,atlasPending:atlas?.pending??0,atlasRequired:atlas?.required??0,atlasResident:atlas?.resident??0,atlasComplete,
    horizonPending:h.horizonCity?.stats?.().pending??0,programs:h.renderer.info.programs.length,
    memory:{...h.renderer.info.memory},assetEvents:h.assetFetchLog?.().length??0};
  return {...state,ready:state.warm&&!state.assetsBusy&&!state.landmarksPending&&!fading&&atlasComplete&&!state.horizonPending};
}

export async function waitForVisibleSigns(h,{now=()=>performance.now(),pause=ms=>new Promise(r=>setTimeout(r,ms)),timeoutMs=360000}={}) {
  // pending can be zero between two upload batches with required boards still
  // missing. Conversely, prefetch beyond 250m has zero shader alpha and need
  // not delay a fixed view once every board inside that radius is resident.
  const state=await waitForIdle(()=>{
    const s=h.world.shopSignAtlas?.stats;
    const required=s?.required??0,resident=s?.resident??0;
    return {required,resident,ready:resident>=required};
  },{now,pause,timeoutMs});
  await pause(400); // born-to-visible fade is 350ms, using the native clock.
  return state;
}

export function freezePose(h) {
  const camera=h._aerialCam||h.camera,position=camera.position.clone(),quaternion=camera.quaternion.clone(),player=h.pState.pos.clone();
  const apply=()=>{
    h.pState.pos.copy(player);h.pState.vy=0;h.player.group.position.copy(player);
    camera.position.copy(position);camera.quaternion.copy(quaternion);camera.updateMatrixWorld(true);
  };
  apply();return h.hooks.on('frame',apply);
}
