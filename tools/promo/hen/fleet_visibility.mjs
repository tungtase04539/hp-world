// Count exposed ship pixels against the depth buffer of the actual city, cast and pier.
// The colour pass is offscreen. Only the ordinary lit game render is captured for the film.
import * as T from 'three';
import {PORT_FLEET,FLEET_SECTORS} from '/js/lm/port_fleet_layout.js';
import {shipBuilder,drawPortShip,finishShipBatch} from '/js/lm/port_ship_kit.js';
import {waterLevelAt} from '/js/terrain.js';

let masks,target;
function makeMasks(){
  const {scene,tier}=__hp;
  const group=new T.Scene(),versions=[];
  const codes=new T.ShaderMaterial({
    uniforms:{code:{value:0}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform float code;void main(){gl_FragColor=vec4(code/255.0,0.,0.,1.);}',
    blending:T.NoBlending,depthWrite:false,
  });
  for(const [index,sector] of FLEET_SECTORS.entries()){
    const start=FLEET_SECTORS[index-1]?.end??-Infinity;
    for(const far of [false,true]){
      const source=scene.getObjectByName('port_sector_'+index+(far?'_far':'_near'));
      if(!source)throw Error('Missing live sector '+index);
      for(const s of PORT_FLEET.filter(s=>s.x>start&&s.x<=sector.end)){
        // Bake into world coordinates exactly as buildPortFleet does, including its far representation.
        const b=shipBuilder(source.material);
        b.push().translate(s.x,waterLevelAt(s.x,s.z),s.z).rotateY(s.yaw);
        drawPortShip(b,s,far?0:tier>=2?2:1);b.pop();
        const mesh=finishShipBatch(b,source.material,'mask_'+s.id);
        const material=codes.clone();material.uniforms.code.value=s.index+1;mesh.material=material;
        group.add(mesh);versions.push({mesh,source});
      }
    }
  }
  codes.dispose();
  return {group,versions};
}
export function visibleFleet(){
  masks??=makeMasks();
  const {renderer:r,camera,scene}=__hp, width=540,height=960;
  target??=new T.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false,samples:0});
  const savedTarget=r.getRenderTarget(),auto=r.autoClear,alpha=r.getClearAlpha(),color=r.getClearColor(new T.Color());
  const shadowUpdate=r.shadowMap.autoUpdate,pixels=new Uint8Array(width*height*4);
  try{
    r.shadowMap.autoUpdate=false;r.setRenderTarget(target);r.autoClear=true;r.render(scene,camera);
    r.autoClear=false;r.setClearColor(0,1);r.clear(true,false,false);
    for(const {mesh,source} of masks.versions)mesh.visible=source.visible;
    r.render(masks.group,camera);r.readRenderTargetPixels(target,0,0,width,height,pixels);
  }finally{
    r.setRenderTarget(savedTarget);r.autoClear=auto;r.setClearColor(color,alpha);r.shadowMap.autoUpdate=shadowUpdate;
  }
  const boxes=new Map();
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const code=pixels[4*(y*width+x)];if(!code)continue;
    const id=PORT_FLEET[code-1]?.id;if(!id)throw Error('Invalid ship mask '+code);
    if(!boxes.has(id))boxes.set(id,{id,pixels:0,x:[width,0],y:[height,0]});
    const b=boxes.get(id);b.pixels++;b.x[0]=Math.min(b.x[0],x);b.x[1]=Math.max(b.x[1],x);
    const top=height-1-y;b.y[0]=Math.min(b.y[0],top);b.y[1]=Math.max(b.y[1],top);
  }
  return [...boxes.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
// At full master size this requires 400 exposed pixels and a span of at least 24 by 8 pixels.
export function readable(b){
  return b.pixels>=100 && b.x[1]-b.x[0]+1>=12 && b.y[1]-b.y[0]+1>=4;
}
