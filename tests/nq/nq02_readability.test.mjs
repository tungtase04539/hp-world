await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {createBlackboard} = await import('../../js/nq/tex/blackboard.js');
const hall = await import('../../js/nq/rooms/hanh_lang.js');
const classroom = await import('../../js/nq/rooms/lop_hoc.js');
const {userText,uiPlain} = await import('../../js/shared/ui_text.js');
const {createInteriorCamera} = await import('../../js/nq/interior/camera.js');
const {Vector3} = await import('three');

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
    assert.ok(tier>=2 ? count===12 : count>=6 && count<=12);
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

test('NQ02FU bilingual notices and learning corner have fixed readable fonts and fit the complete copy',async()=>{
  for(const mod of [hall,classroom])for(const lang of ['vi','en'])await withCanvases(async canvases=>{
    const built=mod.buildCell({tier:1,lang});await built.ready;
    const paper=canvases.filter(c=>c.drawn.length && c.width>=512 && c.width<1024);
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
        follower.follow(built.cell.pointsOut.find(p=>p.act==='cell_link'&&p.o.to==='nq_hanh_lang'),built.cell);
        let face;built.group.traverse(o=>{if(o.material?.map?.image===canvas)face=o;});
        const bounds=face.geometry.boundingBox;
        const at=(x,y)=>new Vector3(bounds.min.x+x/canvas.width*(bounds.max.x-bounds.min.x),bounds.max.y-y/canvas.height*(bounds.max.y-bounds.min.y),bounds.max.z).project(follower.camera);
        for(const line of canvas.drawn) {
          const a=at(line.x,line.y),b=at(line.x,line.y+line.size);
          assert.ok(Math.hypot((a.x-b.x)*640,(a.y-b.y)*360)>=9,'corner font at the 1280x720 entrance camera');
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
  const counts=[[15,3330],[15,3442],[15,5822],[15,5934],[16,5380],[16,5412],[16,5684],[16,5716]];
  for(const [i,mod] of [hall,classroom].entries())for(const tier of [0,1,2,3])await withCanvases(async canvases=>{
    const built=mod.buildCell({tier});await built.ready;
    assert.deepEqual(built.stats(),{calls:counts[i*4+tier][0],triangles:counts[i*4+tier][1]});
    if(mod===hall){const yard=canvases.find(c=>c.width>=1024 && c.width===4*c.height);assert.ok(yard);assert.equal(yard.strokes.length,0);}
    assert.equal(built.group.children.filter(o=>o.isHemisphereLight).length,tier>=2 && mod===hall?1:0);
    built.dispose();
  });
});
