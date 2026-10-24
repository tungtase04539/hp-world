// D13b: decoding and terrain preparation never run in the gameplay thread.
import { groundHeightNoDeck } from './terrain.js';
self.onmessage = async ({data:m}) => {
  try {
    if(m.kind==='tile') {
      const r=await fetch(m.url);if(!r.ok)throw Error(`HLOD ${r.status}`);
      const packed=await r.arrayBuffer(),magic=new Uint8Array(packed,0,Math.min(2,packed.byteLength));
      // Some static hosts attach Content-Encoding to .gz; fetch has already
      // decoded those responses. Accept either transport representation.
      const b=magic[0]===31&&magic[1]===139?await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():packed;
      const n=new DataView(b).getUint32(0,true);
      if(b.byteLength!==4+n*18||n>2000000)throw Error('Invalid HLOD buffer');
      const position=new Float32Array(b,4,n*3),normal=new Int8Array(b,4+n*12,n*3),color=new Uint8Array(b,4+n*15,n*3);
      const cache=new Map();
      for(let i=0;i<n;i++) {
        const x=position[i*3]+m.x*1000,z=position[i*3+2]+m.z*1000,key=`${Math.round(x)},${Math.round(z)}`;
        let y=cache.get(key);if(y===undefined){y=Math.max(2,groundHeightNoDeck(x,z));cache.set(key,y);}
        position[i*3+1]+=y;
      }
      self.postMessage({id:m.id,kind:m.kind,x:m.x,z:m.z,b,n},[b]);
    } else {
      const r=await fetch(m.url);if(!r.ok)throw Error(`Cover ${r.status}`);
      const im=await createImageBitmap(await r.blob()),canvas=new OffscreenCanvas(im.width,im.height),ctx=canvas.getContext('2d');
      ctx.drawImage(im,0,0);const rgba=ctx.getImageData(0,0,im.width,im.height).data;
      const [x0,z0,x1,z1]=m.bounds,step=m.step,nx=Math.ceil((x1-x0)/step)+2,nz=Math.ceil((z1-z0)/step)+2;
      const pos=new Float32Array((nx+1)*(nz+1)*3),uv=new Float32Array((nx+1)*(nz+1)*2),ix=[];
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++) {
        // An outer skirt continues the edge below atmospheric visibility. It
        // avoids a finite plane edge, including north where the source ends at 21N.
        const k=j*(nx+1)+i,x=i===0?x0-30000:i===nx?x1+30000:x0+(x1-x0)*(i-1)/(nx-2),z=j===0?z0-30000:j===nz?z1+30000:z0+(z1-z0)*(j-1)/(nz-2);
        const u=(x-x0)/(x1-x0),v=(z-z0)/(z1-z0);
        const cls=rgba[(Math.max(0,Math.min(im.height-1,Math.floor(v*im.height)))*im.width+Math.max(0,Math.min(im.width-1,Math.floor(u*im.width))))*4];
        const h=groundHeightNoDeck(x,z),r=Math.hypot(x,z),t=Math.max(0,Math.min(1,(r-1950)/650));
        // Water is cut by the 20 m alpha mask, not by the 200/400 m grid.
        // Keep all far vertices above sea level so thin dry peninsulas survive.
        pos.set([x,Math.max(2,h)+(cls===10?5:0)*t+.035,z],k*3);uv.set([u,1-v],k*2);
        if(i<nx&&j<nz){const a=k,b=k+1,c=k+nx+1,d=c+1;ix.push(a,c,b,b,c,d);}
      }
      const index=new Uint32Array(ix);
      self.postMessage({id:m.id,kind:m.kind,pos,uv,index},[pos.buffer,uv.buffer,index.buffer]);
      im.close();
    }
  }catch(e){self.postMessage({id:m.id,error:e.message});}
};
