import * as THREE from 'three';
import {contentText, uiFormat, uiPlain, drawUiText} from './shared/ui_text.js';

export const KM_BUDGET = Object.freeze({lod0Tris:60, liteTris:20, calls:2});
export function kmLod(tier) {
  if(!Number.isInteger(tier)||tier<0||tier>3)throw TypeError('KM tier must be an integer 0..3');
  return tier>=2?'lod0':'lite';
}
function shape(lod) {
  const body=[],faces=[],colors=[],uv=[];
  const cream=new THREE.Color('#E9E6DC'),green=new THREE.Color('#2E7D4F');
  function tri(a,b,c,color) {for(const p of [a,b,c]){body.push(...p);colors.push(color.r,color.g,color.b);}}
  function quad(a,b,c,d,color) {tri(a,b,c,color);tri(a,c,d,color);}
  function box(y0,y1,color,top,bottom) {
    const w=.2,d=.125;
    quad([-w,y0,d],[w,y0,d],[w,y1,d],[-w,y1,d],color);
    quad([w,y0,-d],[-w,y0,-d],[-w,y1,-d],[w,y1,-d],color);
    quad([w,y0,d],[w,y0,-d],[w,y1,-d],[w,y1,d],color);
    quad([-w,y0,-d],[-w,y0,d],[-w,y1,d],[-w,y1,-d],color);
    if(top)quad([-w,y1,d],[w,y1,d],[w,y1,-d],[-w,y1,-d],color);
    if(bottom)quad([-w,y0,-d],[w,y0,-d],[w,y0,d],[-w,y0,d],color);
  }
  box(0,.9,cream,lod==='lod0',lod==='lod0');
  if(lod==='lite')box(.9,1.1,green,true,false);
  else {
    const n=8,d=.125;
    for(let i=0;i<n;i++){
      const a=i*Math.PI/n,b=(i+1)*Math.PI/n,ax=.2*Math.cos(a),ay=.9+.2*Math.sin(a),bx=.2*Math.cos(b),by=.9+.2*Math.sin(b);
      quad([ax,ay,d],[ax,ay,-d],[bx,by,-d],[bx,by,d],green);
      tri([0,.9,d],[ax,ay,d],[bx,by,d],green);
      tri([0,.9,-d],[bx,by,-d],[ax,ay,-d],green);
    }
    quad([-.2,.9,-d],[.2,.9,-d],[.2,.9,d],[-.2,.9,d],green);
  }
  // Five millimetres survives Float32 rounding at the corridor's world scale.
  faces.push(-.18,.17,.13,.18,.17,.13,.18,.79,.13,-.18,.17,.13,.18,.79,.13,-.18,.79,.13);
  uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
  return {body,faces,colors,uv};
}
function merged(local,records,withColor) {
  const source=withColor?local.body:local.faces,count=source.length,template=new Float32Array(count*records.length);
  const positions=new Float32Array(template.length),colors=[],uv=[];
  records.forEach((r,index)=>{
    const {x,z,yaw,k}=r.post,c=Math.cos(yaw),s=Math.sin(yaw);
    for(let i=0;i<count;i+=3){template[index*count+i]=x+c*source[i]+s*source[i+2];template[index*count+i+1]=source[i+1];template[index*count+i+2]=z-s*source[i]+c*source[i+2];}
    if(withColor)colors.push(...local.colors);
    else for(let i=0;i<local.uv.length;i+=2){const column=(k-1)%5,row=Math.floor((k-1)/5);uv.push((column+.025+local.uv[i]*.95)/5,1-(row+.025+(1-local.uv[i+1])*.95)/2);}
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  if(withColor){positions.set(template);geometry.computeVertexNormals();positions.fill(0);}
  if(withColor)geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  else geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.boundingBox=new THREE.Box3();geometry.boundingSphere=new THREE.Sphere();
  return {geometry,template,count};
}

// The asynchronous initialization waits for the UI face before painting once.
// Residency changes thereafter only touch the two preallocated vertex buffers.
export function createKmPosts({data,textTable,tier,groundAt,createCanvas}) {
  const lod=kmLod(tier);
  if(!Array.isArray(data?.posts)||typeof groundAt!=='function')throw TypeError('KM data and groundAt required');
  const seen=new Set();
  for(const p of data.posts){if(!Number.isInteger(p.k)||p.k<1||p.k>10||seen.has(p.k)||![p.x,p.z,p.yaw].every(Number.isFinite)||typeof p.cell!=='string')throw TypeError('KM post invalid');seen.add(p.k);}
  return initialize();
  async function initialize() {
    const title=contentText(textTable,'km_post.name','vi');
    if(globalThis.document?.fonts)await document.fonts.load('600 32px "Be Vietnam Pro"',uiPlain(title));
    const canvas=createCanvas?createCanvas():document.createElement('canvas');
    canvas.width=tier>=2?1024:512;canvas.height=tier>=2?512:256;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('KM canvas unavailable');
    ctx.fillStyle='#E9E6DC';ctx.fillRect(0,0,canvas.width,canvas.height);
    const w=canvas.width/5,h=canvas.height/2;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#1F2622';
    for(const p of data.posts){const x=((p.k-1)%5+.5)*w,y=Math.floor((p.k-1)/5)*h;
      ctx.font=`600 ${h*.13}px "Be Vietnam Pro", sans-serif`;
      drawUiText(ctx,contentText(textTable,'km_post.name','vi'),x,y+h*.26,w*.9);
      ctx.font=`600 ${h*.43}px "Be Vietnam Pro", sans-serif`;
      drawUiText(ctx,uiFormat(contentText(textTable,'km_post.number','vi'),{km:p.k}),x,y+h*.65,w*.88);
    }
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
    const records=data.posts.map(post=>({post,shown:false,y:0})),byCell=new Map();
    records.forEach((r,i)=>{if(!byCell.has(r.post.cell))byCell.set(r.post.cell,[]);byCell.get(r.post.cell).push(i);});
    const local=shape(lod),batches=[merged(local,records,true),merged(local,records,false)];
    const materials=[new THREE.MeshLambertMaterial({vertexColors:true}),new THREE.MeshBasicMaterial({map:texture,toneMapped:false})];
    const group=new THREE.Group();group.name='doson_km';group.visible=false;
    batches.forEach((b,i)=>{const mesh=new THREE.Mesh(b.geometry,materials[i]);mesh.name=i?'km_faces':'km_bodies';mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);});
    let textureBytes=0;
    for(let w=canvas.width,h=canvas.height;;w=Math.max(1,w/2),h=Math.max(1,h/2)){textureBytes+=w*h*4;if(w===1&&h===1)break;}
    const triangles=(local.body.length+local.faces.length)/9;
    let disposed=false,shown=0;
    function bounds() {
      for(const b of batches){const box=b.geometry.boundingBox,sphere=b.geometry.boundingSphere,a=b.geometry.attributes.position.array;box.makeEmpty();
        for(let r=0;r<records.length;r++)if(records[r].shown)for(let j=r*b.count;j<(r+1)*b.count;j+=3){box.min.x=Math.min(box.min.x,a[j]);box.min.y=Math.min(box.min.y,a[j+1]);box.min.z=Math.min(box.min.z,a[j+2]);box.max.x=Math.max(box.max.x,a[j]);box.max.y=Math.max(box.max.y,a[j+1]);box.max.z=Math.max(box.max.z,a[j+2]);}
        if(shown){box.getCenter(sphere.center);sphere.radius=box.min.distanceTo(box.max)/2;}else{sphere.center.set(0,0,0);sphere.radius=0;}
      }
      group.visible=shown>0;
    }
    function setResident(key,on) {
      if(disposed)return;let changed=false;
      for(const i of byCell.get(key)??[]){const r=records[i],y=on?groundAt(r.post.x,r.post.z):null,next=!!on&&Number.isFinite(y);
        if(next===r.shown&&(!next||r.y===y))continue;
        if(next!==r.shown)shown+=next?1:-1;r.shown=next;r.y=next?y:0;changed=true;
        for(const b of batches){const attribute=b.geometry.attributes.position,a=attribute.array,start=i*b.count,end=start+b.count;
          if(next)for(let j=start;j<end;j+=3){a[j]=b.template[j];a[j+1]=b.template[j+1]+y;a[j+2]=b.template[j+2];}else a.fill(0,start,end);
          attribute.addUpdateRange(start,b.count);attribute.needsUpdate=true;
        }
      }
      if(changed)bounds();
    }
    function stats() {return disposed?{posts:0,shown:0,calls:0,triangles:0,textureBytes:0}:{posts:records.length,shown,calls:shown?2:0,triangles:shown?triangles*records.length:0,textureBytes};}
    function dispose() {if(disposed)return;disposed=true;shown=0;group.visible=false;group.removeFromParent();group.clear();for(const b of batches)b.geometry.dispose();for(const m of materials)m.dispose();texture.dispose();byCell.clear();records.length=0;}
    return {group,setResident,stats,dispose};
  }
}
