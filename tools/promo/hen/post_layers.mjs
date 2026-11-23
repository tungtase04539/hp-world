// Screen-space passes for the photographed actor. Use the production camera and
// depth buffer both for uncovering N1 and for keeping residents in front of Hến.
import * as T from 'three';

const patch = document.createElement('canvas');
const painter = patch.getContext('2d', {willReadFrequently:true});
const markerScene = new T.Scene();
const marker = new T.Mesh(new T.PlaneGeometry(1.8, 2.4), new T.MeshBasicMaterial({
  color:0xff00ff, toneMapped:false, side:T.DoubleSide, depthWrite:false
}));
markerScene.add(marker);
function image(canvas) { return canvas.toDataURL('image/png').split(',')[1]; }

export function actorLayers({renderer,camera,stage,settings,ctx,W,H,mark,ground,crop,compose,f,actors,props,legacy}){
  const base=new T.Vector3(mark.x,ground,mark.z);
  const towards=camera.position.clone().sub(base).setY(0).normalize();
  const right=new T.Vector3(towards.z,0,-towards.x);
  // The photographed sagittal plane passes through the dressed torso. Positive
  // horizontal coordinates always run to screen right, also on the lake side view.
  const origin=base.clone().addScaledVector(towards,.055);
  const project=(x,y)=>{
    const p=origin.clone().addScaledVector(right,x);p.y+=y;p.project(camera);
    return [((p.x+1)/2-crop.left)*crop.zoom*W,((1-p.y)/2-crop.top)*crop.zoom*H];
  };
  const quad=[project(-.5,0),project(.5,0),project(.5,1.68),project(-.5,1.68)];
  const bounds=[project(-.80,-.15),project(.80,-.15),project(.80,1.98),project(-.80,1.98)];
  const x=Math.max(0,Math.floor(Math.min(...bounds.map(p=>p[0])))-10);
  const y=Math.max(0,Math.floor(Math.min(...bounds.map(p=>p[1])))-10);
  const w=Math.min(W,Math.ceil(Math.max(...bounds.map(p=>p[0])))+10)-x;
  const h=Math.min(H,Math.ceil(Math.max(...bounds.map(p=>p[1])))+10)-y;
  if(w<=0||h<=0)return {quad,rect:null};
  const rect=[x,y,w,h];
  patch.width=w;patch.height=h;
  if(legacy){
    painter.drawImage(ctx.canvas,x,y,w,h,0,0,w,h);
    return {quad,rect,clean:image(patch)};
  }
  const original=ctx.getImageData(x,y,w,h).data;
  const hidden=[actors.hen.group,props.bread,props.crumbs].filter(o=>o.visible);
  for(const o of hidden)o.visible=false;
  try{
    renderer.render(stage,camera);compose(f);
    const plate=ctx.getImageData(x,y,w,h);
    painter.putImageData(plate,0,0);
    const clean=image(patch);
    marker.position.copy(origin);marker.position.y+=.92;
    marker.rotation.y=Math.atan2(towards.x,towards.z);marker.updateMatrixWorld(true);
    const auto=renderer.autoClear;renderer.autoClear=false;
    try{renderer.render(markerScene,camera);}finally{renderer.autoClear=auto;}
    compose(f);
    const depth=ctx.getImageData(x,y,w,h).data;
    let pixels=0;
    for(let i=0;i<depth.length;i+=4){
      const a=plate.data;
      const changed=Math.max(Math.abs(original[i]-a[i]),Math.abs(original[i+1]-a[i+1]),Math.abs(original[i+2]-a[i+2]))>1;
      if(changed)pixels++;
      const exposed=Math.min(depth[i],depth[i+2])-depth[i+1];
      a[i]=changed?255:0;a[i+1]=Math.min(255,Math.max(0,exposed));a[i+2]=0;
    }
    painter.putImageData(plate,0,0);
    return {quad,rect,pixels,clean,mask:image(patch)};
  }finally{for(const o of hidden)o.visible=true;}
}
