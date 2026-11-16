await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {createBlackboard} = await import('../../js/nq/tex/blackboard.js');
const hall = await import('../../js/nq/rooms/hanh_lang.js');
const classroom = await import('../../js/nq/rooms/lop_hoc.js');
const {userText,uiPlain} = await import('../../js/shared/ui_text.js');
const {createInteriorCamera} = await import('../../js/nq/interior/camera.js');
const {Vector3,PerspectiveCamera} = await import('three');
const {checkBoardText} = await import('../../js/nq/board/rules.js');

const mint = text => userText({ok:true,text});
const graphemes = text => [...new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(text)];
const fontSize = font => Number(/([\d.]+)px/.exec(font)[1]);

async function withCanvases(run) {
  const original = document.createElement, fonts = document.fonts, canvases = [];
  document.fonts = {load:()=>Promise.resolve([]),ready:Promise.resolve()};
  document.createElement = name => {
    if(name !== 'canvas') return original(name);
    const drawn = [], strokes = [];
    // A conservative font-aware advance, including wide unbroken messages.
    const context = new Proxy({
      font:'400 16px sans-serif',
      measureText(text){return {width:graphemes(text).reduce((w,{segment})=>w+(/[WMwm]/u.test(segment)?1:.7),0)*fontSize(this.font),actualBoundingBoxAscent:0,actualBoundingBoxDescent:fontSize(this.font)*1.2};},
      fillText(text,x,y,maxWidth){drawn.push({text,x,y,maxWidth,size:fontSize(this.font),width:this.measureText(text.trimEnd()).width});},
      stroke(){strokes.push(true);}
    },{
      get(target,key){if(key in target)return target[key];if(key==='createLinearGradient')return ()=>({addColorStop(){}});return ()=>{};},
      set(target,key,value){target[key]=value;return true;}
    });
    const canvas = {width:0,height:0,getContext:()=>context,drawn,strokes};
    canvases.push(canvas);return canvas;
  };
  try {await run(canvases);} finally {document.createElement=original;if(fonts===undefined)delete document.fonts;else document.fonts=fonts;}
}

function fits(canvas) {
  for(const line of canvas.drawn) {
    assert.ok(line.x>=0 && line.y>=0);
    assert.ok(line.width<=line.maxWidth+1e-6,JSON.stringify(line));
    assert.ok(line.x+line.maxWidth<=canvas.width+1e-6,JSON.stringify(line));
    assert.ok(line.y+line.size*1.2<=canvas.height+1e-6,JSON.stringify(line));
    assert.equal(line.text,line.text.normalize('NFC'));
    assert.doesNotMatch(line.text,/^\p{M}/u);
  }
}

test('NQ02FU every tier keeps chalk above 11px / 9px at 1024 width without clipping or losing diacritics',async t=>{
  const metrics=[];
  const samples = [
    'W'.repeat(140),
    ('ầ ữ ợ ễ, những lời cảm ơn thầy cô. ').repeat(6).slice(0,140),
    ('a\u0302\u0300ữợễ').repeat(35).normalize('NFC').slice(0,140)
  ];
  for(const tier of [0,1,2,3]) for(const sample of samples) await withCanvases(async()=>{
    const chalk = createBlackboard({tier});await chalk.ready;
    const scale=chalk.canvas.width/1024;
    const messages=Array.from({length:14},(_,i)=>({text:mint(String(i).padStart(2,'0')+sample.slice(2)),sig:mint('Một học sinh '+i)}));
    chalk.canvas.drawn.length=0;chalk.update(messages);
    const lines=chalk.canvas.drawn.slice(1), plain=lines.map(l=>l.text).join('');
    const count=messages.filter(m=>plain.includes(uiPlain(m.text))).length;
    assert.ok(tier>=2 ? [8,12].includes(count) : [3,6].includes(count));
    assert.equal(plain.includes(uiPlain(messages.at(-1).text)),true);
    assert.equal(plain.includes(uiPlain(messages[0].text)),false);
    // A signature starts a new card; each preceding group must contain the whole body.
    let body=[];const rects=[],bodies=[],signatures=[];
    for(const line of lines) {
      if(line.text.startsWith('Một học sinh')) {
        assert.ok(line.size/scale>=9,`tier ${tier}: signature ${line.size/scale}px`);
        signatures.push(line.size/scale);
        assert.ok(messages.some(m=>uiPlain(m.text)===body.map(l=>l.text).join('')));
        rects.push({x:body[0].x,top:body[0].y,bottom:line.y+line.size*1.2});body=[];
      } else {
        assert.ok(line.size/scale>=11,`tier ${tier}: body ${line.size/scale}px`);body.push(line);
        bodies.push(line.size/scale);
      }
    }
    assert.equal(rects.length,count);assert.equal(body.length,0);
    for(let i=0;i<rects.length;i++)for(let j=0;j<i;j++)if(rects[i].x===rects[j].x)assert.ok(rects[i].top>=rects[j].bottom);
    fits(chalk.canvas);metrics.push({tier,body:Math.min(...bodies),signature:Math.min(...signatures),visible:count});chalk.dispose();
  });
  t.diagnostic('NQ02FU_FONT_METRICS '+JSON.stringify([0,1,2,3].map(tier=>({tier,bodyMin:Math.min(...metrics.filter(m=>m.tier===tier).map(m=>m.body)),signatureMin:Math.min(...metrics.filter(m=>m.tier===tier).map(m=>m.signature)),visible:metrics.find(m=>m.tier===tier).visible}))));
});

function learningTile(canvases,strings,lang){
  const atlas=canvases.find(c=>c.width===1024&&c.height===1024&&c.drawn.some(l=>l.size===76));
  assert.ok(atlas,'shared atlas contains the learning corner');
  const expected=strings.corner[lang]+strings.corner_detail[lang],rows=atlas.drawn.filter(l=>l.size===76||l.size===80);
  const drawn=[];for(let i=rows.length-1;i>=0;i--){drawn.unshift(rows[i]);if(drawn.map(l=>l.text).join('')===expected)break;}
  return {width:512,height:512,drawn};
}

test('NQ02FU bilingual notices and learning corner have fixed readable fonts and fit the complete copy',async()=>{
  for(const mod of [hall,classroom])for(const lang of ['vi','en'])await withCanvases(async canvases=>{
    const built=mod.buildCell({tier:1,lang});await built.ready;
    const paper=mod===hall?canvases.filter(c=>c.drawn.length&&c.width>=512&&c.width<1024):[learningTile(canvases,built.cell.strings,lang)];
    assert.equal(paper.length,mod===hall?2:1);
    const strings=built.cell.strings;
    const copy=mod===hall?strings.notices.map(n=>[n.title[lang],n.detail[lang]]):[[strings.corner[lang],strings.corner_detail[lang]]];
    for(const [index,canvas] of paper.entries()) {
      assert.ok(canvas.height>=512);fits(canvas);
      const sizes=[...new Set(canvas.drawn.map(l=>l.size))];
      assert.equal(sizes.length,2);
      assert.ok(sizes[0]>=canvas.height*.14,`title ${sizes[0]}/${canvas.height}`);
      assert.ok(sizes[1]>=canvas.height*.09,`detail ${sizes[1]}/${canvas.height}`);
      assert.equal(canvas.drawn.map(l=>l.text).join(''),copy[index].join(''));
      if(mod===classroom) {
        const follower=createInteriorCamera();
        follower.follow(built.cell.pointsOut.find(p=>p.id==='gallery_w'),built.cell);
        const ink=built.group.children.find(o=>o.userData.nqAtlas),{position,uv}=ink.geometry.attributes;
        const bounds={min:new Vector3(Infinity,Infinity,Infinity),max:new Vector3(-Infinity,-Infinity,-Infinity)};
        // Select the learning tile by triangle-centre UV, then measure its emitted geometry.
        for(let i=0;i<uv.count;i+=3){
          const u=(uv.getX(i)+uv.getX(i+1)+uv.getX(i+2))/3,v=(uv.getY(i)+uv.getY(i+1)+uv.getY(i+2))/3;
          if(Math.floor(u*4)!==0||Math.floor((1-v)*4)!==2)continue;
          for(let j=i;j<i+3;j++){const p=new Vector3().fromBufferAttribute(position,j).applyMatrix4(ink.matrixWorld);bounds.min.min(p);bounds.max.max(p);}
        }
        assert.ok(Number.isFinite(bounds.min.x),'learning tile has emitted faces');
        const at=(x,y)=>new Vector3(bounds.min.x+x/canvas.width*(bounds.max.x-bounds.min.x),bounds.max.y-y/canvas.height*(bounds.max.y-bounds.min.y),bounds.max.z).project(follower.camera);
        for(const line of canvas.drawn) {
          const a=at(line.x,line.y),b=at(line.x,line.y+line.size);
          assert.ok(Math.hypot((a.x-b.x)*640,(a.y-b.y)*360)>=9,'corner font at the 1280x720 gallery reading camera');
        }
        follower.dispose();
      }
    }
    built.dispose();
  });
});

test('NQ02FU vault normals follow the continuous arch and warm ceiling remains about 15% darker than walls',async()=>{
  const luma=hex=>{const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16));return .2126*c[0]+.7152*c[1]+.0722*c[2];};
  for(const tier of [0,1,2,3])await withCanvases(async()=>{
    const built=hall.buildCell({tier});await built.ready;
    const palette=built.cell.palette;
    assert.ok(palette.ceiling);
    assert.ok(luma(palette.ceiling)/luma(palette.wall)>=.83 && luma(palette.ceiling)/luma(palette.wall)<=.88);
    const vault=built.group.children.find(g=>g.userData.nqPart==='vault');
    let curved=0;
    vault.traverse(o=>{
      if(!o.isMesh)return;
      const positions=o.geometry.attributes.position,normals=o.geometry.attributes.normal;
      for(let i=0;i<positions.count;i++) {
        if(Math.abs(normals.getZ(i))>.1)continue;
        const dx=positions.getX(i)-1.3,dy=positions.getY(i)-2.15,r=Math.hypot(dx,dy);
        const dot=(normals.getX(i)*dx+normals.getY(i)*dy)/r;
        if(Math.abs(dot)>.8){curved++;assert.ok(Math.abs(dot)>.99999);}
      }
    });
    assert.ok(curved>0);built.dispose();
  });
});

test('NQ02FU yard ground has no radial strokes and room calls / triangles stay exactly at the pinned baseline',async()=>{
  const counts=[[19,4750],[19,4862],[19,7818],[19,7930],[23,8936],[23,10600],[24,13128],[24,13928]];
  for(const [i,mod] of [hall,classroom].entries())for(const tier of [0,1,2,3])await withCanvases(async canvases=>{
    const built=mod.buildCell({tier});await built.ready;
    assert.deepEqual(built.stats(),{calls:counts[i*4+tier][0],triangles:counts[i*4+tier][1]});
    if(mod===hall){const yard=canvases.find(c=>c.width>=1024 && c.width===4*c.height);assert.ok(yard);assert.equal(yard.strokes.length,0);}
    assert.equal(built.group.children.filter(o=>o.isHemisphereLight).length,tier>=2 && mod===hall?1:0);
    built.dispose();
  });
});

test('NQ02FUFU light sets scale fill and vault glow at every tier without accumulating or allocating',async()=>{
  for(const tier of [0,1,2,3])await withCanvases(async()=>{
    const built=hall.buildCell({tier});await built.ready;
    try {
      assert.equal(typeof built.setLightSet,'function');
      const vault=built.group.children.find(g=>g.userData.nqPart==='vault');
      const materials=new Set();vault.traverse(o=>{if(o.isMesh)materials.add(o.material);});
      const fill=built.group.children.find(o=>o.userData.nqFill);
      assert.equal(!!fill,tier>=2);
      const children=[...built.group.children],stats=built.stats();
      const verify=name=>{
        const scale=built.cell.lights[name].hemi[2]/built.cell.lights.day.hemi[2];
        if(fill)assert.ok(Math.abs(fill.intensity-.7*scale)<1e-12,name+' fill');
        for(const material of materials)assert.ok(Math.abs(material.emissiveIntensity-.18*scale)<1e-12,name+' vault');
        assert.deepEqual(built.group.children,children);assert.deepEqual(built.stats(),stats);
      };
      verify('day');
      for(const name of ['dusk','night','night','day','dusk','day']){built.setLightSet(name);verify(name);}
      const mesh=vault.children.find(o=>o.isMesh),original=mesh.material,clone=original.clone();
      try {
        mesh.material=clone;built.setLightSet('night');verify('night');
        assert.ok(Math.abs(clone.emissiveIntensity-.09)<1e-12,'active cutaway clone also follows night');
      }finally{mesh.material=original;clone.dispose();built.setLightSet('day');}
      for(const name of ['dawn','toString','__proto__',null,undefined,1]){
        assert.throws(()=>built.setLightSet(name),TypeError);verify('day');
      }
    }finally{built.dispose();}
    assert.throws(()=>built.setLightSet('night'),/nq_cell_disposed/);
  });
});

test('NQ02FUFU corner uses a 76px title and vertically centres the complete bilingual text block',async()=>{
  for(const lang of ['vi','en'])await withCanvases(async canvases=>{
    const built=classroom.buildCell({tier:1,lang});await built.ready;
    try {
      const canvas=learningTile(canvases,built.cell.strings,lang);
      assert.ok(canvas);fits(canvas);
      assert.equal(canvas.drawn[0].size,76);
      const top=canvas.drawn[0].y,bottom=canvas.drawn.at(-1).y+canvas.drawn.at(-1).size*1.2;
      assert.ok(Math.abs(top-(canvas.height-bottom))<1e-6,'equal top and bottom text-block margins');
      assert.equal(canvas.drawn.map(l=>l.text).join(''),built.cell.strings.corner[lang]+built.cell.strings.corner_detail[lang]);
    }finally{built.dispose();}
  });
});

test('NQ02FUFU ceiling is near the requested warmer shade and retains the wall contrast bound',()=>{
  const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
  const actual=rgb(hall.cellData().palette.ceiling),target=rgb('#d6c597');
  assert.ok(actual.every((v,i)=>Math.abs(v-target[i])<=8),'ceiling within 8 sRGB steps of requested shade');
});

test('NQ02FUFU setMessages text has measured screen-pixel floors in a 390px-wide board reading view',async t=>{
  const metrics=[];
  const text='Cảm ơn thầy cô đã dìu dắt chúng em. Mái trường luôn ở trong tim!';
  const verdict=checkBoardText(text,{freeSay:true});assert.equal(verdict.ok,true);
  for(const tier of [0,1,2,3])await withCanvases(async canvases=>{
    const built=classroom.buildCell({tier});await built.ready;
    try {
      const canvas=canvases.find(c=>c.width===(tier<2?1536:3072)&&c.height===c.width/3);
      let face;built.group.traverse(o=>{if(o.userData.nqChalk)face=o;});
      assert.ok(canvas&&face);
      const width=390,height=844,bounds=face.geometry.boundingBox;
      // Isolated board reading view: 92% of the viewport width, DPR 1.
      // The application follow camera and NQ13 zoom policy are unchanged.
      const camera=new PerspectiveCamera(43,width/height,.1,120),centre=bounds.getCenter(new Vector3());
      const distance=(bounds.max.x-bounds.min.x)/(.92*2*Math.tan(camera.fov*Math.PI/360)*camera.aspect);
      camera.position.copy(centre).add(new Vector3(0,0,distance));camera.lookAt(centre);camera.updateMatrixWorld(true);
      const at=(x,y)=>new Vector3(bounds.min.x+x/canvas.width*(bounds.max.x-bounds.min.x),bounds.max.y-y/canvas.height*(bounds.max.y-bounds.min.y),bounds.max.z).project(camera);
      const wide=checkBoardText('WM'.repeat(70),{freeSay:true});assert.equal(wide.text.length,140);
      for(const sample of [verdict,wide]){
        assert.equal(sample.ok,true);canvas.drawn.length=0;
        const sig=mint('Một học sinh');
        built.setMessages([{text:userText(sample),sig}]);
        fits(canvas);
        const body=[],signature=[];
        for(const line of canvas.drawn.slice(1)){
          const a=at(line.x,line.y),b=at(line.x,line.y+line.size);
          assert.ok(a.x>=-1&&a.x<=1&&a.y>=-1&&a.y<=1&&b.y>=-1&&b.y<=1,'visible font box');
          const pixels=Math.hypot((a.x-b.x)*width/2,(a.y-b.y)*height/2);
          (line.text===uiPlain(sig)?signature:body).push(pixels);
        }
        assert.ok(body.length>0&&signature.length===1,'body and complete signature were drawn');
        assert.equal(canvas.drawn.slice(1).map(l=>l.text).join(''),sample.text+uiPlain(sig));
        const real=sample===verdict;
        assert.ok(Math.min(...body)>=(real?(tier<2?8.5:5.5):(tier<2?5:3.6)),'body font in native screen pixels at tier '+tier+': '+Math.min(...body));
        assert.ok(Math.min(...signature)>=(real?(tier<2?6:4):3),'signature font in native screen pixels');
        metrics.push({tier,fixture:real?'real':'140-wide',bodyMin:Math.min(...body),signatureMin:Math.min(...signature)});
      }
    }finally{built.dispose();}
  });
  t.diagnostic('NQ02FUFU_SCREEN_PX '+JSON.stringify(metrics));
});
