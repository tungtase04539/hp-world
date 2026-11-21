// Shared diffuse/emissive sheet. All pigments, corrugations, glazing and lettering are painted here.
import * as THREE from 'three';
import NAMES from '../../content/v2/ui/port_ship_names.json' with { type: 'json' };
import { contentTable, contentText, drawUiText } from '../shared/ui_text.js';
import { PORT_FLEET } from './port_fleet_layout.js';

const names=contentTable(NAMES,'content/v2/ui/port_ship_names.json');
const COLS=4, ROWS=16, W=256, H=64, pad=4;
export const TILE={plain:0, plates:1, wood:2, deck:3, container:4, doors:5, glass:6, cabin:7,
  berths:8, vent:9, name:16, red:56, green:57, white:58, amber:59};

// Inset samples into the gutter so a distant hull never picks up the next lamp's mip colour.
export function panelUV(id,u0=0,u1=1) {
  const x=(id%COLS)*W, y=Math.floor(id/COLS)*H;
  const u=t=>(x+pad+t*(W-2*pad))/(COLS*W), v=t=>1-(y+pad+t*(H-2*pad))/(ROWS*H);
  return [[u(u0),v(1)],[u(u1),v(1)],[u(u1),v(0)],[u(u0),v(0)]];
}
export function makeShipPaint(tier,night) {
  function canvas(bg){
    const c=document.createElement('canvas'), scale=tier<=1?.5:1;
    c.width=W*COLS*scale; c.height=H*ROWS*scale;
    const g=c.getContext('2d'); g.scale(scale,scale); g.fillStyle=bg; g.fillRect(0,0,W*COLS,H*ROWS); return [c,g];
  }
  const [pigment,day]=canvas('#ffffff'), [lamps,glow]=canvas('#000000');
  function tile(id,draw){
    const x=id%COLS*W,y=Math.floor(id/COLS)*H;
    for(const g of [day,glow]){g.save();g.translate(x,y);g.beginPath();g.rect(0,0,W,H);g.clip();}
    draw(day,glow);
    day.restore();glow.restore();
  }
  function rect(g,color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h);}
  function steel(g,base,wood=false){
    rect(g,base,0,0,W,H);
    const wash=g.createLinearGradient(0,0,0,H);
    wash.addColorStop(0,'rgba(255,255,242,.14)');wash.addColorStop(.5,'rgba(255,255,255,0)');wash.addColorStop(1,'rgba(19,22,23,.20)');
    g.fillStyle=wash;g.fillRect(0,0,W,H);
    for(let i=0;i<(wood?7:2);i++){const y=wood?7+i*9:20+i*29;rect(g,'rgba(23,27,29,.28)',0,y,W,1);rect(g,'rgba(255,246,225,.22)',0,y+1,W,1);}
    for(let i=1;i<5;i++){
      const x=i*53;rect(g,'rgba(37,31,26,.22)',x,wood?12:5,1,wood?11:48);
      for(let j=0;j<3;j++)rect(g,'rgba(239,225,207,.36)',x-2,9+19*j,1,1);
    }
  }
  tile(TILE.plates,g=>steel(g,'#f1f1eb'));
  tile(TILE.wood,g=>steel(g,'#eadac1',true));
  tile(TILE.deck,g=>steel(g,'#e3d7bd',true));
  tile(TILE.container,g=>{
    rect(g,'#e5e4dc',0,0,W,H);
    for(let i=5;i<W-4;i+=9){
      rect(g,'#a8aaa7',i,5,3,53);rect(g,'#fbf9ed',i+3,5,2,53);
    }
    for(const y of [4,57]){rect(g,'#adaea9',0,y,W,2);rect(g,'#f9f6e9',0,y+2,W,2);}
    rect(g,'#f6f3e5',14,17,11,6);rect(g,'#b7b7af',14,25,8,2);
  });
  tile(TILE.doors,g=>{
    rect(g,'#e4e3da',0,0,W,H);
    for(let j=0;j<3;j++)rect(g,'#b7b7ae',8,13+j*14,W-16,3);
    for(const x of [38,100,126,156,217]){rect(g,'#989d9d',x,4,5,H-8);rect(g,'#fcf9e8',x+4,4,3,H-8);}
  });
  for(const [id,n] of [[TILE.glass,4],[TILE.cabin,6]])tile(id,(g,e)=>{
    rect(g,'#d6d5bd',0,0,W,H);
    for(let j=0;j<n;j++){
      const x=4+j*(W-6)/n, w=(W-6)/n-5;
      rect(g,'#283d46',x,7,w,H-15);rect(g,'#58818b',x+2,9,w-4,22);
      rect(g,'#435f6b',x+2,31,w-4,18);rect(g,'#9aabad',x,52,w,2);
      const lit=['#b7996c','#6e5942','#a5865d','#202c30','#8d714d','#c7a880'][j];
      rect(e,lit,x+3,10,w-6,H-23);
      rect(e,'#4a3d30',x+3,40,w-6,6);
    }
  });
  tile(TILE.berths,(g,e)=>{
    steel(g,'#ebe8da');
    for(const x of [19,60,108,154,204]){
      rect(g,'#9d9d8c',x,16,20,28);rect(g,'#364e58',x+2,18,16,23);
      rect(g,'#647b7c',x+3,19,14,9);
      if(x!==60&&x!==154)rect(e,x===19?'#a27f55':'#64543e',x+3,19,14,21);
    }
    rect(g,'#9b9f99',236,6,2,54);rect(g,'#9b9f99',246,6,2,54);
    for(let j=0;j<7;j++)rect(g,'#b0b3a9',237,10+j*7,10,2);
  });
  tile(TILE.vent,g=>{
    rect(g,'#a7b2ad',0,0,W,H);
    for(let j=0;j<6;j++){
      rect(g,'#596966',5,7+j*9,W-10,4);rect(g,'#bcc5b9',5,11+j*9,W-10,2);
    }
  });
  for(const [id,color] of [[TILE.red,'#ff1724'],[TILE.green,'#08ff63'],[TILE.white,'#fff5dc'],[TILE.amber,'#ffbd64']]){
    tile(id,(g,e)=>{rect(g,color,0,0,W,H);rect(e,color,0,0,W,H);});
  }
  for(const s of PORT_FLEET)tile(TILE.name+s.index,g=>{
    steel(g,'#'+s.color.toString(16).padStart(6,'0'),s.type==='fishing');
    g.fillStyle='#f5eada';g.textAlign='center';g.textBaseline='middle';g.font='bold 23px sans-serif';
    drawUiText(g,contentText(names,s.id),W/2,33,W-18);
  });
  function texture(c){
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=tier>=2?4:1;return t;
  }
  const m=new THREE.MeshLambertMaterial({vertexColors:true,map:texture(pigment),emissive:0xffffff,emissiveMap:texture(lamps),emissiveIntensity:1.9});
  m.name='port_ship_paint';
  m.onBeforeCompile=shader=>{
    shader.uniforms.portNight=night;
    // Keep the unlit plating and containers black in the emission pass even at coarse, oblique mip levels.
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float portLit;')
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        float tileId = floor(uv.x * ${COLS}.0) + ${COLS}.0 * floor((1.0 - uv.y) * ${ROWS}.0);
        portLit = float((tileId >= ${TILE.glass}.0 && tileId <= ${TILE.berths}.0) || tileId >= ${TILE.red}.0);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float portNight;\nvarying float portLit;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= portNight * portLit;');
  };
  m.customProgramCacheKey=()=> 'port-ship-night-v1';
  return m;
}
