// Native WebGL readback from the packaged campus meshes, with their original
// material sides/alpha tests. Magenta background marks an unoccluded exterior.
export async function gpuPerimeter(hp,P){
 const T=await import('/lib/three.module.js'),scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:false}),oldTarget=null,Y=P.Y0,E=P.elements;renderer.toneMapping=hp.renderer.toneMapping;renderer.toneMappingExposure=hp.renderer.toneMappingExposure;renderer.outputColorSpace=hp.renderer.outputColorSpace;
 scene.background=new T.Color(0xff00ff);scene.environment=hp.scene.environment;
 const meshes=[];hp.scene.updateMatrixWorld(true);
 hp.scene.traverse(o=>{if(o.isLight)scene.add(o.clone());if(o.isMesh&&o.name.startsWith('lmp_thptnq')){const c=o.clone();c.matrixAutoUpdate=false;c.matrix.copy(o.matrixWorld);c.matrixWorld.copy(o.matrixWorld);c.visible=true;c.frustumCulled=false;scene.add(c);meshes.push({name:o.name,side:o.material.side,layers:o.layers.mask,visible:o.material.visible,opacity:o.material.opacity,matrix:o.matrixWorld.elements,triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3});}});
 if(!meshes.length)throw Error('no packaged campus meshes');
 const all=[],area=P.lot.reduce((s,a,i)=>{const c=P.lot[(i+1)%P.lot.length];return s+a[0]*c[1]-a[1]*c[0];},0);
 try{for(const side of ['inside','street'])for(let edge=0;edge<P.lot.length;edge++){
  const a=P.lot[edge],z=P.lot[(edge+1)%P.lot.length],L=Math.hypot(z[0]-a[0],z[1]-a[1]),u=[(z[0]-a[0])/L,(z[1]-a[1])/L],n=[Math.sign(area)*u[1],-Math.sign(area)*u[0]],s=side==='inside'?1:-1,w=Math.ceil(L*32),h=96,rt=new T.WebGLRenderTarget(w,h,{depthBuffer:true}),pixels=new Uint8Array(w*h*4),cam=new T.OrthographicCamera(-L/2,L/2,.995,-1.51,.01,4);
  cam.position.set((a[0]+z[0])/2-s*n[0]*2,Y+1.6,(a[1]+z[1])/2-s*n[1]*2);cam.lookAt(cam.position.x+s*n[0],cam.position.y,cam.position.z+s*n[1]);cam.layers.enableAll();cam.updateMatrixWorld(true);
  renderer.setRenderTarget(rt);renderer.clear(true,true,true);renderer.render(scene,cam);renderer.readRenderTargetPixels(rt,0,0,w,h,pixels);if(renderer.info.render.calls===0)throw Error('empty GPU audit draw');
  const right=new T.Vector3(1,0,0).applyQuaternion(cam.quaternion),forwardU=right.x*u[0]+right.z*u[1]>0,metres=Array.from({length:Math.ceil(L)},(_,i)=>({edge,metre:i,length:Math.min(1,L-i),pixels:0,gatePixels:0,samples:0}));
  for(let ix=0;ix<w;ix++){const x=forwardU?ix:w-1-ix,t=(x+.5)/w*L,p=[a[0]+u[0]*t,a[1]+u[1]*t],m=metres[Math.min(metres.length-1,Math.floor(t))];
   const gate=['G1','G2'].some(id=>{const g=E[id],th=g.facing_deg*Math.PI/180,d=[Math.cos(th),Math.sin(th)],v=(p[0]-g.point[0])*d[0]+(p[1]-g.point[1])*d[1],depth=Math.abs((p[0]-g.point[0])*-d[1]+(p[1]-g.point[1])*d[0]);return depth<2&&(Math.abs(v)<g.passage/2||(g.pedestrianWidth&&Math.abs(Math.abs(v)-g.pedestrianOffset)<g.pedestrianWidth/2));});
   for(let y=0;y<h;y++){const i=(y*w+ix)*4;if(gate)m.gatePixels++;else{m.samples++;if(pixels[i]>220&&pixels[i+1]<20&&pixels[i+2]>220)m.pixels++;}}
  }
  all.push({side,edge,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,length:L,width:w,height:h,metres,leakingMetres:metres.filter(m=>m.pixels)});rt.dispose();
 }}finally{renderer.setRenderTarget(oldTarget);renderer.dispose();renderer.forceContextLoss();}
 return {tier:hp.tier,gpu:hp.gpu,eyeHeight:1.6,heightRange:[.09,2.595],pixelsPerMetre:32,meshes,edges:all,leakingMetres:all.reduce((s,e)=>s+e.leakingMetres.length,0)};
}
