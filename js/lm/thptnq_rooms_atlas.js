// NQROOMS1: original canvas marks. Owner photographs are colour references only.
import CLASS_IMPORT from '../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import SIGNS_IMPORT from '../../content/lm/thptnq_signs.json' with {type:'json'};
import {contentTable,contentText,drawUiText} from '../shared/ui_text.js';
import {canvasTexture} from '../nq/kit.js';

export const CLASSROOM=contentTable(CLASS_IMPORT,'content/nq/rooms/lop_hoc.json');
const SIGNS=contentTable(SIGNS_IMPORT,'content/lm/thptnq_signs.json');
export const ROOM_CELLS=Object.freeze({white:0,tile:1,wood:2,chalk:3,clock:4,notice:5,door:6,shutter:7,plaster:8,ceiling:9,curtain:10,leaf:11,room6:12,room7:13,room8:14,room9:15});
export function cellUV(key) {
  const i=ROOM_CELLS[key],pad=.003,x=(i%4)/4+pad,y=Math.floor(i/4)/4+pad,s=.25-2*pad;
  return [[x,1-y-s],[x+s,1-y-s],[x+s,1-y],[x,1-y]];
}
export function paintRoomAtlas(g,size) {
  const P=CLASSROOM.palette,S=size/4;
  g.fillStyle=P.trim;g.fillRect(0,0,size,size);
  for(const [key,i]of Object.entries(ROOM_CELLS)){
    g.save();g.translate((i%4)*S,Math.floor(i/4)*S);g.scale(S,S);
    g.fillStyle=key==='white'?'#ffffff':key==='wood'?P.wood:key==='chalk'?P.chalk:key==='door'||key==='shutter'?P.shutter:key==='plaster'?'#edcf8c':key==='ceiling'?P.ceiling:P.floor;
    g.fillRect(0,0,1,1);
    if(key==='tile'){
      for(let y=0;y<4;y++)for(let x=0;x<4;x++){
        g.fillStyle=(x+y)%3===0?'#e8e0cf':'#e2d9c6';g.fillRect(x/4+.003,y/4+.003,.244,.244);
        g.fillStyle='#f5eee0';g.fillRect(x/4+.007,y/4+.007,.235,.006);
      }
    }else if(key==='wood'){
      g.strokeStyle='#644c3c';g.lineWidth=.006;
      for(let j=0;j<17;j++){g.beginPath();g.moveTo(0,(j+.5)/17);g.bezierCurveTo(.3,j/17,.6,(j+1)/17,1,(j+.5)/17);g.stroke();}
    }else if(key==='chalk'){
      // Non-linguistic, discontinuous geometry; no letters, names or quotations.
      g.strokeStyle='#b6c4b6';g.lineWidth=.006;
      for(let j=0;j<8;j++){const x=.13+j*.089,y=.25+(j%3)*.16;g.beginPath();g.moveTo(x,y);g.lineTo(x+.037,y+.043);g.moveTo(x+.012,y+.11);g.lineTo(x+.046,y+.103);g.stroke();}
    }else if(key==='clock'){
      g.fillStyle=P.trim;g.fillRect(0,0,1,1);g.fillStyle='#393c35';g.beginPath();g.arc(.5,.5,.47,0,Math.PI*2);g.fill();g.fillStyle='#f7f3dc';g.beginPath();g.arc(.5,.5,.42,0,Math.PI*2);g.fill();
      g.strokeStyle='#36372e';g.lineWidth=.02;
      for(let j=0;j<12;j++){const a=j*Math.PI/6;g.beginPath();g.moveTo(.5+Math.sin(a)*.34,.5+Math.cos(a)*.34);g.lineTo(.5+Math.sin(a)*.38,.5+Math.cos(a)*.38);g.stroke();}
      g.lineWidth=.035;g.beginPath();g.moveTo(.29,.37);g.lineTo(.5,.5);g.lineTo(.72,.22);g.stroke();
    }else if(key==='notice'){
      g.fillStyle='#6f846f';g.fillRect(0,0,1,1);
      for(let j=0;j<4;j++){g.fillStyle=j%2?'#eee8d5':'#d5deca';g.fillRect(.08+(j%2)*.46,.12+Math.floor(j/2)*.44,.34,.32);g.fillStyle='#a08864';g.fillRect(.23+(j%2)*.46,.13+Math.floor(j/2)*.44,.04,.025);}
    }else if(key==='door'){
      g.strokeStyle='#80917a';g.lineWidth=.025;
      for(const y of [.1,.53])g.strokeRect(.12,y,.76,.35);
      g.fillStyle='#263f35';g.fillRect(.9,.08,.025,.84);g.fillStyle='#c2b286';g.fillRect(.82,.48,.035,.08);
    }else if(key==='shutter'){
      g.strokeStyle='#91a58c';g.lineWidth=.018;for(let j=1;j<16;j++){g.beginPath();g.moveTo(.06,j/16);g.lineTo(.94,j/16);g.stroke();}
      g.fillStyle='#244b3a';g.fillRect(.47,0,.055,1);
    }else if(key==='plaster'){
      g.fillStyle='#f2eddf';g.fillRect(0,0,1,.28);g.fillStyle='#b3a17d';g.fillRect(0,.94,1,.06);
    }else if(key==='curtain'){
      for(let j=0;j<16;j++){g.fillStyle=j%2?'#bcc5ac':'#d4d8c0';g.fillRect(j/16,0,1/16,1);}
    }else if(key==='leaf'){
      g.fillStyle=P.leaf;g.fillRect(0,0,1,1);g.strokeStyle='#8b9c67';g.lineWidth=.025;g.beginPath();g.moveTo(.1,.9);g.lineTo(.9,.1);g.stroke();
    }else if(key.startsWith('room')){
      g.fillStyle='#f5efe1';g.fillRect(0,0,1,1);g.fillStyle='#b34132';g.font='bold .64px sans-serif';g.textAlign='center';g.textBaseline='middle';
      drawUiText(g,contentText(SIGNS,key,'vi'),.5,.53,.86);
    }
    g.restore();
  }
}
export function createRoomAtlas(tier=3) {
  const size=tier<=1?512:1024;
  const texture=canvasTexture({width:size,height:size,draw:g=>paintRoomAtlas(g,size)});
  texture.name='nqrooms1_original_atlas';return texture;
}
