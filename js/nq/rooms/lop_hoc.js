import * as THREE from 'three';
import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import {contentTable,contentText,uiWrap,uiPlain,drawUiText} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {buildCellGroup,canvasTexture,checkTier,createTracker,fontReady,instanced,measure,mergeParts} from '../kit.js';
import {createBlackboard} from '../tex/blackboard.js';

const LOP = contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const CELL = assertCell(LOP);
export const CELL_ID = 'nq_lop_hoc';
export function cellData() { return CELL; }
const partsAt = (key,tier) => CELL.parts[key].filter(p=>tier >= (p.minTier??0) && tier <= (p.maxTier??3));

// Keep the selected box face from kit geometry; dimensions and transforms come from cell data.
function canvasFace(part,texture,{tier,tracker,rect,side=1,lift=0}) {
  const local={...part,p:[part.p[0],part.p[1],part.p[2]+side*lift]};
  const batch=mergeParts([local],CELL.palette,{tier,tracker,...(rect?{transforms:[rect]}:{})});
  const mesh=batch.children[0],geometry=mesh.geometry,normal=geometry.getAttribute('normal'),indices=[];
  for(let i=0;i<normal.count;i++)if(normal.getZ(i)*side>.99)indices.push(i);
  for(const [name,attribute] of Object.entries(geometry.attributes)) {
    const size=attribute.itemSize,values=new attribute.array.constructor(indices.length*size);
    indices.forEach((index,i)=>values.set(attribute.array.subarray(index*size,(index+1)*size),i*size));
    geometry.setAttribute(name,new THREE.BufferAttribute(values,size));
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  mesh.material=tracker.own(new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
  return mesh;
}

export function buildCell({tier=1,chalk,lang='vi'}={}) {
  checkTier(tier);
  const title = contentText(LOP,'strings.corner',lang), detail = contentText(LOP,'strings.corner_detail',lang);
  if (chalk !== undefined && (!chalk?.texture?.isTexture || typeof chalk.update !== 'function')) throw new TypeError('nq_chalk_required');
  const tracker = createTracker();
  const instanceKeys = new Set(['desk','chair','slat','fan']);
  let base, writing, disposed = false;
  const group = new THREE.Group(); group.name = CELL_ID;
  try {
    base = buildCellGroup({...CELL,rects:CELL.rects.filter(r=>!instanceKeys.has(r.prop))},{tier});
    group.add(base.group);
    for (const key of instanceKeys) {
      const transforms = CELL.rects.filter(r=>r.prop === key);
      const batch = instanced(partsAt(key,tier),CELL.palette,{tier,tracker,transforms});
      batch.userData.nqPart = key; group.add(batch);
    }
    const tiles = canvasTexture({width:128,height:128,tracker,draw:ctx=>{
      ctx.fillStyle = '#fff9e9'; ctx.fillRect(0,0,128,128);
      ctx.fillStyle = '#e1d5b9'; ctx.fillRect(0,0,64,64); ctx.fillRect(64,64,64,64);
      ctx.strokeStyle = '#b9b39e'; ctx.lineWidth = 1;
      for (let i=0;i<=128;i+=64) {ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}
    }});
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(CELL.W,CELL.D);
    base.group.traverse(o=>{if(o.isMesh && o.material.userData.nqMaterialClass === 'floor') {o.material.map=tiles;o.material.needsUpdate=true;}});
    writing = chalk ?? createBlackboard({tier,lang});
    const r = CELL.rects.find(r=>r.key === 'blackboard');
    const surface = canvasFace(CELL.parts.blackboard.find(p=>p.m==='matte'),writing.texture,{tier,tracker,rect:r,lift:.0075});
    surface.userData.nqChalk = true; group.add(surface);
    const notes = canvasTexture({width:512,height:512,tracker,draw:ctx=>{ctx.fillStyle=CELL.palette.paper;ctx.fillRect(0,0,512,512);}});
    const ctx = notes.image.getContext('2d');
    const paint = () => {
      if (disposed) return;
      ctx.fillStyle=CELL.palette.paper;ctx.fillRect(0,0,512,512);ctx.textBaseline='top';ctx.fillStyle='#3d5b4a';
      const blocks=[[title,76],[detail,80]].map(([text,size])=>{
        ctx.font='400 '+size+'px "Be Vietnam Pro", sans-serif';
        const width=size===76?480:448;
        return {size,width,lines:uiWrap(text,width,s=>ctx.measureText(s).width)};
      });
      const height=blocks.reduce((sum,b)=>sum+b.lines.length*b.size*1.2,0)+16;
      let y=(512-height)/2;
      for (const {size,width,lines} of blocks) {
        ctx.font='400 '+size+'px "Be Vietnam Pro", sans-serif';
        for (const t of lines) {const w=Math.min(width,ctx.measureText(uiPlain(t).trimEnd()).width);drawUiText(ctx,t,(512-w)/2,y,w+1);y+=size*1.2;}
        y+=16;
      }
      notes.needsUpdate=true;
    };
    const ready = Promise.all([writing.ready,fontReady(),document.fonts?.load?.('400 18px "Be Vietnam Pro"',uiPlain(title))]).then(paint);
    const corner = CELL.rects.find(r=>r.prop === 'corner');
    const face = canvasFace(CELL.parts.corner.find(p=>p.m==='paper'),notes,{tier,tracker,rect:corner,lift:.0075});
    group.add(face);
    group.updateMatrixWorld(true);
    return {group,cell:CELL,ready,setMessages(messages,opts){
      if (disposed) throw new Error('nq_cell_disposed');
      writing.update(messages,opts);
    },stats:()=>measure(group),dispose(){
      if (disposed) return;
      disposed=true;group.clear();base.dispose();tracker.dispose();if(chalk===undefined)writing.dispose();
    }};
  } catch (error) {
    disposed=true;group.clear();base?.dispose();tracker.dispose();if(chalk===undefined)writing?.dispose();throw error;
  }
}
