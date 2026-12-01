import * as THREE from 'three';

// Original procedural phượng petal, rounded at the head and tapered at the base.
// Alpha keeps the tiny airborne cards from reading as rectangular paper.
export function createPhuongPetalTexture() {
  const w=64,h=48,a=new Uint8Array(w*h*4),dark=[217,68,42],light=[226,98,62];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w*2-1,v=(y+.5)/h*2-1;
    const width=Math.sqrt(Math.max(0,1-u*u))*(.72+.16*u);
    const edge=width-Math.abs(v-.08*Math.sin(u*Math.PI));
    const t=Math.max(0,Math.min(1,.45+.35*u+.2*(1-Math.abs(v))));
    const i=(y*w+x)*4;
    for(let k=0;k<3;k++)a[i+k]=Math.round(dark[k]+(light[k]-dark[k])*t);
    a[i+3]=Math.round(255*Math.max(0,Math.min(1,edge*24)));
  }
  const t=new THREE.DataTexture(a,w,h);t.colorSpace=THREE.SRGBColorSpace;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}
