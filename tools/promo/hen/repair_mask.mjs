// Film-only pass. Project both repair mattes through the exact photographed
// actor geometry, including its bow, lens and vertical framing adjustment.
import * as T from 'three';
const {renderer,scene,camera}=window.__hp, maps=new Map();
const target=new T.WebGLRenderTarget(1080,1920,{depthBuffer:false,stencilBuffer:false});
const stage=new T.Scene(), material=new T.RawShaderMaterial({
  uniforms:{matte:{value:null}},side:T.DoubleSide,depthTest:false,toneMapped:false,
  vertexShader:`precision highp float;
    attribute vec3 position; attribute vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix;
    varying vec2 coord; void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`precision highp float; varying vec2 coord; uniform sampler2D matte;
    void main(){gl_FragColor=vec4(texture2D(matte,coord).rg,0.0,1.0);}`
});
const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
let performer,plane;
export async function prepare(names){
  performer=scene.getObjectByName('hen-light-performance');
  if(!performer)throw Error('Thiếu tấm hình Hến');
  if(!plane){
    plane=new T.Mesh(performer.geometry,material);plane.frustumCulled=false;
    plane.matrixAutoUpdate=false;stage.add(plane);
  }
  plane.geometry=performer.geometry;
  const loader=new T.TextureLoader();
  for(const name of names){
    if(maps.has(name))continue;
    const tex=await loader.loadAsync('/__plates/'+name+'-mask.png');tex.anisotropy=4;
    maps.set(name,tex);
  }
}
export function tile(graded,raw,[x,y,w,h],close){
  material.uniforms.matte.value=maps.get(performer.material.map.name);
  if(!material.uniforms.matte.value)throw Error('Thiếu mặt nạ '+performer.material.map.name);
  plane.matrix.copy(performer.matrixWorld);plane.matrixWorldNeedsUpdate=true;
  const previous=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  const bytes=new Uint8Array(w*h*4);
  renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(stage,camera);
  renderer.readRenderTargetPixels(target,x,1920-y-h,w,h,bytes);
  renderer.setRenderTarget(previous);renderer.setClearColor(color,alpha);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  ctx.clearRect(0,0,w,h);ctx.drawImage(graded,-x,-y);
  const image=ctx.getImageData(0,0,w,h),dest=image.data;
  let source;
  if(close){ctx.drawImage(raw,-x,-y);source=ctx.getImageData(0,0,w,h).data;}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=4*(j*w+i),m=4*((h-1-j)*w+i);
    const skin=close?Math.min(1,bytes[m+1]/90):0;
    if(skin)for(let c=0;c<3;c++)dest[k+c]+=(source[k+c]-dest[k+c])*skin;
    dest[k+3]=255*Math.max(Math.min(1,bytes[m]/202),skin);
  }
  ctx.putImageData(image,0,0);
  return canvas;
}
