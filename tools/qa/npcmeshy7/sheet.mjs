import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');
const [out]=process.argv.slice(2);
if(!out)throw Error('sheet.mjs OUTPUT');
const scenes=[
  ['tea','Ông bên quán trà','Quảng trường Nhà hát'],['cafe','Khách ngồi quán','Cà phê ven Tam Bạc'],
  ['fish','Cô bán cá','Ba sạp cá ở Chợ Sắt'],['kite','Bạn thả diều','Bãi diều trung tâm'],
  ['court','Bé Na ở sân cầu','Vườn hoa Nhà hát'],['dock','Công nhân và thủy thủ','Bến Bính'],
  ['guard','Bác bảo vệ','Cổng THPT Ngô Quyền'],['teacher','Thầy dạy Sử','Phòng truyền thống'],
  ['shop','Chủ cửa hàng','Nội thất cửa hàng'],
];
for(const [tier,kinds] of [[3,scenes.map(s=>s[0])],[1,['fish','kite']]]){
  const shots=JSON.parse(await readFile(path.join(out,'shots-t'+tier+'.json'),'utf8'));
  for(const kind of kinds){
    const shot=shots.find(s=>s.kind===kind);
    if(!shot||shot.error||!shot.triangles||shot.file!=='t'+tier+'-'+kind+'.jpg')throw Error('Missing in-game receipt for '+tier+' '+kind);
  }
}
const width=1904,margin=36,gap=16,tile=600,tileHeight=338,thumbs=[],type=[];
function label(x,y,s,size,color='#edf2ee',weight=400){
  const escaped=s.replaceAll('&','&amp;').replaceAll('<','&lt;');
  type.push('<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="Arial, sans-serif" font-size="'+size+'" font-weight="'+weight+'">'+escaped+'</text>');
}
label(margin,62,'Phố Cảng  /  Bảy cư dân Meshy',42,'#f6f5eb',700);
label(margin,101,'TIER 3   ·   Chín góc chụp trong game',22,'#9cc7ba',600);
async function panel(key,tier,x,y,w,h,title,place){
  const source=path.join(out,'t'+tier+'-'+key+'.jpg');
  thumbs.push({input:await sharp(source).resize(w,h,{fit:'cover'}).toBuffer(),left:x,top:y});
  label(x,y+h+30,title,23,'#faf8ef',600);
  label(x,y+h+54,place,18,'#b9c8c2');
}
for(let i=0;i<scenes.length;i++){
  const [key,title,place]=scenes[i];
  await panel(key,3,margin+(i%3)*(tile+gap),122+Math.floor(i/3)*(tileHeight+76),tile,tileHeight,title,place);
}
label(margin,1392,'TIER 1   ·   Cấu hình điện thoại',23,'#9cc7ba',600);
await panel('fish',1,margin,1414,908,419,'Chợ Sắt','Người bán cá trên ghế ở sạp');
await panel('kite',1,margin+908+gap,1414,908,419,'Bãi diều','Bé trai và diều sao');
const height=1920;
thumbs.push({input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'">'+type.join('')+'</svg>'),left:0,top:0});
await sharp({create:{width,height,channels:3,background:'#162728'}}).composite(thumbs).jpeg({quality:92,mozjpeg:true}).toFile(path.join(out,'preview_city.jpg'));
