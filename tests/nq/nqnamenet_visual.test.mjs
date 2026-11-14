await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('three');
const {createNameTags}=await import('../../js/net/nametags.js');
const {createRemoteAvatars}=await import('../../js/net/remote_avatars.js');
const {withN1Gender}=await import('../../js/shared/n1.js');
const {contentTable}=await import('../../js/shared/ui_text.js');
const TABLE=contentTable(JSON.parse(readFileSync(new URL('../../content/nq/roles.json',import.meta.url))),'content/nq/roles.json');
const NOW=Date.parse('2026-11-14T12:00:00+07:00');
const STUDENT={kind:'s',given:'Nhung',khoa:'2024–2027'};
const ALUMNI={kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
const LONG={...ALUMNI,name:'Nguyễn Hoàng Phương Thảo Anh Nguyệt'};
const LONG_STUDENT={...STUDENT,given:'Nguyệtphươngthảotuyếtquỳnhnguyễn'};
function canvasHost(){
  const document=globalThis.document,commands=[],stack=[];
  const state={font:'10px sans-serif',globalAlpha:1,textAlign:'left'};
  const metrics=text=>{const size=Number(/([\d.]+)px/.exec(state.font)?.[1]??10),width=[...text].length*size*.5;return {width,actualBoundingBoxAscent:size*.9,actualBoundingBoxDescent:size*.22,actualBoundingBoxLeft:state.textAlign==='center'?width/2:0,actualBoundingBoxRight:state.textAlign==='center'?width/2:width};};
  const ctx=new Proxy({}, {
    get(_t,k){
      if(k in state)return state[k];
      if(k==='save')return()=>stack.push({...state});
      if(k==='restore')return()=>Object.assign(state,stack.pop());
      if(k==='measureText')return metrics;
      if(k==='clearRect')return(x,y,w,h)=>{if(w===256&&h===64)commands.push({kind:'clear',x,y});};
      if(k==='createRadialGradient'||k==='createLinearGradient')return()=>({addColorStop(){}});
      if(k==='fillText'||k==='strokeText')return(text,x,y)=>commands.push({kind:k,text,x,y,...metrics(text),font:state.font,size:Number(/([\d.]+)px/.exec(state.font)[1]),color:state.fillStyle,alpha:state.globalAlpha});
      if(k==='fill')return()=>commands.push({kind:'fill',color:state.fillStyle,alpha:state.globalAlpha});
      return()=>{};
    },
    set(_t,k,v){state[k]=v;return true;}
  });
  globalThis.document={...document,createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx})};
  return {commands,restore(){globalThis.document=document;}};
}
function camera(width=1280,height=720,d=7){const c=new THREE.PerspectiveCamera(60,width/height,.3,500);c.position.set(0,2,d);c.lookAt(0,2,0);c.updateMatrixWorld();return c;}
function settle(tags,c,d=7){for(let i=0;i<45;i++){tags.begin(c,1/60);tags.tag(2,'Khách#1002',0,0,2,0,d,false,17,25);tags.end();tags.mesh.onBeforeRender({copyTextureToTexture(){}});}}
function textCells(commands){const cells=new Map();for(const c of commands){if(c.kind==='clear')cells.set(c.y/64*4+c.x/256,[]);if(c.kind==='fillText'){const key=Math.floor(c.y/64)*4+Math.floor(c.x/256);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(c);}}return [...cells].filter(([,ink])=>ink.some(c=>/\d{4}–\d{4}/.test(c.text)));}
test('NQNAMENETFU phone/PC identity has readable projected size, bounded accents and separated nickname/cohort rows',async()=>{
  const h=canvasHost(),previousHeight=globalThis.innerHeight;
  try{
    for(const [w,height]of [[390,844],[1280,720]])for(const d of [7,17,19]){
      globalThis.innerHeight=height;const tags=createNameTags({declutter:false,idTable:TABLE}),c=camera(w,height,d);
      try{
        for(const row of [STUDENT,ALUMNI,{kind:'a',khoa:ALUMNI.khoa},LONG,LONG_STUDENT]){
          await tags.setIdLine(2,row,NOW);h.commands.length=0;settle(tags,c,d);
          const cells=textCells(h.commands);assert.ok(cells.length,'identity must be drawn');
          if(row===LONG_STUDENT)assert.ok(cells.every(([,ink])=>ink.some(c=>c.text.includes('…')&&c.text.endsWith(' · Lớp 12'))),'long given name keeps the grade');
          const p=tags.mesh.geometry.attributes.position,top=new THREE.Vector3().fromBufferAttribute(p,2).project(c),bottom=new THREE.Vector3().fromBufferAttribute(p,0).project(c),scale=(top.y-bottom.y)*height/2/64;
          for(const [cell,ink]of cells){
            const cx=cell%4*256,cy=Math.floor(cell/4)*64;
            const lines=new Map();
            for(const part of ink){
              if(d<=17){
                assert.ok(part.size*scale>=12-1e-5,'near text keeps its readable floor');
                if(/\d{4}–\d{4}/.test(part.text))assert.ok(part.size*scale>=13-1e-5,'near cohort at least 13 CSS px');
              }
              assert.equal(part.text,part.text.normalize('NFC'));
              assert.ok(part.x-part.actualBoundingBoxLeft>=cx&&part.x+part.actualBoundingBoxRight<=cx+256,'bounded horizontal ink');
              const y0=part.y-part.actualBoundingBoxAscent,y1=part.y+part.actualBoundingBoxDescent;
              assert.ok(y0>=cy+1&&y1<=cy+63,'accents and descenders inside plate');
              const bounds=lines.get(part.y)??{top:Infinity,bottom:-Infinity};bounds.top=Math.min(bounds.top,y0);bounds.bottom=Math.max(bounds.bottom,y1);lines.set(part.y,bounds);
            }
            const bounds=[...lines.values()].sort((a,b)=>a.top-b.top);assert.equal(bounds.length,3,'nickname, identity/grade, cohort');
            for(let i=1;i<bounds.length;i++)assert.ok(bounds[i].top-bounds[i-1].bottom>=1,'rows do not overlap');
          }
        }
      }finally{tags.dispose();}
    }
  }finally{if(previousHeight===undefined)delete globalThis.innerHeight;else globalThis.innerHeight=previousHeight;h.restore();}
});
const rgb=color=>{if(/^#[\da-f]{6}$/i.test(color))return [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));const m=/rgba?\(([^)]+)\)/.exec(color);assert.ok(m,color);return m[1].split(',').map(Number);};
const blend=(fg,bg,alpha)=>fg.slice(0,3).map((v,i)=>v*alpha+bg[i]*(1-alpha));
const luma=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
test('NQNAMENETFU every NQ ink color retains 4.5:1 on bright and dark scenes at both identity fade levels',async()=>{
  const h=canvasHost(),tags=createNameTags({declutter:false,idTable:TABLE});
  try{
    await tags.setIdLine(2,STUDENT,NOW);settle(tags,camera());
    for(const [cell,ink]of textCells(h.commands))for(const part of ink){
      const index=h.commands.indexOf(part),fill=h.commands.slice(0,index).findLast(c=>c.kind==='fill');assert.ok(fill);
      const plate=rgb(fill.color),fg=rgb(part.color);
      for(const alpha of [1,.75])for(const background of [[255,255,255],[0,0,0]]){
        const back=blend(plate,background,(plate[3]??1)*(fill.alpha===1?1:alpha));
        const front=blend(fg,back,alpha),contrast=(Math.max(luma(front),luma(back))+.05)/(Math.min(luma(front),luma(back))+.05);
        assert.ok(contrast>=4.5,`cell ${cell}, ${part.color}, alpha ${alpha}: ${contrast}`);
      }
    }
  }finally{tags.dispose();h.restore();}
});
test('NQNAMENETFU long identity uses ellipsis at a fixed font and preserves the entire cohort/declaration',async()=>{
  const h=canvasHost(),tags=createNameTags({declutter:false,idTable:TABLE});
  try{
    await tags.setIdLine(2,LONG,NOW);settle(tags,camera());const cells=textCells(h.commands);assert.ok(cells.length);
    for(const [,ink]of cells){assert.ok(ink.some(c=>c.text.endsWith('…')&&c.size>=14));assert.ok(ink.some(c=>c.text==='khóa 1990–1993 (tự khai)'&&c.size>=13));assert.ok(ink.every(c=>c.width<=224));}
  }finally{tags.dispose();h.restore();}
});
test('NQNAMENETFU reported identity stays absent after polling and hide/unhide, then clears on netId reuse',async()=>{
  const h=canvasHost();
  const fetch=globalThis.fetch;globalThis.fetch=async url=>{assert.ok(String(url).endsWith('/content/nq/roles.json'));return {ok:true,json:async()=>JSON.parse(readFileSync(url))};};
  const scene=new THREE.Scene(),c=camera(),ra=createRemoteAvatars({scene,camera:c,tier:1,world:{surfaceY:()=>2,footSurfaceY:()=>2}});
  const row={netId:2,...STUDENT};
  const frame=()=>{for(let i=0;i<45;i++){ra.frame(1/60,1000+i*17,c.position);ra.tags.mesh.onBeforeRender({copyTextureToTexture(){}});}};
  try{
    ra.enter(2,{x:0,z:0,y:2,yaw:0,spd:0,state:0},withN1Gender(null,'male'),1000);ra.names([{netId:2,name:'Khách#1002',badge:0}]);
    await ra.tags.setIdLine(2,row,NOW);for(let i=0;i<20;i++)await Promise.resolve();ra.nqIds([row]);frame();assert.ok(ra.tags.idLineOf(2));
    h.commands.length=0;ra.nqIdHide(2);frame();assert.equal(ra.tags.idLineOf(2),null);assert.ok(!h.commands.some(c=>c.kind==='fillText'&&/\d{4}–\d{4}/.test(c.text)),'entire NQ tag disappears after report');const baseline=ra.tags.stats().draws;
    ra.nqIds([row]);ra.hide(2,true);ra.hide(2,false);frame();assert.equal(ra.tags.idLineOf(2),null);assert.equal(ra.tags.stats().draws,baseline,'polling must not resurrect/repaint a reported tag');
    ra.leave(2);ra.enter(2,{x:0,z:0,y:2},withN1Gender(null,'male'),2000);ra.nqIds([row]);frame();assert.ok(ra.tags.idLineOf(2),'new actor may show its identity');
  }finally{ra.dispose();globalThis.fetch=fetch;h.restore();}
});
