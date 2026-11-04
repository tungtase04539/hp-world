// Executed in the page against a saved, lossless RTX PNG.
export async function probeChessDetail(b64){
  const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,image.width,image.height).data;
  const T=__hp.THREE,group=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),camera=__hp.camera,dpr=image.width/innerWidth,results=[];
  const board=group.parent,plane=new T.Plane(new T.Vector3(0,1,0),-board.getWorldPosition(new T.Vector3()).y),cellPoint=new T.Vector3();
  const matrix=new T.Matrix4(),v=new T.Vector3(),normal=new T.Vector3(),nm=new T.Matrix3(),ray=new T.Raycaster(),ndc=new T.Vector2(),colour=new T.Color();
  const median=a=>a.length?a.sort((a,b)=>a-b)[a.length>>1]:null;
  const sample=(x,y)=>{const k=(y*image.width+x)*4,rgb=[pixels[k],pixels[k+1],pixels[k+2]];return {rgb,L:rgb.reduce((s,c,i)=>{c/=255;return s+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0)};};
  group.updateMatrixWorld(true);
  // The continuity gate always uses the dark-cell luminance, including pieces
  // standing on cream cells. Avoid pieces when sampling the shared reference.
  const bodies=group.children.filter(m=>/^[pnbrqk]$/.test(m.name)),darkSamples=[];
  for(let file=0;file<8;file++)for(let rank=0;rank<8;rank++)if((file+rank)%2===0){
    for(const dx of [-.026,.026])for(const dz of [-.026,.026]){
      v.set((file-3.5)*.075+dx,0,(3.5-rank)*.075+dz);board.localToWorld(v);v.project(camera);
      ndc.set(v.x,v.y);ray.setFromCamera(ndc,camera);if(ray.intersectObjects(bodies,false).length)continue;
      const x=Math.floor((v.x+1)*image.width/2),y=Math.floor((1-v.y)*image.height/2);
      if(x>=0&&x<image.width&&y>=0&&y<image.height)darkSamples.push(sample(x,y).L);
    }
  }
  const darkCellL=median(darkSamples);
  for(const mesh of group.children.filter(m=>/^[pnbrqk]$/.test(m.name)))for(let instance=0;instance<mesh.count;instance++){
    mesh.getMatrixAt(instance,matrix);if(Math.abs(matrix.determinant())<1e-9||Math.abs(matrix.elements[14])>.31)continue;
    mesh.getColorAt(instance,colour);const side=colour.r*.2126+colour.g*.7152+colour.b*.0722<.15?'dark':'light';
    const file=Math.round(matrix.elements[12]/.075+3.5),rank=Math.round(3.5-matrix.elements[14]/.075),cell='abcdefgh'[file]+(rank+1);
    const proxy=new T.Mesh(mesh.geometry,mesh.material);proxy.matrixAutoUpdate=false;proxy.matrixWorld.multiplyMatrices(mesh.matrixWorld,matrix);nm.getNormalMatrix(proxy.matrixWorld);
    // The outline moves vertices in clip space. Reconstruct that same rendered
    // hull for the raycast contour; shading samples still use the body normals.
    const outline=group.children.find(m=>m.userData.chessOutline===mesh.name&&m.visible),buffer=__hp.renderer.getDrawingBufferSize(new T.Vector2());
    let contour=proxy;
    if(outline&&side==='dark'){
      const geometry=outline.geometry.clone(),pos=geometry.attributes.position,normals=geometry.attributes.outlineNormal,localToView=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,proxy.matrixWorld),clip=new T.Vector4(),nclip=new T.Vector4(),nview=new T.Vector3();
      for(let i=0;i<pos.count;i++){
        clip.set(pos.getX(i),pos.getY(i),pos.getZ(i),1).applyMatrix4(localToView).applyMatrix4(camera.projectionMatrix);
        nview.fromBufferAttribute(normals,i).transformDirection(localToView);nclip.set(nview.x,nview.y,nview.z,0).applyMatrix4(camera.projectionMatrix);
        let dx=nclip.x*clip.w-clip.x*nclip.w,dy=nclip.y*clip.w-clip.y*nclip.w;const length=Math.max(1e-6,Math.hypot(dx,dy));dx/=length;dy/=length;
        const thickness=outline.userData.outlinePixels??1.2;
        v.set(clip.x/clip.w+dx*2*thickness/buffer.x,clip.y/clip.w+dy*2*thickness/buffer.y,clip.z/clip.w).unproject(camera);pos.setXYZ(i,v.x,v.y,v.z);
      }
      geometry.computeBoundingBox();geometry.computeBoundingSphere();contour=new T.Mesh(geometry,outline.material);contour.updateMatrixWorld(true);
    }
    const box=mesh.geometry.boundingBox,points=[];
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){v.set(x,y,z).applyMatrix4(proxy.matrixWorld).project(camera);points.push([(v.x+1)*image.width/2,(1-v.y)*image.height/2]);}
    const pad=outline?Math.ceil(3*dpr):2,left=Math.max(1,Math.floor(Math.min(...points.map(p=>p[0])))-pad),top=Math.max(1,Math.floor(Math.min(...points.map(p=>p[1])))-pad),right=Math.min(image.width-2,Math.ceil(Math.max(...points.map(p=>p[0])))+pad),bottom=Math.min(image.height-2,Math.ceil(Math.max(...points.map(p=>p[1])))+pad),w=right-left+1,h=bottom-top+1;
    const mask=new Uint8Array(w*h),up=[],wall=[],maxChannels=[],background=[];
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      ndc.set((x+.5)/image.width*2-1,1-(y+.5)/image.height*2);ray.setFromCamera(ndc,camera);const hit=ray.intersectObject(proxy,false)[0];
      if(contour===proxy?hit:ray.intersectObject(contour,false)[0])mask[(y-top)*w+x-left]=1;
      if(hit){normal.copy(hit.normal||hit.face.normal).applyNormalMatrix(nm);const p=sample(x,y);maxChannels.push(...p.rgb);if(normal.y>.5)up.push(p.L);if(Math.abs(normal.y)<.3)wall.push(p.L);}
      else if(ray.ray.intersectPlane(plane,cellPoint)){board.worldToLocal(cellPoint);if(Math.abs(cellPoint.x-matrix.elements[12])<.035&&Math.abs(cellPoint.z-matrix.elements[14])<.035)background.push(sample(x,y).L);}
    }
    const bg=median(background),boundary=[],dark=new Set();let area=0;
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;if(!mask[k])continue;area++;
      if(mask[k-1]&&mask[k+1]&&mask[k-w]&&mask[k+w])continue;
      const p=sample(left+x,top+y),good=p.L>=2*darkCellL;boundary.push({x:left+x,y:top+y,L:p.L,good});if(!good)dark.add(k);
    }
    // Longest connected dark run on the 8-neighbour silhouette contour.
    let longestGap=0;while(dark.size){const stack=[dark.values().next().value];dark.delete(stack[0]);let n=0;while(stack.length){const k=stack.pop();n++;for(const dy of [-1,0,1])for(const dx of [-1,0,1]){const q=k+dy*w+dx;if(dark.delete(q))stack.push(q);}}longestGap=Math.max(longestGap,n);}
    let rect=Infinity;
    for(let angle=0;angle<Math.PI/2;angle+=Math.PI/360){const c=Math.cos(angle),s=Math.sin(angle);let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const p of boundary){const x=p.x*c+p.y*s,y=-p.x*s+p.y*c;xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}rect=Math.min(rect,(xmax-xmin+1)*(ymax-ymin+1));}
    results.push({kind:mesh.name,cell,side,square:(file+rank)%2?'light':'dark',boundaryPixels:boundary.length,continuity:boundary.filter(p=>p.good).length/boundary.length,longestGap,backgroundL:bg,darkCellL,upL:median(up),sideL:median(wall),gradient:median(up)/median(wall),maxChannel:Math.max(...maxChannels),fill:area/rect,bounds:{x:left,y:top,width:w,height:h},dpr});
    if(contour!==proxy)contour.geometry.dispose();
  }
  return {method:'1 device-pixel raycast mask; inner 4-neighbour boundary; longest 8-connected dark run; linear luminance >=2x dark cell on either square colour; normal in world space',darkCellL,pieces:results};
}
