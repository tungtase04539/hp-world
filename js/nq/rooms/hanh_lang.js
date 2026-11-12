import * as THREE from 'three';
import HANH_IMPORT from '../../../content/nq/rooms/hanh_lang.json' with {type:'json'};
import {contentTable,contentText,uiWrap,uiPlain,drawUiText} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {buildCellGroup,canvasTexture,checkTier,createTracker,fontReady,instanced,measure} from '../kit.js';

const HANH = contentTable(HANH_IMPORT,'content/nq/rooms/hanh_lang.json');
const CELL = assertCell(HANH);
export const CELL_ID = 'nq_hanh_lang';
export function cellData() { return CELL; }
const partsAt = (key,tier) => CELL.parts[key].filter(p=>tier >= (p.minTier??0) && tier <= (p.maxTier??3));

export function buildCell({tier=1,lang='vi'}={}) {
  checkTier(tier);
  // Validate language and mint before allocating render resources.
  const titles = CELL.strings.notices.map((_,i)=>contentText(HANH,['strings','notices',i,'title'],lang));
  const details = CELL.strings.notices.map((_,i)=>contentText(HANH,['strings','notices',i,'detail'],lang));
  const tracker = createTracker(), group = new THREE.Group(); group.name = CELL_ID;
  const instanceKeys = new Set(['pier','arcade','vault','plant']);
  let base, disposed = false;
  try {
    base = buildCellGroup({...CELL,rects:CELL.rects.filter(r=>r.o.kind!=='zone' && !instanceKeys.has(r.prop))},{tier}); group.add(base.group);
    for (const key of instanceKeys) {
      const batch = instanced(partsAt(key,tier),CELL.palette,{tier,tracker,transforms:CELL.rects.filter(r=>r.prop===key)});
      batch.userData.nqPart=key;
      if (key === 'vault') batch.traverse(o=>{if(o.isMesh)o.userData.nqCutaway=true;});
      group.add(batch);
    }
    const tiles = canvasTexture({width:128,height:128,tracker,draw:ctx=>{
      ctx.fillStyle='#fff9e9';ctx.fillRect(0,0,128,128);ctx.fillStyle='#d8c7a7';ctx.fillRect(2,2,60,60);ctx.fillRect(66,66,60,60);
      ctx.fillStyle='#a98c66';for(const [x,y] of [[59,59],[123,123]]) {ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.lineTo(x-4,y);ctx.closePath();ctx.fill();}
    }});
    tiles.wrapS=tiles.wrapT=THREE.RepeatWrapping;tiles.repeat.set(CELL.W/1.2,CELL.D/1.2);
    base.group.traverse(o=>{if(o.isMesh && o.material.userData.nqMaterialClass==='floor'){o.material.map=tiles;o.material.needsUpdate=true;}});
    const yard = canvasTexture({width:tier<2?1024:2048,height:tier<2?256:512,tracker,draw:(ctx,canvas)=>{
      const w=canvas.width,h=canvas.height,sky=ctx.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#b6dce9');sky.addColorStop(.62,'#eff5df');sky.addColorStop(1,'#dfcf9f');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#f8e6b3';ctx.fillRect(0,h*.36,w,h*.3);ctx.fillStyle='#e3cc95';ctx.fillRect(0,h*.63,w,h*.04);
      ctx.fillStyle='#78a68d';for(let i=0;i<40;i++)ctx.fillRect((i+.25)*w/40,h*.43,w/90,h*.14);
      ctx.fillStyle='#cbb581';for(let i=0;i<16;i++) {ctx.beginPath();ctx.moveTo(w/2,h*.64);ctx.lineTo(i*w/15,h);ctx.strokeStyle='#d2bd8b';ctx.stroke();}
      for(let i=0;i<8;i++) {
        const x=(i+.45)*w/8;ctx.fillStyle='#927657';ctx.fillRect(x,h*.47,w*.003,h*.22);
        ctx.fillStyle=i%2?'#82ab72':'#719b68';ctx.beginPath();ctx.ellipse(x,h*.45,w*.026,h*.18,0,0,Math.PI*2);ctx.fill();
      }
    }});
    const backdrop = new THREE.Mesh(tracker.own(new THREE.PlaneGeometry(CELL.W,4.2)),tracker.own(new THREE.MeshBasicMaterial({map:yard,toneMapped:false})));
    backdrop.position.set(CELL.W/2,2.1,CELL.D+.02);backdrop.rotation.y=Math.PI;backdrop.userData.nqYard=true;group.add(backdrop);
    const painters=[];
    for (const r of CELL.rects.filter(r=>r.prop==='notice')) {
      const texture=canvasTexture({width:512,height:384,tracker,draw:ctx=>{ctx.fillStyle=CELL.palette.paper;ctx.fillRect(0,0,512,384);}});
      const ctx=texture.image.getContext('2d'), index=r.o.text;
      painters.push(()=>{
        if(disposed)return;
        ctx.fillStyle=CELL.palette.paper;ctx.fillRect(0,0,512,384);ctx.textBaseline='top';ctx.fillStyle='#405a49';let y=38;
        for(const [t,size] of [[titles[index],36],[details[index],26]]) {
          ctx.font='400 '+size+'px "Be Vietnam Pro", sans-serif';
          for(const line of uiWrap(t,444,s=>ctx.measureText(s).width)){drawUiText(ctx,line,34,y,444);y+=size*1.4;}
          y+=22;
        }
        texture.needsUpdate=true;
      });
      const face=new THREE.Mesh(tracker.own(new THREE.PlaneGeometry(1.28,1.03)),tracker.own(new THREE.MeshBasicMaterial({map:texture,toneMapped:false})));
      face.position.set(r.x+.7,2.15,.145);group.add(face);
    }
    const ready=Promise.all([fontReady(),document.fonts?.load?.('400 18px "Be Vietnam Pro"',uiPlain(titles[0]))]).then(()=>{for(const paint of painters)paint();});
    group.updateMatrixWorld(true);
    return {group,cell:CELL,ready,stats:()=>measure(group),dispose(){
      if(disposed)return;disposed=true;group.clear();base.dispose();tracker.dispose();
    }};
  } catch(error) {disposed=true;group.clear();base?.dispose();tracker.dispose();throw error;}
}
