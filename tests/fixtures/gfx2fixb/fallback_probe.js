import * as T from 'three';
import { createClouds } from '/js/gfx/sky/clouds.js';
import { createSky2 } from '/js/gfx/sky/sky2.js';

// Production fallback, seed 1; no synthetic masks or cloud ablation in the
// measured frame. Debug coverage is a separate, explicitly labelled observer.
export function fallbackProbe(renderer,{profile='T3',width=1280,height=720,dpr=1,id='C1',png=false}={}){
 const pins={C1:{eye:[-10.7,3.6,75.6],target:[-10.7,3.6,-24.4],hours:17+20/60,doy:277},C2:{eye:[0,3.6,202],target:[78.33269096274834,3.6,264.16099682706647],hours:12,doy:277},C6:{eye:[680,3.6,-892],target:[778.7353839700717,3.6,-907.8532000644198],hours:17+40/60,doy:277},C7:{eye:[-235,3.6,130],target:[-235,3.6,230],hours:8.5,doy:160}};
 const pin=pins[id],clouds=createClouds({profile,seed:1}),sky=createSky2({profile,clouds,registerWarm:()=>()=>{}}),scene=new T.Scene(),camera=new T.PerspectiveCamera(profile==='T1'&&id==='C1'?90:62,width/height,.1,16000);
 camera.position.fromArray(pin.eye);camera.lookAt(...(profile==='T1'&&id==='C1'?[5.161985514097422,3.6,-23.133972955364072]:pin.target));camera.updateMatrixWorld();scene.add(sky.mesh);
 // The production debug branch returns coverage only above the horizon. Make
 // the observer's non-cloud return explicit, so ground radiance is not counted.
 sky.mesh.material.fragmentShader=sky.mesh.material.fragmentShader.replace('  col*=uGain;','  if(gfx4a_cloudDebug>0.5){gl_FragColor=vec4(0.0,0.0,0.0,1.0);return;}\n  col*=uGain;');
 clouds.update({weather:{state:'clear'},timefreeze:true});sky.update({...pin,camera});
 const previous={target:renderer.getRenderTarget(),size:renderer.getSize(new T.Vector2()),space:renderer.outputColorSpace,tone:renderer.toneMapping,exposure:renderer.toneMappingExposure};
 const rt=new T.WebGLRenderTarget(width,height,{type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:false}),pixels=new Uint8Array(width*height*4);
 try{
  renderer.setPixelRatio(1);renderer.setSize(width,height);renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;sky.uniforms.gfx4a_cloudDebug.value=1;
  renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.readRenderTargetPixels(rt,0,0,width,height,pixels);
  const seen=new Uint8Array(width*height),queue=new Int32Array(width*height),components=[];
  for(let start=0;start<seen.length;start++){
   if(seen[start]||pixels[start*4]<7)continue;let front=0,back=1,x0=width,x1=0,y0=height,y1=0,peak=0;seen[start]=1;queue[0]=start;
   while(front<back){const at=queue[front++],x=at%width,y=Math.floor(at/width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);peak=Math.max(peak,pixels[at*4]);
    for(const next of [x?at-1:-1,x<width-1?at+1:-1,y?at-width:-1,y<height-1?at+width:-1])if(next>=0&&!seen[next]&&pixels[next*4]>=7){seen[next]=1;queue[back++]=next;}
   }
   if(peak>=26)components.push({area:back,width:(x1-x0+1)/dpr,height:(y1-y0+1)/dpr,peak:peak/255});
  }
  sky.uniforms.gfx4a_cloudDebug.value=0;renderer.setRenderTarget(null);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.render(scene,camera);
  const image=png?renderer.domElement.toDataURL('image/png'):undefined;
  return {id,profile,width,height,dpr,pin,source:clouds.info(),components,smallBright:components.filter(c=>c.width<10&&c.height<10).length,png:image};
 }finally{rt.dispose();sky.dispose();clouds.dispose();renderer.setRenderTarget(previous.target);renderer.setSize(previous.size.x,previous.size.y);renderer.outputColorSpace=previous.space;renderer.toneMapping=previous.tone;renderer.toneMappingExposure=previous.exposure;}
}
