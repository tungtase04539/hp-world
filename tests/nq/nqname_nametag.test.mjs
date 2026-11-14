await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {createNqNametag}=await import('../../js/nq/role/nametag.js');
const NOW=Date.parse('2026-11-14T12:00:00+07:00');
function fixture(options={}) {
  const draws=[],ctx={clearRect(){},beginPath(){},roundRect(){},rect(){},fill(){},stroke(){},measureText(s){return {width:[...s].length*parseInt(this.font.match(/(\d+)px/)[1])*0.5};},fillText(text,x,y,maxW){draws.push({text,x,y,maxW,font:this.font,width:this.measureText(text).width,stack:new Error().stack});}};
  const canvas={width:0,height:0,getContext:()=>ctx},parent=new THREE.Group(),tag=createNqNametag({THREE,parent,makeCanvas:()=>canvas,now:()=>NOW,...options});return {draws,canvas,parent,tag};
}
test('NQNAME own nametag draws two NFC UiText lines at 512x160, grade and unchanged bottom edge',()=>{
  const f=fixture();assert.ok(f.tag.update({role:'student',name:'Trần Thị Bích Ngọc'.normalize('NFD'),khoa:'2024–2027',at:NOW},true));
  assert.equal(f.canvas.width,512);assert.equal(f.canvas.height,160);assert.equal(f.parent.children.length,1);
  const sprite=f.parent.children[0];assert.equal(sprite.position.y,2.25);assert.equal(sprite.scale.x,3.2);assert.equal(sprite.scale.y,1);assert.equal(sprite.position.y-sprite.scale.y/2,1.75);
  assert.equal(f.draws.length,2);assert.equal(f.draws[0].text,'Trần Thị Bích Ngọc');assert.equal(f.draws[1].text,'Học sinh NQ · Lớp 12 · khóa 2024–2027');
  for(const d of f.draws){assert.equal(d.text,d.text.normalize('NFC'));assert.match(d.stack,/drawUiText/);assert.ok(d.width<=480);assert.ok(parseInt(d.font.match(/(\d+)px/)[1])>=24);assert.match(d.font,/"Segoe UI", "Noto Sans", Roboto/);}
  f.tag.dispose();assert.equal(f.parent.children.length,0);assert.equal(f.tag.stats().textures,0);assert.equal(f.tag.stats().disposedTextures,1);assert.equal(f.tag.stats().disposedMaterials,1);
});
test('NQNAME nametag shrinks by two to 24px then ellipsis, drops refused names and hides without redraw',()=>{
  let hidden=false,lang='vi',at=NOW;const f=fixture({hidden:()=>hidden,lang:()=>lang,now:()=>at});
  const row={role:'student',name:'Nguyễn Hoàng Phương Thảo Anh',khoa:'2024–2027',at:NOW};f.tag.update(row,true);
  const count=f.tag.stats().redraws;for(let i=0;i<10;i++)f.tag.update({...row,at:NOW+i},true);assert.equal(f.tag.stats().redraws,count);
  hidden=true;for(let i=0;i<10;i++)f.tag.update({...row,name:'Đỗ Ngọc Mai'},true);assert.equal(f.tag.stats().redraws,count);assert.equal(f.parent.children[0].visible,false);
  hidden=false;f.tag.update(row,true);assert.equal(f.parent.children[0].visible,true);assert.equal(f.tag.stats().redraws,count);
  lang='en';f.tag.update(row,true);assert.equal(f.tag.stats().redraws,count+1);
  at=Date.parse('2027-09-05T00:00:00+07:00');f.tag.update({...row,khoa:'2025–2028'},true);assert.ok(f.draws.at(-1).text.includes('12'));
  const before=f.draws.length;f.tag.update({...row,role:'alumni',name:'Đ.M Văn',khoa:'1990–1993'},true);assert.equal(f.draws.length,before+1);
  f.tag.update({...row,role:'alumni',name:'Nguyễn '.repeat(15)+'An',khoa:'1990–1993'},true);
  const name=f.draws.at(-2);assert.match(name.font,/24px/);assert.ok(name.text.endsWith('…'));assert.ok(name.width<=480);f.tag.dispose();f.tag.dispose();
});
test('NQNAMEFU over-long own name has no whitespace before the ellipsis',()=>{
  const f=fixture();
  try{
    assert.ok(f.tag.update({role:'alumni',name:'Nguyễn Hoàng Thụy Phương Quỳnh Anh Thư Khánh',khoa:'1990–1993',at:NOW},true));
    assert.equal(f.draws.length,2);
    const name=f.draws[0];
    assert.equal(name.text,'Nguyễn Hoàng Thụy Phương Quỳnh Anh Thư…');
    assert.doesNotMatch(name.text,/\s…$/);
    assert.match(name.font,/24px/);
    assert.ok(name.width<=480);
    assert.match(name.stack,/drawUiText/);
    assert.equal(f.draws[1].text,'Cựu học sinh NQ · khóa 1990–1993');
  }finally{f.tag.dispose();}
});
