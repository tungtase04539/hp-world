// Rebuild from raw originals outside the code branch. npm i opentype.js sharp in source dir.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {execFileSync} from 'node:child_process';
const source=process.argv[2] || 'C:/Users/Admin/hp-world-work/phaseD/art-source';
const require=createRequire(path.join(source,'package.json'));
const sharp=require('sharp'), ot=require('opentype.js');
const out='assets/brand'; fs.mkdirSync(out,{recursive:true});
const fontBytes=fs.readFileSync(path.join(source,'BeVietnamPro-Bold.ttf'));
const font=ot.parse(fontBytes.buffer.slice(fontBytes.byteOffset,fontBytes.byteOffset+fontBytes.byteLength));
function text(value,x,y,size,color){return font.getPath(value,x,y,size).toSVG({flipY:false}).replace('<path ',`<path fill="${color}" `);}
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Phố Cảng">${body}</svg>`;
const writeSvg=(name,w,h,body)=>fs.writeFileSync(`${out}/${name}.svg`,svg(w,h,body));
for(let i=1;i<=3;i++){
  const {data,info}=await sharp(`${source}/d7-mark-${i}.png`).resize(420,420).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let p=0;p<data.length;p+=4){const max=Math.max(data[p],data[p+1],data[p+2]);data[p+3]=Math.min(255,Math.max(0,(max-12)*4));}
  const mark=await sharp(data,{raw:info}).png().toBuffer();
  await sharp(mark).webp({quality:90}).toFile(`${out}/mark-${i}.webp`);
  fs.writeFileSync(`${source}/mark-${i}.png`,mark);
  execFileSync('python',['-c',"import vtracer,sys; vtracer.convert_image_to_svg_py(sys.argv[1],sys.argv[2],colormode='color',hierarchical='stacked',filter_speckle=12,color_precision=4,layer_difference=24)",`${source}/mark-${i}.png`,`${source}/mark-${i}.svg`]);
  const paths=fs.readFileSync(`${source}/mark-${i}.svg`,'utf8').replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');
  for(const [variant,color] of [['light','#fff4da'],['dark','#103d42'],['mono','#ffffff']]){
    let m=mark;
    if(variant==='mono'){const mono=Buffer.from(data);for(let p=0;p<mono.length;p+=4)mono[p]=mono[p+1]=mono[p+2]=255;m=await sharp(mono,{raw:info}).png().toBuffer();}
    const traced=variant==='mono'?paths.replace(/fill="#[0-9a-f]{6}"/gi,match=>{const c=match.slice(7,13),r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16);return r<g*.8?'fill="none"':'fill="#ffffff"';}):paths;
    const body=`<g transform="scale(${220/420})">${traced}</g>`+text('Phố Cảng',232,145,99,color);
    writeSvg(`logo-${i}-${variant}`,760,220,body);
    for(const width of [380,760,1520]) await sharp(Buffer.from(svg(760,220,body))).resize({width}).png().toFile(`${out}/logo-${i}-${variant}-${width}.png`);
  }
  for(const [shape,w,h] of [['wide',1600,900],['mobile',720,1280],['square',1000,1000]]){
    // Mobile retains the quiet copy zone above and the two friends below.
    const image=sharp(`${source}/d7-art-${i}.png`).resize(w,h,{fit:'cover',position:shape==='wide'?'centre':'right'});
    await image.clone().webp({quality:79,effort:6}).toFile(`${out}/art-${i}-${shape}.webp`);
    await image.clone().avif({quality:51,effort:5}).toFile(`${out}/art-${i}-${shape}.avif`);
  }
}
// Isolate the top right red foliage from the chosen image for a separate parallax plane.
const {data:layer,info:li}=await sharp(`${source}/d7-art-1.png`).resize(1000,667).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let p=0;p<layer.length;p+=4){const y=Math.floor(p/4/li.width),x=p/4%li.width;layer[p+3]=(y<160&&x>650&&layer[p]>150&&layer[p+1]<85&&layer[p+2]<85&&layer[p]>layer[p+1]*1.8)?Math.round(230*Math.min(1,(160-y)/35)):0;}
await sharp(layer,{raw:li}).webp({quality:85}).toFile(`${out}/foliage.webp`);
const mark=await sharp(`${out}/mark-1.webp`).resize(330,330).png().toBuffer();
for(const [name,size] of [['favicon',32],['apple-touch',180],['icon-192',192],['icon-512',512],['maskable-512',512],['avatar',512]]){
  const icon=await sharp({create:{width:512,height:512,channels:4,background:'#103d42'}}).composite([{input:mark,left:91,top:91}]).png().toBuffer();
  await sharp(icon).resize(size,size).png().toFile(`${out}/${name}.png`);
}
const logo=fs.readFileSync(`${out}/logo-1-light.svg`);
for(const [name,w,h,title,sub] of [['og',1200,630,'Một ngày sống ở Phố Cảng','phocang.app · Thành phố thật, câu chuyện của bạn'],['community-cover',1920,1080,'Hẹn nhau ở Phố Cảng','Sông quen, phố mới, thêm những người bạn'],['demo-poster',1080,1350,'Mời bạn về chơi','BẢN DEMO · 16+ · phocang.app']]){
  const bg=await sharp(`${source}/d7-art-1.png`).resize(w,h,{fit:'cover'}).toBuffer();
  const overlay=svg(w,h,`<defs><linearGradient id="g"><stop stop-color="#062b31" stop-opacity=".94"/><stop offset="1" stop-color="#062b31" stop-opacity=".08"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>`+text(title,w*.06,h*.72,w*.038,'#fff4da')+text(sub,w*.06,h*.80,w*.019,'#fff4da'));
  await sharp(bg).composite([{input:Buffer.from(overlay)},{input:await sharp(logo).resize(Math.round(w*.58)).toBuffer(),left:Math.round(w*.04),top:Math.round(h*.20)}]).jpeg({quality:87}).toFile(`${out}/${name}.jpg`);
}
console.log('Brand derivatives written to',out);
for(let i=1;i<=3;i++)if(fs.existsSync(`${source}/qa/game-${i}.png`))await sharp(`${source}/qa/game-${i}.png`).resize(480,360,{fit:'cover'}).webp({quality:78}).toFile(`${out}/game-${i}.webp`);
fs.copyFileSync('assets/fonts/OFL.txt',`${out}/OFL.txt`);
const manifest=JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8'));
manifest.signTextAllowed=[...new Set([...manifest.signTextAllowed,'CHƠI NGAY','PLAY NOW','HẢI PHÒNG · THÀNH PHỐ CỦA NHỮNG CUỘC GẶP','HAI PHONG · A CITY OF EVERYDAY ENCOUNTERS'])];
manifest.include=manifest.include.filter(x=>!x.glob.startsWith('assets/brand/'));
for(const file of [...fs.readdirSync(out)].sort())manifest.include.push({glob:`assets/brand/${file}`,why:'D7: original brand derivative; provenance in docs/brand/D7.md; no raw source images'});
fs.writeFileSync('tools/pages_manifest.json',JSON.stringify(manifest,null,2)+'\n');
