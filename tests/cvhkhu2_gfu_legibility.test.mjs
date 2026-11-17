await import('./net/register.mjs');
location.search = '?cvh2=1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {build,budget,partTriangles,bounds,production}=await import('../tools/qa/cvhkhu2/fixture.mjs');
const SELF=fileURLToPath(import.meta.url),ROOT=fileURLToPath(new URL('../',import.meta.url));

if(process.argv.includes('--probe')) {
  const palace=await build('viettiep'),youth=await build('cvhkhu');
  const parts={};
  for(const [c,ids]of [[palace,['palace-name']],[youth,['night-plinth','side-facades','gateway-pillars','gateway-flowers','shelter']]])for(const id of ids){
    const triangles=partTriangles(c,id);
    parts[id]={triangles:triangles.length,bounds:triangles.length?bounds(triangles):null,buckets:[...new Set(triangles.map(t=>t.buffer))]};
    if(id==='gateway-pillars'){
      const centre=bounds(triangles).centre[2];
      const pts=triangles.flatMap(t=>t.p).filter(p=>p[2]<centre);
      parts[id].foot=pts.filter(p=>p[1]<.01).map(p=>p[2]);
      parts[id].head=pts.filter(p=>p[1]>7.19).map(p=>p[2]);
    }
    if(id==='night-plinth')parts[id].trim=triangles.filter(t=>t.buffer.startsWith('cvh_signs|')&&t.p.every(p=>p[1]<1)).length;
    if(id==='shelter'){
      const blue=new c.T.Color(0x2875a1).toArray();
      const panel=triangles.filter(t=>t.colors.every(col=>col.every((v,i)=>Math.abs(v-blue[i])<1e-5)));
      parts[id].panel=panel.length?bounds(panel):null;
    }
  }
  const night=partTriangles(youth,'night-plinth').filter(t=>t.buffer.startsWith('cvh_signs|')).slice(0,2);
  const span=youth.info.parts['night-plinth'].find(s=>s.buffer.startsWith('cvh_signs|'));
  const buffer=youth.pend.builders[span.builder].bufs.get(span.buffer);
  const uv=buffer.i.slice(span.start,span.start+6).map(i=>buffer.u.slice(i*2,i*2+2));
  const atlas=youth.pend.builders[0].custom.get('cvh_signs').m.map.image;
  const range=(axis)=>Math.max(...uv.map(p=>p[axis]))-Math.min(...uv.map(p=>p[axis]));
  const card=bounds(night).size;
  const glyphAspect=(Math.max(card[0],card[2])/card[1])/(range(0)*atlas.width/(range(1)*atlas.height));
  console.log('CVHKHU2GFU '+JSON.stringify({parts,glyphAspect,budgets:{palace:budget(palace),youth:budget(youth)}}));
}else {
  // Record the actual painter calls, including the background under each
  // emitted glyph. Metadata alone would miss a low-contrast canvas repaint.
  function paint(emission,w=1024,h=512){
    const rects=[],texts=[],g={fillStyle:'',font:'',fillRect(x,y,w,h){rects.push({x,y,w,h,color:this.fillStyle});},
      measureText(text){const size=+this.font.match(/(\d+)px/)[1];return {width:text.length*size*.53,actualBoundingBoxAscent:size*.82,actualBoundingBoxDescent:size*.18};},
      fillText(text,x,y){texts.push({text,x,y,color:this.fillStyle,background:rects.findLast(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.color});}};
    return {g,texts,rects,emission,w,h};
  }
  const luminance=hex=>{
    const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return c[0]*.2126+c[1]*.7152+c[2]*.0722;
  };
  const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  for(const w of [1024,2048])test(`CVHKHU2GFU ${w}: fascia and night glyphs have real painted contrast >=4.5:1`,async()=>{
    const module=await production('js/lm/viettiep.js');
    for(const emission of [false,true]){
      const p=paint(emission,w,w/2);module.drawSignAtlas(p.g,p.w,p.h,{emission});
      for(const title of emission?['PHỐ ĐÊM']:['CUNG VĂN HÓA LAO ĐỘNG HỮU NGHỊ VIỆT-TIỆP','PHỐ ĐÊM']){
        const ink=p.texts.find(t=>t.text===title);assert.ok(ink,'real emitted title '+title);
        assert.ok(contrast(ink.color,ink.background)>=4.5,`${title} contrast ${contrast(ink.color,ink.background)}`);
        if(emission)assert.ok(luminance(ink.background)>.55,'pale emissive backing remains visible at 21:00');
      }
    }
  });
  for(const tier of [1,3]){
    const p=spawnSync(process.execPath,[SELF,'--probe'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:4<<20});
    assert.equal(p.status,0,p.stdout+'\n'+p.stderr);
    const {parts,glyphAspect,budgets}=JSON.parse(p.stdout.split('\n').find(s=>s.startsWith('CVHKHU2GFU ')).slice(11));
    test(`CVHKHU2GFU T${tier}: glyph panel grows >=1.4x and night board has a low emissive trim`,()=>{
      assert.ok(parts['palace-name'].bounds.size[1]>=1.4*1.02,'physical glyph height scales with the unchanged palace atlas row');
      const n=parts['night-plinth'];assert.ok(n.trim>=2,'actual sign-material triangles below the board');
      assert.ok(n.bounds.size[1]<4.5,'retain low plinth silhouette');
      assert.ok(glyphAspect>=.70&&glyphAspect<=1.4,'UV crop preserves readable glyph proportions: '+glyphAspect);
    });
    test(`CVHKHU2GFU T${tier}: tower/podium have textured joints without an extra draw bucket`,()=>{
      const f=parts['side-facades'];assert.ok(f.triangles>=8,'four physical facade quads');
      assert.deepEqual(f.buckets,['cvh_signs|core'],'shares the existing atlas bucket');
      assert.ok(budgets.palace.calls<=6&&budgets.youth.calls<=6);
      assert.ok(budgets.youth.triangles<=(tier===1?6500:18000));
    });
    test(`CVHKHU2GFU T${tier}: gateway has bevelled taper and volumetric five-petal relief`,()=>{
      const p=parts['gateway-pillars'];assert.ok(p.triangles>=40,'bevelled pier side faces and caps');
      const span=a=>Math.max(...a)-Math.min(...a);
      assert.ok(span(p.head)<span(p.foot)*.8,'top narrows relative to foot');
      const f=parts['gateway-flowers'];assert.ok(f.triangles>=200,'two real petalled reliefs');
      assert.ok(f.bounds.size[0]>.5,'relief projects from the rotated gateway plane');
    });
    test(`CVHKHU2GFU T${tier}: shelter restores a full-width blue panel and canopy`,()=>{
      const s=parts.shelter;assert.ok(s.bounds.size[0]>=6.3&&s.bounds.size[0]<=6.6);
      assert.ok(s.panel,'actual blue vertex-coloured panel');
      assert.ok(s.panel.size[0]*s.panel.size[1]>=10.5,'panel area restores the lost reference coverage');
    });
  }
}
