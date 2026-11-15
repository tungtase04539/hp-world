// Original metre-scaled paint; owner photographs are comparison evidence only.
const cache = new Map();
const noise = (x, y, seed) => {
  let n = Math.imul(x + seed, 374761393) ^ Math.imul(y + 17, 668265263);
  n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296;
};

// One public raster contains BOTH surfaces. Its left square is 3.2 metres of
// granite; its right square is 2.88 metres of running-bond brick. Painting the
// actual RGBA buffer also keeps the pixel oracle meaningful in a Node canvas.
export function drawHoanbienPaving(g, width = 1024, height = width / 2, seed = 1411) {
  const image = g.createImageData(width, height), data = image.data, half = width / 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let color;
    if (x < half) {
      const u = x / half * 3.2, v = y / height * 3.2;
      const col = Math.floor(u / .4), row = Math.floor(v / .4), grain = (noise(x, y, seed) - .5) * 19;
      const joint = u % .4 < .008 || v % .4 < .008;
      const inset = u % 1.6 > .10 && u % 1.6 < .90 && v % .8 > .20 && v % .8 < .60;
      const c = joint ? 134 : inset ? 91 : (row + col) % 2 ? 177 : 195;
      color = [c + grain, c + grain + 1, c + grain + 2];
    } else {
      const u = (x - half) / half * 2.88, v = y / height * 2.88, row = Math.floor(v / .12);
      const bu = (u + (row % 2) * .12) % .24, bv = v % .12;
      const grain = (noise(x, y, seed) - .5) * 22, variation = (noise(Math.floor((u + row % 2 * .12) / .24), row, seed) - .5) * 25;
      color = bu < .006 || bv < .006 ? [100, 94, 81] : [164 + grain + variation, 103 + grain * .65 + variation, 74 + grain * .5 + variation];
    }
    const i = (y * width + x) * 4;
    data[i] = color[0]; data[i + 1] = color[1]; data[i + 2] = color[2]; data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return image;
}

// Two nested semicircular arches in each half-bay. Transparent pixels are true
// holes (alpha test, depth writing), with no blended opaque fence behind them.
export function drawHoanbienRail(g, width = 512, height = 256, { tier = 3 } = {}) {
  const image = g.createImageData(width, height), data = image.data;
  // Physical stroke widths, independent of atlas resolution. Lite's 8cm
  // stroke is 3+ CSS pixels at the phone's near railing (DPR is irrelevant).
  const halfStroke = tier <= 1 ? .04 : .014;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = (x + .5) / width, v = 1 - (y + .5) / height;
    let ink = [.13,.34,.96].some(h => Math.abs(v-h)*1.07 < (tier <= 1 ? .018 : .012));
    for (const c of [.25, .75]) for (const [rx, ry] of [[.23,.43],[.155,.31]]) {
      const dx=(u-c)*2.8,dy=(v-.47)*1.07,a=rx*2.8,b=ry*1.07,q=Math.hypot(dx/a,dy/b);
      const gradient=Math.hypot(dx/(a*a),dy/(b*b))/Math.max(q,.0001);
      ink ||= v >= .47 ? Math.abs(q-1)/Math.max(gradient,.0001) < halfStroke : Math.abs(Math.abs(dx)-a) < halfStroke;
    }
    const i = (y * width + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = ink ? 255 : 0;
  }
  g.putImageData(image, 0, 0); return image;
}

// Opaque leaf stipple and grass blades are painted into an original grey
// albedo. Vertex tints supply the greens; no photographic texture or text.
export function drawHoanbienVegetation(g, size = 256, seed = 1411) {
  const image=g.createImageData(size,size),data=image.data;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/16,v=y/16,ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const a=noise(ix,iy,seed)*(1-sx)+noise(ix+1,iy,seed)*sx,b=noise(ix,iy+1,seed)*(1-sx)+noise(ix+1,iy+1,seed)*sx;
    const broad=a*(1-sy)+b*sy,fine=noise(x,y,seed);
    const blade=Math.sin(x*.39+y*.67+noise(Math.floor(x/6),Math.floor(y/6),seed)*5)>.78;
    const value=169+broad*42+fine*24+(blade?15:0),i=(y*size+x)*4;
    data[i]=value;data[i+1]=value+3;data[i+2]=value-6;data[i+3]=255;
  }
  g.putImageData(image,0,0);return image;
}

export function hoanbienMaterials({ THREE, tier, world }) {
  const key = tier <= 1 ? 1 : 3;
  const register=result=>{
    // The existing day/night owner also records this membership in the worker
    // packet. No per-landmark tick or shader callback needs serialization.
    if(world?.facadeMats&&!world.facadeMats.includes(result.brick))world.facadeMats.push(result.brick);
    return result;
  };
  if (cache.has(key)) return register(cache.get(key));
  const size = key === 1 ? 256 : 512;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const atlas = canvas(size * 2, size), g = atlas.getContext('2d');
  const paving = drawHoanbienPaving(g, size * 2, size);
  const texture = image => {
    const t = new THREE.CanvasTexture(image); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = key === 1 ? 2 : 4; return t;
  };
  const surface = side => {
    const c = canvas(size, size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(paving.data.subarray((y * size * 2 + side * size) * 4, (y * size * 2 + side * size + size) * 4), y * size * 4);
    ctx.putImageData(img, 0, 0);
    return new THREE.MeshLambertMaterial({ map: texture(c), vertexColors: true });
  };
  const railCanvas = canvas(size * 2, size); drawHoanbienRail(railCanvas.getContext('2d'), size * 2, size, {tier:key});
  const rail = new THREE.MeshLambertMaterial({ map: texture(railCanvas), alphaTest: .5, alphaToCoverage:true, side: THREE.DoubleSide, vertexColors: true });
  // Distant averaged alpha must not erase a complete arch before rasterisation.
  if(key===1){rail.map.generateMipmaps=false;rail.map.minFilter=THREE.LinearFilter;}
  const grainCanvas = canvas(size,size),ctx=grainCanvas.getContext('2d'),grain=ctx.createImageData(size,size);
  const glowCanvas = canvas(size,size),glowCtx=glowCanvas.getContext('2d'),glow=glowCtx.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,v=218+noise(x,y,1411)*33+Math.sin(x*.13+Math.sin(y*.07))*4;
    // The right quarter is reserved for globe UVs, including a generous mip
    // gutter. All stone/wood UVs are confined to the left three quarters.
    grain.data[i]=grain.data[i+1]=grain.data[i+2]=x<size*.75?v:255;grain.data[i+3]=255;
    glow.data[i]=glow.data[i+1]=glow.data[i+2]=x<size*.75?0:255;glow.data[i+3]=255;
  }
  ctx.putImageData(grain,0,0);
  glowCtx.putImageData(glow,0,0);
  const globeGlow=texture(glowCanvas);
  // Averaging the white island into coarse mips would light distant wood/stakes.
  globeGlow.generateMipmaps=false;globeGlow.minFilter=THREE.LinearFilter;
  const weather=new THREE.MeshLambertMaterial({map:texture(grainCanvas),emissiveMap:globeGlow,emissive:0xffffff,emissiveIntensity:1.2,vertexColors:true});
  const leaves=canvas(size,size);drawHoanbienVegetation(leaves.getContext('2d'),size);
  // A small constant diffuse floor preserves readable foliage at 21:00 without
  // adding a Light, night callback or shared-material mutation.
  const vegetation=new THREE.MeshLambertMaterial({map:texture(leaves),vertexColors:true,emissive:0x3c4c32,emissiveIntensity:.65,side:THREE.DoubleSide,shadowSide:THREE.BackSide});
  vegetation.emissiveMap=vegetation.map;
  const granite=surface(0),brick=surface(1);
  // Separate painted night albedo keeps joints readable at 21:00 while the
  // existing facadeMats controller leaves daylight brick colour unchanged.
  const nightCanvas=canvas(size,size),nightCtx=nightCanvas.getContext('2d'),night=nightCtx.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=(y*size+x)*4,j=(y*size*2+size+x)*4,r=paving.data[j],g=paving.data[j+1],b=paving.data[j+2];
    const c=r<g*1.3?[128,117,102]:[224+(r-164)*.5,185+(g-103)*.5,145+(b-74)*.5];
    night.data.set([...c,255],i);
  }
  nightCtx.putImageData(night,0,0);
  brick.emissive.setHex(0xffffff);brick.emissiveIntensity=0;brick.emissiveMap=texture(nightCanvas);
  const textures=new Set([granite.map,brick.map,brick.emissiveMap,rail.map,weather.map,weather.emissiveMap,vegetation.map]);
  const textureBytesWithMips=[...textures].reduce((n,t)=>n+t.image.width*t.image.height*4*(t.generateMipmaps?4/3:1),0);
  const result = { granite, brick, rail, weather, vegetation, tileMetres: { granite: 3.2, brick: 2.88, vegetation:1.2 }, textureBytesWithMips };
  cache.set(key, result); return register(result);
}
