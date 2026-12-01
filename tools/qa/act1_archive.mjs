// Keep the measured contrast/normal/AO samples after raw screenshots are removed.
import fs from 'node:fs';
import path from 'node:path';
import {OUT,save} from './act1_common.mjs';
for(const revision of ['base','final'])for(const profile of ['portrait-t1','landscape-t1','pc-t3']){
  const name=(revision==='base'?'base-':'')+profile+'-summary.json',source=path.join(OUT,'raw/chess',revision,name);
  if(fs.existsSync(source))save(path.join(OUT,'evidence/chess',revision,name),JSON.parse(fs.readFileSync(source,'utf8')));
}
