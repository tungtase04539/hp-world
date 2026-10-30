// Fetch, inflate, parse and decode away from gameplay. Transfer, never copy buffers.
const jobs=new Map();
self.onmessage=async({data:m})=>{
  if(m.cancel){jobs.get(m.id)?.abort();return;}
  const controller=new AbortController();jobs.set(m.id,controller);
  try{
    self.postMessage({id:m.id,progress:0});
    const r=await fetch(m.url,{signal:controller.signal});if(!r.ok)throw Error(`CITYX ${r.status}`);
    let packed;
    if(r.body?.getReader){
      const reader=r.body.getReader(),chunks=[];let received=0;
      try{
        for(;;){
          const {done,value}=await reader.read();
          if(controller.signal.aborted){await reader.cancel();return;}
          if(done)break;
          if(value.byteLength){chunks.push(value);received+=value.byteLength;self.postMessage({id:m.id,progress:received});}
        }
      }finally{reader.releaseLock();}
      const bytes=new Uint8Array(received);let offset=0;
      for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
      packed=bytes.buffer;
    }else{
      packed=await r.arrayBuffer();
      if(!controller.signal.aborted)self.postMessage({id:m.id,progress:packed.byteLength});
    }
    const magic=new Uint8Array(packed,0,Math.min(2,packed.byteLength));
    let unpacked;
    if(magic[0]===31&&magic[1]===139){
      if(typeof DecompressionStream!=='function'){const e=Error('DecompressionStream is unavailable');e.code='NO_DECOMPRESSION_STREAM';throw e;}
      unpacked=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    }else unpacked=new TextDecoder().decode(packed);
    if(controller.signal.aborted)return;
    const tile=JSON.parse(unpacked),transfer=[];tile.collision={};
    for(let i=0;i<tile.buildings.length;i++){
      const P=tile.buildings[i][0],xs=P.map(p=>p[0]),zs=P.map(p=>p[1]);
      for(let x=Math.floor(Math.min(...xs)/24);x<=Math.floor(Math.max(...xs)/24);x++)for(let z=Math.floor(Math.min(...zs)/24);z<=Math.floor(Math.max(...zs)/24);z++){
        (tile.collision[`${x},${z}`]||=[]).push(i);
      }
    }
    tile.bounds={};
    for(const [name,g] of Object.entries(tile.meshes)){
      for(const [k,a]of Object.entries(g)){
      const text=atob(a.data),bytes=new Uint8Array(text.length);for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
      if(!['Float32Array','Int8Array','Uint8Array','Uint32Array'].includes(a.type))throw Error('CITYX invalid buffer type');
      g[k]={array:new self[a.type](bytes.buffer),size:a.size};transfer.push(bytes.buffer);
      }
      const p=g.position.array,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<p.length;i++) {const k=i%3;min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i]);}
      tile.bounds[name]={center:min.map((v,k)=>(v+max[k])/2),radius:Math.hypot(...min.map((v,k)=>(max[k]-v)/2))};
    }
    if(!controller.signal.aborted)self.postMessage({id:m.id,tile},transfer);
  }catch(e){if(e.name!=='AbortError')self.postMessage({id:m.id,error:e.message,code:e.code||null});}
  finally{jobs.delete(m.id);}
};
