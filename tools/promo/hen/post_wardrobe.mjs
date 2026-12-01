// The recorded insert on the loaf meets Hến's jacket just below the wrist.
// Project the visible hem, trousers and shoes from the frontal walk onto the
// same standing mark for the two longer portrait gates.
import {Matrix3,Matrix4,PerspectiveCamera,Vector4} from '../../../lib/three.module.js';
import {smooth} from './post_cut.mjs';

const sourceFrame=2810,W=1080,H=1920;
export const costumeFrame=sourceFrame;
const cutout={left:310,top:620,width:330,height:630};
const loaf='M209 137 L258 127 Q271 146 280 166 Q293 197 289 212 Q289 220 280 217 Q248 205 222 169 Z';
const silhouette=`<svg xmlns="http://www.w3.org/2000/svg" width="330" height="630">
 <path fill="white" d="M78 81 L128 23 L190 23 L233 80 L250 87 L264 87 L270 101 L296 126 Q301 135 292 147 L278 166
 L287 191 Q296 216 285 218 Q269 216 252 202 L241 192 L230 198 L227 230 L224 242
 L228 291 L228 378 L231 454 L231 517 L234 539 L247 549 L264 555 L268 563 L268 569
 Q249 578 229 581 L211 580 L186 572 L186 552 L181 535 L182 519 L181 509 L180 474 L177 416
 L172 376 L170 341 L164 298 L162 283 L158 287 L155 332 L151 388 L153 431 L160 469 L157 496
 L156 507 Q163 521 152 536 L141 549 Q130 558 111 559 L91 558 L90 548 Q93 540 108 525
 L113 514 L113 502 L110 487 L111 476 L106 446 L103 414 L100 374 L95 328 L92 291 L92 241
 L81 246 L66 263 L63 272 L75 281 L77 289 L70 293 L62 290 L62 304 Q62 317 56 315
 L53 310 L54 294 L49 299 L46 312 L43 320 L43 331 L39 334 L36 330 L35 336 L31 331
 L30 318 L31 302 L33 291 L34 273 L30 259 L28 251 L31 240 L36 230 L33 211 L34 183 L38 168
 L43 154 L48 148 L55 131 Z"/></svg>`;
function projection(record,f){
  const g=record.camera,c=new PerspectiveCamera(g.fov,W/H,.1,10000);
  c.position.fromArray(g.eye);c.lookAt(...g.site);c.setViewOffset(W,H,0,(g.offset-.045)*H,W,H);c.updateMatrixWorld(true);
  const pv=new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const phase=Math.min(10.85,Math.max(0,f/30-87.99)),yaw=.16;
  const x=-2+.085*Math.sin(yaw),z=62.72+.36*phase+.085*Math.cos(yaw);
  const zoom=1.018+.018*smooth((f-record.start)/(record.end-record.start-1));
  const top=(1-1/zoom)*.39;
  const columns=[new Vector4(Math.cos(yaw),0,-Math.sin(yaw),0),new Vector4(0,1,0,0),new Vector4(x,2.126,z,1)].map(v=>{
    v.applyMatrix4(pv);
    return [W*(v.x*zoom+v.w)/2,H*zoom*(-v.y/2+(.5-top)*v.w),v.w];
  });
  return new Matrix3().set(...[0,1,2].flatMap(j=>columns.map(v=>v[j])));
}
export async function wardrobe(sharp,photo,record){
  const crop=await sharp(photo,{raw:{width:W,height:H,channels:3}}).extract(cutout).joinChannel(
    await sharp(Buffer.from(silhouette)).extractChannel(3).png().toBuffer()).raw().toBuffer();
  const food=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="330" height="630"><path fill="white" d="${loaf}"/></svg>`)).extractChannel(3).raw().toBuffer();
  const clothes=Buffer.from(crop);
  for(let y=116;y<221;y++)for(let x=200;x<292;x++){
    const k=4*(y*cutout.width+x);
    if(food[k/4]||clothes[k]>1.20*clothes[k+1]&&clothes[k+1]>1.40*clothes[k+2])clothes[k+3]=0;
  }
  const from=projection(record,sourceFrame);
  return (plate,target,f,shift,parent)=>{
    const m=from.clone().multiply(projection(target,f).invert()).elements;
    // The loaf is closer to the lens than the coat. Register its two edges on
    // a recoverable row of this very frame before extending its rounded heel.
    const anchor=1260,left=target.name==='bread'?695:635,right=target.name==='bread'?933:863;
    let first,last,hits=0;
    for(let x=left;x<=right;x++){
      const k=3*(anchor*W+x),r=parent[k],g=parent[k+1],b=parent[k+2];
      if(r>70&&r>1.26*g&&g>1.62*b&&g>.36*r&&g<.77*r){
        first??=x;last=x;hits++;
      }
    }
    if(hits<60)throw Error('Thiếu mép bánh f'+f);
    const center=(first+last)/2,scale=(last-first)/47;
    for(let y=1160-shift;y<H;y++){
      const oldY=y+shift,xx=m[3]*oldY+m[6],yy=m[4]*oldY+m[7],ww=m[5]*oldY+m[8];
      for(let x=0,j=y*W*3;x<W;x++,j+=3){
        const w=m[2]*x+ww,sx=(m[0]*x+xx)/w-cutout.left,sy=(m[1]*x+yy)/w-cutout.top;
        if(sx>=0&&sy>=0&&sx<cutout.width-1&&sy<cutout.height-1){
          const u=Math.floor(sx),v=Math.floor(sy),dx=sx-u,dy=sy-v,k=4*(v*cutout.width+u),bottom=k+4*cutout.width;
          const at=c=>(1-dy)*((1-dx)*clothes[k+c]+dx*clothes[k+4+c])+dy*((1-dx)*clothes[bottom+c]+dx*clothes[bottom+4+c]);
          const alpha=at(3)/255;
          if(alpha)for(let c=0;c<3;c++)plate[j+c]+=(at(c)-plate[j+c])*alpha;
        }
        const fx=Math.round(569.5+(x-center)/scale)-cutout.left,fy=Math.round(800+(oldY-anchor)/scale)-cutout.top;
        if(fx>=200&&fx<292&&fy>=128&&fy<221){
          const k=fy*cutout.width+fx,alpha=food[k]/255;
          for(let c=0;c<3;c++)plate[j+c]+=(crop[4*k+c]-plate[j+c])*alpha;
        }
      }
    }
  };
}
