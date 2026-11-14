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
      const c = joint ? 134 : inset ? 91 : (row + col) % 2 ? 198 : 216;
      color = [c + grain, c + grain + 1, c + grain + 2];
    } else {
      const u = (x - half) / half * 2.88, v = y / height * 2.88, row = Math.floor(v / .12);
      const bu = (u + (row % 2) * .12) % .24, bv = v % .12;
      const grain = (noise(x, y, seed) - .5) * 22, variation = (noise(Math.floor((u + row % 2 * .12) / .24), row, seed) - .5) * 25;
      color = bu < .006 || bv < .006 ? [137, 125, 109] : [143 + grain + variation, 74 + grain * .65 + variation, 51 + grain * .5 + variation];
    }
    const i = (y * width + x) * 4;
    data[i] = color[0]; data[i + 1] = color[1]; data[i + 2] = color[2]; data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return image;
}

// Two nested semicircular arches in each half-bay. Transparent pixels are true
// holes (alpha test, depth writing), with no blended opaque fence behind them.
export function drawHoanbienRail(g, width = 512, height = 256) {
  const image = g.createImageData(width, height), data = image.data;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = (x + .5) / width, v = 1 - (y + .5) / height;
    let ink = Math.abs(v - .13) < .012 || Math.abs(v - .34) < .010 || Math.abs(v - .96) < .010;
    for (const c of [.25, .75]) for (const [rx, ry] of [[.23,.43],[.155,.31]]) {
      const q = Math.hypot((u - c) / rx, (v - .47) / ry);
      ink ||= v >= .47 ? Math.abs(q - 1) < .026 : Math.abs(Math.abs(u - c) - rx) < .006;
    }
    const i = (y * width + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = ink ? 255 : 0;
  }
  g.putImageData(image, 0, 0); return image;
}

export function hoanbienMaterials({ THREE, tier }) {
  const key = tier <= 1 ? 1 : 3;
  if (cache.has(key)) return cache.get(key);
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
  const railCanvas = canvas(size * 2, size); drawHoanbienRail(railCanvas.getContext('2d'), size * 2, size);
  const rail = new THREE.MeshLambertMaterial({ map: texture(railCanvas), alphaTest: .5, side: THREE.DoubleSide, vertexColors: true });
  const grainCanvas = canvas(size,size),ctx=grainCanvas.getContext('2d'),grain=ctx.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,v=218+noise(x,y,1411)*33+Math.sin(x*.13+Math.sin(y*.07))*4;
    grain.data[i]=grain.data[i+1]=grain.data[i+2]=v;grain.data[i+3]=255;
  }
  ctx.putImageData(grain,0,0);
  const weather=new THREE.MeshLambertMaterial({map:texture(grainCanvas),vertexColors:true});
  const result = { granite: surface(0), brick: surface(1), rail, weather, tileMetres: { granite: 3.2, brick: 2.88 }, textureBytesWithMips: size*size*5*4*4/3 };
  cache.set(key, result); return result;
}
