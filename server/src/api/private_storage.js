import {s3Storage} from './storage_s3.js';
// Private bucket access stays on server; credentials are reread for each request.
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
    const {url} = JSON.parse(fs.readFileSync(config.configFile,'utf8'));
    return {url: new URL(url).origin, key:fs.readFileSync(config.keyFile,'utf8').trim()};
  };
  async function request(route, method='GET', body, raw=false, contentType='application/json', extraHeaders={}) {
    const {url,key}=read();
    const r=await fetch(url+'/storage/v1/'+route,{method,signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':raw?contentType:'application/json',...extraHeaders},body:body===undefined?undefined:raw?body:JSON.stringify(body)});
    if(!r.ok) throw new Error('Private storage request failed: '+r.status);
    if(r.status===204) return null;
    return r.json();
  }
  const bucket=encodeURIComponent(config.bucket);
  const name=id=>{if(!/^[a-f0-9]{32}\.png$/.test(id))throw new Error('Invalid image id');return id;};
  const objectName=id=>{id=String(id);if(id.length>240||id.startsWith('/')||id.includes('..')||!/^[A-Za-z0-9_./-]+$/.test(id))throw new Error('Invalid private object name');return id;};
  return {
    async ensureBucket(){
      // Never turn an existing public bucket into an accepted destination silently.
      const data=await request('bucket');
      const current=data.find(b=>b.id===config.bucket);
      if(current){if(current.public)throw new Error('Storage bucket must be private');return;}
      await request('bucket','POST',{id:config.bucket,name:config.bucket,public:false,file_size_limit:config.fileSizeLimit || 8*1024*1024,allowed_mime_types:config.allowedMimeTypes || ['image/png']});
    },
    dropEmptyBucket:()=>request('bucket/'+bucket,'DELETE'),
    remove:id=>request('object/'+bucket,'DELETE',{prefixes:[name(id)]}),
    put:(id,bytes)=>request('object/'+bucket+'/'+name(id),'POST',bytes,true,'image/png'),
    putNamed:(id,bytes,contentType='application/octet-stream')=>request('object/'+bucket+'/'+objectName(id),'POST',bytes,true,contentType,{'x-upsert':'true'}),
    removeNamed:id=>request('object/'+bucket,'DELETE',{prefixes:[objectName(id)]}),
    list:(offset=0)=>request('object/list/'+bucket,'POST',{prefix:'',limit:1000,offset,sortBy:{column:'created_at',order:'desc'}}),
    async signed(id){const {url}=read();const r=await request('object/sign/'+bucket+'/'+name(id),'POST',{expiresIn:60});return url+'/storage/v1'+r.signedURL;},
    async signedNamed(id){const {url}=read();const r=await request('object/sign/'+bucket+'/'+objectName(id),'POST',{expiresIn:60});return url+'/storage/v1'+r.signedURL;},
  };
}
