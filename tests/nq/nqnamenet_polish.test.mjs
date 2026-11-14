await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('three');
const {createNameTags}=await import('../../js/net/nametags.js');
const {contentTable}=await import('../../js/shared/ui_text.js');
const TABLE=contentTable(JSON.parse(readFileSync(new URL('../../content/nq/roles.json',import.meta.url))),'content/nq/roles.json');
const NOW=Date.parse('2026-11-14T12:00:00+07:00');

// Observe production draw commands with accent/descender bounds, rather than
// trusting a baseline position or a source-code constant as the layout oracle.
function painter(widthFactor=.5){
  const previous=globalThis.document,stack=[],cells=[];
  const state={font:'10px sans-serif',globalAlpha:1,textAlign:'left'};
  let cell=null,path=[];
  const metrics=text=>{
    const size=Number(/([\d.]+)px/.exec(state.font)?.[1]??10),width=[...text].length*size*widthFactor;
    return {width,actualBoundingBoxAscent:size*.95,actualBoundingBoxDescent:size*.25,
      actualBoundingBoxLeft:state.textAlign==='center'?width/2:0,actualBoundingBoxRight:state.textAlign==='center'?width/2:width};
  };
  const ctx=new Proxy({}, {
    get(_target,key){
      if(key in state)return state[key];
      if(key==='save')return()=>stack.push({...state});
      if(key==='restore')return()=>Object.assign(state,stack.pop());
      if(key==='measureText')return metrics;
      if(key==='clearRect')return(x,y,w,h)=>{if(w===256&&h===64){cell={x,y,ink:[]};cells.push(cell);}};
      if(key==='beginPath')return()=>{path=[];};
      if(key==='arcTo')return(...args)=>path.push(args);
      if(key==='fill')return()=>{if(cell)cell.background={alpha:state.globalAlpha,color:state.fillStyle,radii:path.map(p=>p[4])};};
      if(key==='fillText')return(text,x,y)=>cell?.ink.push({text,x,y,...metrics(text),size:Number(/([\d.]+)px/.exec(state.font)[1])});
      if(key==='createRadialGradient')return()=>({addColorStop(){}});
      return()=>{};
    },
    set(_target,key,value){state[key]=value;return true;}
  });
  globalThis.document={...previous,createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx})};
  return {cells,restore(){globalThis.document=previous;}};
}
function settle(tags,d=7){
  const camera=new THREE.PerspectiveCamera(60,390/844,.3,500);
  camera.position.set(0,2,d);camera.lookAt(0,2,0);camera.updateMatrixWorld();
  for(let frame=0;frame<45;frame++){
    tags.begin(camera,1/60);tags.tag(2,'ẤỆ Quỳnh#0001',0,0,2,0,d,false,17,25);tags.end();
    tags.mesh.onBeforeRender({copyTextureToTexture(){}});
  }
}
const identities=[
  {kind:'s',given:'Phượng',khoa:'2024–2027'},
  {kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'},
  {kind:'a',khoa:'1990–1993'},
  {kind:'a',name:'Nguyễn Hoàng Phương Thảo Anh Nguyệt',khoa:'1990–1993'}
];
const idCells=cells=>cells.filter(cell=>cell.ink.some(ink=>/\d{4}–\d{4}/.test(ink.text)));
test('NQNAMENETFUFU accent and descender ink clears the bottom outline at fixed identity sizes',async()=>{
  const host=painter(),tags=createNameTags({declutter:false,idTable:TABLE});
  try{
    for(const identity of identities){
      host.cells.length=0;await tags.setIdLine(2,identity,NOW);settle(tags);
      const cells=idCells(host.cells);assert.ok(cells.length);
      for(const cell of cells){
        const lines=new Map();
        for(const ink of cell.ink){
          const top=ink.y-cell.y-ink.actualBoundingBoxAscent,bottom=ink.y-cell.y+ink.actualBoundingBoxDescent;
          assert.ok(top>=3-1e-6,`stacked accents touch top: ${top}`);
          assert.ok(62.5-bottom>=4.75-1e-6,`descenders need bottom padding: ${62.5-bottom}`);
          const line=lines.get(ink.y)??{top:Infinity,bottom:-Infinity};
          line.top=Math.min(line.top,top);line.bottom=Math.max(line.bottom,bottom);lines.set(ink.y,line);
        }
        const rows=[...lines.values()].sort((a,b)=>a.top-b.top);assert.equal(rows.length,3);
        for(let row=1;row<rows.length;row++)assert.ok(rows[row].top-rows[row-1].bottom>=1-1e-6,'separate row ink');
        assert.ok(cell.ink.some(ink=>/\d{4}–\d{4}/.test(ink.text)&&ink.size>=13));
        assert.ok(cell.ink.filter(ink=>!ink.text.startsWith('#')).every(ink=>ink.size>=13));
      }
    }
  }finally{tags.dispose();host.restore();}
});
test('NQNAMENETFUFU ellipsizes wide identity rows and keeps an opaque pill through LOD fade',async()=>{
  const host=painter(.8),tags=createNameTags({declutter:false,idTable:TABLE});
  try{
    await tags.setIdLine(2,identities.at(-1),NOW);settle(tags);settle(tags,19);
    const cells=idCells(host.cells);assert.ok(cells.length);
    for(const cell of cells){
      assert.ok(cell.ink.some(ink=>ink.text.endsWith('…')&&ink.size===14),'long alumni name keeps its font floor');
      assert.ok(cell.ink.every(ink=>ink.width<=224),'wide text must ellipsize instead of spilling');
      assert.equal(cell.background.alpha,1);assert.equal(cell.background.color,'#0e141e');
      assert.deepEqual(cell.background.radii,[31,31,31,31],'identity outline matches the pill profile');
    }
    assert.equal(tags.mesh.material.map,tags.texture);assert.equal(tags.stats().quads,1);
  }finally{tags.dispose();host.restore();}
});
test('NQNAMENETFUFU phone distance crowd retains four separated NQ plates without the near size floor',async()=>{
  const host=painter(),previousHeight=globalThis.innerHeight;
  globalThis.innerHeight=844;
  const tags=createNameTags({idTable:TABLE}),camera=new THREE.PerspectiveCamera(60,390/844,.3,500);
  try{
    for(let id=1;id<=4;id++)await tags.setIdLine(id,identities[0],NOW);
    for(let frame=0;frame<180;frame++){
      const distance=frame<60?7:18.2;
      camera.position.set(0,2,distance);camera.lookAt(0,2,0);camera.updateMatrixWorld();
      tags.begin(camera,1/60);
      for(const [index,x]of [-1.2,1.2,-3.6,3.6].entries())tags.tag(index+1,`Khách#000${index+1}`,0,x,2,0,Math.hypot(x,distance),false,17,25);
      tags.end();tags.mesh.onBeforeRender({copyTextureToTexture(){}});
    }
    assert.equal(tags.stats().tags,4,'a distant floor must not crowd out two players');
    const position=tags.mesh.geometry.attributes.position,boxes=[];
    for(let tag=0;tag<4;tag++){
      const points=Array.from({length:4},(_,v)=>new THREE.Vector3().fromBufferAttribute(position,tag*4+v).project(camera));
      const box={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.max(...points.map(p=>p.y)),bottom:Math.min(...points.map(p=>p.y))};
      assert.ok(box.left>=-1&&box.right<=1&&box.bottom>=-1&&box.top<=1,'crowd plates stay inside the phone');
      assert.ok((box.top-box.bottom)*844/2<40,'distance tier uses normal scale');boxes.push(box);
    }
    for(let a=0;a<boxes.length;a++)for(let b=a+1;b<boxes.length;b++){
      assert.ok(boxes[a].right<=boxes[b].left||boxes[b].right<=boxes[a].left||boxes[a].top<=boxes[b].bottom||boxes[b].top<=boxes[a].bottom,'steady crowd plates must not overlap');
    }
  }finally{tags.dispose();host.restore();if(previousHeight===undefined)delete globalThis.innerHeight;else globalThis.innerHeight=previousHeight;}
});
test('NQNAMENETFUFU GPU observer counts actual textures without initializing CPU upload wrappers',()=>{
  const source=readFileSync(new URL('../../tools/qa/nq/nqnamenet_remote.mjs',import.meta.url),'utf8');
  const block=/await g\.pg\.evaluate\(\(\)=>\{\n(      const hp=window\.__hp,r=hp\.renderer[\s\S]+?)\n    \}\);/.exec(source);
  assert.ok(block,'observe the actual QA resource hook');
  const atlas={uuid:'atlas'},band={uuid:'cpu-band'},gpuSource={uuid:'gpu-source'};
  const records=new WeakMap([[atlas,{__webglTexture:{}}],[gpuSource,{__webglTexture:{}}]]);
  const properties={has:t=>records.has(t),get(t){if(!records.has(t))records.set(t,{});return records.get(t);}};
  let uploads=0;
  const renderer={properties,render(){},copyTextureToTexture(src){
    // Three selects its framebuffer branch for any properties entry, even an
    // empty one. An observer must leave CPU sources on the texSubImage path.
    if(properties.has(src))assert.ok(properties.get(src).__webglTexture,'observer changed a CPU upload into an invalid GPU copy');
    uploads++;
  }};
  const mesh={material:{map:atlas},onAfterRender(){}},window={__hp:{renderer,scene:{getObjectByName:()=>mesh}}};
  new Function('window',block[1])(window);
  renderer.copyTextureToTexture(band,atlas);renderer.copyTextureToTexture(band,atlas);
  assert.equal(uploads,2);assert.equal(properties.has(band),false,'CPU source stays uninitialized');
  assert.deepEqual([...window.__nqIdTextures],['atlas'],'CPU wrappers are not allocated GPU textures');
  renderer.copyTextureToTexture(gpuSource,atlas);assert.deepEqual([...window.__nqIdTextures],['atlas','gpu-source']);
});
