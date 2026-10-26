import {EXP_MALL} from '../lm/exp_data.js';
// Same facade station as expmall's canopy/sign. The marker and interaction stay
// outside the solid shell; entering switches to the existing isolated room scene.
export function expansionMallEntrance(){
 const a=EXP_MALL[30],b=EXP_MALL[0],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
 const wallX=a[0]+dx*52/len,wallZ=a[1]+dz*52/len;
 // EXP_MALL is clockwise in x/z; onWall's +z is the outward normal.
 const nx=-dz/len,nz=dx/len;
 return {id:'exp-mall',kind:'mall',type:'mall',label:'Trung tâm thương mại',
   wallX,wallZ,x:wallX+nx*1.4,z:wallZ+nz*1.4,yaw:Math.atan2(nx,nz),soloOnly:true};
}
