// Hydrate only the four immutable project-owned horizon files for local QA.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseAssetsSha} from '../asset_urls.mjs';
const sha=parseAssetsSha(fs.readFileSync('js/assets.js','utf8'));if(!sha)throw Error('missing_assets_sha');
for(const prefix of ['assets','assets_lite'])for(const name of ['land.png','classes.png']){
 const file=`${prefix}/horizon/${name}`;if(fs.existsSync(file))continue;
 const data=execFileSync('git',['show',`${sha}:${file}`],{maxBuffer:32*1024*1024});fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data);
}
