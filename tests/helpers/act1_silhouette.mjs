import * as THREE from 'three';
// Rasterize the projected triangle union; no normal/material assumptions enter
// the silhouette statistic. A 256px object height keeps subpixel error small.
export function silhouetteFill(geometry,pitchDegrees,yaw=Math.PI/2){
  const camera=new THREE.PerspectiveCamera(40,1280/720,.01,10),pitch=pitchDegrees*Math.PI/180;
  camera.position.set(0,.04+Math.sin(pitch),Math.cos(pitch));camera.lookAt(0,.04,0);camera.updateMatrixWorld();
  const rotation=new THREE.Matrix4().makeRotationY(yaw),p=geometry.attributes.position,v=new THREE.Vector3(),points=[];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(rotation).project(camera);points.push([v.x*1280,v.y*720]);}
  const xmin=Math.min(...points.map(p=>p[0])),xmax=Math.max(...points.map(p=>p[0])),ymin=Math.min(...points.map(p=>p[1])),ymax=Math.max(...points.map(p=>p[1])),scale=256/(ymax-ymin),w=Math.ceil((xmax-xmin)*scale)+4,h=260,mask=new Uint8Array(w*h);
  for(const p of points){p[0]=(p[0]-xmin)*scale+1;p[1]=(p[1]-ymin)*scale+1;}
  for(let i=0;i<points.length;i+=3){const a=points[i],b=points[i+1],c=points[i+2],det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-9)continue;
    for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
      const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/det,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/det;
      if(u>=0&&v>=0&&u+v<=1)mask[y*w+x]=1;
    }
  }
  let area=0;const edge=[];
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(mask[i]){area++;if(!mask[i-1]||!mask[i+1]||!mask[i-w]||!mask[i+w])edge.push([x,y]);}}
  let rectangle=Infinity;
  for(let angle=0;angle<Math.PI/2;angle+=Math.PI/720){const c=Math.cos(angle),s=Math.sin(angle);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const p of edge){const x=p[0]*c+p[1]*s,y=-p[0]*s+p[1]*c;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}rectangle=Math.min(rectangle,(x1-x0+1)*(y1-y0+1));}
  return area/rectangle;
}
