// Compose real framebuffers. Use the same camera matrices and native image samples in each pair.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../../server/package.json',import.meta.url));
const sharp=require('sharp');
const [photos,dest,detailRun='3',gateRun='5']=process.argv.slice(2);
const subjects={gate:'Cổng trường',clock:'Tòa nhà đồng hồ',yard:'Lễ chào cờ trong sân',
  veranda:'Hành lang D7',centre:'Biển địa danh ở Nhà hát',night:'Đèn phố ven hồ Tam Bạc'};
fs.mkdirSync(dest,{recursive:true});
const median=a=>{const v=[...a].sort((x,y)=>x-y),m=v.length>>1;return v.length%2?v[m]:(v[m-1]+v[m])/2;};
const fmt=n=>n.toFixed(1).replace('.',',');
async function label(text,size,color,bold=false){
  const style='<span foreground="'+color+'"'+(bold?' weight="bold"':'')+'>';
  return sharp({text:{text:style+text+'</span>',font:'Helvetica Neue '+size,rgba:true,dpi:72}}).png().toBuffer();
}
const details=[],captions=[];
for(const [profile,title] of [['phone4','Điện thoại P4 · TIER 1'],['software','Máy tính vẽ bằng phần mềm · TIER 0']]){
  for(const [id,subject] of Object.entries(subjects)){
    const run=id==='gate'?gateRun:['veranda','night'].includes(id)?detailRun:'1';
    const read=arm=>{
      const dir=path.join(photos,arm,profile,run),d=JSON.parse(fs.readFileSync(path.join(dir,'run.json')));
      assert.ok(d.complete && d.pageErrors.length===0 && d.httpErrors.length===0);
      return {img:path.join(dir,id+'.png'),c:d.cameras[id],query:d.url,sha:d.build};
    };
    const a=read('default'),b=read('smooth');
    assert.equal(a.sha,b.sha);assert.ok(!a.query.includes('smooth=')&&b.query.includes('smooth=1'));
    for(const key of ['eye','look','matrix','projection','hour','tier','gpu'])assert.deepEqual(a.c[key],b.c[key],profile+' '+id+' '+key);
    const gain=(a.c.tex-b.c.tex)/1048576,fpsA=1000/median(a.c.intervals),fpsB=1000/median(b.c.intervals);
    const change=profile==='phone4'?'Thu nhỏ atlas':'Thu nhỏ atlas và khung hình';
    const caption=change+' · '+(gain>=0?'bớt ':'tăng ')+Math.abs(gain).toFixed(0)+' MiB ảnh · '+fmt(fpsA)+' → '+fmt(fpsB)+' fps';
    const W=1060,pad=32,w=W-2*pad,h=Math.round(w*(profile==='phone4'?430/932:768/1366)),H=232+2*h;
    const layers=[];
    const put=async(str,size,color,y,bold)=>layers.push({input:await label(str,size,color,bold),left:pad,top:y});
    await put(subject,39,'#133e37',15,true);await put(title,23,'#465d57',65);
    await put('Mặc định',25,'#133e37',105,true);
    layers.push({input:await sharp(a.img).resize(w,h,{fit:'fill'}).png().toBuffer(),left:pad,top:141});
    await put('Bật ?smooth=1',25,'#133e37',153+h,true);
    layers.push({input:await sharp(b.img).resize(w,h,{fit:'fill'}).png().toBuffer(),left:pad,top:186+h});
    await put(caption,25,'#25423d',198+2*h,false);
    const file=profile+'-'+id+'.jpg';
    await sharp({create:{width:W,height:H,channels:3,background:'#f6f5ee'}}).composite(layers).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(path.join(dest,file));
    details.push({profile,title,id,subject,file,caption,fpsA,fpsB,textureMiBA:a.c.tex/1048576,textureMiBB:b.c.tex/1048576,
      before:path.relative(dest,a.img),after:path.relative(dest,b.img),eye:a.c.eye,look:a.c.look,matrix:a.c.matrix,projection:a.c.projection,
      samples:a.c.intervals.length,build:a.sha,tier:a.c.tier,gpu:a.c.gpu});
    captions.push(file+' — '+caption);
  }
}
fs.writeFileSync(path.join(dest,'captions.txt'),captions.join('\n')+'\n');
fs.writeFileSync(path.join(dest,'measurements.json'),JSON.stringify(details,null,2)+'\n');
const groups=['phone4','software'].map(profile=>{
  const group=details.filter(row=>row.profile===profile);
  return '<section id="'+profile+'"><h2>'+group[0].title+'</h2>'+group.map(s=>
    '<figure><a href="'+s.file+'"><img width="1060" loading="lazy" src="'+s.file+'" alt="'+s.subject+'. '+s.caption+'"></a><figcaption>'+s.caption+'</figcaption></figure>'
  ).join('\n')+'</section>';
}).join('\n');
fs.writeFileSync(path.join(dest,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ảnh duyệt máy yếu · Phố Cảng</title>
<style>*{box-sizing:border-box}body{margin:auto;max-width:54rem;background:#f6f5ee;color:#133e37;font:1rem/1.5 Georgia,serif}header,section{padding:1rem}h1{font-size:clamp(2.3rem,6vw,3.8rem);line-height:1.08;margin:.5em 0}h2{border-bottom:2px solid #326552;padding-bottom:.5rem}nav{display:flex;gap:1.5rem}a{color:#175545}figure{margin:0 0 1.2rem}img{width:100%;height:auto;display:block}figcaption{display:none}@media(max-width:42rem){figcaption{display:block;padding:.4rem 0;font-size:1rem}}</style>
<header><h1>Ảnh duyệt máy yếu</h1><p>Mỗi cặp dùng cùng góc máy. Số MiB là bộ nhớ texture WebGL ở góc chụp. FPS lấy từ 32 khoảng khung hình tại chỗ.</p><nav><a href="#phone4">Điện thoại P4</a><a href="#software">Máy tính TIER 0</a></nav></header>${groups}</html>\n`);
