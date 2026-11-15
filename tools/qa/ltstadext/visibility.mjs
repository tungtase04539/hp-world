// Actual rendered ink change plus GPU colour-difference witnesses. Keep production
// shaders and transparent draw order; CPU rays miss instanced foliage masks.
export async function projectedVisibility({THREE:T,renderer,scene,camera,subject,ties=[],width=1600,height=1200,debug=false,frame=null}) {
  const B=subject.pend.builders[0],part=subject.info.exterior.parts.find(p=>p.id==='gate.name');
  const positions=[],uvs=[];
  for(const r of part.ranges)if(r.key.startsWith('stadium_rail|')) {
    const b=B.bufs.get(r.key);
    for(let i=r.from;i<r.to;i++){const n=b.i[i];positions.push(...b.p.slice(n*3,n*3+3));uvs.push(...b.u.slice(n*2,n*2+2));}
  }
  if(!positions.length)throw Error('missing production sign triangles');
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  const material=new T.ShaderMaterial({uniforms:{atlas:{value:B.custom.get('stadium_rail').m.map}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D atlas;varying vec2 vUv;void main(){vec4 c=texture2D(atlas,vUv);if(c.a<.5||c.r<c.g*1.5||c.r<c.b*1.5)discard;gl_FragColor=vec4(1.);}',
    side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const maskScene=new T.Scene(),ink=new T.Mesh(geometry,material);maskScene.add(ink);
  const pointGeometry=new T.SphereGeometry(.12,8,6),pointMaterial=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const point=new T.Mesh(pointGeometry,pointMaterial);maskScene.add(point);point.visible=false;
  const target=new T.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false});
  const pixels=new Uint8Array(width*height*4),states=new Map(),maps=new Map(),painted=new Map();
  const saved={target:renderer.getRenderTarget(),autoClear:renderer.autoClear,background:scene.background,
    color:renderer.getClearColor(new T.Color()).clone(),alpha:renderer.getClearAlpha(),xr:renderer.xr.enabled};
  const count=()=>{renderer.readRenderTargetPixels(target,0,0,width,height,pixels);let n=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>250&&pixels[i+1]>250&&pixels[i+2]>250)n++;return n;};
  const draw=(occluded)=>{
    renderer.clear(true,true,true);
    if(occluded){
      for(const [m]of states)m.colorWrite=false;
      renderer.render(scene,camera);
      for(const [m,colorWrite]of states)m.colorWrite=colorWrite;
    }
    renderer.render(maskScene,camera);return count();
  };
  try {
    scene.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])if(!states.has(m))states.set(m,m.colorWrite);});
    scene.background=null;renderer.autoClear=false;renderer.xr.enabled=false;
    renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);
    const projectedInk=draw(false),reference=pixels.slice();
    // Recolour only the sign's red ink in the live published atlas. A change
    // can reach a framebuffer pixel only if the real sign survives the entire
    // world's opaque AND transparent draws. Restrict comparison to its mask.
    scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('lmp_svd_lachtray'))for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.map&&/stadium_rail/.test(o.name)&&!maps.has(m))maps.set(m,m.map);});
    if(!maps.size)throw Error('missing live published stadium sign atlas');
    const linear=n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
    for(const map of new Set(maps.values())) {
      const canvas=document.createElement('canvas');canvas.width=map.image.width;canvas.height=map.image.height;
      const ctx=canvas.getContext('2d');
      // Worker bitmaps already apply flipY (WebGL ignores the Texture flag for
      // ImageBitmap). Recover source orientation before uploading a canvas.
      if(map.image.constructor.name==='ImageBitmap'&&map.flipY){ctx.translate(0,canvas.height);ctx.scale(1,-1);}
      ctx.drawImage(map.image,0,0);ctx.setTransform(1,0,0,1,0,0);const scale=canvas.width/2048;
      const box=[0,512*scale,canvas.width,256*scale],image=ctx.getImageData(...box),data=image.data;
      for(let i=0;i<data.length;i+=4)if(linear(data[i]/255)>linear(data[i+1]/255)*1.5&&linear(data[i]/255)>linear(data[i+2]/255)*1.5){data[i]=0;data[i+1]=255;data[i+2]=0;}
      ctx.putImageData(image,box[0],box[1]);const texture=map.clone();
      // Texture.clone shares Source. Give the temporary recolour its own source
      // so a measurement never changes the live atlas or subsequent controls.
      texture.source=new T.Source(canvas);texture.needsUpdate=true;painted.set(map,texture);
    }
    const snapshot=async()=>{
      if(frame){
        scene.background=saved.background;renderer.autoClear=saved.autoClear;renderer.xr.enabled=saved.xr;
        renderer.setRenderTarget(saved.target);renderer.setClearColor(saved.color,saved.alpha);
        const bytes=await frame(width,height);
        scene.background=null;renderer.autoClear=false;renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);
        return bytes;
      }
      renderer.clear(true,true,true);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,width,height,pixels);return pixels.slice();
    };
    const original=await snapshot();
    for(const [m,map]of maps)m.map=painted.get(map);
    const changed=await snapshot();
    const debugImages=debug?{reference:reference.slice(),original:original.slice(),changed:changed.slice()}:null;
    let visibleInk=0;
    for(let i=0;i<changed.length;i+=4)if(reference[i]>250&&changed[i+1]-original[i+1]>=8&&original[i]-changed[i]>=4)visibleInk++;
    for(const [m,map]of maps)m.map=map;
    ink.visible=false;point.visible=true;
    const photoTies=ties.map(t=>{
      point.position.fromArray(t.world);
      // Survey ties may identify the centre of a thick pier/arch. Put the
      // witness on its camera-facing surface, along the same projection ray.
      // The measured photo coordinate remains the original metre anchor.
      const anchor=point.position.clone();
      point.position.addScaledVector(camera.position.clone().sub(point.position).normalize(),t.surfaceDepth||0);
      const projected=anchor.project(camera),screen=[(projected.x+1)/2,(1-projected.y)/2];
      const errorDiagonal=Math.hypot((screen[0]-t.photo[0])*width,(screen[1]-t.photo[1])*height)/Math.hypot(width,height);
      const projectedPixels=draw(false),reference=pixels.slice();
      // Witnesses are opaque samples in the real scene. Two colours expose
      // their surviving contribution after all opaque and transparent draws.
      const renderPoint=colour=>{pointMaterial.color.setHex(colour);renderer.clear(true,true,true);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,width,height,pixels);return pixels.slice();};
      scene.add(point);let visiblePixels=0;
      try{const magenta=renderPoint(0xff00ff),cyan=renderPoint(0x00ffff);
        for(let i=0;i<reference.length;i+=4)if(reference[i]>250&&magenta[i]-cyan[i]>=128&&cyan[i+1]-magenta[i+1]>=128)visiblePixels++;
      }finally{maskScene.add(point);pointMaterial.color.setHex(0xffffff);}
      return {id:t.id,screen,errorDiagonal,projectedPixels,visiblePixels,
        visible:projected.z>-1&&projected.z<1&&visiblePixels>=Math.max(Math.ceil(projectedPixels*.5),Math.ceil(4*(width/1600)**2))};
    });
    const fraction=projectedInk?visibleInk/projectedInk:0;
    const images=debug?Object.fromEntries(Object.entries(debugImages).map(([key,bytes])=>{const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d'),im=ctx.createImageData(width,height);for(let y=0;y<height;y++)im.data.set(bytes.subarray(y*width*4,(y+1)*width*4),(height-1-y)*width*4);ctx.putImageData(im,0,0);return [key,c.toDataURL()];})):undefined;
    return {projectedInk,visibleInk,fraction,minimum:.8,minimumPixels:200,pass:projectedInk>=200&&visibleInk>=200&&fraction>=.8,images,
      photoTies,visibleTieCount:photoTies.filter(t=>t.visible&&t.errorDiagonal<=.05).length,
      method:'Live sign-ink recolour difference inside its projected ink mask, all world draws; two-colour 0.12 m surveyed surface witnesses through actual opaque/transparent draws, >=50% witness coverage and >=4 pixels at 1600x1200.'};
  } finally {
    for(const [m,colorWrite]of states)m.colorWrite=colorWrite;
    for(const [m,map]of maps)m.map=map;
    for(const texture of painted.values())texture.dispose();
    scene.background=saved.background;renderer.autoClear=saved.autoClear;renderer.xr.enabled=saved.xr;
    renderer.setRenderTarget(saved.target);renderer.setClearColor(saved.color,saved.alpha);
    point.removeFromParent();geometry.dispose();material.dispose();pointGeometry.dispose();pointMaterial.dispose();target.dispose();
  }
}

// Read during the real rendered-frame hook, while WebGL's default framebuffer
// is valid. This also includes the game's normal transparency/post processing.
export function renderedWorldFrame(hp,width,height) {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{off();reject(Error('V1 rendered frame timeout'));},15000);
    const off=hp.hooks.on('rendered',()=>{
      off();clearTimeout(timer);const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');ctx.drawImage(hp.renderer.domElement,0,0,width,height);
      const top=ctx.getImageData(0,0,width,height).data,out=new Uint8Array(top.length);
      for(let y=0;y<height;y++)out.set(top.subarray(y*width*4,(y+1)*width*4),(height-1-y)*width*4);
      resolve(out);
    });
  });
}

export function checkGateSignVisibility(result) {
  if(!result?.pass||result.visibleInk<200||result.fraction<.8)throw Error('V1 unoccluded projected sign ink must be >= 80% and 200 pixels: '+JSON.stringify(result));
  return result;
}
