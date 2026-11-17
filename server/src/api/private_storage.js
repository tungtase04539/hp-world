import {s3Storage} from './storage_s3.js';
// Private bucket access stays on server; each operation reads one credential snapshot.
import fs from 'node:fs';
export function privateStorage(config) {
  const s3File=config.disableS3 ? '' : config.s3File || 'C:/Users/Admin/.supabase/phocang_storage_s3.json';
  if(s3File && fs.existsSync(s3File)) {
    const s3 = s3Storage({...config,s3File});
    if (!config.verifyBucket) return s3;
    // S3 cannot attest a bucket's Supabase public flag. Use the existing private
    // REST administration path before accepting uploads to a named bucket.
    return {...s3, ensureBucket:()=>privateStorage({...config,disableS3:true}).ensureBucket()};
  }
  const read = () => {
    try {
      const {url} = JSON.parse(fs.readFileSync(config.configFile,'utf8'));
      const base = new URL(url);
      if(typeof url!=='string'||base.protocol!=='https:'||base.username||base.password||/[?#]/.test(url))throw new Error();
      const key = fs.readFileSync(config.keyFile,'utf8').trim();
      if(!key)throw new Error();
      // Validate header values before dispatch, without exposing parser errors.
      new Headers({apikey:key,Authorization:'Bearer '+key});
      return {origin:base.origin,key};
    } catch { throw new Error('Invalid private storage configuration'); }
  };
  async function discard(response) {
    try { await response?.body?.cancel(); } catch { /* Disposal must not expose provider errors. */ }
  }
  async function boundedJson(response, signal) {
    const maxBytes=1048576;
    let body,reader,onAbort,data,failed=false;
    const cancel = resource => {
      // A provider's cancellation promise must not hold cleanup past the deadline.
      try { Promise.resolve(resource?.cancel()).catch(()=>{}); } catch {}
    };
    try {
      body=response.body;
      reader=body.getReader();
      if(!reader||['read','cancel','releaseLock'].some(method=>typeof reader[method]!=='function'))throw new Error();
      const length=response.headers?.get?.('Content-Length');
      if(typeof length==='string'&&/^\d+$/.test(length.trim())&&Number(length)>maxBytes)throw new Error();
      let rejectRead;
      onAbort=()=>rejectRead?.(new Error());
      signal.addEventListener('abort',onAbort,{once:true});
      const decoder=new TextDecoder('utf-8',{fatal:true});
      let bytes=0,text='';
      while(true){
        if(signal.aborted)throw new Error();
        // One current read and one abort listener, even with many tiny chunks.
        const chunk=await new Promise((resolve,reject)=>{
          rejectRead=reject;
          Promise.resolve(reader.read()).then(resolve,reject);
        });
        rejectRead=undefined;
        if(signal.aborted||!chunk||typeof chunk.done!=='boolean')throw new Error();
        if(chunk.done)break;
        if(!(chunk.value instanceof Uint8Array))throw new Error();
        bytes+=chunk.value.byteLength;
        if(bytes>maxBytes)throw new Error();
        text+=decoder.decode(chunk.value,{stream:true});
      }
      text+=decoder.decode();
      data=JSON.parse(text);
      if(!data||typeof data!=='object')throw new Error();
    } catch { failed=true; }
    finally {
      if(onAbort)signal.removeEventListener('abort',onAbort);
      if(failed)cancel(reader||body);
      if(reader){
        try { reader.releaseLock(); }
        catch { if(!failed)cancel(reader);failed=true; }
      }
    }
    if(failed)throw new Error('Invalid private storage response');
    return data;
  }
  async function request({origin,key}, route, method='GET', body, raw=false, contentType='application/json', extraHeaders={}) {
    let r,signal;
    try {
      signal=AbortSignal.timeout(15000);
      r=await fetch(origin+'/storage/v1/'+route,{method,redirect:'error',signal,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':raw?contentType:'application/json',...extraHeaders},body:body===undefined?undefined:raw?body:JSON.stringify(body)});
    } catch { throw new Error('Private storage request failed'); }
    if(!r||typeof r.ok!=='boolean'||!Number.isInteger(r.status)||r.status<200||r.status>599){
      await discard(r);throw new Error('Invalid private storage response');
    }
    if(!r.ok){await discard(r);throw new Error('Private storage request failed: '+r.status);}
    if(r.status===204){await discard(r);return null;}
    return boundedJson(r,signal);
  }
  async function runRequest(...args){return request(read(),...args);}
  const bucket=encodeURIComponent(config.bucket);
  const name=id=>{if(!/^[a-f0-9]{32}\.png$/.test(id))throw new Error('Invalid image id');return id;};
  const objectName=id=>{id=String(id);if(id.length>240||id.startsWith('/')||id.includes('..')||!/^[A-Za-z0-9_./-]+$/.test(id))throw new Error('Invalid private object name');return id;};
  function signedLink({origin},id,data){
    try {
      const path=data?.signedURL;
      if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//')||/[\\#\u0000-\u0020\u007f]/.test(path)||/%(?![a-f0-9]{2})/i.test(path))throw new Error();
      // Check the raw path before URL parsing can normalize dot segments away.
      const segments=path.split('?',1)[0].split('/').map(part=>decodeURIComponent(part));
      if(segments.some(part=>part==='.'||part==='..'||/[\\/]/.test(part)))throw new Error();
      const parsed=new URL(path,origin);
      const actual=parsed.pathname.split('/').map(part=>decodeURIComponent(part));
      const expected=['','object','sign',String(config.bucket),...id.split('/')];
      if(parsed.origin!==origin||parsed.hash||!parsed.searchParams.get('token')?.trim()||actual.length!==expected.length||actual.some((part,index)=>part!==expected[index]))throw new Error();
      // Keep the provider's percent encoding and opaque query bytes intact.
      return origin+'/storage/v1'+path;
    } catch { throw new Error('Invalid private storage signed URL'); }
  }
  return {
    async ensureBucket(){
      // Never turn an existing public bucket into an accepted destination silently.
      const snapshot=read();
      const data=await request(snapshot,'bucket');
      if(!Array.isArray(data)||data.some(b=>!b||typeof b.id!=='string'||typeof b.public!=='boolean'))throw new Error('Invalid private storage response');
      const current=data.find(b=>b.id===config.bucket);
      if(current){if(current.public)throw new Error('Storage bucket must be private');return;}
      await request(snapshot,'bucket','POST',{id:config.bucket,name:config.bucket,public:false,file_size_limit:config.fileSizeLimit || 8*1024*1024,allowed_mime_types:config.allowedMimeTypes || ['image/png']});
    },
    dropEmptyBucket:()=>runRequest('bucket/'+bucket,'DELETE'),
    remove:id=>runRequest('object/'+bucket,'DELETE',{prefixes:[name(id)]}),
    put:(id,bytes)=>runRequest('object/'+bucket+'/'+name(id),'POST',bytes,true,'image/png'),
    putNamed:(id,bytes,contentType='application/octet-stream')=>runRequest('object/'+bucket+'/'+objectName(id),'POST',bytes,true,contentType,{'x-upsert':'true'}),
    removeNamed:id=>runRequest('object/'+bucket,'DELETE',{prefixes:[objectName(id)]}),
    list:(offset=0)=>runRequest('object/list/'+bucket,'POST',{prefix:'',limit:1000,offset,sortBy:{column:'created_at',order:'desc'}}),
    async signed(id){id=name(id);const snapshot=read();const r=await request(snapshot,'object/sign/'+bucket+'/'+id,'POST',{expiresIn:60});return signedLink(snapshot,id,r);},
    async signedNamed(id){id=objectName(id);const snapshot=read();const r=await request(snapshot,'object/sign/'+bucket+'/'+id,'POST',{expiresIn:60});return signedLink(snapshot,id,r);},
  };
}
