import {decodeRingPayload} from './ring_hitch_decode.js';
self.onmessage=async({data:m})=>{
 const phases={fetch:0,inflate:0,parse:0},begin=performance.now();
 try{
  async function read(url){let t=performance.now();const response=await fetch(url);if(!response.ok)throw Error('RHITCH raw payload '+response.status);const raw=await response.arrayBuffer();phases.fetch+=performance.now()-t;
   t=performance.now();const text=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text();phases.inflate+=performance.now()-t;
   t=performance.now();const value=JSON.parse(text);phases.parse+=performance.now()-t;return value;}
  const main=await read(m.url),full=m.fullUrl&&['T3','T2'].includes(m.profile)?await read(m.fullUrl):null;
  const decoded=decodeRingPayload(full??main,{base:full?main:null,profile:m.profile,base64:m.base64});
  Object.assign(phases,decoded.phases);const postAt=performance.timeOrigin+performance.now();
  self.postMessage({id:m.id,decoded:{chunks:decoded.chunks,bounds:decoded.bounds},phases,workerMs:performance.now()-begin,postAt},decoded.transfer);
 }catch(e){self.postMessage({id:m.id,error:String(e.message??e),code:e.code??null,phases,workerMs:performance.now()-begin});}
};
