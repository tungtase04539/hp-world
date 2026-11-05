// Browser-side deterministic ribbon/legacy comparison. Returns raw per-pixel
// temporal variances summed over the same wire-change mask, no post-processing.
export async function measureWireAlias(hp,{frames=32,seconds=10,width=640,height=360}={}){
 const T=hp.THREE,r=hp.renderer,c=hp.camera,scene=hp.scene;
 const target=new T.WebGLRenderTarget(width,height,{depthBuffer:true,samples:0});
 const oldTarget=r.getRenderTarget(),oldPos=c.position.clone(),oldQuat=c.quaternion.clone(),oldAuto=r.info.autoReset;
 const right=new T.Vector3(1,0,0).applyQuaternion(c.quaternion),step=2*15*Math.tan(c.fov*Math.PI/360)/height/4;
 const legacy=[];scene.traverse(o=>{if(o.name==='props_cables')legacy.push([o,o.visible]);});
 const set=on=>{if(hp.gfx?.street)hp.gfx.street.setVisible('wires',on);else for(const [o,visible]of legacy)o.visible=on&&visible;};
 const all=[[],[]],mask=new Uint8Array(width*height);
 try{
  r.info.autoReset=true;
  for(let state=0;state<2;state++){
   c.position.copy(oldPos);c.quaternion.copy(oldQuat);c.updateMatrixWorld(true);
   set(state===0);
   for(let k=0;k<frames;k++){
    c.position.copy(oldPos).addScaledVector(right,k*step);c.updateMatrixWorld(true);
    r.setRenderTarget(target);r.clear();r.render(scene,c);
    const pixels=new Uint8Array(width*height*4);r.readRenderTargetPixels(target,0,0,width,height,pixels);
    const luma=new Float32Array(width*height);
    for(let p=0;p<luma.length;p++)luma[p]=(.2126*pixels[p*4]+.7152*pixels[p*4+1]+.0722*pixels[p*4+2])/255;
    all[state].push(luma);
   }
  }
  for(let k=0;k<frames;k++)for(let p=0;p<mask.length;p++)if(Math.abs(all[0][k][p]-all[1][k][p])>2/255)mask[p]=1;
  let alias=0,coverage=0,withVariance=0,backgroundVariance=0;
  for(let p=0;p<mask.length;p++)if(mask[p]){
   coverage++;const variances=[];
   for(let state=0;state<2;state++){let sum=0,sq=0;for(let k=0;k<frames;k++){const l=all[state][k][p];sum+=l;sq+=l*l;}variances.push(Math.max(0,sq/frames-(sum/frames)**2));}
   withVariance+=variances[0];backgroundVariance+=variances[1];alias+=Math.max(0,variances[0]-variances[1]);
  }
  return {alias,coverage,withVariance,backgroundVariance,frames,seconds,sampleHz:(frames-1)/seconds,width,height,stepMetres:step,pathMetres:step*(frames-1),mask:'union over with/without difference > 2/255',mode:'offline fixed-state spatial samples; seconds is nominal pan duration',post:false};
 }finally{c.position.copy(oldPos);c.quaternion.copy(oldQuat);c.updateMatrixWorld(true);set(true);for(const [o,visible]of legacy)o.visible=visible;r.setRenderTarget(oldTarget);r.info.autoReset=oldAuto;target.dispose();}
}
