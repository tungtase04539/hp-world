import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
register('./traffic_cd7_stream_loader.mjs',import.meta.url);
if(process.env.CD7_SERIALIZER_META){
  const files={};
  for(const name of ['traffic_cd7_stream.mjs','traffic_cd7_stream_loader.mjs','traffic_cd7_stream_register.mjs'])
    files[name]=createHash('sha256').update(fs.readFileSync(new URL(name,import.meta.url))).digest('hex');
  fs.writeFileSync(process.env.CD7_SERIALIZER_META,JSON.stringify({purpose:'Output serialization only; original sampler bytes and measurement logic unchanged',files}));
}
