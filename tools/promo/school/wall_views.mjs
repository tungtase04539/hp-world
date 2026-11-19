import fs from 'node:fs';
import path from 'node:path';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
import {basis,uv,at,centre} from '../../../js/lm/thptnq_geometry.js';

export async function captureWallViews(page,frame,out,side){
  const views=[];
  for(const id of ['S9','S8','S2']){
    const q=NQ_PLAN.elements[id],h=NQ_PLAN.elements[id==='S9'?'D8':'D7'];let f=basis(...h.yard_face);
    if(uv(f,centre(h.poly))[1]>0)f=basis(...h.yard_face.slice().reverse());
    const p=q.poly.map(p=>uv(f,p)),lo=Math.min(...p.map(p=>p[0])),hi=Math.max(...p.map(p=>p[0])),back=Math.min(...p.map(p=>p[1])),front=Math.max(...p.map(p=>p[1])),mid=(lo+hi)/2;
    const xyz=(u,y,v)=>{const p=at(f,u,v);return [p[0],y+NQ_PLAN.Y0,p[1]];};
    const presets=[
      ['yard',xyz(mid,1.8,front+4),xyz(mid,3.6,back+2),62],
      ['top',xyz(id==='S9'?lo+.8:hi-.8,h.upperFloor+1.6,front-.3),xyz(mid,3.8,front+4),65],
      ['veranda',xyz(mid+.4,h.upperFloor+1.5,front+.75),xyz(mid,4.7,back+2),65],
      ['front-return',xyz(mid,3.65,back+.8),xyz(mid,3.65,front+1),75],
      ['back',xyz(mid,3.7,front-.4),xyz(mid,4.4,back),70],
      ['left',xyz(mid,2.5,front-.5),xyz(lo,2.6,back+3),70],
      ['right',xyz(mid,2.5,front-.5),xyz(hi,2.6,back+3),70],
      ['soffit',xyz(mid,1.0,front+.5),xyz(mid,3.4,back+2),80],
      ['ceiling',xyz(mid,5.7,back+.7),xyz(mid,7.33,front-.7),85],
      ['plinth',xyz(mid,1,front+.5),xyz(lo,.2,front-1),70],
    ];
    for(const [face,position,look,fov]of presets)views.push({id,face,position,look,fov});
  }
  await page.evaluate(()=>window.__hp.hooks.on('frame',()=>{
    const p=window.__wallView;if(!p)return;const c=window.__hp.camera;
    c.position.set(...p.position);c.lookAt(...p.look);c.fov=p.fov;c.near=.04;c.updateProjectionMatrix();c.updateMatrixWorld(true);
  }));
  const onlyAt=process.argv.indexOf('--wall-view-only'),selected=onlyAt>=0?views.filter(v=>v.face===process.argv[onlyAt+1]):views;
  for(const [i,view]of selected.entries()){
    await page.evaluate(p=>{window.__wallView=p;},view);
    await frame('warm',i,false,1);const r=await frame('warm',i,true,1);
    const file='wall_'+view.id+'_'+view.face+'.png';fs.writeFileSync(path.join(out,file),Buffer.from(r.png,'base64'));
    fs.writeFileSync(path.join(out,file.replace('.png','.json')),JSON.stringify({view,tier:side.tier,gpu:side.gpu,canvas:side.canvas,quality:side.quality,build:side.build},null,2)+'\n');
  }
  side.wallViews=selected;
}
