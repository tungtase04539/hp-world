// Control geometry is refreshed on resize/state changes, never for each label.
// The large map and its DOM labels share CSS-pixel coordinates.
let portraitView = null, portraitBoxes = [];
function portraitExclusions() {
  const view = globalThis.document?.getElementById?.('map2View');
  if (!view || view === portraitView) return portraitBoxes;
  const phone = view.closest('#phone');
  if (!phone) return [];
  portraitView = view;
  const controls = ['map2Top','map2Filters','map2Actions','map2Locate','map2Sheet','map2LayerPanel','map2Status','map2Scale']
    .map(id => document.getElementById(id)).filter(Boolean);
  const refresh = () => {
    portraitBoxes = [];
    if (!phone.matches('.phoneNative[data-phone-layout=portrait]:not([hidden])')) return;
    const origin = view.getBoundingClientRect();
    if (!origin.width || !origin.height) return;
    for (const control of controls) {
      const rect = control.getBoundingClientRect();
      if (!rect.width || !rect.height || getComputedStyle(control).visibility === 'hidden') continue;
      portraitBoxes.push([rect.left-origin.left-4,rect.top-origin.top-4,rect.right-origin.left+4,rect.bottom-origin.top+4]);
    }
  };
  const resize = new ResizeObserver(refresh);
  for (const node of [view,...controls]) resize.observe(node);
  const state = new MutationObserver(refresh);
  for (const node of [phone,...controls]) state.observe(node,{attributes:true,attributeFilter:['hidden','class','data-detent','data-phone-layout']});
  refresh();
  return portraitBoxes;
}

// One collision budget for every label on a map frame. Coordinates are canvas pixels.
export function createLabelPlacer(width,height,ppm,measure) {
  const boxes=measure?[...portraitExclusions()]:[], identities=new Set();
  return {
    claim(text,x,y,size=11,key=text,bounds) {
      if(!text || identities.has(key))return false;
      const metric=measure?.(text),measured=bounds?{...metric,...bounds}:metric;
      const half=measured?measured.width/2:Math.max(20,text.length*size*.29), h=measured?.height??size+5;
      if(x-half<4||x+half>width-4||y-h/2<4||y+h/2>height-4)return false;
      if(boxes.some(b=>x-half<b[2]&&x+half>b[0]&&y-h/2<b[3]&&y+h/2>b[1]))return false;
      boxes.push([x-half,y-h/2,x+half,y+h/2]);identities.add(key);return true;
    },
    showMinor:ppm>=.55,
    showStreet:ppm>=.35,
  };
}
