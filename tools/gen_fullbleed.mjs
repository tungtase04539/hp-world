import fs from 'node:fs';
import {createRequire} from 'node:module';
const source='C:/Users/Admin/hp-world-work/phaseD/art-source/d7b';
const sharp=createRequire(`${source}/../package.json`)('sharp');
for(const name of ['wide','ultra','mobile']){
 for(const format of ['webp','avif']) await sharp(`${source}/${name}.png`)[format]({quality:format==='avif'?58:84}).toFile(`assets/brand/fullbleed-${name}.${format}`);
}
const p='tools/pages_manifest.json',m=JSON.parse(fs.readFileSync(p));
m.include=m.include.filter(x=>!x.glob.startsWith('assets/brand/fullbleed-'));
for(const name of ['wide','ultra','mobile'])for(const format of ['webp','avif'])m.include.push({glob:`assets/brand/fullbleed-${name}.${format}`,why:'D7b masked original outpainting; docs/brand/D7b.md'});
fs.writeFileSync(p,JSON.stringify(m,null,2)+'\n');
