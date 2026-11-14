// Private evidence compositor. The only JPEGs read are the camera allowlist.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');
sharp.concurrency(1);sharp.cache(false);
const E=path.resolve(process.argv[2]),attach=path.join(process.env.MAC_ATTACH_DIR,'jobs-out/PHOTOREF_1411');
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json'))),out=path.join(E,'A4/sheets');fs.mkdirSync(out,{recursive:true});
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
const label=(s,w=800,h=32)=>Buffer.from(`<svg width="${w}" height="${h}"><rect width="100%" height="100%" fill="white"/><text x="8" y="23" font-family="sans-serif" font-size="17" fill="black">${escape(s)}</text></svg>`);
const read=async file=>sharp(file).resize(800,600,{fit:'contain',background:'#eeeeee'}).png().toBuffer();
const manifest=[];
for(const camera of cameras.views){
  const file=path.basename(camera.photo).replace(/\.jpg$/,'.png'),photo=path.join(attach,camera.photo),tiles=[];
  for(const [row,tier]of [1,3].entries()){
    for(const [col,kind]of ['photo','BASE','final'].entries()){
      const source=kind==='photo'?photo:path.join(E,'A4',kind,'T'+tier,file);
      const title=kind==='photo'?path.basename(camera.photo).split('_')[0].replace('.jpg','')+(camera.label.startsWith('AI-')?' — AI-cleaned (small details may differ)':' — Original'):kind+' T'+tier+' — frozen camera';
      tiles.push({input:await read(source),left:col*800,top:row*632+32},{input:label(title),left:col*800,top:row*632});
    }
  }
  await sharp({create:{width:2400,height:1264,channels:3,background:'white'}}).composite(tiles).png().toFile(path.join(out,file));manifest.push({photo:camera.photo,sheet:'A4/sheets/'+file});
}
for(const tier of [1,3]){
  const tiles=[];
  for(const [i,camera]of cameras.views.entries()){
    const file=path.basename(camera.photo).replace(/\.jpg$/,'.png'),left=i%4*400,top=Math.floor(i/4)*332;
    tiles.push({input:await sharp(path.join(E,'A4/final','T'+tier,file)).resize(400,300,{fit:'contain',background:'#eeeeee'}).png().toBuffer(),left,top:top+32},{input:label(path.basename(camera.photo),400),left,top});
  }
  await sharp({create:{width:1600,height:Math.ceil(cameras.views.length/4)*332,channels:3,background:'white'}}).composite(tiles).png().toFile(path.join(E,`A4/final-contact-T${tier}.png`));
}
fs.writeFileSync(path.join(E,'A4/sheets.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('NQCAMPUS_SHEETS '+manifest.length+' original/BASE/final T1/T3 rows; private only');
