// HELMET1: lossless evidence crops/contact sheets, never synthetic scene pixels.
import sharp from '../../../server/node_modules/sharp/dist/index.mjs';
const root='/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED';
for(const tier of [3,1])for(const kind of ['local','remote']){
 const tiles=[];
 for(let row=0;row<2;row++)for(let cycle=0;cycle<10;cycle++){
  const stage=kind==='remote'?`${row?'after':'before'}-final-network`:row?'after-final':tier===3?'before-extended':'before-extended-phone';
  const file=`${root}/${stage}/tier${tier}-${kind==='remote'?'remote-':''}mount-${cycle}.png`;
  const crop=tier===3?{left:440,top:kind==='remote'?130:180,width:400,height:360}:{left:65,top:kind==='remote'?250:266,width:300,height:400};
  tiles.push({input:await sharp(file).extract(crop).resize(220,220,{fit:'cover'}).png().toBuffer(),left:cycle*220,top:row*250+30});
 }
 const label=Buffer.from(`<svg width="2200" height="500"><rect width="2200" height="500" fill="#eef1ef"/><g font-family="sans-serif" font-size="20" fill="#182722"><text x="10" y="23">Trước / Before — tier ${tier}, ${kind}, cycles 1–10</text><text x="10" y="273">Sau / After — tier ${tier}, ${kind}, cycles 1–10</text></g></svg>`);
 await sharp(label).composite(tiles).png().toFile(`${root}/final-tier${tier}-${kind}-ten-mounts.png`);
}
for(const tier of [3,1]){
 const stage=tier===3?'after-final-street':'after-phone-final-street',tiles=[];
 for(let i=0;i<8;i++)tiles.push({input:await sharp(`${root}/${stage}/tier${tier}-rider-${i}.png`).extract(tier===3?{left:400,top:160,width:480,height:400}:{left:40,top:230,width:350,height:460}).resize(300,260,{fit:'cover'}).png().toBuffer(),left:(i%4)*300,top:Math.floor(i/4)*260});
 await sharp({create:{width:1200,height:520,channels:3,background:'#eef1ef'}}).composite(tiles).png().toFile(`${root}/final-tier${tier}-eight-npc-heads.png`);
}
