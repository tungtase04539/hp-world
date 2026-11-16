// CIEDE2000 on owner evidence only. Never imports photo colours into game assets.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readBmp} from './bitmap.mjs';
export function lab(rgb){const [r,g,b]=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}),f=v=>v>.008856?Math.cbrt(v):7.787*v+16/116,x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)];}
export function deltaE(a,b){const [L1,a1,b1]=a,[L2,a2,b2]=b,rad=Math.PI/180,C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),C=(C1+C2)/2,G=.5*(1-Math.sqrt(C**7/(C**7+25**7))),A1=(1+G)*a1,A2=(1+G)*a2,c1=Math.hypot(A1,b1),c2=Math.hypot(A2,b2),h=(x,y)=>(Math.atan2(y,x)/rad+360)%360,h1=h(A1,b1),h2=h(A2,b2),dL=L2-L1,dC=c2-c1;
 let dh=c1*c2===0?0:h2-h1;if(dh>180)dh-=360;if(dh< -180)dh+=360;const dH=2*Math.sqrt(c1*c2)*Math.sin(dh*rad/2),l=(L1+L2)/2,c=(c1+c2)/2,H=c1*c2===0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:(h1+h2+(h1+h2<360?360:-360))/2;
 const T=1-.17*Math.cos((H-30)*rad)+.24*Math.cos(2*H*rad)+.32*Math.cos((3*H+6)*rad)-.20*Math.cos((4*H-63)*rad),SL=1+.015*(l-50)**2/Math.sqrt(20+(l-50)**2),SC=1+.045*c,SH=1+.015*c*T,RT=-2*Math.sqrt(c**7/(c**7+25**7))*Math.sin(60*Math.exp(-(((H-275)/25)**2))*rad),x=dL/SL,y=dC/SC,z=dH/SH;return Math.sqrt(x*x+y*y+z*z+RT*y*z);}
const E=process.argv[2]&&path.resolve(process.argv[2]);
if(E&&process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const photo=readBmp(path.join(E,'evidence/N081.bmp')),game=readBmp(path.join(E,'evidence/render_N081.bmp'));
 const sample=(im,[x,y],radius=3)=>{const channels=[[],[],[]];for(let v=y-radius;v<=y+radius;v++)for(let u=x-radius;u<=x+radius;u++)im.get(u,v).forEach((c,k)=>channels[k].push(c));return channels.map(c=>c.sort((a,b)=>a-b)[Math.floor(c.length/2)]);};
 const points=[['body_lit',[454,548],[443,555],3],['stand_lit',[742,1090],[749,1080],3],['head_centre',[666,700],[680,670],5],['head_outer',[743,747],[761,723],4],['white_ring',[665,544],[683,507],0],['rim',[650,509],[670,470],1]];
 const rows=points.map(([region,p,q,r])=>{const a=sample(photo,p,r),b=sample(game,q,r);return {region,photoPoint:p,renderPoint:q,radius:r,photoRGB:a,renderRGB:b,deltaE2000:deltaE(lab(a),lab(b))};});
 const result={method:'Median RGB in corresponding lit material regions, CIE Lab D65 and CIEDE2000. Render uses production tone mapping/daylight. The detail view removes the existing D8 occluder only in the QA fixture; the complete scene is retained alongside it.',limit:8,pass:rows.every(r=>r.deltaE2000<=8),rows};fs.writeFileSync(path.join(E,'owner/do_mau.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}
