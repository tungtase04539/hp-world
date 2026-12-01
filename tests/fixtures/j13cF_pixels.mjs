// Runs in the game page. Samples the saved lossless PNG, never WebGL readPixels.
// Report the old whole-silhouette statistic as well as independently defined
// facing body (N.V >= .75) and grazing edge (N.V <= .25), on BOTH cell colours.
export async function probeChessPNG(b64){
  const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();
  const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
  const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,cv.width,cv.height).data;
  const T=__hp.THREE,group=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),board=group.parent,camera=__hp.camera;
  const v=new T.Vector3(),rc=new T.Raycaster(),ndc=new T.Vector2(),m=new T.Matrix4(),worldMatrix=new T.Matrix4(),normalMatrix=new T.Matrix3(),normal=new T.Vector3(),box=new T.Box3(),colour=new T.Color();
  const meshes=group.children.filter(m=>m.isInstancedMesh&&/^[pnbrqk]$/.test(m.name)),results=[];
  board.updateMatrixWorld(true);
  const plane=new T.Plane(new T.Vector3(0,1,0),-board.getWorldPosition(new T.Vector3()).y);
  const median=a=>a.length?a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)]:null;
  const sample=(x,y)=>{const i=(Math.max(0,Math.min(cv.height-1,Math.floor(y*cv.height/innerHeight)))*cv.width+Math.max(0,Math.min(cv.width-1,Math.floor(x*cv.width/innerWidth))))*4;const rgb=[pixels[i],pixels[i+1],pixels[i+2]];return {x,y,rgb,lum:rgb.reduce((s,c,k)=>{c/=255;return s+[.2126,.7152,.0722][k]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0)};};
  const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const stats=(a,bg)=>a.length?{n:a.length,rgb:[0,1,2].map(k=>median(a.map(p=>p.rgb[k]))),luminance:median(a.map(p=>p.lum)),contrast:contrast(median(a.map(p=>p.lum)),bg)}:null;
  for(const mesh of meshes)for(let instance=0;instance<mesh.count;instance++){
    mesh.getMatrixAt(instance,m);if(Math.abs(m.determinant())<1e-9||Math.abs(m.elements[14])>.31)continue;
    mesh.getColorAt(instance,colour);const side=colour.r*.2126+colour.g*.7152+colour.b*.0722<.15?'dark':'light';
    const f=Math.round(m.elements[12]/.075+3.5),r=Math.round(3.5-m.elements[14]/.075),cell='abcdefgh'[f]+(r+1),square=(f+r)%2?'light':'dark';
    box.copy(mesh.geometry.boundingBox).applyMatrix4(m);const xs=[],ys=[];
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){v.set(x,y,z);board.localToWorld(v);v.project(camera);xs.push((v.x+1)*innerWidth/2);ys.push((1-v.y)*innerHeight/2);}
    worldMatrix.multiplyMatrices(mesh.matrixWorld,m);normalMatrix.getNormalMatrix(worldMatrix);
    const silhouette=[],body=[],rim=[],background=[];
    for(let y=Math.floor(Math.min(...ys))-3;y<=Math.ceil(Math.max(...ys))+3;y++)for(let x=Math.floor(Math.min(...xs))-5;x<=Math.ceil(Math.max(...xs))+5;x++){
      if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;
      ndc.set((x+.5)/innerWidth*2-1,1-(y+.5)/innerHeight*2);rc.setFromCamera(ndc,camera);const hits=rc.intersectObjects(meshes,false),hit=hits[0];
      if(hit&&hit.object===mesh&&hit.instanceId===instance){
        const pixel=sample(x+.5,y+.5);normal.copy(hit.normal||hit.face.normal).applyNormalMatrix(normalMatrix);
        pixel.facing=Math.max(0,-normal.dot(rc.ray.direction));silhouette.push(pixel);
        if(pixel.facing>=.75)body.push(pixel);if(pixel.facing<=.25)rim.push(pixel);continue;
      }
      if(hit||!rc.ray.intersectPlane(plane,v))continue;board.worldToLocal(v);
      if(Math.abs(v.x-m.elements[12])<.035&&Math.abs(v.z-m.elements[14])<.035)background.push(sample(x+.5,y+.5));
    }
    const bg=median(background.map(p=>p.lum));results.push({kind:mesh.name,instance,cell,side,square,bounds:{minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)},background:stats(background,bg),silhouette:stats(silhouette,bg),body:stats(body,bg),rim:stats(rim,bg)});
  }
  return {method:'lossless PNG; sRGB linear luminance; raycast silhouette; body N.V>=.75; grazing rim N.V<=.25',dpr:devicePixelRatio,width:img.width,height:img.height,exposure:__hp.renderer.toneMappingExposure,pieces:results};
}
