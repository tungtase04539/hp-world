import * as THREE from 'three';
import {contentText,uiWrap,uiPlain,drawUiText} from '../../shared/ui_text.js';
import {corridorMarker} from '../tex/corridor_marker.js';
import {createNamesakeCorridor,introEntries} from '../tex/namesake_corridor.js';
import {assertCell} from '../contract.js';
import {buildCellGroup,canvasTexture,checkTier,createTracker,fontReady,instanced,measure,mergeParts} from '../kit.js';

export function makeCorridor(cfg) {
const HANH=cfg.copy,CELL=assertCell(cfg.cell),CELL_ID=cfg.id;
function cellData() { return CELL; }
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

function buildCell({tier=1,lang='vi'}={}) {
  checkTier(tier);
  // Validate language and mint before allocating render resources.
  const titles = CELL.strings.notices.map((_,i)=>contentText(HANH,['strings','notices',i,'title'],lang));
  const details = CELL.strings.notices.map((_,i)=>contentText(HANH,['strings','notices',i,'detail'],lang));
  const tracker = createTracker(), group = new THREE.Group(); group.name = CELL_ID;
  const instanceKeys = new Set(['pier','arcade','vault','plant']);
  const vaultMaterials = new Set();
  let base, fill, disposed = false;
  try {
    base = buildCellGroup({...CELL,parts:{...CELL.parts,room11_door:partsAt('room11_door',tier)},rects:CELL.rects.filter(r=>r.o.kind!=='zone' && !instanceKeys.has(r.prop))},{tier}); group.add(base.group);
    for (const key of instanceKeys) {
      const batch = instanced(partsAt(key,tier),CELL.palette,{tier,tracker,transforms:CELL.rects.filter(r=>r.prop===key)});
      batch.userData.nqPart=key;
      if(key==='pier'||key==='arcade')batch.traverse(o=>{if(o.isMesh)o.userData.nqCutaway=true;});
      if (key === 'vault') batch.traverse(o=>{
        if(!o.isMesh)return;
        o.userData.nqCutaway=true;
        // The kit's overlapping slabs already follow this 1.35m arch. Give
        // their inner/outer faces continuous radial normals, retaining end caps
        // and every vertex/triangle so smoothing costs no additional geometry.
        const position=o.geometry.attributes.position,normal=o.geometry.attributes.normal;
        for(let i=0;i<position.count;i++) {
          const x=position.getX(i)-1.3,y=position.getY(i)-2.15,r=Math.hypot(x,y);
          const dot=(normal.getX(i)*x+normal.getY(i)*y)/r;
          if(Math.abs(normal.getZ(i))<.1 && Math.abs(dot)>.8) {
            const side=Math.sign(dot);normal.setXYZ(i,side*x/r,side*y/r,0);
          }
        }
        normal.needsUpdate=true;
        o.material.emissive.set(CELL.palette.ceiling);o.material.emissiveIntensity=.18;vaultMaterials.add(o.material);
      });
      group.add(batch);
    }
    if(tier>=2){fill=new THREE.HemisphereLight('#fff8e7','#f5e4be',.7);fill.userData.nqFill=true;group.add(fill);}
    const tiles = canvasTexture({width:128,height:128,tracker,draw:ctx=>{
      // One plain cream tile per 0.6m repeat; the floor vertex colour supplies
      // the cream, so the white map does not multiply it into a checkerboard.
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,128,128);ctx.fillStyle='#d3ccbd';ctx.fillRect(0,0,128,1.5);ctx.fillRect(0,0,1.5,128);
    }});
    tiles.wrapS=tiles.wrapT=THREE.RepeatWrapping;tiles.repeat.set(CELL.W/.6,CELL.D/.6);
    base.group.traverse(o=>{if(o.isMesh && o.material.userData.nqMaterialClass==='floor'){o.material.map=tiles;o.material.needsUpdate=true;}});
    const yard = canvasTexture({width:tier<2?1024:2048,height:tier<2?256:512,tracker,draw:(ctx,canvas)=>{
      const w=canvas.width,h=canvas.height,sky=ctx.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#b6dce9');sky.addColorStop(.62,'#eff5df');sky.addColorStop(1,'#dfcf9f');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
      if(cfg.yardHeight){
        ctx.fillStyle='#e9d2a0';ctx.fillRect(0,h*.28,w,h*.38);ctx.fillStyle='#a96449';ctx.fillRect(0,h*.28,w,h*.10);
        ctx.fillStyle='#d4c49e';ctx.fillRect(0,h*.64,w,h*.36);
        ctx.fillStyle='#87a879';for(let i=0;i<8;i++){const x=(i+.45)*w/8;ctx.beginPath();ctx.ellipse(x,h*.58,w*.035,h*.17,0,0,Math.PI*2);ctx.fill();}
        ctx.strokeStyle='#f1ead9';ctx.lineWidth=2;for(let i=0;i<3;i++)ctx.strokeRect(w*(.20+i*.22),h*.78,w*.15,h*.16);return;
      }
      ctx.fillStyle='#f8e6b3';ctx.fillRect(0,h*.36,w,h*.3);ctx.fillStyle='#e3cc95';ctx.fillRect(0,h*.63,w,h*.04);
      ctx.fillStyle='#78a68d';for(let i=0;i<40;i++)ctx.fillRect((i+.25)*w/40,h*.43,w/90,h*.14);
      ctx.fillStyle='#d2bd8b';ctx.fillRect(0,h*.67,w,h*.33);
      for(let i=0;i<8;i++) {
        const x=(i+.45)*w/8;ctx.fillStyle='#927657';ctx.fillRect(x,h*.47,w*.003,h*.22);
        ctx.fillStyle=i%2?'#82ab72':'#719b68';ctx.beginPath();ctx.ellipse(x,h*.45,w*.026,h*.18,0,0,Math.PI*2);ctx.fill();
      }
    }});
    const backdrop = canvasFace({t:'box',p:[CELL.W/2,CELL.H/2,CELL.D+.04],s:[CELL.W,CELL.H,.04],m:'matte',c:'wall'},yard,{tier,tracker,side:-1});
    backdrop.userData.nqYard=true;group.add(backdrop);
    const painters=[];
    for (const r of CELL.rects.filter(r=>r.prop==='notice')) {
      const texture=canvasTexture({width:640,height:512,tracker,draw:ctx=>{ctx.fillStyle=CELL.palette.paper;ctx.fillRect(0,0,640,512);}});
      if(tier>=2){texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.anisotropy=8;}
      const ctx=texture.image.getContext('2d'), index=r.o.text;
      painters.push(()=>{
        if(disposed)return;
        ctx.fillStyle=CELL.palette.paper;ctx.fillRect(0,0,640,512);ctx.textBaseline='top';ctx.fillStyle='#405a49';let y=32;
        for(const [t,size] of [[titles[index],76],[details[index],48]]) {
          ctx.font='400 '+size+'px "Be Vietnam Pro", sans-serif';
          for(const line of uiWrap(t,576,s=>ctx.measureText(s).width)){drawUiText(ctx,line,32,y,576);y+=size*1.3;}
          y+=22;
        }
        texture.needsUpdate=true;
      });
      const face=canvasFace(CELL.parts.notice.find(p=>p.m==='paper'),texture,{tier,tracker,rect:r,lift:.005});
      group.add(face);
    }
    const marker=cfg.named?createNamesakeCorridor({tier,tracker,lang,cell:CELL,isDisposed:()=>disposed}):corridorMarker({tier,tracker,lang,isDisposed:()=>disposed});group.add(marker.mesh);
    const ready=Promise.all([marker.ready,fontReady(()=>{for(const paint of painters)paint();}),titles.length?document.fonts?.load?.('400 18px "Be Vietnam Pro"',uiPlain(titles[0]))?.catch(()=>{}):undefined]).then(()=>{for(const paint of painters)paint();});
    group.updateMatrixWorld(true);
    return {group,cell:CELL,ready,entriesFor(id){return cfg.named&&id==='view_named_intro'?introEntries(lang):[];},setLightSet(name){
      if(disposed)throw new Error('nq_cell_disposed');
      if(!['day','dusk','night'].includes(name))throw new TypeError('nq_invalid_light_set');
      // Match the caller's ambient preset, relative to the original day lift.
      const scale=CELL.lights[name].hemi[2]/CELL.lights.day.hemi[2];
      if(fill)fill.intensity=.7*scale;
      for(const material of vaultMaterials)material.emissiveIntensity=.18*scale;
      // A caller's cutaway camera may currently be displaying material clones.
      group.children.find(o=>o.userData.nqPart==='vault').traverse(o=>{if(o.isMesh)o.material.emissiveIntensity=.18*scale;});
    },stats:()=>measure(group),dispose(){
      if(disposed)return;disposed=true;group.clear();vaultMaterials.clear();base.dispose();tracker.dispose();
    }};
  } catch(error) {disposed=true;group.clear();vaultMaterials.clear();base?.dispose();tracker.dispose();throw error;}
}

return Object.freeze({CELL_ID,cellData,buildCell});
}
