// Runs in Chromium; all measurements and crops come from the saved PNGs.
export async function probeChessAO(images){
  const host=!Array.isArray(images);if(host)images=images.images;
  const decoded=await Promise.all(images.map(async png=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);return {canvas:c,pixels:g.getImageData(0,0,c.width,c.height).data};}));
  const T=__hp.THREE,group=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),board=group.parent,camera=__hp.camera,v=new T.Vector3(),ndc=new T.Vector2(),ray=new T.Raycaster();
  const meshes=group.children.filter(m=>m.isInstancedMesh&&/^[pnbrqk]$/.test(m.name)),seen=new Set(),samples=[],bounds={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
  const luminance=(image,x,y)=>{const i=(y*image.canvas.width+x)*4;return [0,1,2].reduce((s,k)=>{let c=image.pixels[i+k]/255;return s+[.2126,.7152,.0722][k]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0);};
  const cells=host?[['c3',-.1125,.1125],['c4',-.1125,.0375],['d4',-.0375,.0375]]:[['c3',-.1125,.1125],['d4',-.0375,.0375]];
  for(const [cell,cx,cz]of cells){
    for(const dx of [-.075,.075])for(const dz of [-.075,.075])for(const y of [0,.06]){
      v.set(cx+dx,y,cz+dz);board.localToWorld(v);v.project(camera);const x=(v.x+1)*innerWidth/2*devicePixelRatio,sy=(1-v.y)*innerHeight/2*devicePixelRatio;
      bounds.left=Math.min(bounds.left,x);bounds.right=Math.max(bounds.right,x);bounds.top=Math.min(bounds.top,sy);bounds.bottom=Math.max(bounds.bottom,sy);
    }
    for(let radius=.023;radius<=.061;radius+=.002)for(let a=0;a<64;a++){
      v.set(cx+radius*Math.cos(a*Math.PI/32),.0015,cz+radius*Math.sin(a*Math.PI/32));board.localToWorld(v);v.project(camera);ndc.set(v.x,v.y);ray.setFromCamera(ndc,camera);if(ray.intersectObjects(meshes,false).length)continue;
      const x=Math.round((v.x+1)*innerWidth/2*devicePixelRatio),y=Math.round((1-v.y)*innerHeight/2*devicePixelRatio),key=x+','+y;if(seen.has(key))continue;seen.add(key);samples.push({cell,x,y,luminances:decoded.map(im=>luminance(im,x,y))});
    }
  }
  const average=index=>samples.reduce((s,p)=>s+p.luminances[index],0)/samples.length,off=average(0),before=average(1),after=average(2);
  const crop={x:Math.floor(bounds.left),y:Math.floor(bounds.top),width:Math.ceil(bounds.right)-Math.floor(bounds.left),height:Math.ceil(bounds.bottom)-Math.floor(bounds.top)};
  const crops=decoded.map(({canvas})=>{const c=document.createElement('canvas');c.width=crop.width;c.height=crop.height;c.getContext('2d').drawImage(canvas,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);return c.toDataURL('image/png').split(',')[1];});
  return {cells:cells.map(c=>c[0]),strengths:[0,.432,.324],off,before,after,reduction:1-(off-after)/(off-before),samples,crop,crops};
}
