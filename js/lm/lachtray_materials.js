// Authored canvas surfaces. Supplied photographs are private references only.
// One atlas reuses the stadium rail bucket; no per-bay material or frame hook.
export const exteriorAtlasRegions = Object.freeze({
  rail:[0,0,2048,256], net:[0,256,2048,256], sign:[0,512,2048,256],
  paving:[0,768,256,256], wood:[256,768,256,256], glass:[512,768,256,256],
  dugout:[768,768,256,256], tile:[0,1024,2048,256], white:[1280,768,256,256],
  billboard:[1536,768,256,256], door:[1792,768,256,256], soffit:[1024,768,256,256],
  chair:[0,1280,256,256],
});
export const exteriorPalette = Object.freeze({wall:0xe8e2d8,recess:0xe0714a,pier:0xb8b4aa,truss:0xf4f2eb});
// Public names stay Vietnamese in either language. Literal pairs also keep
// the i18n inventory and the release sign analyser on the same text.
const LACH_TRAY_NAME={vi:'Sân vận động Lạch Tray',en:'Lạch Tray Stadium'};
const cache = new Map();
export function atlasUv(name, repeat = 1) {
  const [x,y,w,h] = exteriorAtlasRegions[name];
  return [[x/2048,1-(y+h)/2048],[(x+w*repeat)/2048,1-(y+h)/2048],[(x+w*repeat)/2048,1-y/2048],[x/2048,1-y/2048]];
}

export function makeLachTrayMaterials(k) {
  const key = k.tier >= 2 ? 3 : 1;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas'), scale = key===3 ? 1 : .5;
  canvas.width = 2048*scale; canvas.height = 2048*scale;
  const c = canvas.getContext('2d'); c.scale(scale,scale); c.clearRect(0,0,2048,2048);
  // Rail and net occupy full-width strips, so U can repeat without bleeding
  // into the signs or paving. The net has real alpha holes, no strand meshes.
  c.fillStyle='#e1e2d9';c.fillRect(0,8,2048,15);c.fillRect(0,124,2048,12);
  for(let x=32;x<2048;x+=384)c.fillRect(x,8,12,248);
  c.fillStyle='#53645b';
  for(let x=0;x<2048;x+=64)c.fillRect(x,256,3,256);
  for(let y=256;y<512;y+=32)c.fillRect(0,y,2048,2);
  c.fillStyle='#f4f1e6';c.fillRect(0,512,2048,256);
  c.fillStyle='#ba302a';c.textAlign='center';c.textBaseline='alphabetic';
  c.font='700 118px "Be Vietnam Pro", sans-serif';
  // Official public name, kept literal for the release sign analyser.
  const official=LACH_TRAY_NAME.vi;
  const metric=c.measureText(official), ascent=metric.actualBoundingBoxAscent||118, descent=metric.actualBoundingBoxDescent||28;
  c.fillText(LACH_TRAY_NAME.vi,1024,512+(256+ascent-descent)/2,1980);

  c.fillStyle='#be8b77';c.fillRect(0,768,256,256);
  c.strokeStyle='#9d7264';c.lineWidth=2;
  // A .52 m paving motif; the narrow strip crops the same metre mapping.
  c.lineWidth=.4;
  for(let x=0;x<256;x+=4)for(let y=768;y<1024;y+=2){
    c.strokeRect(x,y,4,2);c.beginPath();c.ellipse(x+2,y+1,1.4,.7,0,0,Math.PI*2);c.stroke();
  }
  c.fillStyle='#b59a70';c.fillRect(256,768,256,256);
  for(let x=256;x<512;x+=7){c.strokeStyle=x%3?'rgba(88,65,37,.20)':'rgba(245,226,175,.4)';c.beginPath();c.moveTo(x,768);c.lineTo(x+5,1024);c.stroke();}
  c.fillStyle='#2f414d';c.fillRect(512,768,256,256);
  c.strokeStyle='#a6adb0';c.lineWidth=4;
  for(let x=512;x<=768;x+=64){c.beginPath();c.moveTo(x,768);c.lineTo(x,1024);c.stroke();}
  for(let y=768;y<=1024;y+=64){c.beginPath();c.moveTo(512,y);c.lineTo(768,y);c.stroke();}
  c.fillStyle='#e0714a';for(const y of [784,864,944])c.fillRect(512,y,256,10);
  c.fillStyle='rgba(190,211,220,.35)';c.fillRect(768,768,256,256);
  c.fillStyle='#a84938';for(let x=8;x<256;x+=21)c.fillRect(768+x,768,3,256);
  c.fillStyle='#d8d6cc';c.fillRect(1024,768,256,256);
  c.fillStyle='#d8d2bd';c.fillRect(0,1024,2048,256);c.strokeStyle='#b2ad9d';c.lineWidth=1;
  for(let x=0;x<2048;x+=8)for(let y=1024;y<1280;y+=51.2)c.strokeRect(x,y,8,51.2);
  c.fillStyle='#f3f1e6';c.fillRect(1280,768,256,256);
  // Generic notice panels contain abstract blocks only: no brands or logos.
  c.fillStyle='#e3e5da';c.fillRect(1536,768,256,256);c.fillStyle='#44667c';c.fillRect(1544,776,240,18);
  c.fillStyle='#8ea2a2';for(let y=816;y<1000;y+=38)c.fillRect(1560,y,208,y%3?14:22);
  c.fillStyle='#26383c';c.fillRect(1792,768,256,256);
  c.fillStyle='#e7e4da';c.fillRect(1804,780,232,244);
  c.strokeStyle='#b5b3a9';c.lineWidth=2;c.strokeRect(1820,804,200,198);
  c.fillStyle='#444c4b';c.fillRect(1998,898,9,36);
  // Original bucket-seat silhouette, including its two headrest openings.
  c.fillStyle='#252b2a';c.beginPath();c.moveTo(25,1536);c.lineTo(10,1352);c.quadraticCurveTo(8,1290,55,1284);c.lineTo(201,1284);c.quadraticCurveTo(248,1290,246,1352);c.lineTo(231,1536);c.closePath();c.fill();
  c.clearRect(57,1318,49,19);c.clearRect(150,1318,49,19);
  const map = new k.THREE.CanvasTexture(canvas);map.colorSpace=k.THREE.SRGBColorSpace;map.wrapS=k.THREE.RepeatWrapping;
  // Only the soffit texel emits. Fixed low output survives worker/IDB hydration
  // without the global facade clock raising its intensity to .95.
  const glow=document.createElement('canvas');glow.width=128;glow.height=128;
  const g=glow.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,128,128);g.fillStyle='#b4bdc4';g.fillRect(65,49,14,14);
  const emission=new k.THREE.CanvasTexture(glow);emission.colorSpace=k.THREE.SRGBColorSpace;
  const atlas = new k.THREE.MeshLambertMaterial({map,emissiveMap:emission,emissive:0xbec4cc,emissiveIntensity:.55,
    vertexColors:true,alphaTest:.12,transparent:true,depthWrite:false,side:k.THREE.DoubleSide,forceSinglePass:true});
  const result = {atlas,uv:atlasUv,official,palette:exteriorPalette};cache.set(key,result);return result;
}
