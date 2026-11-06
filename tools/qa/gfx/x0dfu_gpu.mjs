// Shared by the hardware lane and its dependency-free guard tests.
export function isHardwareGpu(name) {
  const s=String(name??'');
  return !/swiftshader|llvmpipe|softpipe|software|basic render|unknown/i.test(s)
    && /NVIDIA|GeForce|Radeon|AMD|Intel|Apple|Adreno|Mali|PowerVR/i.test(s);
}
export function measurePin(h,{now=globalThis.__x0dVisual?.nativeNow??(()=>performance.now())}={}) {
  const restores=[];let resizeCalls=0,disposeCalls=0;
  const previous=h.gfx.dynres.scale;
  for(const rt of h.gfx.pipeline.pool.targets)for(const key of ['setSize','dispose']) {
    const original=rt[key];rt[key]=function(...args){if(key==='setSize')resizeCalls++;else disposeCalls++;return original.apply(this,args);};
    restores.push(()=>{rt[key]=original;});
  }
  try {
    const at=now();h.gfx.dynres.pin(.6);const cpuMs=now()-at;
    return {cpuMs,resizeCalls,disposeCalls,description:h.gfx.pipeline.describe()};
  } finally {for(const restore of restores)restore();h.gfx.dynres.pin(previous);}
}
